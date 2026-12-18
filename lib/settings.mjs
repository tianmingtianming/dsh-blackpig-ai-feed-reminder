/**
 * Read/validate/atomic-save helpers for the settings page.
 *
 * The reminder runtime and this editor both use the same global allowlist
 * file. Validation here is intentionally stricter than runtime tolerance:
 * the UI reports missing paths or bad JSON before it writes the file.
 */

import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import {
  DEFAULT_FEED_PATH,
  DEFAULT_MAX_FEED_BYTES,
  DEFAULT_MAX_TEXT_CHARS,
  DEFAULT_POLL_INTERVAL,
  DEFAULT_TITLE,
  FEED_METHODS,
  FEED_SCHEMA,
  SESSION_SCOPE_ALL,
  SESSION_SCOPE_SELECTED,
  clipText,
  normalizeFeedEntry,
  normalizePriority,
  normalizePromptEntry,
  normalizeSessionScope,
  parseFeedText,
  redactSecrets,
  resolveFeedPath,
} from './reminder.mjs'

const MAX_CONFIG_BYTES = 256 * 1024

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Convert one raw feed entry into the editor's object form. */
export function toEditorFeed(rawFeed) {
  const entry = normalizeFeedEntry(rawFeed)
  if (entry === null) return { path: '', title: '', mode: 'auto' }
  return { path: entry.path, title: entry.title, mode: entry.mode }
}

/** Convert one raw workspace prompt entry into the editor's object form. */
export function toEditorPrompt(rawPrompt) {
  const entry = normalizePromptEntry(rawPrompt)
  if (entry === null) return { path: '', title: '', mode: 'auto' }
  return { path: entry.path, title: entry.title, mode: entry.mode }
}

function toEditorWorkspace(rawEntry) {
  const isStringShorthand = typeof rawEntry === 'string'
  const source = isStringShorthand ? { path: rawEntry } : isRecord(rawEntry) ? rawEntry : {}
  const rawFeeds = isStringShorthand || source.feeds === undefined
    ? [DEFAULT_FEED_PATH]
    : Array.isArray(source.feeds)
      ? source.feeds
      : []
  const title = typeof source.title === 'string' && source.title.trim() !== ''
    ? source.title.trim()
    : DEFAULT_TITLE
  const name = typeof source.name === 'string' && source.name.trim() !== ''
    ? source.name.trim()
    : title
  const sessionSelection = normalizeSessionScope(source.sessionScope, source.sessionIds)
  return {
    name,
    path: typeof source.path === 'string' ? source.path.trim() : '',
    enabled: source.enabled !== false,
    inject: source.inject !== false,
    title,
    priority: normalizePriority(source.priority),
    feeds: rawFeeds.map(toEditorFeed).filter((feed) => feed.path !== ''),
    prompt: toEditorPrompt(source.prompt ?? source.promptFile),
    sessionScope: sessionSelection.sessionScope,
    sessionIds: sessionSelection.sessionIds,
  }
}

const GLOBAL_LIMIT_FIELDS = [
  { key: 'maxChars', label: '提醒总字数上限', min: 200, max: 100_000 },
  { key: 'maxTextChars', label: '纯文本每份最多多少字', min: 200, max: 100_000 },
  { key: 'maxItems', label: '每轮最多说几条', min: 1, max: 200 },
  { key: 'maxFeedBytes', label: '单个文件最多多少字节', min: 1024, max: 16 * 1024 * 1024 },
]

/**
 * Validate the shared settings block. Optional limits are only kept when a
 * whole number in range was given; an out-of-range value is an error so the
 * page can point at the field instead of silently ignoring it.
 */
