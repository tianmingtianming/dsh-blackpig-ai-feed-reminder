/**
 * Small local JSON API behind the settings page. The route is mounted only
 * when the optional webServer service exists; headless/CLI hosts keep their
 * reminder-only behavior unchanged.
 */

import crypto from 'node:crypto'

import {
  loadSettingsState,
  saveWorkspaceSettings,
  validateWorkspaceSettings,
} from './settings.mjs'

export const SETTINGS_ROUTE_PREFIX = '/dsh-ai-feed-reminder/settings'
export const SETTINGS_API_PATH = `${SETTINGS_ROUTE_PREFIX}/api`
export const SETTINGS_TOKEN_HEADER = 'x-dsh-ai-feed-reminder-token'
export const SETTINGS_GLOBAL_NAME = '__DSH_AI_FEED_REMINDER_SETTINGS__'

const MAX_BODY_BYTES = 256 * 1024

function sameToken(actual, expected) {
  if (typeof actual !== 'string' || typeof expected !== 'string') return false
  const a = Buffer.from(actual)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

function sendJson(res, status, body) {
  if (res.headersSent) {
    try { res.end() } catch { /* ignore */ }
    return
  }
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
  })
  res.end(text)
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    let tooLarge = false
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        return
      }
      if (!tooLarge) chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(Object.assign(new Error(`请求体超过 ${MAX_BODY_BYTES} 字节上限`), { status: 413 }))
        return
      }
      const text = Buffer.concat(chunks).toString('utf8')
      if (text.trim() === '') {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(text))
      } catch {
        reject(Object.assign(new Error('请求体不是合法 JSON'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

/**
 * @param {{filePath: string, token: string, homeDir?: string, maxFeedBytes?: number, maxTextChars?: number, listSessions?: (request: {workspacePath: string, query?: string}) => Promise<object>}} options
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>}
 */
export function createSettingsHttpHandler(options) {
  const { filePath, token, homeDir, maxFeedBytes, maxTextChars, listSessions } = options
  return async function settingsHttpHandler(req, res) {
    try {
      if (!sameToken(req.headers?.[SETTINGS_TOKEN_HEADER], token)) {
        sendJson(res, 401, { ok: false, errors: ['设置接口令牌无效；请刷新页面重试'] })
        return
      }
      const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname
      if (!pathname.startsWith(`${SETTINGS_API_PATH}/`)) {
        sendJson(res, 404, { ok: false, errors: ['设置接口未找到'] })
        return
      }
      const action = pathname.slice(SETTINGS_API_PATH.length)
      const validateOptions = { homeDir, maxFeedBytes, maxTextChars }

      if (req.method === 'GET' && action === '/state') {
        sendJson(res, 200, { ok: true, ...loadSettingsState(filePath, validateOptions) })
        return
      }
      if (req.method === 'GET' && action === '/sessions') {
        const url = new URL(req.url || '/', 'http://127.0.0.1')
        const workspacePath = url.searchParams.get('workspace') || ''
        const query = url.searchParams.get('q') || ''
        if (typeof listSessions !== 'function') {
          sendJson(res, 200, {
            ok: true,
            available: false,
            sessions: [],
            total: 0,
            truncated: false,
            message: '当前宿主没有提供会话目录接口；仍可在下方手动填写完整会话 ID。',
          })
          return
        }
        try {
          const catalog = await listSessions({ workspacePath, query })
          sendJson(res, 200, { ok: true, ...catalog })
        } catch (error) {
          sendJson(res, 200, {
            ok: true,
            available: false,
            sessions: [],
            total: 0,
            truncated: false,
            message: `读取会话目录失败：${error instanceof Error ? error.message : String(error)}`,
          })
        }
        return
      }
      if (req.method !== 'POST' || (action !== '/validate' && action !== '/save')) {
        sendJson(res, 405, { ok: false, errors: ['不支持的设置接口操作'] })
        return
      }
      const body = await readJsonBody(req)
      if (body === null || typeof body !== 'object' || !Array.isArray(body.workspaces)) {
        sendJson(res, 400, { ok: false, errors: ['请求体必须包含 workspaces 数组'] })
        return
      }
      const withGlobal = { ...validateOptions, global: body.global }
      if (action === '/validate') {
        sendJson(res, 200, { ok: true, ...validateWorkspaceSettings(body.workspaces, withGlobal) })
        return
      }
      const result = saveWorkspaceSettings(filePath, body.workspaces, withGlobal)
      if (!result.ok) {
        sendJson(res, 422, result)
        return
      }
      sendJson(res, 200, { ok: true, ...result })
    } catch (error) {
      sendJson(res, error?.status || 500, {
        ok: false,
        errors: [error instanceof Error ? error.message : String(error)],
      })
    }
  }
}
