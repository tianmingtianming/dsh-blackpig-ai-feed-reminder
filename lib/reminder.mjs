/**
 * Pure helpers for the workspace AI-feed reminder.
 *
 * Nothing here starts a timer, touches the network, writes a file, or calls
 * an agent method. The plugin reads one global workspace allowlist and the
 * feeds named by an allowlisted workspace, then turns their current contents
 * into plain prompt text.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const FEED_SCHEMA = 'dsh-ai-feed/v1'
export const DEFAULT_ALLOWLIST_FILE_NAME = 'ai-feed-reminder.json'
export const ALLOWLIST_ENV = 'DSH_AI_FEED_REMINDER_CONFIG'
export const DEFAULT_FEED_PATH = 'workspace/workbench/ai-feed.json'
export const DEFAULT_TITLE = '工作区监督台'
export const DEFAULT_PRIORITY = 'normal'
export const PRIORITIES = ['high', 'normal', 'low']
export const SESSION_SCOPE_ALL = 'all'
export const SESSION_SCOPE_SELECTED = 'selected'
export const DEFAULT_POLL_INTERVAL = 300
export const FEED_METHODS = ['mtime', 'poll', 'both']
export const DEFAULT_MAX_CHARS = 6000
/** Per-file ceiling for the generic plain-text mode (task requirement: ~4000). */
export const DEFAULT_MAX_TEXT_CHARS = 4000
export const DEFAULT_MAX_ITEMS = 30
export const DEFAULT_MAX_FEED_BYTES = 1024 * 1024
export const DEFAULT_ORDER = 1000
export const CONTEXT_NAME = 'dsh-ai-feed-reminder:workspace-feed'
export const REDACTED = '[已隐去敏感信息]'
export const TRUNCATED_MARK = '…已截断'

const SEVERITIES = new Set(['error', 'warning', 'info'])
const FEED_MODES = new Set(['auto', 'structured', 'text'])
const PRIORITY_RANK = { high: 0, normal: 1, low: 2 }
/** Per-workspace numeric ceilings that may also be set in the allowlist file. */
const GLOBAL_LIMITS = [
  { key: 'maxChars', min: 200, max: 100_000 },
  { key: 'maxTextChars', min: 200, max: 100_000 },
  { key: 'maxItems', min: 1, max: 200 },
  { key: 'maxFeedBytes', min: 1024, max: 16 * 1024 * 1024 },
]
const MAX_CONFIG_BYTES = 256 * 1024
const CLOSING_LINE =
  '请查看以上提醒；能直接处理的按建议处理，涉及付费、删除或对外发送等操作先征得用户确认。'

const SECRET_KEY_WORDS =
  'api[ _-]?key|apikey|access[_-]?token|refresh[_-]?token|auth[_-]?token|id[_-]?token|' +
  'client[_-]?secret|secret[_-]?key|private[_-]?key|password|passwd|pwd|authorization|secret|token'

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Compare paths after removing trailing separators; Windows is case-insensitive. */
function comparisonPath(value) {
  const absolute = path.resolve(value)
  const root = path.parse(absolute).root
  let trimmed = absolute
  while (trimmed.length > root.length && (trimmed.endsWith(path.sep) || trimmed.endsWith('/'))) {
    trimmed = trimmed.slice(0, -1)
  }
  return process.platform === 'win32' ? trimmed.toLowerCase() : trimmed
}