export function validateGlobalSettings(rawGlobal, errors = []) {
  const sink = Array.isArray(errors) ? errors : []
  const source = isRecord(rawGlobal) ? rawGlobal : {}
  const global = {
    enabled: source.enabled !== false,
    pollInterval: DEFAULT_POLL_INTERVAL,
    feedMethod: 'mtime',
    limits: {},
  }
  const rawMethod = typeof source.feedMethod === 'string' ? source.feedMethod.trim().toLowerCase() : ''
  if (rawMethod !== '') {
    if (FEED_METHODS.includes(rawMethod)) global.feedMethod = rawMethod
    else sink.push(`检查方式只能是 mtime / poll / both，收到：${rawMethod}`)
  }
  if (source.pollInterval !== undefined && source.pollInterval !== null && source.pollInterval !== '') {
    const value = Number(source.pollInterval)
    if (!Number.isInteger(value) || value < 1 || value > 86_400) {
      sink.push(`检查间隔请填 1 到 86400 之间的整数（秒），收到：${source.pollInterval}`)
    } else {
      global.pollInterval = value
    }
  }
  for (const { key, label, min, max } of GLOBAL_LIMIT_FIELDS) {
    const raw = source[key]
    if (raw === undefined || raw === null || raw === '') continue
    const value = Number(raw)
    if (!Number.isInteger(value) || value < min || value > max) {
      sink.push(`${label}请填 ${min} 到 ${max} 之间的整数，收到：${raw}`)
      continue
    }
    global.limits[key] = value
  }
  return global
}

/** Flat, hand-editable form of the validated global block. */
function serializeGlobalSettings(global) {
  const out = {
    enabled: global.enabled !== false,
    pollInterval: global.pollInterval,
    feedMethod: global.feedMethod,
  }
  for (const { key } of GLOBAL_LIMIT_FIELDS) {
    if (typeof global.limits?.[key] === 'number') out[key] = global.limits[key]
  }
  return out
}

/**
 * Inspect one arbitrary feed path without modifying it. Any readable text
 * file is valid; a `dsh-ai-feed/v1` document is reported as structured. The
 * forced `mode` can override detection. Returns a short preview snippet for
 * plain text and an item count / first title for structured documents.
 */
export function inspectFeedFile(filePath, options = {}) {
  const maxFeedBytes = typeof options.maxFeedBytes === 'number' && Number.isFinite(options.maxFeedBytes)
    ? Math.max(0, Math.floor(options.maxFeedBytes))
    : DEFAULT_MAX_FEED_BYTES
  const maxTextChars = typeof options.maxTextChars === 'number' && Number.isFinite(options.maxTextChars)
    ? Math.max(0, Math.floor(options.maxTextChars))
    : DEFAULT_MAX_TEXT_CHARS
  const mode = ['auto', 'structured', 'text'].includes(options.mode) ? options.mode : 'auto'
  let stat
  try {
    stat = fs.statSync(filePath)
  } catch (error) {
    return { ok: false, error: `文件不存在或不可读：${errorText(error)}` }
  }
  if (!stat.isFile()) return { ok: false, error: '不是普通文件' }
  if (stat.size > maxFeedBytes) return { ok: false, error: `文件超过 ${maxFeedBytes} 字节上限` }
  let rawText
  try {
    rawText = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
  } catch (error) {
    return { ok: false, error: `读取失败：${errorText(error)}` }
  }
  if (rawText.trim() === '') return { ok: false, error: '文件为空' }

  const parsed = mode === 'text' ? null : parseFeedText(rawText)
  if (parsed !== null && mode !== 'text') {
    const first = parsed.items[0]
    return {
      ok: true,
      format: 'structured',
      count: parsed.items.length,
      title: first?.title || '',
      severity: first?.severity || '',
      preview: clipText(parsed.items.map((i) => i.title || i.detail).join('；'), 160),
    }
  }
  if (mode === 'structured') {
    return { ok: false, error: `强制结构化模式，但文件不是 ${FEED_SCHEMA}` }
  }
  const preview = clipText(redactSecrets(rawText).replace(/\s+/g, ' ').trim(), 160)
  return {
    ok: true,
    format: 'text',
    count: 1,
    title: '',
    preview,
  }
}

