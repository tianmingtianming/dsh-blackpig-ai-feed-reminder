/**
 * Read-only session metadata helpers.
 *
 * The settings API lists selectable sessions with the host's documented
 * `sessionQuery` service. It reads only the session header (stable id, cwd,
 * origin, creation time) and the folded latest title. It never calls
 * `readSession`, `listEvents`, `readSurface`, `filterEvents`, or any other
 * transcript reader, so conversation bodies never reach this plugin or its
 * browser page.
 */

import path from 'node:path'

import { isPathWithin } from './reminder.mjs'

export const MAX_LISTED_SESSIONS = 500

/** A subagent child must never receive a reminder meant for a user session. */
export function isSubagentHeader(header) {
  if (header === null || typeof header !== 'object') return true
  if (header.origin === 'subagent') return true
  return typeof header.delegationDepth === 'number' && header.delegationDepth > 0
}

/** Short display id derived from the opaque session id; never used for matching. */
export function shortSessionId(id) {
  const text = typeof id === 'string' ? id.trim() : ''
  if (text === '') return ''
  const stem = /^session-/i.test(text) ? text.slice('session-'.length) : text
  const first = stem.split('-')[0] || stem
  return first.slice(0, 8)
}

/**
 * Match one workspace entry against one session header. Workspace matching is
 * done by `findAllowlistEntry`; this is the second, session-side gate.
 * Switch priority lives in the caller. Unknown scopes fail closed: only an
 * entry that explicitly normalized to `all` covers every ordinary session.
 */
export function sessionMatchesEntry(entry, header) {
  if (entry === null || typeof entry !== 'object') return false
  if (header === null || typeof header !== 'object') return false
  if (typeof header.id !== 'string' || header.id.trim() === '') return false
  if (isSubagentHeader(header)) return false
  const rawScope = entry.sessionScope
  const scope = rawScope === undefined || rawScope === null || rawScope === ''
    ? 'all'
    : String(rawScope).trim().toLowerCase() === 'all' ? 'all' : 'selected'
  if (scope === 'all') return true
  if (!Array.isArray(entry.sessionIds) || entry.sessionIds.length === 0) return false
  return entry.sessionIds.includes(header.id.trim())
}

/**
 * Pure selector for session metadata. `titles` is a Map of session id to the
 * folded latest title; `query` matches title, full id, and short id only.
 */
export function selectWorkspaceSessions(records, titles = new Map(), workspacePath, query = '') {
  if (typeof workspacePath !== 'string' || workspacePath.trim() === '' || !path.isAbsolute(workspacePath)) return []
  if (!Array.isArray(records)) return []
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : ''
  const seen = new Set()
  const selected = []
  for (const record of records) {
    const header = record?.header
    if (header === null || typeof header !== 'object') continue
    if (typeof header.id !== 'string' || header.id.trim() === '') continue
    const id = header.id.trim()
    if (seen.has(id) || isSubagentHeader(header)) continue
    if (typeof header.cwd !== 'string' || header.cwd.trim() === '') continue
    if (!isPathWithin(workspacePath, header.cwd, true)) continue
    const rawTitle = titles instanceof Map ? titles.get(id) : undefined
    const title = typeof rawTitle === 'string' ? rawTitle.trim() : ''
    const shortId = shortSessionId(id)
    if (needle !== '') {
      if (!title.toLowerCase().includes(needle) && !id.toLowerCase().includes(needle) && !shortId.toLowerCase().includes(needle)) continue
    }
    seen.add(id)
    selected.push({
      id,
      title,
      shortId,
      createdAt: typeof header.createdAt === 'number' ? header.createdAt : 0,
    })
  }
  selected.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))
  return selected
}

/**
 * Build the lazy session catalog used by the settings HTTP handler. The
 * service is looked up per request so a missing optional service only makes
 * the picker unavailable; reminders keep working and manual id entry remains.
 */
export function createSessionCatalog(ctx) {
  return async function listWorkspaceSessions(request = {}) {
    const workspacePath = typeof request.workspacePath === 'string' ? request.workspacePath.trim() : ''
    const query = typeof request.query === 'string' ? request.query.trim() : ''
    if (workspacePath === '' || !path.isAbsolute(workspacePath)) {
      return { available: true, sessions: [], total: 0, truncated: false, message: '' }
    }
    let service
    try {
      service = typeof ctx?.get === 'function' ? ctx.get('sessionQuery') : ctx?.sessionQuery
    } catch {
      service = undefined
    }
    if (!service || typeof service.listSessions !== 'function') {
      return {
        available: false,
        sessions: [],
        total: 0,
        truncated: false,
        message: '当前宿主没有提供会话目录接口；仍可在下方手动填写完整会话 ID。',
      }
    }
    let records
    try {
      records = await service.listSessions()
    } catch (error) {
      return {
        available: false,
        sessions: [],
        total: 0,
        truncated: false,
        message: `读取会话目录失败：${error instanceof Error ? error.message : String(error)}`,
      }
    }
    const base = selectWorkspaceSessions(records, new Map(), workspacePath, '')
    const titles = new Map()
    if (base.length > 0 && typeof service.readTitleSnapshots === 'function') {
      try {
        const observed = await service.readTitleSnapshots(base.map((item) => item.id))
        if (Array.isArray(observed)) {
          for (const result of observed) {
            if (result?.status !== 'fulfilled') continue
            const id = typeof result.sessionId === 'string' ? result.sessionId : result.value?.session?.id
            const title = result.value?.title?.title
            if (typeof id === 'string' && typeof title === 'string' && title.trim() !== '') titles.set(id, title.trim())
          }
        }
      } catch {
        // Titles are optional display metadata; ids remain selectable without them.
      }
    }
    const matched = selectWorkspaceSessions(records, titles, workspacePath, query)
    const sessions = matched.slice(0, MAX_LISTED_SESSIONS)
    return {
      available: true,
      sessions,
      total: matched.length,
      truncated: matched.length > sessions.length,
      message: '',
    }
  }
}
