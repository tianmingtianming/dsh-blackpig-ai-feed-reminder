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
  DEFAULT_MAX_CHARS,
  DEFAULT_MAX_FEED_BYTES,
  DEFAULT_MAX_ITEMS,
  DEFAULT_MAX_TEXT_CHARS,
  DEFAULT_NAME,
  SESSION_SCOPE_ALL,
  SESSION_SCOPE_SELECTED,
  clipText,
  fileEntryPath,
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

function toEditorWorkspace(rawEntry) {
  const source = isRecord(rawEntry) ? rawEntry : {}
  const rawName = typeof source.name === 'string' ? source.name.trim() : ''
  const name = rawName !== '' ? rawName : DEFAULT_NAME
  const sessionSelection = normalizeSessionScope(source.sessionScope, source.sessionIds)
  return {
    name,
    path: typeof source.path === 'string' ? source.path.trim() : '',
    // Canonical `files` is an array of strings; anything else yields no files.
    files: Array.isArray(source.files)
      ? source.files.filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim())
      : [],
    enabled: source.enabled !== false,
    sessionScope: sessionSelection.sessionScope,
    sessionIds: sessionSelection.sessionIds,
  }
}

const GLOBAL_LIMIT_FIELDS = [
  { key: 'maxItems', label: '每轮最多提醒', unit: '条', min: 1, max: 200, fallback: DEFAULT_MAX_ITEMS },
  { key: 'maxChars', label: '提醒总字数上限', unit: '字', min: 200, max: 100_000, fallback: DEFAULT_MAX_CHARS },
  { key: 'maxTextChars', label: '纯文本每份最多', unit: '字', min: 200, max: 100_000, fallback: DEFAULT_MAX_TEXT_CHARS },
  { key: 'maxFeedBytes', label: '单个文件最大', unit: '字节', min: 1024, max: 16 * 1024 * 1024, fallback: DEFAULT_MAX_FEED_BYTES },
]

/**
 * Validate the shared settings block. The four limits always resolve to an
 * actual value (file value when given, otherwise the built-in default); an
 * out-of-range value is an error so the page can point at the field instead of
 * silently ignoring it. Unknown keys are ignored without error and are never
 * serialized.
 */
export function validateGlobalSettings(rawGlobal, errors = []) {
  const sink = Array.isArray(errors) ? errors : []
  const source = isRecord(rawGlobal) ? rawGlobal : {}
  const global = {
    enabled: source.enabled !== false,
    limits: {
      maxItems: DEFAULT_MAX_ITEMS,
      maxChars: DEFAULT_MAX_CHARS,
      maxTextChars: DEFAULT_MAX_TEXT_CHARS,
      maxFeedBytes: DEFAULT_MAX_FEED_BYTES,
    },
  }
  for (const { key, label, unit, min, max } of GLOBAL_LIMIT_FIELDS) {
    const raw = source[key]
    if (raw === undefined || raw === null || raw === '') continue
    const value = Number(raw)
    if (!Number.isInteger(value) || value < min || value > max) {
      sink.push(`${label}（${unit}）请填 ${min} 到 ${max} 之间的整数，收到：${raw}`)
      continue
    }
    global.limits[key] = value
  }
  return global
}

/**
 * Flat, hand-editable canonical form of the validated global block: `enabled`
 * plus the four actual limit values, in the documented order.
 */
export function serializeGlobalSettings(global) {
  const out = { enabled: global.enabled !== false }
  for (const { key, fallback } of GLOBAL_LIMIT_FIELDS) {
    out[key] = typeof global.limits?.[key] === 'number' ? global.limits[key] : fallback
  }
  return out
}

/**
 * Inspect one arbitrary reminder file without modifying it. Any readable text
 * file is valid; a `dsh-ai-feed/v1` document is reported as structured and
 * everything else as plain text (detection is always automatic). Returns a
 * short preview snippet for plain text and an item count / first title for
 * structured documents. Every preview carries `bytes` (the file size when it
 * could be inspected, otherwise 0).
 */
export function inspectFeedFile(filePath, options = {}) {
  const maxFeedBytes = typeof options.maxFeedBytes === 'number' && Number.isFinite(options.maxFeedBytes)
    ? Math.max(0, Math.floor(options.maxFeedBytes))
    : DEFAULT_MAX_FEED_BYTES
  const maxTextChars = typeof options.maxTextChars === 'number' && Number.isFinite(options.maxTextChars)
    ? Math.max(0, Math.floor(options.maxTextChars))
    : DEFAULT_MAX_TEXT_CHARS
  let stat
  try {
    stat = fs.statSync(filePath)
  } catch (error) {
    return { ok: false, bytes: 0, error: `文件不存在或不可读：${errorText(error)}` }
  }
  if (!stat.isFile()) return { ok: false, bytes: 0, error: '不是普通文件' }
  if (stat.size > maxFeedBytes) return { ok: false, bytes: 0, error: `文件超过 ${maxFeedBytes} 字节上限` }
  let rawText
  try {
    rawText = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')
  } catch (error) {
    return { ok: false, bytes: 0, error: `读取失败：${errorText(error)}` }
  }
  if (rawText.trim() === '') return { ok: false, bytes: 0, error: '文件为空' }

  const parsed = parseFeedText(rawText)
  if (parsed !== null) {
    const first = parsed.items[0]
    return {
      ok: true,
      bytes: stat.size,
      format: 'structured',
      count: parsed.items.length,
      title: first?.title || '',
      severity: first?.severity || '',
      preview: clipText(parsed.items.map((i) => i.title || i.detail).join('；'), 160),
    }
  }
  const preview = clipText(redactSecrets(rawText).replace(/\s+/g, ' ').trim(), 160)
  return {
    ok: true,
    bytes: stat.size,
    format: 'text',
    count: 1,
    title: '',
    preview,
  }
}

