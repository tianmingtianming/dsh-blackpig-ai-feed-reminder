/**
 * dsh-ai-feed-reminder — inject workspace AI-feed items as runtime context.
 *
 * This is deliberately a reminder-only Host plugin:
 *   - no tool registration;
 *   - no input interception;
 *   - no followup/steer and no call to wake an idle agent;
 *   - no network request, no write to workspace data.
 *
 * When the optional Web host is present it also mounts a small local settings
 * API and injects its CSRF token into the Web page for the official
 * `settings.section` / `plugins.bundle.config` client slots. A missing or
 * failing Web host never affects reminder registration.
 *
 * Activation is granted only by a global allowlist file
 * (`~/.dsh/ai-feed-reminder.json` by default, or DSH_AI_FEED_REMINDER_CONFIG).
 * On `agent/created` (and once for live agents already listed when the plugin
 * loads), an agent whose cwd falls under an enabled allowlisted workspace
 * gets one dynamic `systemPrompt.context()` on its own scope. Workspaces not
 * in the allowlist get no context registration, even if they contain an old
 * `.dsh/wb-reminder.json`.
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

export const name = 'dsh-ai-feed-reminder'
export const inject = []

export * from './lib/reminder.mjs'

function sessionCwd(ctx, agent) {
  try {
    const cwd = agent?.session?.header?.cwd
    if (typeof cwd === 'string' && cwd.trim() !== '') return cwd
  } catch {
    // Fall through to the working-directory service.
  }
  try {
    const service = typeof ctx?.get === 'function' ? ctx.get('workingDirectory') : undefined
    const cwd = service?.get?.(agent?.session)
    if (typeof cwd === 'string' && cwd.trim() !== '') return cwd
  } catch {
    // Missing optional service or a bad session shape means "no cwd".
  }
  return null
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

export function apply(ctx, config = {}) {
  const options = normalizeOptions(config)
  const allowlistCache = new Map()
  const feedCache = new Map()
  const installs = new Map()
  const warned = new Set()
  const offs = []
  let disposed = false
  const settingsToken = randomBytes(32).toString('hex')

  const warn = (message) => {
    if (warned.has(message)) return
    warned.add(message)
    const line = `dsh-ai-feed-reminder: ${message}`
    try {
      if (typeof ctx?.logger?.warn === 'function') ctx.logger.warn(line)
    } catch {
      // Logging must never break prompt assembly or agent creation.
    }
    // Some hosts (headless CLI, for instance) have no log sink behind
    // ctx.logger; a deduped line on stderr keeps a skipped prompt/feed file
    // traceable without spamming every prompt assembly.
    try {
      console.warn(line)
    } catch {
      // A host without a console is fine too.
    }
  }

  /**
   * Resolve the allowlist entry that covers `cwd`, or null. The allowlist's
   * `global.enabled: false` is a master switch: nothing is activated and no
   * registration happens while it is off. An entry needs at least one feed or
   * a prompt file to be useful.
   */
  const allowedWorkspaceAt = (cwd) => {
    const allowlist = readAllowlistFile(options.allowlistPath, allowlistCache)
    if (allowlist.global.enabled === false) return null
    const entry = findAllowlistEntry(allowlist.workspaces, cwd)
    if (entry === null || entry.enabled !== true || entry.inject === false) return null
    if (entry.feeds.length === 0 && entry.prompt === null) return null
    return { entry, global: allowlist.global }
  }

  const install = (agent) => {
    if (disposed || agent === null || agent === undefined || installs.has(agent)) return
    try {
      const cwd = sessionCwd(ctx, agent)
      if (cwd === null) return
      const initialWorkspace = allowedWorkspaceAt(cwd)
      if (initialWorkspace === null) return

      const scope = agent.ctx
      if (scope === null || scope === undefined) return
      let dispose

      const register = (agentScope) => agentScope.systemPrompt.context({
        name: CONTEXT_NAME,
        order: options.order,
        interpolate: false,
        text: () => {
          if (disposed) return ''
          try {
            // Re-check the allowlist and cwd on each assembly. Removing an
            // allowed workspace or emptying the list withdraws the reminder
            // without needing a new agent. Agents that were never allowed at
            // creation get no registration, so they cannot be re-added live.
            const currentCwd = sessionCwd(ctx, agent)
            if (currentCwd === null) return ''
            const workspace = allowedWorkspaceAt(currentCwd)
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
              // Skipped feeds and a missing/empty prompt file are logged once
              // per message instead of failing the whole reminder.
              onSkip: (message) => warn(message),
            }, feedCache)
          } catch (error) {
            warn(`could not build reminder text: ${errorMessage(error)}`)
            return ''
          }
        },
      })

      if (typeof scope.inject === 'function') {
        const fiber = scope.inject(['systemPrompt'], (agentScope) => {
          try {
            register(agentScope)
          } catch (error) {
            warn(`could not register reminder context: ${errorMessage(error)}`)
          }
        })
        dispose = () => {
          try {
            fiber?.dispose?.()
          } catch {
            // Teardown is best-effort; the agent scope may already be gone.
          }
        }
      } else if (typeof scope.systemPrompt?.context === 'function') {
        const disposer = register(scope)
        dispose = () => {
          try {
            if (typeof disposer === 'function') disposer()
          } catch {
            // Nothing else to do for a stale agent scope.
          }
        }
      } else {
        return
      }
      installs.set(agent, dispose)
    } catch (error) {
      warn(`could not install reminder for an agent: ${errorMessage(error)}`)
    }
  }

  const uninstall = (agent) => {
    const dispose = installs.get(agent)
    if (dispose === undefined) return
    installs.delete(agent)
    try {
      dispose()
    } catch {
      // Ignore stale scope disposal.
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
    for (const dispose of [...installs.values()]) {
      try {
        dispose()
      } catch {
        // Best effort.
      }
    }
    installs.clear()
  }

  const start = () => {
    // Backfill agents that already existed when this plugin activated/reloaded.
    try {
      const agents = typeof ctx?.get === 'function' ? ctx.get('agents') : undefined
      for (const agent of agents?.list?.() ?? []) install(agent)
    } catch (error) {
      warn(`could not enumerate live agents: ${errorMessage(error)}`)
    }
    if (typeof ctx?.on === 'function') {
      try {
        offs.push(ctx.on('agent/created', (payload) => {
          install(payload?.agent)
        }))
      } catch (error) {
        warn(`could not observe agent/created: ${errorMessage(error)}`)
      }
      try {
        offs.push(ctx.on('agent/disposed', (payload) => {
          uninstall(payload?.agent)
        }))
      } catch (error) {
        warn(`could not observe agent/disposed: ${errorMessage(error)}`)
      }
    }
    setupSettingsUi()
    return teardown
  }

  try {
    if (typeof ctx?.effect === 'function') {
      // Cordis 0.3 removed the dispose event; ctx.effect is the owner-scoped
      // teardown hook. Registrations on another scope (agent.ctx) are disposed
      // explicitly by teardown when this plugin unloads.
      ctx.effect(start, 'dsh-ai-feed-reminder')
    } else {
      start()
    }
  } catch (error) {
    warn(`could not start reminder plugin: ${errorMessage(error)}`)
  }
}
