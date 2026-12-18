/**
 * 黑猪ai提醒（包名 dsh-blackpig-ai-feed-reminder）
 *
 * Host-only reminder plugin. The original Cordis entry id / exported plugin
 * name, the runtime context name, the settings route, and the allowlist path
 * all stay on the legacy `dsh-ai-feed-reminder` identifiers so an upgraded
 * install replaces the old plugin in place instead of loading a second one.
 *
 * Dynamic reminder rule:
 *   - one root-scoped `systemPrompt.context()` provider is registered once;
 *   - its text callback re-reads the allowlist and the current session header
 *     on every natural prompt assembly, so a session created while a switch
 *     was off, added to the list later, or ticked in the settings page can
 *     start or stop receiving reminders without a new session or reload;
 *   - it returns an empty string for the global-off state, disabled or
 *     non-injecting workspaces, workspaces without feeds/prompt, unmatched
 *     session selections, and subagent child sessions;
 *   - it never wakes an idle session, never backfills old turns, and never
 *     registers a tool, shell, network, or business-data writer.
 */

import { randomBytes } from 'node:crypto'

import {
  CONTEXT_NAME,
  buildReminderText,
  findAllowlistEntry,
  normalizeOptions,
  readAllowlistFile,
} from './lib/reminder.mjs'
import {
  SETTINGS_API_PATH,
  SETTINGS_GLOBAL_NAME,
  SETTINGS_ROUTE_PREFIX,
  createSettingsHttpHandler,
} from './lib/settings-http.mjs'
import { createSessionCatalog, sessionMatchesEntry } from './lib/sessions.mjs'

export const name = 'dsh-ai-feed-reminder'
export const inject = []

export * from './lib/reminder.mjs'

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Resolve the working directory for this assembly without touching any file. */
function sessionCwd(ctx, assemblyContext) {
  const agent = assemblyContext?.agent
  try {
    const direct = assemblyContext?.session?.header?.cwd ?? agent?.session?.header?.cwd
    if (typeof direct === 'string' && direct.trim() !== '') return direct
  } catch {
    // Fall through to the working-directory service.
  }
  try {
    const service = typeof ctx?.get === 'function' ? ctx.get('workingDirectory') : undefined
    const cwd = service?.get?.(assemblyContext?.session ?? agent?.session)
    if (typeof cwd === 'string' && cwd.trim() !== '') return cwd
  } catch {
    // Missing optional service or a bad session shape means "no cwd".
  }
  return null
}

