/**
 * Pure helpers for the workspace AI-feed reminder.
 *
 * Nothing here starts a timer, touches the network, writes a file, or calls
 * an agent method. The plugin reads one global workspace allowlist and the
 * files named by an allowlisted workspace, then turns their current contents
 * into plain context text.
 *
 * Config model (canonical):
 *   global:     { enabled, maxItems, maxChars, maxTextChars, maxFeedBytes }
 *   workspace:  { name, path, files, enabled, sessionScope, sessionIds }
 *   file:       a path string; relative paths resolve from the workspace root
 *
 * Unknown keys are ignored without error and have no effect.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const FEED_SCHEMA = 'dsh-ai-feed/v1'
export const DEFAULT_ALLOWLIST_FILE_NAME = 'ai-feed-reminder.json'
export const ALLOWLIST_ENV = 'DSH_AI_FEED_REMINDER_CONFIG'
export const DEFAULT_NAME = '工作区监督台'
export const SESSION_SCOPE_ALL = 'all'
export const SESSION_SCOPE_SELECTED = 'selected'
export const DEFAULT_MAX_CHARS = 6000
/** Per-file ceiling for plain-text reminders. */
export const DEFAULT_MAX_TEXT_CHARS = 4000
export const DEFAULT_MAX_ITEMS = 30
export const DEFAULT_MAX_FEED_BYTES = 1024 * 1024
export const DEFAULT_ORDER = 1000
export const CONTEXT_NAME = 'dsh-ai-feed-reminder:workspace-feed'
export const REDACTED = '[已隐去敏感信息]'
export const TRUNCATED_MARK = '…已截断'

const SEVERITIES = new Set(['error', 'warning', 'info'])
/** Numeric ceilings that may also be set in the allowlist file. */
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

/**
 * Resolve plugin-level config. Only the non-limit keys are recognized:
 * `allowlistFile` (through resolveAllowlistPath) and `order`. The four numeric
 * limits live only in the allowlist file's `global` block (with built-in
 * defaults); any plugin-config `max*` keys are ignored.
 */
export function normalizeOptions(config = {}, env = process.env) {
  const raw = isRecord(config) ? config : {}
  return {
    allowlistPath: resolveAllowlistPath(raw, env),
    order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? raw.order : DEFAULT_ORDER,
  }
}

/**
 * Normalize the four reminder ceilings. Missing or non-numeric values fall
 * back to the built-in defaults; numeric values are clamped to their range.
 * This is used for the allowlist `global` block and for the render-time
 * options passed to buildReminderText (which come from `global`).
 */