/**
 * Validate a form-shaped workspace list, resolve all feed paths and build
 * previews. Empty `workspaces` is a valid allowlist. Structural/parse/path
 * errors block saving; warnings do not. Each workspace also carries an optional
 * prompt file, a name, a priority and an inject switch; the shared `global`
 * block is validated here too so both halves report errors together.
 */
export function validateWorkspaceSettings(workspaces, options = {}) {
  const homeDir = options.homeDir || os.homedir()
  const errors = []
  const warnings = []
  const previews = {}
  const normalized = []
  const globalBlock = validateGlobalSettings(options.global, errors)
  if (!Array.isArray(workspaces)) {
    errors.push('workspaces 必须是数组')
    return { ok: false, errors, warnings, previews, normalized, global: serializeGlobalSettings(globalBlock) }
  }

  for (let i = 0; i < workspaces.length; i += 1) {
    const rawEntry = workspaces[i]
    const isStringShorthand = typeof rawEntry === 'string'
    const source = isStringShorthand ? { path: rawEntry } : isRecord(rawEntry) ? rawEntry : null
    const rowNumber = i + 1
    if (source === null) {
      errors.push(`第 ${rowNumber} 个工作区：内容必须是对象或路径字符串`)
      continue
    }
    const pathValue = typeof source.path === 'string' ? source.path.trim() : ''
    const enabled = source.enabled !== false
    const inject = source.inject !== false
    const title = typeof source.title === 'string' && source.title.trim() !== ''
      ? source.title.trim()
      : DEFAULT_TITLE
    const nameValue = typeof source.name === 'string' ? source.name.trim() : ''
    const name = nameValue === '' ? title : nameValue
    if (nameValue === '') {
      warnings.push(`第 ${rowNumber} 个工作区没有填名称，已用「${title}」代替。`)
    }
    const priority = normalizePriority(source.priority)
    const sessionSelection = normalizeSessionScope(source.sessionScope, source.sessionIds)
    if (sessionSelection.sessionScope === SESSION_SCOPE_SELECTED && sessionSelection.sessionIds.length === 0) {
      warnings.push(`第 ${rowNumber} 个工作区选了「仅指定会话」，但没有选择任何会话：不会给任何会话发提醒。`)
    }
    const promptEntry = normalizePromptEntry(source.prompt ?? source.promptFile)
    if (pathValue === '') {
      errors.push(`第 ${rowNumber} 个工作区：工作区路径不能为空`)
    } else if (!path.isAbsolute(pathValue)) {
      errors.push(`第 ${rowNumber} 个工作区：工作区路径必须是绝对路径`)
    } else if (enabled) {
      try {
        if (!fs.statSync(path.resolve(pathValue)).isDirectory()) {
          errors.push(`第 ${rowNumber} 个工作区：路径不是目录：${pathValue}`)
        }
      } catch {
        errors.push(`第 ${rowNumber} 个工作区：路径不存在：${pathValue}`)
      }
    }

    const rawFeeds = isStringShorthand || source.feeds === undefined
      ? [DEFAULT_FEED_PATH]
      : source.feeds
    if (!Array.isArray(rawFeeds)) {
      errors.push(`第 ${rowNumber} 个工作区：feeds 必须是数组`)
      normalized.push({
        name,
        path: pathValue,
        enabled,
        inject,
        priority,
        title,
        feeds: [],
        prompt: null,
        sessionScope: sessionSelection.sessionScope,
        sessionIds: sessionSelection.sessionIds,
      })
      continue
    }
    if (enabled && rawFeeds.length === 0 && promptEntry === null) {
      warnings.push(`第 ${rowNumber} 个工作区已启用，但没有提示文件，不会产生提醒。`)
    }
    const feeds = []
    for (let j = 0; j < rawFeeds.length; j += 1) {
      const rawFeed = rawFeeds[j]
      const key = `${i}:${j}`
      const entry = normalizeFeedEntry(rawFeed)
      if (entry === null || entry.path.trim() === '') {
        errors.push(`第 ${rowNumber} 个工作区第 ${j + 1} 条提示文件：路径不能为空`)
        continue
      }
      const requested = entry.path.trim()
      const resolved = resolveFeedPath(pathValue === '' ? homeDir : pathValue, requested, homeDir)
      if (resolved === null) {
        errors.push(`第 ${rowNumber} 个工作区第 ${j + 1} 条提示文件：路径无效`)
        continue
      }
      // Preserve object form when title/mode were supplied; otherwise keep the
      // legacy string form for backward compatibility.
      feeds.push(entry.title !== '' || entry.mode !== 'auto'
        ? { path: requested, title: entry.title, mode: entry.mode }
        : requested)
      if (!enabled) {
        previews[key] = { ok: false, skipped: true, message: '工作区未启用，未检查提示文件' }
        continue
      }
      const preview = inspectFeedFile(resolved, {
        maxFeedBytes: options.maxFeedBytes,
        maxTextChars: options.maxTextChars,
        mode: entry.mode,
      })
      previews[key] = {
        ...preview,
        resolvedPath: resolved,
        mode: entry.mode,
      }
      if (!preview.ok) {
        errors.push(`第 ${rowNumber} 个工作区第 ${j + 1} 条提示文件（${resolved}）：${preview.error}`)
      }
    }

    // Per-workspace prompt file (optional). Same rules as a feed path; a
    // missing file blocks saving here so the page can show it, while the
    // runtime treats a missing/empty prompt file as a logged skip.
    let prompt = null
    if (promptEntry !== null) {
      const requested = promptEntry.path.trim()
      const resolved = resolveFeedPath(pathValue === '' ? homeDir : pathValue, requested, homeDir)
      if (resolved === null) {
        errors.push(`第 ${rowNumber} 个工作区提示文件：路径无效`)
      } else {
        prompt = promptEntry.title !== '' || promptEntry.mode !== 'auto'
          ? { path: requested, title: promptEntry.title, mode: promptEntry.mode }
          : requested
        const key = `${i}:prompt`
        if (!enabled) {
          previews[key] = { ok: false, skipped: true, message: '工作区未启用，未检查提示文件' }
        } else {
          const preview = inspectFeedFile(resolved, {
            maxFeedBytes: options.maxFeedBytes,
            maxTextChars: options.maxTextChars,
            mode: promptEntry.mode,
          })
          previews[key] = { ...preview, resolvedPath: resolved, mode: promptEntry.mode, prompt: true }
          if (!preview.ok) {
            errors.push(`第 ${rowNumber} 个工作区提示文件（${resolved}）：${preview.error}`)
          }
        }
      }
    }
    normalized.push({
      name,
      path: pathValue,
      enabled,
      inject,
      priority,
      title,
      feeds,
      prompt,
      sessionScope: sessionSelection.sessionScope,
      sessionIds: sessionSelection.sessionIds,
    })
  }
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    previews,
    normalized,
    global: serializeGlobalSettings(globalBlock),
  }
}