/**
 * Validate a form-shaped workspace list, resolve all reminder file paths and
 * build previews. Empty `workspaces` is a valid allowlist. Structural/parse/
 * path errors block saving; warnings do not. Each workspace carries `name`,
 * `path`, `files`, `enabled`, `sessionScope`, and `sessionIds`; the shared
 * `global` block is validated here too so both halves report errors together.
 * Unknown keys are ignored. `files` must be an array; its non-string members
 * are ignored, so an old object entry has no effect.
 */
export function validateWorkspaceSettings(workspaces, options = {}) {
  const homeDir = options.homeDir || os.homedir()
  const errors = []
  const warnings = []
  const previews = {}
  const normalized = []
  const globalBlock = validateGlobalSettings(options.global, errors)
  // Previews use the effective global ceilings unless a direct caller passes
  // an explicit override (the plugin itself no longer has limit config).
  const previewMaxFeedBytes = typeof options.maxFeedBytes === 'number'
    ? options.maxFeedBytes
    : globalBlock.limits.maxFeedBytes
  const previewMaxTextChars = typeof options.maxTextChars === 'number'
    ? options.maxTextChars
    : globalBlock.limits.maxTextChars
  if (!Array.isArray(workspaces)) {
    errors.push('workspaces 必须是数组')
    return { ok: false, errors, warnings, previews, normalized, global: serializeGlobalSettings(globalBlock) }
  }

  for (let i = 0; i < workspaces.length; i += 1) {
    const rawEntry = workspaces[i]
    const source = isRecord(rawEntry) ? rawEntry : null
    const rowNumber = i + 1
    if (source === null) {
      errors.push(`第 ${rowNumber} 个工作区：内容必须是对象`)
      continue
    }
    const pathValue = typeof source.path === 'string' ? source.path.trim() : ''
    const enabled = source.enabled !== false
    const rawName = typeof source.name === 'string' ? source.name.trim() : ''
    const nameValue = rawName
    const name = nameValue === '' ? DEFAULT_NAME : nameValue
    if (nameValue === '') {
      warnings.push(`第 ${rowNumber} 个工作区没有填名称，已用「${DEFAULT_NAME}」代替。`)
    }
    const sessionSelection = normalizeSessionScope(source.sessionScope, source.sessionIds)
    if (sessionSelection.sessionScope === SESSION_SCOPE_SELECTED && sessionSelection.sessionIds.length === 0) {
      warnings.push(`第 ${rowNumber} 个工作区选了「仅指定会话」，但没有选择任何会话：不会给任何会话发提醒。`)
    }
    if (pathValue === '') {
      errors.push(`第 ${rowNumber} 个工作区：根目录不能为空`)
    } else if (!path.isAbsolute(pathValue)) {
      errors.push(`第 ${rowNumber} 个工作区：根目录必须是绝对路径`)
    } else if (enabled) {
      try {
        if (!fs.statSync(path.resolve(pathValue)).isDirectory()) {
          errors.push(`第 ${rowNumber} 个工作区：根目录不是文件夹：${pathValue}`)
        }
      } catch {
        errors.push(`第 ${rowNumber} 个工作区：根目录不存在：${pathValue}`)
      }
    }

    // Canonical `files` is an array of path strings; non-string members are
    // ignored. Any other container type is reported as an error.
    let rawFiles
    if (source.files === undefined) rawFiles = []
    else if (Array.isArray(source.files)) rawFiles = source.files.filter((value) => typeof value === 'string')
    else {
      errors.push(`第 ${rowNumber} 个工作区：files 必须是数组`)
      rawFiles = []
    }
    if (enabled && rawFiles.length === 0) {
      warnings.push(`第 ${rowNumber} 个工作区已启用，但没有提醒文件，不会产生提醒。`)
    }
    const files = []
    for (let j = 0; j < rawFiles.length; j += 1) {
      const rawFile = rawFiles[j]
      const key = `${i}:${j}`
      const requested = fileEntryPath(rawFile)
      if (requested === '') {
        errors.push(`第 ${rowNumber} 个工作区第 ${j + 1} 个提醒文件：路径不能为空`)
        continue
      }
      const resolved = resolveFeedPath(pathValue === '' ? homeDir : pathValue, requested, homeDir)
      if (resolved === null) {
        errors.push(`第 ${rowNumber} 个工作区第 ${j + 1} 个提醒文件：路径无效`)
        continue
      }
      files.push(requested)
      if (!enabled) {
        previews[key] = { ok: false, bytes: 0, skipped: true, message: '工作区已停用，未检查提醒文件' }
        continue
      }
      const preview = inspectFeedFile(resolved, {
        maxFeedBytes: previewMaxFeedBytes,
        maxTextChars: previewMaxTextChars,
      })
      previews[key] = {
        ...preview,
        resolvedPath: resolved,
      }
      if (!preview.ok) {
        errors.push(`第 ${rowNumber} 个工作区第 ${j + 1} 个提醒文件（${resolved}）：${preview.error}`)
      }
    }

    normalized.push({
      name,
      path: pathValue,
      files,
      enabled,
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
    base.error = '名单缺少 workspaces 数组'
    base.errors = [base.error]
    return base
  }
  // Only object workspace entries are recognized; bare path strings are not.
  const workspaces = parsed.workspaces
    .filter((entry) => isRecord(entry))
    .map((entry) => toEditorWorkspace(entry))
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
    name: workspace.name || DEFAULT_NAME,
    path: path.resolve(workspace.path),
    files: Array.isArray(workspace.files) ? workspace.files : [],
    enabled: workspace.enabled !== false,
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
