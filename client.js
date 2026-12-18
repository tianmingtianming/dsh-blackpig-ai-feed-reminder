window.__ModuleLoader__.load({
  id: 'dsh-blackpig-ai-feed-reminder',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useState } = React

    const CSS = [
      '[data-dsh-afr]{color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px}',
      '[data-dsh-afr] *{box-sizing:border-box}',
      '[data-dsh-afr] .afr-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin:0 0 18px}',
      '[data-dsh-afr] .afr-title{margin:0;font-size:18px;line-height:26px;font-weight:650}',
      '[data-dsh-afr] .afr-sub{margin:4px 0 0;font-size:12px;line-height:19px;color:var(--dsw-alias-label-tertiary)}',
      '[data-dsh-afr] .afr-path{margin:12px 0 18px;padding:9px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '[data-dsh-afr] .afr-notice{padding:10px 12px;border-radius:8px;margin:10px 0;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}',
      '[data-dsh-afr] .afr-notice.is-warn{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}',
      '[data-dsh-afr] .afr-notice.is-ok{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary)}',
      '[data-dsh-afr] .afr-notice.is-error{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '[data-dsh-afr] .afr-notice ul{margin:6px 0 0;padding-left:18px}',
      '[data-dsh-afr] .afr-empty{padding:26px 16px;text-align:center;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;color:var(--dsw-alias-label-tertiary)}',
      '[data-dsh-afr] .afr-card{margin:0 0 14px;padding:16px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}',
      '[data-dsh-afr] .afr-card.is-off{opacity:.72}',
      '[data-dsh-afr] .afr-card.is-folded{border-style:dashed}',
      '[data-dsh-afr] .afr-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px}',
      '[data-dsh-afr] .afr-row-tight{margin-bottom:6px}',
      '[data-dsh-afr] .afr-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:12px}',
      '[data-dsh-afr] .afr-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}',
      '[data-dsh-afr] .afr-field{display:flex;flex-direction:column;gap:5px;min-width:0}',
      '[data-dsh-afr] .afr-label{font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '[data-dsh-afr] .afr-hint{margin:0;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary)}',
      '[data-dsh-afr] .afr-input{width:100%;height:34px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:inherit;font:inherit;font-size:12px;outline:none}',
      '[data-dsh-afr] .afr-input:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}',
      '[data-dsh-afr] .afr-input::placeholder{color:var(--dsw-alias-label-caption)}',
      '[data-dsh-afr] .afr-mono{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px}',
      '[data-dsh-afr] .afr-feeds{margin-top:12px}',
      '[data-dsh-afr] .afr-feed-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:start;margin-top:6px}',
      '[data-dsh-afr] .afr-feed-wrap{min-width:0}',
      '[data-dsh-afr] .afr-feed-block{margin-top:8px;padding:8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px}',
      '[data-dsh-afr] .afr-feed-block .afr-feed-row{margin-top:0}',
      '[data-dsh-afr] .afr-feed-meta{display:grid;grid-template-columns:minmax(0,1fr) 132px;gap:8px;margin-top:6px}',
      '[data-dsh-afr] select.afr-input{cursor:pointer}',
      '[data-dsh-afr] .afr-preview{display:flex;flex-wrap:wrap;gap:5px 10px;align-items:center;margin-top:4px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '[data-dsh-afr] .afr-badge{display:inline-flex;align-items:center;padding:1px 6px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);font-size:10px;line-height:16px;white-space:nowrap}',
      '[data-dsh-afr] .afr-badge.is-ok{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}',
      '[data-dsh-afr] .afr-badge.is-error{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}',
      '[data-dsh-afr] .afr-badge.is-warn{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}',
      '[data-dsh-afr] .afr-badge.is-quiet{color:var(--dsw-alias-label-tertiary)}',
      '[data-dsh-afr] .afr-preview-snippet{max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '[data-dsh-afr] .afr-btn{display:inline-flex;align-items:center;justify-content:center;height:32px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}',
      '[data-dsh-afr] .afr-btn:hover{background:var(--dsw-alias-bg-layer-2)}',
      '[data-dsh-afr] .afr-btn:disabled{opacity:.45;cursor:default}',
      '[data-dsh-afr] .afr-btn-primary{border-color:transparent;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground,#fff)}',
      '[data-dsh-afr] .afr-btn-primary:hover{filter:brightness(1.05);background:var(--dsw-alias-brand-primary)}',
      '[data-dsh-afr] .afr-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}',
      '[data-dsh-afr] .afr-btn-ghost{border-color:transparent;color:var(--dsw-alias-label-secondary)}',
      '[data-dsh-afr] .afr-btn-small{height:26px;padding:0 9px;font-size:11px}',
      '[data-dsh-afr] .afr-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}',
      '[data-dsh-afr] .afr-spacer{flex:1}',
      '[data-dsh-afr] .afr-switch{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer;user-select:none}',
      '[data-dsh-afr] .afr-switch input{accent-color:var(--dsw-alias-brand-primary);width:15px;height:15px}',
      '[data-dsh-afr] .afr-foot{margin-top:18px;padding-top:14px;border-top:1px solid var(--dsw-alias-border-l1);display:flex;flex-wrap:wrap;gap:10px;align-items:center}',
      '[data-dsh-afr] .afr-note{margin:10px 0 0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:19px}',
      '[data-dsh-afr] .afr-loading{padding:28px 0;color:var(--dsw-alias-label-tertiary);text-align:center}',
      '[data-dsh-afr] .afr-ws-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin:0 0 10px}',
      '[data-dsh-afr] .afr-ws-name{font-size:14px;font-weight:650;line-height:22px}',
      '[data-dsh-afr] .afr-ws-badges{display:inline-flex;flex-wrap:wrap;gap:6px;margin-left:8px;vertical-align:2px}',
      '[data-dsh-afr] .afr-ws-path{margin:2px 0 0;font-size:11px;line-height:17px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}',
      '[data-dsh-afr] .afr-ws-controls{display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-end;gap:6px}',
      '[data-dsh-afr] .afr-src{margin-top:12px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1)}',
      '[data-dsh-afr] .afr-src-line{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;font-size:12px;line-height:19px}',
      '[data-dsh-afr] .afr-src-path{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11px;overflow-wrap:anywhere}',
      '[data-dsh-afr] .afr-session-list{margin-top:8px;max-height:220px;overflow:auto;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:6px}',
      '[data-dsh-afr] .afr-session-item{display:flex;align-items:center;gap:8px;padding:5px 6px;border-radius:6px;cursor:pointer;font-size:12px;line-height:18px}',
      '[data-dsh-afr] .afr-session-item:hover{background:var(--dsw-alias-bg-layer-2)}',
      '[data-dsh-afr] .afr-session-item input{accent-color:var(--dsw-alias-brand-primary);width:15px;height:15px;flex:none}',
      '[data-dsh-afr] .afr-session-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}',
      '[data-dsh-afr] .afr-session-manual{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}',
      '[data-dsh-afr] .afr-session-manual .afr-input{flex:1;min-width:220px}',
      '[data-dsh-afr] .afr-session-missing{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}',
      '[data-dsh-afr] .afr-modal-layer{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-start;justify-content:center;padding:32px 16px;overflow:auto;background:rgba(20,30,48,.42)}',
      '[data-dsh-afr] .afr-modal{width:min(100%,720px);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-2,Canvas);box-shadow:0 18px 52px rgba(12,24,44,.24);overflow:hidden}',
      '[data-dsh-afr] .afr-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 18px 10px}',
      '[data-dsh-afr] .afr-modal-title{margin:0;font-size:15px;font-weight:650;line-height:23px}',
      '[data-dsh-afr] .afr-modal-body{padding:0 18px 14px;display:flex;flex-direction:column;gap:12px}',
      '[data-dsh-afr] .afr-modal-foot{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:12px 18px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}',
      '@media(max-width:760px){[data-dsh-afr] .afr-grid{grid-template-columns:1fr}[data-dsh-afr] .afr-grid-3{grid-template-columns:1fr}[data-dsh-afr] .afr-head{flex-direction:column}[data-dsh-afr] .afr-ws-head{flex-direction:column}}',
    ].join('')

    const FEED_MODES = [
      { value: 'auto', label: '自动识别（推荐）' },
      { value: 'structured', label: '按标准待办列表读（每条有标题/详情/建议）' },
      { value: 'text', label: '整篇当一段提醒（不当列表）' },
    ]
    const PRIORITY_OPTIONS = [
      { value: 'high', label: '最高 · 有空位先放' },
      { value: 'normal', label: '普通' },
      { value: 'low', label: '较低 · 有余位再放' },
    ]
    const PRIORITY_TEXT = { high: '优先级：最高', normal: '优先级：普通', low: '优先级：较低' }
    const LIMIT_FIELDS = [
      { key: 'maxItems', label: '每轮最多说几条', unit: '条', placeholder: '30', hint: '留空用默认 30 条；超过就截断并在末尾说明还有几条没显示。' },
      { key: 'maxChars', label: '提醒总字数上限', unit: '字', placeholder: '6000', hint: '整段提醒最长多少字，留空用默认 6000。' },
      { key: 'maxFeedBytes', label: '单个文件最多读多大', unit: '字节', placeholder: '1048576', hint: '超过就跳过这个文件，留空用默认 1 MiB。' },
      { key: 'maxTextChars', label: '纯文本每份最多多少字', unit: '字', placeholder: '4000', hint: '纯文本提醒每份最多带多少字，留空用默认 4000。' },
    ]

    function useStyle() {
      useEffect(() => {
        if (typeof document === 'undefined') return
        if (document.getElementById('dsh-afr-style')) return
        const style = document.createElement('style')
        style.id = 'dsh-afr-style'
        style.textContent = CSS
        document.head.appendChild(style)
      }, [])
    }

    function endpoint() {
      const injected = globalThis.__DSH_AI_FEED_REMINDER_SETTINGS__
      if (!injected || typeof injected.path !== 'string' || typeof injected.token !== 'string') return null
      return { path: injected.path, token: injected.token }
    }

    async function apiCall(target, action, body) {
      const res = await fetch(`${target.path}/${action}`, {
        method: body === undefined ? 'GET' : 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: body === undefined
          ? { 'x-dsh-ai-feed-reminder-token': target.token }
          : {
              'x-dsh-ai-feed-reminder-token': target.token,
              'content-type': 'application/json',
            },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      let data = null
      try {
        data = await res.json()
      } catch {
        // Keep data null; the HTTP status is reported below.
      }
      if (!res.ok) {
        const reason = Array.isArray(data?.errors) ? data.errors.join('；') : `设置接口返回 HTTP ${res.status}`
        return {
          ok: false,
          errors: [reason],
          warnings: data?.warnings || [],
          previews: data?.previews || {},
          workspaces: data?.workspaces,
          global: data?.global,
        }
      }
      return data
    }

    function defaultGlobal() {
      return {
        enabled: true,
        pollInterval: 300,
        feedMethod: 'mtime',
        maxItems: '',
        maxChars: '',
        maxFeedBytes: '',
        maxTextChars: '',
      }
    }

    function cloneGlobal(raw) {
      const base = defaultGlobal()
      const source = raw && typeof raw === 'object' ? raw : {}
      const pick = (key) => (source[key] === undefined || source[key] === null ? base[key] : source[key])
      return {
        enabled: source.enabled !== false,
        pollInterval: pick('pollInterval'),
        feedMethod: ['mtime', 'poll', 'both'].includes(source.feedMethod) ? source.feedMethod : 'mtime',
        maxItems: pick('maxItems'),
        maxChars: pick('maxChars'),
        maxFeedBytes: pick('maxFeedBytes'),
        maxTextChars: pick('maxTextChars'),
      }
    }

    function cloneFeed(feed) {
      if (typeof feed === 'string') return { path: feed, title: '', mode: 'auto' }
      return {
        path: typeof feed?.path === 'string' ? feed.path : '',
        title: typeof feed?.title === 'string' ? feed.title : '',
        mode: ['auto', 'structured', 'text'].includes(feed?.mode) ? feed.mode : 'auto',
      }
    }

    function clonePrompt(prompt) {
      if (typeof prompt === 'string') return { path: prompt, title: '', mode: 'auto' }
      return {
        path: typeof prompt?.path === 'string' ? prompt.path : '',
        title: typeof prompt?.title === 'string' ? prompt.title : '',
        mode: ['auto', 'structured', 'text'].includes(prompt?.mode) ? prompt.mode : 'auto',
      }
    }

    function cloneWorkspace(workspace) {
      const source = workspace && typeof workspace === 'object' ? workspace : {}
      const title = typeof source.title === 'string' && source.title !== '' ? source.title : '工作区监督台'
      const hasScope = source.sessionScope !== undefined && source.sessionScope !== null && String(source.sessionScope).trim() !== ''
      const scopeText = hasScope ? String(source.sessionScope).trim().toLowerCase() : ''
      const hasIds = source.sessionIds !== undefined && source.sessionIds !== null
      let sessionScope = 'all'
      const sessionIds = []
      if ((hasScope || hasIds) && !(hasScope && scopeText === 'all')) {
        sessionScope = 'selected'
        if (Array.isArray(source.sessionIds)) {
          for (const value of source.sessionIds) {
            if (typeof value !== 'string') continue
            const trimmed = value.trim()
            if (trimmed === '' || trimmed.length > 256 || sessionIds.includes(trimmed)) continue
            sessionIds.push(trimmed)
          }
        }
      }
      return {
        name: typeof source.name === 'string' && source.name !== '' ? source.name : title,
        path: typeof source.path === 'string' ? source.path : '',
        enabled: source.enabled !== false,
        inject: source.inject !== false,
        title,
        priority: ['high', 'normal', 'low'].includes(source.priority) ? source.priority : 'normal',
        feeds: Array.isArray(source.feeds) ? source.feeds.map(cloneFeed) : [],
        prompt: clonePrompt(source.prompt),
        sessionScope,
        sessionIds,
      }
    }

    function blankWorkspace() {
      return {
        name: '',
        path: '',
        enabled: true,
        inject: true,
        title: '工作区监督台',
        priority: 'normal',
        feeds: [{ path: 'workspace/workbench/ai-feed.json', title: '', mode: 'auto' }],
        prompt: { path: '', title: '', mode: 'auto' },
        sessionScope: 'all',
        sessionIds: [],
      }
    }

    /** Numbers travel as numbers; an unparseable entry goes back as its raw
     *  string so the server can name the offending field instead of guessing. */
    function numericField(value) {
      if (value === '' || value === null || value === undefined) return undefined
      const num = Number(value)
      return Number.isFinite(num) ? num : String(value)
    }

    function globalPayload(global) {
      const out = { enabled: global.enabled, feedMethod: global.feedMethod }
      const poll = numericField(global.pollInterval)
      if (poll !== undefined) out.pollInterval = poll
      for (const field of LIMIT_FIELDS) {
        const value = numericField(global[field.key])
        if (value !== undefined) out[field.key] = value
      }
      return out
    }

    function errorList(title, errors) {
      if (!Array.isArray(errors) || errors.length === 0) return null
      return h('div', { className: 'afr-notice is-error', role: 'alert' },
        h('strong', null, title),
        h('ul', null, errors.slice(0, 12).map((error, index) => h('li', { key: index }, String(error)))))
    }

    function previewNode(preview) {
      if (!preview) return null
      if (preview.skipped) return h('div', { className: 'afr-preview' }, preview.message || '已跳过检查')
      if (!preview.ok) {
        return h('div', { className: 'afr-preview' },
          h('span', { className: 'afr-badge is-error' }, '读不到'),
          h('span', null, String(preview.error || '这个文件现在用不了')))
      }
      const isText = preview.format === 'text'
      const badge = isText
        ? h('span', { className: 'afr-badge is-ok' }, '当整段文本读')
        : h('span', { className: 'afr-badge is-ok' }, `${preview.count ?? 0} 条`)
      return h('div', { className: 'afr-preview' },
        h('span', { className: 'afr-badge' }, isText ? '任意文件' : '标准待办'),
        badge,
        !isText && typeof preview.title === 'string' && preview.title !== '' ? h('span', null, `首条：${preview.title}`) : null,
        typeof preview.preview === 'string' && preview.preview !== ''
          ? h('span', { className: 'afr-preview-snippet', title: preview.preview }, preview.preview.slice(0, 80))
          : null,
        h('span', { title: preview.resolvedPath || '' }, preview.resolvedPath || ''))
    }

    function Field(props) {
      return h('label', { className: 'afr-field' },
        h('span', { className: 'afr-label' }, props.label),
        props.children,
        props.hint ? h('span', { className: 'afr-hint' }, props.hint) : null)
    }

    function SelectMode(props) {
      return h('select', {
        className: 'afr-input',
        value: props.value,
        disabled: props.disabled,
        onChange: (event) => props.onChange(event.target.value),
      }, ...FEED_MODES.map((mode) => h('option', { key: mode.value, value: mode.value }, mode.label)))
    }

    function GlobalCard(props) {
      const { global, onChange, disabled } = props
      const set = (key, value) => onChange({ ...global, [key]: value })
      const onRow = h('div', { className: 'afr-row' },
        h('label', { className: 'afr-switch' },
          h('input', {
            type: 'checkbox',
            checked: global.enabled,
            disabled,
            onChange: (event) => set('enabled', event.target.checked),
          }),
          h('span', null, global.enabled ? '总开关：开着' : '总开关：关着')),
        h('span', { className: 'afr-hint', style: { margin: 0 } },
          global.enabled ? '关掉后所有工作区都不放提醒，配置还会保留。' : '现在不会注入任何提醒。'))
      const timing = h('div', { className: 'afr-grid' },
        h(Field, {
          label: '检查间隔（秒）',
          hint: '只是记下来给以后定时用。插件本身没有定时器：每轮要生成回复时才检查一次文件，文件没变就不重读。',
        }, h('input', {
          className: 'afr-input',
          type: 'number',
          min: 1,
          step: 1,
          value: global.pollInterval === undefined || global.pollInterval === null ? '' : String(global.pollInterval),
          disabled,
          onChange: (event) => set('pollInterval', event.target.value),
        })),
        h(Field, { label: '什么时候去读文件', hint: '三种都靠文件大小和修改时间判断有没有变；改了方式也不会另起定时器。' },
          h('select', {
            className: 'afr-input',
            value: global.feedMethod,
            disabled,
            onChange: (event) => set('feedMethod', event.target.value),
          },
            h('option', { value: 'mtime' }, '文件变了就重读（推荐）'),
            h('option', { value: 'poll' }, '按间隔定时重读（配置项，暂不启用定时器）'),
            h('option', { value: 'both' }, '变更时重读，也定时检查（配置项，暂不启用定时器）'))))
      const limits = h('div', { className: 'afr-grid' }, ...LIMIT_FIELDS.map((field) => h(Field, {
        key: field.key,
        label: `${field.label}（${field.unit}）`,
        hint: field.hint,
      }, h('input', {
        className: 'afr-input',
        type: 'number',
        min: 1,
        step: 1,
        placeholder: field.placeholder,
        value: global[field.key] === undefined || global[field.key] === null ? '' : String(global[field.key]),
        disabled,
        onChange: (event) => set(field.key, event.target.value),
      }))))
      return h('div', { className: 'afr-card' },
        h('div', { className: 'afr-label', style: { marginBottom: '6px' } }, '全局设置'),
        onRow,
        timing,
        h('div', { className: 'afr-src' }, limits))
    }

    function WorkspaceCard(props) {
      const { workspace, wIndex, previews, globalEnabled, disabled } = props
      const feedRows = workspace.feeds.length === 0
        ? h('div', { className: 'afr-hint' }, '没有填 feed 文件。')
        : workspace.feeds.map((feed, fIndex) => {
          const preview = previews[`${wIndex}:${fIndex}`]
          return h('div', { className: 'afr-feed-block', key: `feed-${wIndex}-${fIndex}` },
            h('div', { className: 'afr-src-line' },
              h('span', { className: 'afr-src-path' }, feed.path || '（空路径）'),
              feed.mode !== 'auto' ? h('span', { className: 'afr-badge' }, feed.mode === 'text' ? '整段文本' : '标准待办') : null),
            previewNode(preview))
        })
      const promptPreview = previews[`${wIndex}:prompt`]
      const promptBlock = workspace.prompt.path
        ? h('div', { className: 'afr-feed-block' },
            h('div', { className: 'afr-src-line' },
              h('span', { className: 'afr-src-path' }, workspace.prompt.path),
              workspace.prompt.title ? h('span', { className: 'afr-badge' }, workspace.prompt.title) : null,
              workspace.prompt.mode !== 'auto' ? h('span', { className: 'afr-badge' }, workspace.prompt.mode === 'text' ? '整段文本' : '标准待办') : null),
            previewNode(promptPreview))
        : h('div', { className: 'afr-hint' }, '没指定提示文件：这个工作区只用 feed。')
      const usable = workspace.enabled && workspace.inject && globalEnabled
      const stateBadge = !workspace.enabled
        ? h('span', { className: 'afr-badge is-quiet' }, '已停用')
        : !workspace.inject
          ? h('span', { className: 'afr-badge is-warn' }, '不注入')
          : globalEnabled
            ? h('span', { className: 'afr-badge is-ok' }, '会提醒')
            : h('span', { className: 'afr-badge is-warn' }, '总开关关着')
      return h('div', { className: `afr-card${workspace.enabled ? '' : ' is-off'}` },
        h('div', { className: 'afr-ws-head' },
          h('div', { style: { minWidth: 0 } },
            h('div', null,
              h('span', { className: 'afr-ws-name' }, workspace.name || '（没填名称）'),
              h('span', { className: 'afr-ws-badges' },
                stateBadge,
                h('span', { className: 'afr-badge is-quiet' }, PRIORITY_TEXT[workspace.priority] || '优先级：普通'),
                workspace.sessionScope === 'selected'
                  ? h('span', { className: `afr-badge ${(workspace.sessionIds || []).length === 0 ? 'is-warn' : 'is-quiet'}` },
                      (workspace.sessionIds || []).length === 0 ? '仅指定 0 个会话（不提醒）' : `仅指定 ${workspace.sessionIds.length} 个会话`)
                  : h('span', { className: 'afr-badge is-quiet' }, '全部会话'))),
            h('div', { className: 'afr-ws-path' }, workspace.path || '（没填根目录）')),
          h('div', { className: 'afr-ws-controls' },
            h('label', { className: 'afr-switch' },
              h('input', {
                type: 'checkbox',
                checked: workspace.enabled,
                disabled,
                'aria-label': `启用或停用 ${workspace.name || '这个工作区'}`,
                onChange: (event) => props.onToggle(event.target.checked),
              }),
              h('span', null, workspace.enabled ? '已启用' : '未启用')),
            h('button', {
              type: 'button',
              className: 'afr-btn afr-btn-small',
              disabled,
              onClick: props.onEdit,
            }, '编辑'),
            h('button', {
              type: 'button',
              className: 'afr-btn afr-btn-small afr-btn-danger afr-btn-ghost',
              disabled,
              onClick: props.onRemove,
            }, '删除'))),
        h('div', { className: 'afr-src' },
          h('div', { className: 'afr-label' }, 'feed 来源（这个工作区的待办文件）'),
          feedRows),
        h('div', { className: 'afr-src' },
          h('div', { className: 'afr-label' }, '提示文件（这个工作区自己的一份说明，可留空）'),
          promptBlock),
        workspace.title && workspace.title !== workspace.name
          ? h('div', { className: 'afr-note' }, `提醒里的小标题用「${workspace.title}」。`)
          : null,
        usable ? null : h('div', { className: 'afr-note' }, '这个工作区现在不会给 AI 放提醒。'))
    }

    function shortSessionId(value) {
      const text = typeof value === 'string' ? value.trim() : ''
      if (text === '') return ''
      const stem = /^session-/i.test(text) ? text.slice(8) : text
      return (stem.split('-')[0] || stem).slice(0, 8)
    }

    function SessionPicker(props) {
      const { workspacePath, scope, selectedIds } = props
      const target = useMemo(() => endpoint(), [])
      const selected = Array.isArray(selectedIds) ? selectedIds : []
      const [sessions, setSessions] = useState([])
      const [loading, setLoading] = useState(false)
      const [notice, setNotice] = useState('')
      const [query, setQuery] = useState('')
      const [manualId, setManualId] = useState('')
      const [manualNotice, setManualNotice] = useState('')
      const isSelected = scope === 'selected'

      useEffect(() => {
        if (!isSelected) return undefined
        const rawPath = typeof workspacePath === 'string' ? workspacePath.trim() : ''
        if (rawPath === '') {
          setSessions([])
          setNotice('先填好工作区根目录，再勾选会话。')
          setLoading(false)
          return undefined
        }
        if (!target) {
          setSessions([])
          setNotice('设置接口没有注入；仍可在下面手动填写完整会话 ID。')
          setLoading(false)
          return undefined
        }
        let cancelled = false
        setLoading(true)
        setNotice('')
        const action = `sessions?workspace=${encodeURIComponent(rawPath)}&q=${encodeURIComponent(query.trim())}`
        Promise.resolve(apiCall(target, action)).then((data) => {
          if (cancelled) return
          if (!data || data.ok === false) {
            setSessions([])
            setNotice(Array.isArray(data?.errors) ? data.errors.join('；') : '读取会话列表失败；仍可在下面手动填写完整会话 ID。')
            return
          }
          setSessions(Array.isArray(data.sessions) ? data.sessions : [])
          setNotice(typeof data.message === 'string' ? data.message : '')
        }).catch((error) => {
          if (cancelled) return
          setSessions([])
          setNotice(`读取会话列表失败：${String(error?.message || error)}；仍可在下面手动填写完整会话 ID。`)
        }).finally(() => {
          if (!cancelled) setLoading(false)
        })
        return () => { cancelled = true }
      }, [isSelected, workspacePath, query, target])

      const toggle = (id, checked) => {
        props.onChange({
          sessionIds: checked
            ? [...selected.filter((value) => value !== id), id]
            : selected.filter((value) => value !== id),
        })
      }
      const removeId = (id) => props.onChange({ sessionIds: selected.filter((value) => value !== id) })
      const addManual = () => {
        const id = manualId.trim()
        if (id === '') {
          setManualNotice('请先填写完整会话 ID。')
          return
        }
        if (id.length > 256) {
          setManualNotice('会话 ID 太长了，请核对后再填。')
          return
        }
        if (!selected.includes(id)) props.onChange({ sessionIds: [...selected, id] })
        setManualId('')
        setManualNotice('')
      }

      const scopeControl = h('div', { className: 'afr-field' },
        h('span', { className: 'afr-label' }, '提醒范围'),
        h('div', { role: 'radiogroup', 'aria-label': '提醒范围' },
          h('label', { className: 'afr-switch', style: { display: 'flex', marginBottom: '4px' } },
            h('input', {
              type: 'radio',
              name: 'afr-session-scope',
              checked: !isSelected,
              onChange: () => props.onChange({ sessionScope: 'all' }),
            }),
            h('span', null, '全部会话（默认，和旧名单一样）')),
          h('label', { className: 'afr-switch', style: { display: 'flex' } },
            h('input', {
              type: 'radio',
              name: 'afr-session-scope',
              checked: isSelected,
              onChange: () => props.onChange({ sessionScope: 'selected' }),
            }),
            h('span', null, '仅指定会话'))),
        h('span', { className: 'afr-hint' },
          isSelected
            ? '只给下面勾选或手动填写的会话发提醒；一个都没选就不会发。子代理会话不会收到。'
            : '这个工作区里所有普通会话都会收到提醒，但子代理会话不会收到。'))

      if (!isSelected) return scopeControl

      const knownIds = new Set(sessions.map((item) => item.id))
      const missingIds = selected.filter((id) => !knownIds.has(id))
      const rows = sessions.map((item) => h('label', {
        key: item.id,
        className: 'afr-session-item',
        title: item.id,
      },
        h('input', {
          type: 'checkbox',
          checked: selected.includes(item.id),
          'aria-label': `选择会话 ${item.title || '（无标题会话）'} ${item.shortId || shortSessionId(item.id)}`,
          onChange: (event) => toggle(item.id, event.target.checked),
        }),
        h('span', { className: 'afr-session-title' }, item.title || '（无标题会话）'),
        h('span', { className: 'afr-badge is-quiet' }, item.shortId || shortSessionId(item.id))))

      const listNode = loading
        ? h('div', { className: 'afr-hint', role: 'status' }, '正在读取会话列表…')
        : sessions.length === 0
          ? h('div', { className: 'afr-hint' },
              query.trim() !== ''
                ? '没有匹配的会话；可以换个关键词，或在下面手动填写完整会话 ID。'
                : '这个工作区下暂时没有可勾选的会话；你仍然可以在下面手动填写完整会话 ID。')
          : h('div', { className: 'afr-session-list', role: 'group', 'aria-label': '可勾选会话' }, ...rows)

      const missingNode = missingIds.length > 0
        ? h('div', { className: 'afr-hint' }, '以下已选 ID 不在当前列表，仍按完整 ID 精确匹配（填错不会放宽到全部会话）：',
            h('div', { className: 'afr-session-missing' }, ...missingIds.map((id) => h('span', {
              key: id,
              className: 'afr-badge is-warn',
              title: id,
            }, `${shortSessionId(id) || id} `,
            h('button', {
              type: 'button',
              className: 'afr-btn afr-btn-small afr-btn-ghost',
              onClick: () => removeId(id),
              'aria-label': `移除已选会话 ${id}`,
            }, '移除')))))
        : null

      const selectedSummary = h('div', { className: 'afr-hint', role: 'status' },
        selected.length === 0
          ? '已选 0 个会话：这个工作区现在不会给任何会话发提醒。'
          : `已选 ${selected.length} 个会话：只有这些完整会话 ID 会收到提醒。`)

      const manualNode = h('div', null,
        h('div', { className: 'afr-session-manual' },
          h('input', {
            className: 'afr-input afr-mono',
            type: 'text',
            spellCheck: false,
            value: manualId,
            placeholder: '手动填写完整会话 ID（精确匹配）',
            'aria-label': '手动输入完整会话 ID',
            onChange: (event) => { setManualId(event.target.value); setManualNotice('') },
          }),
          h('button', { type: 'button', className: 'afr-btn afr-btn-small', onClick: addManual }, '添加完整会话 ID'),
          h('button', {
            type: 'button',
            className: 'afr-btn afr-btn-small afr-btn-danger afr-btn-ghost',
            disabled: selected.length === 0,
            onClick: () => props.onChange({ sessionIds: [] }),
          }, '清空已选会话')),
        h('span', { className: 'afr-hint' }, '手动填写的 ID 必须和宿主会话 ID 完全一致；填错的 ID 不会匹配任何会话，也不会放宽到全部会话。'),
        manualNotice !== '' ? h('div', { className: 'afr-hint', role: 'alert' }, manualNotice) : null)

      return h('div', null,
        scopeControl,
        h('div', { style: { marginTop: '10px' } },
          h('span', { className: 'afr-label' }, '选择要提醒的会话'),
          h('input', {
            className: 'afr-input',
            type: 'search',
            value: query,
            placeholder: '按会话标题或短 ID 搜索',
            'aria-label': '搜索会话',
            onChange: (event) => setQuery(event.target.value),
          }),
          notice !== '' ? h('div', { className: 'afr-hint', role: 'status' }, notice) : null,
          listNode,
          selectedSummary,
          missingNode,
          manualNode))
    }

    function WorkspaceForm(props) {
      const { draft, onChange, onCancel, onSubmit, saving, errors } = props
      const value = draft.value
      // Every edit builds on the latest draft, so several fast edits inside one
      // tick (or a paste that fires change twice) never drop each other.
      const patchValue = (patch) => onChange((current) => {
        if (current === null) return current
        const next = typeof patch === 'function' ? patch(current.value) : patch
        return { ...current, value: { ...current.value, ...next } }
      })
      const set = (patch) => patchValue(patch)
      const setFeed = (fIndex, patch) => patchValue((current) => ({
        feeds: current.feeds.map((feed, index) => index === fIndex ? { ...feed, ...patch } : feed),
      }))
      const addFeed = () => patchValue((current) => ({
        feeds: [...current.feeds, { path: '', title: '', mode: 'auto' }],
      }))
      const removeFeed = (fIndex) => patchValue((current) => ({
        feeds: current.feeds.filter((_, index) => index !== fIndex),
      }))
      const setPrompt = (patch) => patchValue((current) => ({
        prompt: { ...current.prompt, ...patch },
      }))
      const feedRows = value.feeds.map((feed, fIndex) => h('div', { className: 'afr-feed-block', key: `edit-feed-${fIndex}` },
        h('div', { className: 'afr-feed-row' },
          h('div', { className: 'afr-feed-wrap' },
            h('input', {
              className: 'afr-input afr-mono',
              type: 'text',
              spellCheck: false,
              value: feed.path,
              placeholder: '例如，相对根目录：workspace\\workbench\\ai-feed.json；也可以填绝对路径',
              'aria-label': `第 ${fIndex + 1} 条 feed 文件路径`,
              onChange: (event) => setFeed(fIndex, { path: event.target.value }),
            })),
          h('button', {
            type: 'button',
            className: 'afr-btn afr-btn-small afr-btn-danger afr-btn-ghost',
            onClick: () => removeFeed(fIndex),
            'aria-label': '删掉这条 feed 文件',
          }, '删掉')),
        h('div', { className: 'afr-feed-meta' },
          h('input', {
            className: 'afr-input',
            type: 'text',
            value: feed.title,
            placeholder: '小标题（可选，整段文本时当小标题；不填用文件名）',
            onChange: (event) => setFeed(fIndex, { title: event.target.value }),
          }),
          h(SelectMode, { value: feed.mode, onChange: (mode) => setFeed(fIndex, { mode }) }))))
      const body = [
        h('div', { className: 'afr-grid', key: 'identity' },
          h(Field, { label: '工作区名称', hint: '列表里显示的名字，也当提醒的小标题。' },
            h('input', {
              className: 'afr-input',
              type: 'text',
              maxLength: 60,
              value: value.name,
              placeholder: '例如：我的项目',
              onChange: (event) => set({ name: event.target.value }),
            })),
          h(Field, { label: '根目录路径（要绝对路径）', hint: '例如 E:\\我的项目。相对路径的 feed 和提示文件都从这里开始找。' },
            h('input', {
              className: 'afr-input afr-mono',
              type: 'text',
              spellCheck: false,
              value: value.path,
              placeholder: '例如：D:\\work\\demo-workspace',
              onChange: (event) => set({ path: event.target.value }),
            }))),
        h('div', { className: 'afr-feeds', key: 'feeds' },
          h('div', { className: 'afr-row afr-row-tight' },
            h('span', { className: 'afr-label' }, 'feed 来源（这个工作区读哪些待办文件，可多条）'),
            h('button', { type: 'button', className: 'afr-btn afr-btn-small afr-btn-ghost', onClick: addFeed }, '＋ 加一条 feed')),
          value.feeds.length === 0
            ? h('div', { className: 'afr-hint' }, '现在一条都没有；只靠提示文件也能提醒。')
            : feedRows),
        h('div', { className: 'afr-feeds', key: 'prompt' },
          h('div', { className: 'afr-row afr-row-tight' },
            h('span', { className: 'afr-label' }, '提示文件（这个工作区自己的说明，可留空）'),
            h('button', {
              type: 'button',
              className: 'afr-btn afr-btn-small afr-btn-ghost',
              disabled: value.prompt.path === '',
              onClick: () => set({ prompt: { path: '', title: '', mode: 'auto' } }),
            }, '清空')),
          h('input', {
            className: 'afr-input afr-mono',
            type: 'text',
            spellCheck: false,
            value: value.prompt.path,
            placeholder: '例如，相对根目录：workspace\\prompts\\写法.md；也可以填绝对路径',
            'aria-label': '提示文件路径',
            onChange: (event) => setPrompt({ path: event.target.value }),
          }),
          h('div', { className: 'afr-feed-meta', style: { marginTop: '6px' } },
            h('input', {
              className: 'afr-input',
              type: 'text',
              value: value.prompt.title,
              placeholder: '这份提示文件的小标题（可选）',
              onChange: (event) => setPrompt({ title: event.target.value }),
            }),
            h(SelectMode, { value: value.prompt.mode, onChange: (mode) => setPrompt({ mode }) })),
          h('span', { className: 'afr-hint' }, '提醒时会把这份文件的内容连同上面的 feed 一起带给 AI；文件缺了、空了就跳过并记日志，不影响别的来源。')),
        h('div', { className: 'afr-grid', key: 'switches' },
          h(Field, { label: '优先级', hint: '两个工作区指到同一个目录时，用优先级分先后。' },
            h('select', {
              className: 'afr-input',
              value: value.priority,
              onChange: (event) => set({ priority: event.target.value }),
            }, ...PRIORITY_OPTIONS.map((option) => h('option', { key: option.value, value: option.value }, option.label)))),
          h(Field, { label: '提醒的小标题', hint: '标准待办列表的标题；留空用工作区名称。' },
            h('input', {
              className: 'afr-input',
              type: 'text',
              value: value.title,
              placeholder: '工作区监督台',
              onChange: (event) => set({ title: event.target.value }),
            }))),
        h('div', { className: 'afr-feeds', key: 'sessionScope' },
          h(SessionPicker, {
            workspacePath: value.path,
            scope: value.sessionScope,
            selectedIds: value.sessionIds,
            onChange: (patch) => set(patch),
          })),
        h('div', { className: 'afr-row', key: 'toggles', style: { margin: 0 } },
          h('label', { className: 'afr-switch' },
            h('input', {
              type: 'checkbox',
              checked: value.enabled,
              onChange: (event) => set({ enabled: event.target.checked }),
            }),
            h('span', null, '启用这个工作区')),
          h('label', { className: 'afr-switch' },
            h('input', {
              type: 'checkbox',
              checked: value.inject,
              onChange: (event) => set({ inject: event.target.checked }),
            }),
            h('span', null, '真的把提醒放进会话（关掉只保留配置）'))),
      ]
      return h('div', { className: 'afr-modal-layer' },
        h('div', { className: 'afr-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': '工作区设置' },
          h('div', { className: 'afr-modal-head' },
            h('div', null,
              h('h3', { className: 'afr-modal-title' }, draft.index === null ? '添加工作区' : '编辑工作区'),
              h('p', { className: 'afr-sub', style: { marginTop: '2px' } }, '每个工作区各配自己的 feed 和提示文件；其它工作区不受影响。')),
            h('button', {
              type: 'button',
              className: 'afr-btn afr-btn-small afr-btn-ghost',
              onClick: onCancel,
            }, '关闭')),
          h('div', { className: 'afr-modal-body' },
            errorList('这里有需要改的地方', errors),
            ...body),
          h('div', { className: 'afr-modal-foot' },
            h('button', {
              type: 'button',
              className: 'afr-btn afr-btn-primary',
              disabled: saving,
              onClick: onSubmit,
            }, saving ? '处理中…' : '就按这个保存'),
            h('button', { type: 'button', className: 'afr-btn', onClick: onCancel }, '算了，不改了'),
            h('span', { className: 'afr-spacer' }),
            h('span', { className: 'afr-hint', style: { margin: 0 } }, '点“就按这个保存”只改本页草稿；还要点页面底部的“保存”才写进配置文件。'))))
    }

    function ConfirmDialog(props) {
      const { workspace, onCancel, onConfirm } = props
      return h('div', { className: 'afr-modal-layer' },
        h('div', { className: 'afr-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': '删除工作区确认', style: { width: 'min(100%,460px)' } },
          h('div', { className: 'afr-modal-head' },
            h('h3', { className: 'afr-modal-title' }, '把这个工作区从名单里删掉？'),
            h('button', { type: 'button', className: 'afr-btn afr-btn-small afr-btn-ghost', onClick: onCancel }, '关闭')),
          h('div', { className: 'afr-modal-body' },
            h('div', { className: 'afr-path', style: { margin: 0 } },
              h('div', null, workspace.name || '（没填名称）'),
              h('div', null, workspace.path || '（没填根目录）')),
            h('p', { className: 'afr-note', style: { margin: 0 } },
              '只从名单里去掉这一条，不动磁盘上的任何文件，也不影响别的工作区。')),
          h('div', { className: 'afr-modal-foot' },
            h('button', { type: 'button', className: 'afr-btn afr-btn-danger', onClick: onConfirm }, '删掉这一条'),
            h('button', { type: 'button', className: 'afr-btn', onClick: onCancel }, '留着'),
            h('span', { className: 'afr-spacer' }),
            h('span', { className: 'afr-hint', style: { margin: 0 } }, '删完记得点页面底部的“保存”。'))))
    }

    function SettingsPage() {
      useStyle()
      const target = useMemo(() => endpoint(), [])
      const [loading, setLoading] = useState(true)
      const [saving, setSaving] = useState(false)
      const [dirty, setDirty] = useState(false)
      const [global, setGlobal] = useState(defaultGlobal)
      const [workspaces, setWorkspaces] = useState([])
      const [previews, setPreviews] = useState({})
      const [errors, setErrors] = useState([])
      const [warnings, setWarnings] = useState([])
      const [filePath, setFilePath] = useState('')
      const [notice, setNotice] = useState('')
      const [draft, setDraft] = useState(null)
      const [pendingDelete, setPendingDelete] = useState(null)

      const applyData = useCallback((data) => {
        setGlobal(cloneGlobal(data?.global))
        setWorkspaces((Array.isArray(data?.workspaces) ? data.workspaces : []).map(cloneWorkspace))
        setPreviews(data?.previews || {})
        setFilePath(typeof data?.filePath === 'string' ? data.filePath : '')
        setErrors(Array.isArray(data?.errors) ? data.errors : [])
        setWarnings(Array.isArray(data?.warnings) ? data.warnings : [])
        setDirty(false)
      }, [])

      const load = useCallback(async (showNotice = false) => {
        if (!target) {
          setErrors(['设置接口没有注入：请刷新 DSH 页面，或关掉 DSH 窗口重开后再试。'])
          setLoading(false)
          return
        }
        setLoading(true)
        const data = await apiCall(target, 'state')
        if (!data?.ok) {
          setErrors(Array.isArray(data?.errors) ? data.errors : ['读取配置失败'])
          setLoading(false)
          return
        }
        applyData(data)
        setNotice(showNotice ? '已重新读了一遍当前名单。' : '')
        setLoading(false)
      }, [applyData, target])

      useEffect(() => {
        void load(false)
      }, [load])

      const changeGlobal = useCallback((next) => {
        setGlobal(next)
        setDirty(true)
        setNotice('')
      }, [])

      const changeWorkspaces = useCallback((updater) => {
        setWorkspaces(updater)
        setPreviews({})
        setDirty(true)
        setNotice('')
      }, [])

      const toggleWorkspace = (wIndex, enabled) => {
        changeWorkspaces((current) => current.map((workspace, index) => index === wIndex ? { ...workspace, enabled } : workspace))
      }
      const removeWorkspace = (wIndex) => {
        changeWorkspaces((current) => current.filter((_, index) => index !== wIndex))
        setPendingDelete(null)
      }
      const openEditor = (wIndex) => {
        if (wIndex === null) setDraft({ index: null, value: blankWorkspace() })
        else setDraft({ index: wIndex, value: cloneWorkspace(workspaces[wIndex]) })
      }
      const submitEditor = () => {
        if (draft === null) return
        const value = draft.value
        if (String(value.name).trim() === '') {
          setNotice('先给工作区起个名字，方便在列表里认出它。')
          return
        }
        changeWorkspaces((current) => draft.index === null
          ? [...current, value]
          : current.map((workspace, index) => index === draft.index ? value : workspace))
        setDraft(null)
        setNotice('')
      }

      const payload = useCallback(() => ({
        global: globalPayload(global),
        workspaces,
      }), [global, workspaces])

      const validate = useCallback(async () => {
        if (!target) return
        setSaving(true)
        setNotice('')
        try {
          const data = await apiCall(target, 'validate', payload())
          if (data?.ok === false) {
            setErrors(Array.isArray(data?.errors) ? data.errors : ['校验没通过'])
          } else {
            setErrors(Array.isArray(data?.errors) ? data.errors : [])
            setWarnings(Array.isArray(data?.warnings) ? data.warnings : [])
            setPreviews(data?.previews || {})
            if ((data?.errors || []).length === 0) setNotice('检查过了，都能读，可以保存。')
          }
        } finally {
          setSaving(false)
        }
      }, [payload, target])

      const save = useCallback(async () => {
        if (!target) return
        setSaving(true)
        setNotice('')
        try {
          const data = await apiCall(target, 'save', payload())
          if (!data?.ok) {
            setErrors(Array.isArray(data?.errors) ? data.errors : ['保存失败'])
            setWarnings(Array.isArray(data?.warnings) ? data.warnings : [])
            setPreviews(data?.previews || {})
            return
          }
          applyData(data)
          setNotice('已保存。下一次 AI 要写回复时，所有会话都会按新名单重新判断；不用新建会话，也不会主动唤醒空闲会话。')
        } finally {
          setSaving(false)
        }
      }, [applyData, payload, target])

      const reload = useCallback(async () => {
        if (dirty && typeof window !== 'undefined' && typeof window.confirm === 'function'
          && !window.confirm('放弃还没保存的修改，重新读一遍名单？')) return
        setNotice('')
        await load(true)
      }, [dirty, load])

      if (!target) {
        return h('section', { 'data-dsh-afr': '', style: { padding: '2px 0' } },
          h('h2', { className: 'afr-title' }, '黑猪ai提醒'),
          h('div', { className: 'afr-notice is-error', role: 'alert' },
            '设置接口没有注入。请刷新页面；还不行就关掉 DSH 窗口重开后再试。'))
      }

      const header = h('div', { className: 'afr-head' },
        h('div', null,
          h('h2', { className: 'afr-title' }, '黑猪ai提醒'),
          h('p', { className: 'afr-sub' },
            '每个工作区看自己的待办，配自己的提示文件，并可选择「全部会话」或「仅指定会话」。只有这里启用的工作区且匹配会话范围的会话才会收到提醒；文件可以是任意文本或 JSON。')))
      const fileRow = filePath
        ? h('div', { className: 'afr-path', title: '全局名单文件' }, filePath)
        : null
      const toolbar = h('div', { className: 'afr-toolbar' },
        h('button', {
          type: 'button', className: 'afr-btn afr-btn-primary', onClick: () => openEditor(null),
          disabled: loading || saving,
        }, '＋ 添加工作区'),
        h('button', {
          type: 'button', className: 'afr-btn', onClick: reload,
          disabled: loading || saving,
        }, '重新读一遍'),
        h('span', { className: 'afr-spacer' }),
        h('span', { className: 'afr-hint', style: { margin: 0 } },
          `现在有 ${workspaces.length} 个工作区，${workspaces.filter((item) => item.enabled && item.inject).length} 个会提醒。`))
      const globalCard = loading ? null : h(GlobalCard, {
        global,
        onChange: changeGlobal,
        disabled: loading || saving,
      })
      const ruleNote = h('div', { className: 'afr-notice', role: 'note' },
        h('strong', null, '怎么算生效'),
        h('div', { className: 'afr-note' },
          '插件不另起定时器、不主动唤醒空闲会话：AI 本来就要写下一轮回复时，才会读这个工作区的待办文件，把内容放进它的上下文。会话在子目录里也用所属工作区的配置；嵌套时取路径更深的那一条。'))
      const loadingNode = loading ? h('div', { className: 'afr-loading' }, '正在读取名单…') : null
      const emptyNode = !loading && workspaces.length === 0
        ? h('div', { className: 'afr-empty' }, '名单是空的：所有工作区都不会收到提醒。点“添加工作区”开始。')
        : null
      const cards = workspaces.map((workspace, wIndex) => h(WorkspaceCard, {
        key: `workspace-${wIndex}`,
        workspace,
        wIndex,
        previews,
        globalEnabled: global.enabled,
        disabled: loading || saving,
        onToggle: (enabled) => toggleWorkspace(wIndex, enabled),
        onEdit: () => openEditor(wIndex),
        onRemove: () => setPendingDelete(wIndex),
      }))
      const errorsNode = errorList('把这些改好才能保存', errors)
      const warningsNode = warnings.length > 0
        ? h('div', { className: 'afr-notice is-warn', role: 'status' },
            h('strong', null, '提醒一下'),
            h('ul', null, warnings.map((warning, index) => h('li', { key: index }, String(warning)))))
        : null
      const noticeNode = notice
        ? h('div', { className: `afr-notice ${errors.length ? 'is-warn' : 'is-ok'}`, role: 'status' },
            h('span', null, notice))
        : null
      const footer = h('div', { className: 'afr-foot' },
        h('button', {
          type: 'button', className: 'afr-btn afr-btn-primary', onClick: save,
          disabled: loading || saving,
        }, saving ? '保存中…' : '保存'),
        h('button', {
          type: 'button', className: 'afr-btn', onClick: validate,
          disabled: loading || saving || !dirty,
        }, '先检查一遍'),
        h('span', { className: 'afr-note', style: { margin: 0 } },
          dirty ? '还有没保存的修改。' : '改动不会自己保存。'))
      const children = [
        header, fileRow, toolbar, globalCard, ruleNote, loadingNode, emptyNode,
        ...cards, errorsNode, warningsNode, noticeNode, footer,
      ].filter(Boolean)
      const dialogs = [
        draft === null ? null : h(WorkspaceForm, {
          key: 'workspace-form',
          draft,
          saving,
          errors,
          onChange: setDraft,
          onCancel: () => setDraft(null),
          onSubmit: submitEditor,
        }),
        pendingDelete === null || workspaces[pendingDelete] === undefined ? null : h(ConfirmDialog, {
          key: 'delete-confirm',
          workspace: workspaces[pendingDelete],
          onCancel: () => setPendingDelete(null),
          onConfirm: () => removeWorkspace(pendingDelete),
        }),
      ].filter(Boolean)
      return h('section', { 'data-dsh-afr': '', style: { padding: '2px 0' } }, ...children, ...dialogs)
    }

    function SectionIcon({ size }) {
      const edge = size || 16
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 36 36', 'aria-hidden': true,
        style: { display: 'block' },
      },
      h('path', {
        d: 'M7.5 5.5h21A3.5 3.5 0 0 1 32 9v13a3.5 3.5 0 0 1-3.5 3.5h-11l-7.1 4.6c-.75.49-1.9-.05-1.9-1.03V25.5H7.5A3.5 3.5 0 0 1 4 22V9a3.5 3.5 0 0 1 3.5-3.5Z',
        fill: 'currentColor',
      }),
      h('path', {
        d: 'M11 11.5h14a1.25 1.25 0 0 1 0 2.5H11a1.25 1.25 0 0 1 0-2.5Zm0 4.8h9.5a1.25 1.25 0 0 1 0 2.5H11a1.25 1.25 0 0 1 0-2.5Z',
        fill: 'var(--dsw-alias-bg-layer-1)',
      }))
    }

    function apply(ctx) {
      const disposeSection = ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: 'dsh-ai-feed-reminder',
        order: 46,
        label: () => '黑猪ai提醒',
      }, SettingsPage))
      const disposeIcon = ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
        name: 'settings.section.icon',
        id: 'dsh-ai-feed-reminder',
        order: 46,
      }, SectionIcon))
      const disposeBundle = ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config',
        key: 'dsh-blackpig-ai-feed-reminder',
      }, (ownerProps = {}) => ownerProps.view === 'page' ? h(SettingsPage) : null))
      return () => {
        for (const dispose of [disposeBundle, disposeIcon, disposeSection]) {
          try {
            if (typeof dispose === 'function') dispose()
          } catch {
            // A closed slot declaration already removed its contributions.
          }
        }
      }
    }

    return { apply, inject: ['slots'] }
  },
})