/**
 * Atomic-ish same-directory replace: write a unique sibling temp file, fsync
 * it, then rename over the destination. A failed validation never writes.
 */
export function atomicWriteText(filePath, text) {
  const directory = path.dirname(filePath)
  fs.mkdirSync(directory, { recursive: true })
  const temporary = path.join(
    directory,
    `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  )
  let fd
  try {
    fd = fs.openSync(temporary, 'wx', 0o600)
    fs.writeFileSync(fd, text, 'utf8')
    try {
      fs.fsyncSync(fd)
    } catch {
      // fsync can be unsupported on some filesystems; rename still follows.
    }
    fs.closeSync(fd)
    fd = undefined
    fs.renameSync(temporary, filePath)
  } catch (error) {
    if (fd !== undefined) {
      try { fs.closeSync(fd) } catch { /* ignore */ }
    }
    try { if (fs.existsSync(temporary)) fs.unlinkSync(temporary) } catch { /* ignore */ }
    throw error
  }
}

/** Load the current allowlist for the editor, including safe error state. */
export function loadSettingsState(filePath, options = {}) {
  const homeDir = options.homeDir || os.homedir()
  const base = {
    filePath,
    exists: false,
    error: null,
    errors: [],
    warnings: [],
    global: serializeGlobalSettings(validateGlobalSettings(null, [])),
    workspaces: [],
    previews: {},
  }
  let stat
  try {
    stat = fs.statSync(filePath)
  } catch {
    return base
  }
  base.exists = true
  if (!stat.isFile()) {
    base.error = '名单路径不是普通文件'
    base.errors = [base.error]
    return base
  }
  if (stat.size > MAX_CONFIG_BYTES) {
    base.error = `名单文件超过 ${MAX_CONFIG_BYTES} 字节上限`
    base.errors = [base.error]
    return base
  }
  let raw
  try {
    raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
  } catch (error) {
    base.error = `读取名单失败：${errorText(error)}`
    base.errors = [base.error]
    return base
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    base.error = '名单不是合法 JSON；请修正文件或保存一个替换它的新配置'
    base.errors = [base.error]
    return base
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.workspaces)) {
    // A legacy single-workspace file (`{ "path": "...", ... }`) is still
    // readable as a one-entry list, matching the runtime parser.
    const legacyPath = isRecord(parsed) && typeof parsed.path === 'string' ? parsed.path.trim() : ''
    if (!(parsed.workspaces === undefined && legacyPath !== '' && path.isAbsolute(legacyPath))) {
      base.error = '名单缺少 workspaces 数组'
      base.errors = [base.error]
      return base
    }
    parsed = { ...parsed, workspaces: [parsed] }
  }
  const workspaces = parsed.workspaces.map((entry) => toEditorWorkspace(entry))
  const validation = validateWorkspaceSettings(workspaces, {
    homeDir,
    maxFeedBytes: options.maxFeedBytes,
    maxTextChars: options.maxTextChars,
    global: parsed.global,
  })
  return {
    ...base,
    global: validation.global,
    workspaces,
    previews: validation.previews,
    errors: validation.errors,
    warnings: validation.warnings,
  }
}

/**
 * Validate and atomically save the form list. Returns the refreshed editor
 * state on success; on validation failure the old file is left untouched.
 */
export function saveWorkspaceSettings(filePath, workspaces, options = {}) {
  const validation = validateWorkspaceSettings(workspaces, options)
  if (!validation.ok) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      previews: validation.previews,
    }
  }
  const normalized = validation.normalized.map((workspace) => ({
    name: workspace.name || workspace.title || DEFAULT_TITLE,
    path: path.resolve(workspace.path),
    enabled: workspace.enabled !== false,
    inject: workspace.inject !== false,
    priority: workspace.priority || 'normal',
    title: workspace.title || DEFAULT_TITLE,
    feeds: workspace.feeds,
    ...(workspace.prompt === null || workspace.prompt === undefined ? {} : { prompt: workspace.prompt }),
    sessionScope: workspace.sessionScope === SESSION_SCOPE_ALL ? SESSION_SCOPE_ALL : SESSION_SCOPE_SELECTED,
    sessionIds: workspace.sessionScope === SESSION_SCOPE_ALL ? [] : (Array.isArray(workspace.sessionIds) ? workspace.sessionIds : []),
  }))
  try {
    atomicWriteText(filePath, `${JSON.stringify({ global: validation.global, workspaces: normalized }, null, 2)}\n`)
  } catch (error) {
    return {
      ok: false,
      errors: [`保存失败：${errorText(error)}`],
      warnings: validation.warnings,
      previews: validation.previews,
    }
  }
  return { ok: true, ...loadSettingsState(filePath, options) }
}