export function normalizeLimits(rawLimits = {}) {
  const source = isRecord(rawLimits) ? rawLimits : {}
  const limits = {
    maxItems: DEFAULT_MAX_ITEMS,
    maxChars: DEFAULT_MAX_CHARS,
    maxTextChars: DEFAULT_MAX_TEXT_CHARS,
    maxFeedBytes: DEFAULT_MAX_FEED_BYTES,
  }
  for (const { key, min, max } of GLOBAL_LIMITS) {
    if (typeof source[key] === 'number' && Number.isFinite(source[key])) {
      limits[key] = positiveInt(source[key], min, min, max)
    }
  }
  return limits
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

/** Extract one file path from a canonical file entry (a string). */
export function fileEntryPath(rawEntry) {
  if (typeof rawEntry === 'string') return rawEntry.trim()
  return ''
}

/** Normalize a canonical `files` array into an ordered list of path strings. */
export function normalizeFileList(rawFiles) {
  if (!Array.isArray(rawFiles)) return []
  const files = []
  for (const rawFile of rawFiles) {
    const filePath = fileEntryPath(rawFile)
    if (filePath !== '') files.push(filePath)
  }
  return files
}

/**
 * Normalize the per-workspace session selection. Missing scope and missing
 * sessionIds means "all sessions". Any explicit but unknown scope, or any
 * sessionIds field without a valid "all" scope, fails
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
 * switch; each limit falls back to its built-in default and any explicit
 * numeric value is clamped to the allowed range. Unknown keys are ignored.
 */
export function normalizeGlobalSettings(rawGlobal) {
  const source = isRecord(rawGlobal) ? rawGlobal : {}
  const limits = normalizeLimits(source)
  return {
    enabled: source.enabled !== false,
    limits,
  }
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
 * Parse and normalize the canonical allowlist. Malformed input, a missing or
 * non-array `workspaces`, non-object entries, empty entries, and relative
 * workspace paths are safe: they simply produce no enabled workspace. No
 * `.dsh/` file in a workspace is consulted here — only this global list grants
 * activation. Unknown keys on the object or on a workspace are ignored.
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
  if (!Array.isArray(parsed.workspaces)) return { global: globalSettings, workspaces: [] }

  const workspaces = []
  for (const rawEntry of parsed.workspaces) {
    // Only object workspace entries are accepted; a bare path string is not.
    const source = isRecord(rawEntry) ? rawEntry : null
    if (source === null) continue
    const rawPath = typeof source.path === 'string' ? source.path.trim() : ''
    if (rawPath === '' || !path.isAbsolute(rawPath)) continue
    const workspacePath = path.resolve(rawPath)
    const rawName = typeof source.name === 'string' ? source.name.trim() : ''
    const name = rawName !== '' ? rawName : DEFAULT_NAME
    const enabled = source.enabled !== false

    // Canonical `files` is an array of path strings; anything else yields no
    // files, so an unknown/old key has no effect on the reminder.
    const files = []
    for (const rawFile of normalizeFileList(source.files)) {
      const resolved = resolveFeedPath(workspacePath, rawFile, homeDir)
      if (resolved !== null) files.push(resolved)
    }

    const sessionSelection = normalizeSessionScope(source.sessionScope, source.sessionIds)
    workspaces.push({
      name,
      path: workspacePath,
      files,
      enabled,
      sessionScope: sessionSelection.sessionScope,
      sessionIds: sessionSelection.sessionIds,
    })
  }
  return { global: globalSettings, workspaces }
}

/**
 * Pick the longest matching allowed workspace. A more-specific disabled entry
 * is an explicit carve-out and does not fall back to a broader parent entry.
 * On a length tie (same directory named by multiple entries) the LATER entry
 * in the `workspaces` array wins.
 */
export function findAllowlistEntry(workspaces, cwd) {
  if (!Array.isArray(workspaces) || typeof cwd !== 'string' || cwd.trim() === '') return null
  let match = null
  let matchLength = -1
  for (const entry of workspaces) {
    if (!isRecord(entry) || typeof entry.path !== 'string' || !Array.isArray(entry.files)) continue
    if (!isPathWithin(entry.path, cwd, true)) continue
    const length = comparisonPath(entry.path).length
    // Use >= so a later entry wins an equal-length tie; a longer prefix still
    // beats a shorter one regardless of array order.
    if (length >= matchLength) {
      match = entry
      matchLength = length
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
 * Read one reminder file and classify it. The returned object is either
 * `{ kind: 'structured', items }` for a `dsh-ai-feed/v1` document or
 * `{ kind: 'text', text }` for any other readable text file. Detection is
 * always automatic by content with no forcing.
 * Empty, oversized, or unreadable files yield null (skipped without affecting
 * other files). Caching is keyed by the caller-owned Map and mtime/size.
 */
export function readFeedFile(filePath, cache = new Map(), options = {}) {
  const store = cache instanceof Map ? cache : new Map()
  const maxFeedBytes = typeof options.maxFeedBytes === 'number' && Number.isFinite(options.maxFeedBytes)
    ? Math.max(0, options.maxFeedBytes)
    : DEFAULT_MAX_FEED_BYTES
  const maxTextChars = typeof options.maxTextChars === 'number' && Number.isFinite(options.maxTextChars)
    ? Math.max(0, Math.floor(options.maxTextChars))
    : DEFAULT_MAX_TEXT_CHARS
  const cacheKey = filePath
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
      const parsed = parseFeedText(raw)
      if (parsed !== null) {
        value = { kind: 'structured', items: parsed.items }
      } else {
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

/** Units are numbered at render time, so dropping tail units keeps 1..n. */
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
 * Files are processed in `workspace.files` order and their results share ONE
 * ordered unit queue: a `dsh-ai-feed/v1` file appends one unit per item and a
 * plain-text file appends one `〔<workspace name>〕` block, redacted and clipped
 * per file. Structured and plain-text units keep that order; the top-level
 * `〔<name>〕` heading is added once when any structured item is present.
 *
 * Truncation is the intuitive queue rule: units are shown from the start and
 * only the tail is dropped, so earlier files/items are always preserved.
 * Missing/empty/oversized files are skipped and reported through `onSkip` (the
 * plugin logs it), never treated as an error. Nothing to show means the empty
 * string, so the registry withdraws the snapshot instead of showing a "0
 * items" notice.
 */
export function buildReminderText(workspace, options = {}, cache = new Map()) {
  if (!isRecord(workspace) || workspace.enabled !== true || !Array.isArray(workspace.files)) return ''
  const opts = normalizeLimits(options)
  const units = []
  const notifySkip = typeof options.onSkip === 'function' ? options.onSkip : () => {}
  const rawName = cleanField(typeof workspace.name === 'string' ? workspace.name : '')
  const workspaceName = rawName !== '' ? rawName : DEFAULT_NAME
  let hasStructured = false
  const basePath = isRecord(workspace) && typeof workspace.path === 'string' && workspace.path !== ''
    ? workspace.path
    : process.cwd()

  for (const rawFile of workspace.files) {
    const requested = fileEntryPath(rawFile)
    if (requested === '') {
      notifySkip('提醒文件配置无效（需要路径字符串）')
      continue
    }
    // Resolve relative entries against the workspace root, if one was given;
    // absolute paths and `~` expansion work regardless of the base.
    const resolved = resolveFeedPath(basePath, requested)
    if (resolved === null) {
      notifySkip(`提醒文件路径无效：${requested}`)
      continue
    }
    const parsed = readFeedFile(resolved, cache, opts)
    if (parsed === null) {
      notifySkip(`提醒文件为空或不可读，已跳过：${resolved}`)
      continue
    }
    if (parsed.kind === 'structured') {
      if (parsed.items.length === 0) {
        notifySkip(`提醒文件没有可显示条目：${resolved}`)
        continue
      }
      hasStructured = true
      for (const item of parsed.items) {
        units.push(formatItem(item))
      }
    } else {
      units.push(`〔${workspaceName}〕\n${parsed.text}`)
    }
  }

  const total = units.length
  if (total === 0) return ''

  const heading = hasStructured ? `〔${workspaceName}〕` : ''
  // Drop only the tail: find the largest prefix (bounded by maxItems) that
  // still fits the total character ceiling.
  const ceiling = Math.min(units.length, opts.maxItems)
  for (let shown = ceiling; shown >= 0; shown -= 1) {
    const candidate = renderReminder(total, heading, units.slice(0, shown))
    if (candidate.length <= opts.maxChars) return candidate
  }
  const headerOnly = renderReminder(total, heading, [])
  return headerOnly.length <= opts.maxChars ? headerOnly : hardClip(headerOnly, opts.maxChars)
}