export function isPathWithin(rootDir, candidate, allowEqual = false) {
  const relative = path.relative(comparisonPath(rootDir), comparisonPath(candidate))
  if (relative === '') return allowEqual
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

function positiveInt(value, fallback, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

/**
 * Resolve the global allowlist path. Precedence: environment override, then
 * plugin config `allowlistFile`, then `~/.dsh/ai-feed-reminder.json`.
 */
export function resolveAllowlistPath(config = {}, env = process.env, homeDir = os.homedir()) {
  const envPath = typeof env?.[ALLOWLIST_ENV] === 'string' ? env[ALLOWLIST_ENV].trim() : ''
  if (envPath !== '') return path.resolve(envPath)
  const raw = isRecord(config) ? config : {}
  if (typeof raw.allowlistFile === 'string' && raw.allowlistFile.trim() !== '') {
    return path.resolve(raw.allowlistFile.trim())
  }
  return path.join(homeDir, '.dsh', DEFAULT_ALLOWLIST_FILE_NAME)
}

/** Resolve plugin config, tolerating bad values by falling back to defaults. */
export function normalizeOptions(config = {}, env = process.env) {
  const raw = isRecord(config) ? config : {}
  return {
    allowlistPath: resolveAllowlistPath(raw, env),
    maxChars: positiveInt(raw.maxChars, DEFAULT_MAX_CHARS, 200, 100_000),
    maxTextChars: positiveInt(raw.maxTextChars, DEFAULT_MAX_TEXT_CHARS, 200, 100_000),
    maxItems: positiveInt(raw.maxItems, DEFAULT_MAX_ITEMS, 1, 200),
    maxFeedBytes: positiveInt(raw.maxFeedBytes, DEFAULT_MAX_FEED_BYTES, 1024, 16 * 1024 * 1024),
    order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? raw.order : DEFAULT_ORDER,
  }
}

/**
 * Resolve one feed path from an allowlist entry. Absolute paths are used as
 * given anywhere on the machine, relative paths resolve from the workspace
 * root, and `~`, `~/…`, `~\…` expand from the caller-supplied home directory.
 */
export function resolveFeedPath(workspacePath, rawFeed, homeDir = os.homedir()) {
  if (typeof rawFeed !== 'string') return null
  const requested = rawFeed.trim()
  if (requested === '') return null
  let expanded = requested
  if (requested === '~') expanded = homeDir
  else if (requested.startsWith('~/') || requested.startsWith('~\\')) {
    expanded = path.join(homeDir, requested.slice(2))
  }
  return path.isAbsolute(expanded)
    ? path.normalize(expanded)
    : path.resolve(workspacePath, expanded)
}

/**
 * Normalize one feed entry. Backward compatible: a plain string is shorthand
 * for `{ path, mode: 'auto' }`. Object form additionally accepts per-feed
 * `title` (used as the small heading of a plain-text reminder) and `mode`:
 * `auto` (detect), `structured` (force dsh-ai-feed/v1), `text` (force plain
 * text). Unknown modes fall back to `auto`.
 */
export function normalizeFeedEntry(rawFeed) {
  if (typeof rawFeed === 'string') {
    return { path: rawFeed, title: '', mode: 'auto' }
  }
  if (!isRecord(rawFeed)) return null
  if (typeof rawFeed.path !== 'string' || rawFeed.path.trim() === '') return null
  const rawMode = typeof rawFeed.mode === 'string' ? rawFeed.mode.trim().toLowerCase() : 'auto'
  const mode = FEED_MODES.has(rawMode) ? rawMode : 'auto'
  const title = typeof rawFeed.title === 'string' ? rawFeed.title.trim() : ''
  return { path: rawFeed.path, title, mode }
}

/**
 * Normalize one per-workspace prompt file entry. Accepts the same string or
 * `{ path, title, mode }` shape as a feed entry; an empty or missing value
 * means "this workspace has no prompt file" (null).
 */
export function normalizePromptEntry(rawPrompt) {
  if (rawPrompt === undefined || rawPrompt === null) return null
  if (typeof rawPrompt === 'string') {
    const trimmed = rawPrompt.trim()
    return trimmed === '' ? null : { path: trimmed, title: '', mode: 'auto' }
  }
  if (!isRecord(rawPrompt)) return null
  if (typeof rawPrompt.path !== 'string' || rawPrompt.path.trim() === '') return null
  const rawMode = typeof rawPrompt.mode === 'string' ? rawPrompt.mode.trim().toLowerCase() : 'auto'
  const mode = FEED_MODES.has(rawMode) ? rawMode : 'auto'
  const title = typeof rawPrompt.title === 'string' ? rawPrompt.title.trim() : ''
  return { path: rawPrompt.path, title, mode }
}

/** Normalize a per-workspace priority; unknown values fall back to `normal`. */
export function normalizePriority(value) {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return PRIORITIES.includes(raw) ? raw : DEFAULT_PRIORITY
}

/**
 * Normalize the per-workspace session selection. Missing scope and missing
 * sessionIds is the legacy shape and means "all sessions". Any explicit but
 * unknown scope, or any sessionIds field without a valid "all" scope, fails
 * closed to a selected list: malformed or empty selections never widen the
 * reminder to every session. Session ids are opaque strings and are only
 * trimmed; runtime matching is exact, so an id that does not exist simply
 * matches nothing.
 */
export function normalizeSessionScope(rawScope, rawIds) {
  const hasScope = rawScope !== undefined && rawScope !== null && String(rawScope).trim() !== ''
  const scopeText = hasScope ? String(rawScope).trim().toLowerCase() : ''
  const hasIds = rawIds !== undefined && rawIds !== null
  if (!hasScope && !hasIds) return { sessionScope: SESSION_SCOPE_ALL, sessionIds: [] }
  if (hasScope && scopeText === SESSION_SCOPE_ALL) return { sessionScope: SESSION_SCOPE_ALL, sessionIds: [] }
  const sessionIds = []
  if (Array.isArray(rawIds)) {
    for (const value of rawIds) {
      if (typeof value !== 'string') continue
      const trimmed = value.trim()
      if (trimmed === '' || trimmed.length > 256 || sessionIds.includes(trimmed)) continue
      sessionIds.push(trimmed)
    }
  }
  return { sessionScope: SESSION_SCOPE_SELECTED, sessionIds }
}

/**
 * Normalize the allowlist's `global` block. `enabled: false` is a master
 * switch; the numeric entries are optional overrides of the plugin defaults.
 * `pollInterval` / `feedMethod` are recorded for the settings page: this
 * plugin still checks on every prompt assembly and never starts a timer.
 */
export function normalizeGlobalSettings(rawGlobal) {
  const source = isRecord(rawGlobal) ? rawGlobal : {}
  const limits = {}
  for (const { key, min, max } of GLOBAL_LIMITS) {
    if (typeof source[key] === 'number' && Number.isFinite(source[key])) {
      limits[key] = positiveInt(source[key], min, min, max)
    }
  }
  const rawMethod = typeof source.feedMethod === 'string' ? source.feedMethod.trim().toLowerCase() : ''
  return {
    enabled: source.enabled !== false,
    pollInterval: positiveInt(source.pollInterval, DEFAULT_POLL_INTERVAL, 1, 86_400),
    feedMethod: FEED_METHODS.includes(rawMethod) ? rawMethod : 'mtime',
    limits,
  }
}

/**
 * Classify a feed entry's intended format from its file name and, for `auto`,
 * a small peek at leading content. Returns 'structured' only when the file
 * actually parses as a `dsh-ai-feed/v1` document; everything else is 'text'.
 */
export function detectFeedFormat(rawText, mode = 'auto') {
  if (mode === 'text') return 'text'
  const parsed = parseFeedText(rawText)
  if (mode === 'structured') return parsed !== null ? 'structured' : 'text'
  return parsed !== null ? 'structured' : 'text'
}

/**
 * Best-effort redaction of common credential forms before anything reaches the
 * model. This is a guard for obvious tokens, not a general data-loss filter.
 */
export function redactSecrets(input) {
  let text = typeof input === 'string' ? input : String(input ?? '')
  if (text === '') return ''

  // Private key blocks first, so their multi-line body never falls through.
  text = text.replace(
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/gi,
    REDACTED,
  )

  // Common provider-issued tokens.
  text = text.replace(/\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{4,}\b/gi, REDACTED)
  text = text.replace(/\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{4,}\b/gi, REDACTED)
  text = text.replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{10,}\b/gi, REDACTED)
  text = text.replace(/\bgithub_pat_[A-Za-z0-9_]{10,}\b/gi, REDACTED)
  text = text.replace(/\bxox[baprs]-[A-Za-z0-9-]{8,}\b/gi, REDACTED)
  text = text.replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, REDACTED)
  text = text.replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, REDACTED)
  text = text.replace(
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    REDACTED,
  )

  // Authorization schemes.
  text = text.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, (_match, scheme) =>
    `${scheme} ${REDACTED}`)

  // Credentials embedded in URLs.
  text = text.replace(/\b((?:https?|ftp):\/\/)[^\s/@:]+:[^\s/@]+@/gi, (_match, scheme) =>
    `${scheme}${REDACTED}@`)

  // JSON, query-string, env-file, and header-style labeled values. Quoted
  // values may contain spaces; unquoted values stop at a separator.
  const assignment = new RegExp(
    `\\b(${SECRET_KEY_WORDS})\\b(["']?\\s*[:=：]\\s*)(?:(["'])([^"']*)\\3|([^\\s,，;；&]+))`,
    'gi',
  )
  text = text.replace(assignment, (_match, key, separator, quote) =>
    `${key}${separator}${quote ?? ''}${REDACTED}${quote ?? ''}`)

  // Chinese labels commonly used in local reports.
  const chineseAssignment =
    /((?:密钥|密码|口令|令牌)\s*[:=：]\s*)(?:(["'])([^"']*)\2|([^\s，。；;]+))/g
  text = text.replace(chineseAssignment, (_match, prefix, quote) =>
    `${prefix}${quote ?? ''}${REDACTED}${quote ?? ''}`)

  return text
}

function cleanField(value) {
  if (typeof value !== 'string') return ''
  return redactSecrets(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Parse and normalize the global allowlist. Malformed input, a missing
 * `workspaces` array, empty entries, and relative workspace paths are safe:
 * they simply produce no enabled workspace. No `.dsh/` file in a workspace is
 * consulted here — only this global list grants activation.
 *
 * Two older shapes stay readable: the v1.x list of `{ path, feeds, title }`
 * entries, and a bare single-workspace object `{ "path": "E:\\x", "feeds":
 * [...] }` at the top level (treated as a one-entry list).
 */
export function parseAllowlistText(rawText, homeDir = os.homedir()) {
  const emptyResult = () => ({ global: normalizeGlobalSettings(null), workspaces: [] })
  let parsed
  try {
    parsed = JSON.parse(String(rawText).replace(/^\uFEFF/, ''))
  } catch {
    return emptyResult()
  }
  if (!isRecord(parsed)) return emptyResult()
  const globalSettings = normalizeGlobalSettings(parsed.global)

  let rawWorkspaces = null
  if (Array.isArray(parsed.workspaces)) {
    rawWorkspaces = parsed.workspaces
  } else if (
    parsed.workspaces === undefined &&
    typeof parsed.path === 'string' &&
    parsed.path.trim() !== '' &&
    path.isAbsolute(parsed.path.trim())
  ) {
    // Legacy single-workspace config: one workspace written at the top level.
    rawWorkspaces = [parsed]
  }
  if (rawWorkspaces === null) return { global: globalSettings, workspaces: [] }

  const workspaces = []
  for (const rawEntry of rawWorkspaces) {
    const isStringShorthand = typeof rawEntry === 'string'
    const source = isStringShorthand ? { path: rawEntry } : isRecord(rawEntry) ? rawEntry : null
    if (source === null) continue
    const rawPath = typeof source.path === 'string' ? source.path.trim() : ''
    if (rawPath === '' || !path.isAbsolute(rawPath)) continue
    const workspacePath = path.resolve(rawPath)
    const enabled = source.enabled !== false
    const inject = source.inject !== false
    const title = typeof source.title === 'string' && source.title.trim() !== ''
      ? source.title.trim()
      : DEFAULT_TITLE
    const name = typeof source.name === 'string' && source.name.trim() !== ''
      ? source.name.trim()
      : title

    let configuredFeeds
    if (isStringShorthand || source.feeds === undefined) configuredFeeds = [DEFAULT_FEED_PATH]
    else if (Array.isArray(source.feeds)) configuredFeeds = source.feeds
    else configuredFeeds = []

    const feeds = []
    for (const rawFeed of configuredFeeds) {
      const entry = normalizeFeedEntry(rawFeed)
      if (entry === null) continue
      const resolved = resolveFeedPath(workspacePath, entry.path, homeDir)
      if (resolved === null) continue
      if (typeof rawFeed === 'string') {
        // Backward compatible: string shorthand stays a plain resolved path.
        feeds.push(resolved)
      } else {
        feeds.push({ ...entry, path: resolved })
      }
    }

    // Per-workspace prompt file: optional, read together with that
    // workspace's feeds. A missing/empty file is skipped at render time with
    // a log line, never an error.
    let prompt = null
    const rawPrompt = normalizePromptEntry(source.prompt ?? source.promptFile)
    if (rawPrompt !== null) {
      const resolved = resolveFeedPath(workspacePath, rawPrompt.path, homeDir)
      if (resolved !== null) prompt = { ...rawPrompt, path: resolved }
    }

    const sessionSelection = normalizeSessionScope(source.sessionScope, source.sessionIds)
    workspaces.push({
      path: workspacePath,
      name,
      enabled,
      inject,
      priority: normalizePriority(source.priority),
      title,
      feeds,
      prompt,
      sessionScope: sessionSelection.sessionScope,
      sessionIds: sessionSelection.sessionIds,
    })
  }
  return { global: globalSettings, workspaces }
}

/**
 * Pick the longest matching allowed workspace. A more-specific disabled entry
 * is an explicit carve-out and does not fall back to a broader parent entry.
 * Two entries covering the same directory depth (only possible after
 * normalization when they name the same root) are separated by `priority`.
 */
export function findAllowlistEntry(workspaces, cwd) {
  if (!Array.isArray(workspaces) || typeof cwd !== 'string' || cwd.trim() === '') return null
  let match = null
  let matchLength = -1
  let matchRank = Number.POSITIVE_INFINITY
  for (const entry of workspaces) {
    if (!isRecord(entry) || typeof entry.path !== 'string' || !Array.isArray(entry.feeds)) continue
    if (!isPathWithin(entry.path, cwd, true)) continue
    const length = comparisonPath(entry.path).length
    const rank = PRIORITY_RANK[entry.priority] ?? PRIORITY_RANK[DEFAULT_PRIORITY]
    if (length > matchLength || (length === matchLength && rank < matchRank)) {
      match = entry
      matchLength = length
      matchRank = rank
    }
  }
  return match
}

/**
 * Read the global allowlist through a caller-owned Map keyed by path. mtime/size
 * are the invalidation key; parser/read/stat failures all mean an empty list.
 */
export function readAllowlistFile(filePath, cache = new Map(), homeDir = os.homedir()) {
  const store = cache instanceof Map ? cache : new Map()
  const emptyValue = () => ({ global: normalizeGlobalSettings(null), workspaces: [] })
  let stat
  try {
    stat = fs.statSync(filePath)
  } catch {
    store.delete(filePath)
    return emptyValue()
  }
  if (!stat.isFile()) {
    store.delete(filePath)
    return emptyValue()
  }

  const previous = store.get(filePath)
  if (
    previous !== undefined &&
    previous.mtimeMs === stat.mtimeMs &&
    previous.size === stat.size
  ) {
    previous.hits += 1
    return previous.value
  }

  let value = emptyValue()
  if (stat.size <= MAX_CONFIG_BYTES) {
    try {
      value = parseAllowlistText(fs.readFileSync(filePath, 'utf8'), homeDir)
    } catch {
      value = emptyValue()
    }
  }
  store.set(filePath, {
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    value,
    reads: (previous?.reads ?? 0) + 1,
    hits: 0,
  })
  return value
}

/** Parse and sanitize one `dsh-ai-feed/v1` document. */
export function parseFeedText(rawText) {
  let feed
  try {
    feed = JSON.parse(String(rawText).replace(/^\uFEFF/, ''))
  } catch {
    return null
  }
  if (!isRecord(feed) || feed.schema !== FEED_SCHEMA || !Array.isArray(feed.items)) return null

  const items = []
  for (const raw of feed.items) {
    if (!isRecord(raw)) continue
    const title = cleanField(raw.title)
    const detail = cleanField(raw.detail)
    const suggestedAction = cleanField(raw.suggested_action)
    if (title === '' && detail === '' && suggestedAction === '') continue
    const rawSeverity = typeof raw.severity === 'string' ? raw.severity.toLowerCase() : ''
    items.push({
      id: typeof raw.id === 'string' ? raw.id : '',
      severity: SEVERITIES.has(rawSeverity) ? rawSeverity : '',
      title,
      detail,
      suggestedAction,
    })
  }
  return { items }
}

/**
 * Read one feed file and classify it. The returned object is either
 * `{ kind: 'structured', items }` for a `dsh-ai-feed/v1` document or
 * `{ kind: 'text', text }` for any other readable text file. The `mode`
 * option forces 'structured' or 'text'; 'auto' detects by parsing. Empty or
 * unreadable files yield null (skipped without affecting other feeds).
 * Caching is keyed by the caller-owned Map and by mtime/size signature.
 */
export function readFeedFile(filePath, cache = new Map(), options = {}) {
  const store = cache instanceof Map ? cache : new Map()
  const maxFeedBytes = typeof options.maxFeedBytes === 'number' && Number.isFinite(options.maxFeedBytes)
    ? Math.max(0, options.maxFeedBytes)
    : DEFAULT_MAX_FEED_BYTES
  const maxTextChars = typeof options.maxTextChars === 'number' && Number.isFinite(options.maxTextChars)
    ? Math.max(0, Math.floor(options.maxTextChars))
    : DEFAULT_MAX_TEXT_CHARS
  const mode = FEED_MODES.has(options.mode) ? options.mode : 'auto'
  // Keep the plain path as cache key for the default auto mode (backward
  // compatible with existing callers inspecting the cache); forced modes use
  // a distinct key so the two readings never collide.
  const cacheKey = mode === 'auto' ? filePath : `${filePath}\u0000${mode}`
  let stat
  try {
    stat = fs.statSync(filePath)
  } catch {
    store.delete(cacheKey)
    return null
  }
  if (!stat.isFile()) {
    store.delete(cacheKey)
    return null
  }

  const previous = store.get(cacheKey)
  if (
    previous !== undefined &&
    previous.mtimeMs === stat.mtimeMs &&
    previous.size === stat.size
  ) {
    previous.hits += 1
    return previous.value
  }

  let value = null
  if (stat.size <= maxFeedBytes) {
    try {
      const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
      const parsed = mode === 'structured' || mode === 'auto' ? parseFeedText(raw) : null
      if (parsed !== null && mode !== 'text') {
        value = { kind: 'structured', items: parsed.items }
      } else if (mode !== 'structured') {
        const cleaned = redactSecrets(raw).trim()
        if (cleaned !== '') {
          value = { kind: 'text', text: clipText(cleaned, maxTextChars) }
        }
      }
    } catch {
      value = null
    }
  }
  store.set(cacheKey, {
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    value,
    reads: (previous?.reads ?? 0) + 1,
    hits: 0,
  })
  return value
}

/** Clip a plain-text reminder to a per-file character ceiling. */
export function clipText(text, maxChars) {
  if (typeof text !== 'string' || text.length <= maxChars) return text
  const suffix = TRUNCATED_MARK
  if (maxChars <= suffix.length) return suffix.slice(0, Math.max(0, maxChars))
  let end = maxChars - suffix.length
  const last = text.charCodeAt(end - 1)
  if (last >= 0xD800 && last <= 0xDBFF) end -= 1
  return `${text.slice(0, end)}${suffix}`
}

function formatItem(item) {
  const severity = item.severity === 'error'
    ? '[错误] '
    : item.severity === 'warning'
      ? '[警告] '
      : item.severity === 'info'
        ? '[提示] '
        : ''
  const lines = [`${severity}${item.title || '未命名事项'}`]
  if (item.detail !== '') lines.push(`   详情：${item.detail}`)
  if (item.suggestedAction !== '') lines.push(`   建议：${item.suggestedAction}`)
  return lines.join('\n')
}

function hardClip(text, maxChars) {
  if (text.length <= maxChars) return text
  const suffix = '…（已截断）'
  if (maxChars <= suffix.length) return suffix.slice(0, Math.max(0, maxChars))
  let end = maxChars - suffix.length
  const last = text.charCodeAt(end - 1)
  // Do not leave half of a surrogate pair at the end.
  if (last >= 0xD800 && last <= 0xDBFF) end -= 1
  return `${text.slice(0, end)}${suffix}`
}

/** Units are numbered at render time, so dropping feed items keeps 1..n. */
function renderReminder(total, heading, units) {
  const parts = [`【工作区提醒】有 ${total} 件需要处理：`]
  const lines = []
  if (heading !== '') lines.push(heading)
  for (let index = 0; index < units.length; index += 1) {
    lines.push(`${index + 1}. ${units[index]}`)
  }
  parts.push(lines.join('\n'))
  let text = parts.join('\n\n')
  const shown = units.length
  text += shown < total
    ? `\n\n…另有 ${total - shown} 条未显示（提醒内容已截断）。`
    : `\n\n${CLOSING_LINE}`
  return text
}

/**
 * Build the complete reminder for one allowlisted workspace.
 *
 * `dsh-ai-feed/v1` files keep the itemized rendering; every other readable
 * text file is injected as one whole, redacted and clipped block under its own
 * small heading. All feeds are combined into one `【工作区提醒】` snapshot.
 * A workspace's optional prompt file is read the same way and appended as one
 * more block, so the reminder carries both the pending items and that
 * workspace's own instructions. A missing/empty prompt file is skipped and
 * reported through `onSkip` (the plugin logs it), never treated as an error.
 * Nothing to show means the empty string, so the prompt registry withdraws the
 * snapshot instead of showing a "0 items" notice.
 */
export function buildReminderText(workspace, options = {}, cache = new Map()) {
  if (!isRecord(workspace) || workspace.enabled !== true || !Array.isArray(workspace.feeds)) return ''
  const opts = normalizeOptions(options)
  const feedUnits = []
  const promptUnits = []
  const notifySkip = typeof options.onSkip === 'function' ? options.onSkip : () => {}
  const workspaceTitle = cleanField(typeof workspace.title === 'string' ? workspace.title : '')
  let hasStructured = false
  const basePath = isRecord(workspace) && typeof workspace.path === 'string' && workspace.path !== ''
    ? workspace.path
    : process.cwd()

  const appendText = (target, rawText, headingTitle, fallbackName) => {
    const safeTitle = cleanField(headingTitle) || fallbackName
    target.push(`〔${safeTitle}〕\n${rawText}`)
  }

  for (const feed of workspace.feeds) {
    const entry = normalizeFeedEntry(feed)
    if (entry === null) {
      notifySkip('提示文件配置无效（需要路径字符串或含 path 的对象）')
      continue
    }
    // Resolve relative entries against the workspace root, if one was given;
    // absolute paths and `~` expansion work regardless of the base.
    const resolved = resolveFeedPath(basePath, entry.path)
    if (resolved === null) {
      notifySkip(`提示文件路径无效：${entry.path}`)
      continue
    }
    const parsed = readFeedFile(resolved, cache, { ...opts, mode: entry.mode })
    if (parsed === null) {
      notifySkip(`提示文件为空或不可读，已跳过：${resolved}`)
      continue
    }
    if (parsed.kind === 'structured') {
      if (parsed.items.length === 0) {
        notifySkip(`提示文件没有可显示条目：${resolved}`)
        continue
      }
      hasStructured = true
      for (const item of parsed.items) {
        feedUnits.push(formatItem(item))
      }
    } else {
      const headingTitle = entry.title || workspaceTitle || path.basename(resolved)
      appendText(feedUnits, parsed.text, headingTitle, path.basename(resolved))
    }
  }

  // Per-workspace prompt file: appended after the feed items so the model sees
  // this workspace's own instructions right next to its pending items.
  const promptEntry = normalizePromptEntry(workspace.prompt)
  if (promptEntry !== null) {
    const resolved = resolveFeedPath(basePath, promptEntry.path)
    if (resolved === null) {
      notifySkip(`工作区提示文件路径无效：${promptEntry.path}`)
    } else {
      const parsed = readFeedFile(resolved, cache, { ...opts, mode: promptEntry.mode })
      if (parsed === null) {
        notifySkip(`工作区提示文件为空或不可读，已跳过：${resolved}`)
      } else if (parsed.kind === 'structured') {
        if (parsed.items.length === 0) {
          notifySkip(`工作区提示文件没有可显示条目：${resolved}`)
        } else {
          hasStructured = true
          for (const item of parsed.items) {
            promptUnits.push(formatItem(item))
          }
        }
      } else {
        const headingTitle = promptEntry.title || workspaceTitle || path.basename(resolved)
        appendText(promptUnits, parsed.text, headingTitle, path.basename(resolved))
      }
    }
  }

  const total = feedUnits.length + promptUnits.length
  if (total === 0) return ''

  const heading = hasStructured && workspaceTitle !== '' ? `〔${workspaceTitle}〕` : ''
  // Keep the workspace's own prompt blocks even when the feed is long: feed
  // items are dropped first, so the instructions always reach the model.
  const feedCeiling = Math.min(feedUnits.length, Math.max(0, opts.maxItems - promptUnits.length))
  for (let feedShown = feedCeiling; feedShown >= 0; feedShown -= 1) {
    const candidate = renderReminder(total, heading, [...feedUnits.slice(0, feedShown), ...promptUnits])
    if (candidate.length <= opts.maxChars) return candidate
  }
  for (let promptShown = promptUnits.length - 1; promptShown >= 1; promptShown -= 1) {
    const candidate = renderReminder(total, heading, promptUnits.slice(0, promptShown))
    if (candidate.length <= opts.maxChars) return candidate
  }
  const headerOnly = renderReminder(total, heading, [])
  return headerOnly.length <= opts.maxChars ? headerOnly : hardClip(headerOnly, opts.maxChars)
}