export function apply(ctx, config = {}) {
  const options = normalizeOptions(config)
  const allowlistCache = new Map()
  const feedCache = new Map()
  const warned = new Set()
  const offs = []
  let disposed = false
  const settingsToken = randomBytes(32).toString('hex')
  const listWorkspaceSessions = createSessionCatalog(ctx)

  const warn = (message) => {
    if (warned.has(message)) return
    warned.add(message)
    // The log prefix stays on the legacy id so existing log filters keep working.
    const line = `dsh-ai-feed-reminder: ${message}`
    try {
      if (typeof ctx?.logger?.warn === 'function') ctx.logger.warn(line)
    } catch {
      // Logging must never break prompt assembly.
    }
    // Some hosts (headless CLI, for instance) have no log sink behind
    // ctx.logger; a deduped line on stderr keeps a skipped file traceable.
    try {
      console.warn(line)
    } catch {
      // A host without a console is fine too.
    }
  }

  /**
   * Match one live session against the current allowlist. Both gates must pass
   * on the same entry: the workspace directory prefix AND the session-side
   * selection. A more specific disabled workspace stays a carve-out (handled
   * by findAllowlistEntry). The global switch and per-workspace switches are
   * evaluated before the selection and always win.
   */
  const allowedWorkspaceAt = (cwd, header) => {
    const allowlist = readAllowlistFile(options.allowlistPath, allowlistCache)
    if (allowlist.global.enabled === false) return null
    const entry = findAllowlistEntry(allowlist.workspaces, cwd)
    if (entry === null || entry.enabled !== true || entry.inject === false) return null
    if (!sessionMatchesEntry(entry, header)) return null
    if (entry.feeds.length === 0 && entry.prompt === null) return null
    return { entry, global: allowlist.global }
  }

  /**
   * Evaluated by the host for every natural prompt assembly. Returning '' is
   * the documented way for a dynamic context to contribute nothing.
   */
  const reminderTextFor = (assemblyContext) => {
    if (disposed) return ''
    try {
      const session = assemblyContext?.session ?? assemblyContext?.agent?.session
      const header = session?.header
      if (header === null || typeof header !== 'object') return ''
      const cwd = sessionCwd(ctx, assemblyContext)
      if (cwd === null) return ''
      const workspace = allowedWorkspaceAt(cwd, header)
      if (workspace === null) return ''
      return buildReminderText({
        enabled: true,
        title: workspace.entry.title,
        feeds: workspace.entry.feeds,
        prompt: workspace.entry.prompt,
        path: workspace.entry.path,
      }, {
        ...options,
        ...workspace.global.limits,
        // Skipped feeds and a missing/empty prompt file are logged once per
        // message instead of failing the whole reminder.
        onSkip: (message) => warn(message),
      }, feedCache)
    } catch (error) {
      warn(`could not build reminder text: ${errorMessage(error)}`)
      return ''
    }
  }

  const setupPromptContext = () => {
    if (typeof ctx?.inject !== 'function') return
    try {
      const off = ctx.inject(['systemPrompt'], (promptCtx) => {
        if (disposed) return
        try {
          const systemPrompt = promptCtx?.systemPrompt ?? promptCtx?.get?.('systemPrompt')
          if (!systemPrompt || typeof systemPrompt.context !== 'function') return
          const disposeContext = systemPrompt.context({
            name: CONTEXT_NAME,
            order: options.order,
            interpolate: false,
            text: (assemblyContext) => reminderTextFor(assemblyContext),
          })
          let cleaned = false
          offs.push(() => {
            if (cleaned) return
            cleaned = true
            try {
              if (typeof disposeContext === 'function') disposeContext()
            } catch {
              // Best effort; the scope may already be disposed.
            }
          })
        } catch (error) {
          warn(`could not register reminder context: ${errorMessage(error)}`)
        }
      })
      if (typeof off === 'function') offs.push(off)
    } catch (error) {
      warn(`could not wait for systemPrompt: ${errorMessage(error)}`)
    }
  }

  const setupSettingsUi = () => {
    if (typeof ctx?.inject !== 'function') return
    try {
      const off = ctx.inject(['webServer'], (webCtx) => {
        if (disposed) return
        try {
          const webServer = webCtx?.webServer ?? webCtx?.get?.('webServer')
          if (!webServer || typeof webServer.register !== 'function') return
          const handler = createSettingsHttpHandler({
            filePath: options.allowlistPath,
            token: settingsToken,
            maxFeedBytes: options.maxFeedBytes,
            maxTextChars: options.maxTextChars,
            listSessions: listWorkspaceSessions,
          })
          const routeDispose = webServer.register({
            kind: 'prefix',
            path: SETTINGS_ROUTE_PREFIX,
            handler,
          })
          let indexDispose
          try {
            indexDispose = webCtx.on('webserver/index-inject', (table) => {
              try {
                table.push({
                  kind: 'global',
                  name: SETTINGS_GLOBAL_NAME,
                  value: { path: SETTINGS_API_PATH, token: settingsToken },
                })
              } catch {
                // A projection failure must not affect the rest of the page.
              }
            })
          } catch (error) {
            warn(`could not register settings page injection: ${errorMessage(error)}`)
          }
          let cleaned = false
          offs.push(() => {
            if (cleaned) return
            cleaned = true
            try { indexDispose?.() } catch { /* ignore */ }
            try { routeDispose?.() } catch { /* ignore */ }
          })
        } catch (error) {
          warn(`could not mount settings route: ${errorMessage(error)}`)
        }
      })
      if (typeof off === 'function') offs.push(off)
    } catch (error) {
      warn(`could not wait for webServer: ${errorMessage(error)}`)
    }
  }

  const teardown = () => {
    if (disposed) return
    disposed = true
    for (const off of offs.splice(0)) {
      try {
        if (typeof off === 'function') off()
      } catch {
        // Best effort.
      }
    }
  }

  const start = () => {
    // No agent/created or agent/disposed bookkeeping: the single root-scoped
    // context provider covers every agent the host assembles for, including
    // agents that existed before this plugin activated.
    setupPromptContext()
    setupSettingsUi()
    return teardown
  }

  try {
    if (typeof ctx?.effect === 'function') {
      // Cordis 0.3 removed the dispose event; ctx.effect is the owner-scoped
      // teardown hook.
      ctx.effect(start, 'dsh-ai-feed-reminder')
    } else {
      start()
    }
  } catch (error) {
    warn(`could not start reminder plugin: ${errorMessage(error)}`)
  }
}