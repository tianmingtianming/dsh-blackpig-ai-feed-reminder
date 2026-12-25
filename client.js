window.__ModuleLoader__.load({
  id: 'dsh-blackpig-ai-feed-reminder',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useState } = React

    const TOKEN_HEADER = 'x-dsh-ai-feed-reminder-token'
    const DEFAULT_NAME = '工作区监督台'
    const DEFAULT_FEED_PATH = 'workspace/workbench/ai-feed.json'
    const DEFAULT_MAX_ITEMS = 30
    const DEFAULT_MAX_CHARS = 6000
    const DEFAULT_MAX_TEXT_CHARS = 4000
    const DEFAULT_MAX_FEED_BYTES = 1048576

    const CSS = `
[data-dsh-afr]{--afr-bg:#f5f6f7;--afr-card:#ffffff;--afr-border:#e6e8eb;--afr-border-soft:#f0f1f3;--afr-text:#1f2328;--afr-text-2:#4b5563;--afr-muted:#6b7280;--afr-faint:#9ca3af;--afr-green:#16a34a;--afr-red:#dc2626;--afr-amber:#d97706;--afr-black:#000000;--afr-mono:ui-monospace,"Cascadia Mono","SFMono-Regular",Consolas,Menlo,monospace;background:var(--afr-bg);color:var(--afr-text);font-family:"Segoe UI","Microsoft YaHei",system-ui,-apple-system,sans-serif;font-size:14px;line-height:1.55;-webkit-font-smoothing:antialiased}
[data-dsh-afr] *,[data-dsh-afr] *::before,[data-dsh-afr] *::after{box-sizing:border-box}
[data-dsh-afr] button,[data-dsh-afr] input{font:inherit}
[data-dsh-afr] .afr-page{max-width:900px;margin:0 auto;padding:38px 24px 44px}
[data-dsh-afr] .afr-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px}
[data-dsh-afr] .afr-title{margin:0;font-size:20px;line-height:28px;font-weight:700;letter-spacing:-.01em}
[data-dsh-afr] .afr-sub{margin:5px 0 0;font-size:13px;line-height:20px;color:var(--afr-muted)}
[data-dsh-afr] .afr-master{display:flex;align-items:center;gap:9px;flex:none;padding-top:4px;font-size:13px;line-height:20px;color:var(--afr-muted)}
[data-dsh-afr] .afr-master-state{color:#374151;min-width:3em}
[data-dsh-afr] .afr-switch{position:relative;display:inline-flex;align-items:center;gap:8px;cursor:pointer;user-select:none}
[data-dsh-afr] .afr-switch input{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
[data-dsh-afr] .afr-switch-track{position:relative;display:inline-block;flex:none;width:34px;height:20px;border-radius:999px;background:#d5d8dd;transition:background .18s ease}
[data-dsh-afr] .afr-switch-track::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.2);transition:transform .18s ease}
[data-dsh-afr] .afr-switch input:checked + .afr-switch-track{background:var(--afr-green)}
[data-dsh-afr] .afr-switch input:checked + .afr-switch-track::after{transform:translateX(14px)}
[data-dsh-afr] .afr-switch input:focus-visible + .afr-switch-track{outline:2px solid var(--afr-black);outline-offset:2px}
[data-dsh-afr] .afr-switch input:disabled + .afr-switch-track{opacity:.55}
[data-dsh-afr] .afr-switch-text{font-size:12px;line-height:20px;color:#4b5563;white-space:nowrap}
[data-dsh-afr] .afr-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:36px;padding:0 14px;border:1px solid #e2e5e9;border-radius:9px;background:#fff;color:#374151;font-size:13px;line-height:1;font-weight:500;white-space:nowrap;cursor:pointer;transition:background .15s ease,border-color .15s ease}
[data-dsh-afr] .afr-btn:hover{background:#f9fafb;border-color:#d7dbe0}
[data-dsh-afr] .afr-btn:active{background:#f3f4f6}
[data-dsh-afr] .afr-btn:focus-visible{outline:2px solid var(--afr-black);outline-offset:2px}
[data-dsh-afr] .afr-btn:disabled{opacity:.5;cursor:default}
[data-dsh-afr] .afr-btn-primary{border-color:#000;background:#000;color:#fff}
[data-dsh-afr] .afr-btn-primary:hover{border-color:#1c1c1c;background:#1c1c1c}
[data-dsh-afr] .afr-btn-primary:active{background:#000}
[data-dsh-afr] .afr-btn-sm{height:34px;padding:0 12px}
[data-dsh-afr] .afr-btn-danger{border-color:#f1c4c4;background:#fff;color:var(--afr-red)}
[data-dsh-afr] .afr-btn-danger:hover{border-color:#eaa9a9;background:#fef2f2}
[data-dsh-afr] .afr-text-btn{border:0;background:none;padding:4px 6px;border-radius:6px;font-size:12.5px;line-height:20px;color:var(--afr-muted);white-space:nowrap;cursor:pointer;transition:background .15s ease,color .15s ease}
[data-dsh-afr] .afr-text-btn:hover{background:#f3f4f6;color:var(--afr-text)}
[data-dsh-afr] .afr-text-btn.afr-danger:hover{background:#fef2f2;color:var(--afr-red)}
[data-dsh-afr] .afr-text-btn:focus-visible{outline:2px solid var(--afr-black);outline-offset:1px}
[data-dsh-afr] .afr-text-btn:disabled{opacity:.5;cursor:default}
[data-dsh-afr] .afr-toolbar{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:20px 0 14px}
[data-dsh-afr] .afr-summary{margin:0;font-size:13px;line-height:20px;color:var(--afr-muted)}
[data-dsh-afr] .afr-summary.is-warn{color:var(--afr-amber)}
[data-dsh-afr] .afr-toolbar-actions{display:flex;align-items:center;gap:8px;flex:none}
[data-dsh-afr] .afr-cards{display:flex;flex-direction:column;gap:12px}
[data-dsh-afr] .afr-card{padding:18px 20px;background:var(--afr-card);border:1px solid var(--afr-border);border-radius:12px;transition:background .18s ease,border-color .18s ease}
[data-dsh-afr] .afr-card:hover{border-color:#dcdfe4}
[data-dsh-afr] .afr-ws-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}
[data-dsh-afr] .afr-ws-ident{min-width:0}
[data-dsh-afr] .afr-ws-name{margin:0;font-size:15px;line-height:22px;font-weight:600;color:var(--afr-text)}
[data-dsh-afr] .afr-ws-path{margin-top:3px;font-family:var(--afr-mono);font-size:12px;line-height:18px;color:var(--afr-muted);overflow-wrap:anywhere}
[data-dsh-afr] .afr-ws-actions{display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-end;gap:2px 3px;flex:none;padding-top:1px}
[data-dsh-afr] .afr-ws-actions .afr-switch{margin-right:7px}
[data-dsh-afr] .afr-ws-actions .afr-switch-text{min-width:3em}
[data-dsh-afr] .afr-ws-body{display:flex;flex-direction:column;gap:7px;margin-top:13px}
[data-dsh-afr] .afr-meta-row{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;min-height:22px;font-size:13px;line-height:20px}
[data-dsh-afr] .afr-meta-label{flex:none;width:58px;font-size:12px;line-height:20px;color:var(--afr-faint)}
[data-dsh-afr] .afr-meta-value{color:var(--afr-text-2)}
[data-dsh-afr] .afr-code{display:inline-block;max-width:100%;padding:2px 7px;border-radius:6px;background:#f5f6f8;color:#3f4650;font-family:var(--afr-mono);font-size:12px;line-height:18px;overflow-wrap:anywhere}
[data-dsh-afr] .afr-more{font-size:12px;line-height:18px;color:var(--afr-faint);white-space:nowrap}
[data-dsh-afr] .afr-badge{display:inline-flex;align-items:center;height:21px;padding:0 8px;border-radius:999px;font-size:11px;line-height:1;white-space:nowrap}
[data-dsh-afr] .afr-badge.ok{color:var(--afr-green);background:#ecfdf3}
[data-dsh-afr] .afr-badge.err{color:var(--afr-red);background:#fef2f2}
[data-dsh-afr] .afr-status{display:flex;align-items:center;gap:8px;margin-top:13px;padding-top:12px;border-top:1px solid var(--afr-border-soft);font-size:13px;line-height:20px;color:var(--afr-text-2)}
[data-dsh-afr] .afr-dot{display:inline-block;flex:none;width:7px;height:7px;border-radius:50%}
[data-dsh-afr] .afr-dot.ok{background:var(--afr-green)}
[data-dsh-afr] .afr-dot.off{background:#c3c7ce}
[data-dsh-afr] .afr-dot.err{background:var(--afr-red)}
[data-dsh-afr] .afr-card.is-off{background:#fbfbfc}
[data-dsh-afr] .afr-card.is-off .afr-ws-name,[data-dsh-afr] .afr-card.is-off .afr-ws-path,[data-dsh-afr] .afr-card.is-off .afr-meta-value,[data-dsh-afr] .afr-card.is-off .afr-code,[data-dsh-afr] .afr-card.is-off .afr-status,[data-dsh-afr] .afr-card.is-off .afr-more,[data-dsh-afr] .afr-card.is-off .afr-ws-actions .afr-switch-text{color:var(--afr-faint)}
[data-dsh-afr] .afr-card.is-off .afr-meta-label{color:#c1c6ce}
[data-dsh-afr] .afr-card.is-off .afr-badge{display:none}
[data-dsh-afr] .afr-advanced{margin-top:18px;background:var(--afr-card);border:1px solid var(--afr-border);border-radius:12px}
[data-dsh-afr] .afr-advanced > summary{display:flex;align-items:center;gap:9px;padding:14px 18px;list-style:none;font-size:13px;line-height:20px;font-weight:500;color:var(--afr-text-2);cursor:pointer;user-select:none}
[data-dsh-afr] .afr-advanced > summary::-webkit-details-marker{display:none}
[data-dsh-afr] .afr-advanced > summary::before{content:"";flex:none;width:6px;height:6px;border-right:1.5px solid #aab0b9;border-bottom:1.5px solid #aab0b9;transform:rotate(-45deg);transition:transform .16s ease}
[data-dsh-afr] .afr-advanced[open] > summary::before{transform:rotate(45deg)}
[data-dsh-afr] .afr-advanced > summary:hover{color:var(--afr-text)}
[data-dsh-afr] .afr-advanced > summary:focus-visible{outline:2px solid var(--afr-black);outline-offset:-3px;border-radius:12px}
[data-dsh-afr] .afr-advanced[open] > summary{border-bottom:1px solid var(--afr-border-soft)}
[data-dsh-afr] .afr-adv-body{padding:16px 18px 18px}
[data-dsh-afr] .afr-adv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 16px}
[data-dsh-afr] .afr-adv-field{display:flex;flex-direction:column;gap:6px;min-width:0}
[data-dsh-afr] .afr-adv-label{font-size:12px;line-height:18px;color:var(--afr-muted)}
[data-dsh-afr] .afr-unit-input{display:flex;align-items:center;height:36px;border:1px solid #e2e5e9;border-radius:8px;background:#fff;transition:border-color .15s ease,box-shadow .15s ease}
[data-dsh-afr] .afr-unit-input:hover{border-color:#cfd4da}
[data-dsh-afr] .afr-unit-input:focus-within{border-color:var(--afr-black);box-shadow:0 0 0 3px rgba(17,24,39,.08)}
[data-dsh-afr] .afr-unit-input input{flex:1;min-width:0;height:100%;padding:0 4px 0 11px;border:0;outline:none;background:transparent;color:var(--afr-text);font-size:13px;-moz-appearance:textfield;appearance:textfield}
[data-dsh-afr] .afr-unit-input input::-webkit-outer-spin-button,[data-dsh-afr] .afr-unit-input input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
[data-dsh-afr] .afr-unit-input input:disabled{opacity:.6}
[data-dsh-afr] .afr-unit{flex:none;padding:0 11px 0 4px;font-size:12px;color:var(--afr-faint);white-space:nowrap}
[data-dsh-afr] .afr-adv-note{margin:12px 0 0;font-size:12px;line-height:19px;color:var(--afr-faint)}
[data-dsh-afr] .afr-adv-note + .afr-adv-note{margin-top:3px}
[data-dsh-afr] .afr-foot{margin:22px 0 0;font-size:12px;line-height:1.9;color:var(--afr-faint)}
[data-dsh-afr] .afr-empty{padding:26px 16px;text-align:center;border:1px dashed #d9dde3;border-radius:12px;color:var(--afr-faint);font-size:13px}
[data-dsh-afr] .afr-loading{padding:8px 2px 14px;color:var(--afr-faint);font-size:13px}
[data-dsh-afr] .afr-error{margin:0 0 14px;padding:12px 14px;border:1px solid #f2c7c7;border-radius:10px;background:#fef2f2;color:#b91c1c;font-size:13px;line-height:20px}
[data-dsh-afr] .afr-error ul{margin:0;padding-left:18px}
[data-dsh-afr] .afr-error li + li{margin-top:3px}
[data-dsh-afr] .afr-modal-layer{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-start;justify-content:center;padding:64px 16px 40px;overflow-y:auto;background:rgba(17,24,39,.46)}
[data-dsh-afr] .afr-modal{width:560px;max-width:100%;margin:0 auto;flex:none;background:#fff;border:1px solid rgba(17,24,39,.06);border-radius:14px;box-shadow:0 24px 64px rgba(15,23,42,.24)}
[data-dsh-afr] .afr-modal-sm{width:460px}
[data-dsh-afr] .afr-modal-head{padding:20px 22px 0}
[data-dsh-afr] .afr-modal-title{margin:0;font-size:17px;line-height:24px;font-weight:600;color:var(--afr-text)}
[data-dsh-afr] .afr-modal-body{display:flex;flex-direction:column;gap:16px;padding:16px 22px 18px}
[data-dsh-afr] .afr-modal-foot{display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:14px 22px 18px;border-top:1px solid var(--afr-border-soft)}
[data-dsh-afr] .afr-field{display:flex;flex-direction:column;gap:6px;min-width:0}
[data-dsh-afr] .afr-field-label{font-size:13px;line-height:20px;font-weight:500;color:#374151}
[data-dsh-afr] .afr-hint{margin:0;font-size:12px;line-height:18px;color:var(--afr-muted)}
[data-dsh-afr] .afr-input{width:100%;height:36px;padding:0 11px;border:1px solid #e2e5e9;border-radius:8px;background:#fff;color:var(--afr-text);font-size:13px;outline:none;transition:border-color .15s ease,box-shadow .15s ease}
[data-dsh-afr] .afr-input:hover{border-color:#cfd4da}
[data-dsh-afr] .afr-input:focus{border-color:var(--afr-black);box-shadow:0 0 0 3px rgba(17,24,39,.08)}
[data-dsh-afr] .afr-input::placeholder{color:#b7bdc6}
[data-dsh-afr] .afr-input:disabled{opacity:.6}
[data-dsh-afr] .afr-mono{font-family:var(--afr-mono);font-size:12px}
[data-dsh-afr] .afr-feed-rows{display:flex;flex-direction:column;gap:8px}
[data-dsh-afr] .afr-feed-row{display:flex;align-items:center;gap:8px}
[data-dsh-afr] .afr-feed-row .afr-input{flex:1;min-width:0}
[data-dsh-afr] .afr-add-btn{align-self:flex-start;padding:1px 0;border:0;border-radius:4px;background:none;font-size:12.5px;line-height:20px;color:#4b5563;cursor:pointer}
[data-dsh-afr] .afr-add-btn:hover{color:var(--afr-text)}
[data-dsh-afr] .afr-add-btn:focus-visible{outline:2px solid var(--afr-black);outline-offset:2px}
[data-dsh-afr] .afr-add-btn:disabled{opacity:.5;cursor:default}
[data-dsh-afr] .afr-radio-group{display:flex;align-items:center;flex-wrap:wrap;gap:8px 22px;padding:1px 0 2px}
[data-dsh-afr] .afr-radio{display:inline-flex;align-items:center;gap:7px;font-size:13px;line-height:20px;color:#374151;cursor:pointer}
[data-dsh-afr] .afr-radio input{flex:none;width:15px;height:15px;margin:0;accent-color:var(--afr-black);cursor:pointer}
[data-dsh-afr] .afr-radio input:disabled{cursor:default}
[data-dsh-afr] .afr-session-panel{display:flex;flex-direction:column;gap:9px}
[data-dsh-afr] .afr-session-panel .afr-input{height:34px}
[data-dsh-afr] .afr-session-list{border:1px solid #eceef1;border-radius:10px;overflow:hidden}
[data-dsh-afr] .afr-session-item{display:flex;align-items:center;gap:9px;padding:9px 11px;border-bottom:1px solid #f3f4f6;background:#fff;cursor:pointer}
[data-dsh-afr] .afr-session-item:last-child{border-bottom:0}
[data-dsh-afr] .afr-session-item:hover{background:#fafbfc}
[data-dsh-afr] .afr-session-item input{flex:none;width:15px;height:15px;margin:0;accent-color:var(--afr-black);cursor:pointer}
[data-dsh-afr] .afr-session-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:20px;color:#374151}
[data-dsh-afr] .afr-session-id{flex:none;color:var(--afr-faint);font-family:var(--afr-mono);font-size:11.5px;line-height:20px}
[data-dsh-afr] .afr-session-summary{margin:0;font-size:12px;line-height:18px;color:var(--afr-muted)}
[data-dsh-afr] .afr-manual{font-size:12px}
[data-dsh-afr] .afr-manual > summary{display:inline-flex;align-items:center;gap:6px;padding:2px 0;list-style:none;font-size:12px;line-height:20px;color:var(--afr-muted);border-radius:4px;cursor:pointer;user-select:none}
[data-dsh-afr] .afr-manual > summary::-webkit-details-marker{display:none}
[data-dsh-afr] .afr-manual > summary::before{content:"";flex:none;width:5px;height:5px;border-right:1.5px solid #b3b9c2;border-bottom:1.5px solid #b3b9c2;transform:rotate(-45deg);transition:transform .16s ease}
[data-dsh-afr] .afr-manual[open] > summary::before{transform:rotate(45deg)}
[data-dsh-afr] .afr-manual > summary:hover{color:var(--afr-text)}
[data-dsh-afr] .afr-manual > summary:focus-visible{outline:2px solid var(--afr-black);outline-offset:2px}
[data-dsh-afr] .afr-manual-body{display:flex;align-items:center;gap:8px;margin-top:8px}
[data-dsh-afr] .afr-manual-body .afr-input{flex:1;min-width:0;height:34px}
[data-dsh-afr] .afr-switch.afr-switch-alone{margin-top:1px}
[data-dsh-afr] .afr-switch.afr-switch-alone .afr-switch-text{font-size:13px;color:#374151}
[data-dsh-afr] .afr-path-box{padding:10px 12px;border:1px solid var(--afr-border);border-radius:10px;background:#fbfbfc;font-size:13px;line-height:20px;color:var(--afr-text-2);overflow-wrap:anywhere}
[data-dsh-afr] .afr-path-box .afr-mono{font-size:12px;color:var(--afr-muted)}
[data-dsh-afr] .afr-toast{position:fixed;left:50%;bottom:34px;z-index:80;max-width:calc(100vw - 32px);padding:10px 16px;border-radius:10px;background:#111827;color:#fff;font-size:13px;line-height:20px;white-space:nowrap;box-shadow:0 12px 32px rgba(15,23,42,.22);opacity:0;transform:translate(-50%,10px);transition:opacity .18s ease,transform .18s ease;pointer-events:none}
[data-dsh-afr] .afr-toast.show{opacity:1;transform:translate(-50%,0)}
@media (max-width:720px){
[data-dsh-afr] .afr-page{padding:28px 16px 36px}
[data-dsh-afr] .afr-head{flex-direction:column;gap:14px}
[data-dsh-afr] .afr-master{padding-top:0}
[data-dsh-afr] .afr-toolbar{flex-direction:column;align-items:stretch;gap:12px}
[data-dsh-afr] .afr-toolbar-actions{width:100%}
[data-dsh-afr] .afr-toolbar-actions .afr-btn{flex:1}
[data-dsh-afr] .afr-ws-head{flex-direction:column;gap:10px}
[data-dsh-afr] .afr-ws-actions{justify-content:flex-start;padding-top:0}
[data-dsh-afr] .afr-adv-grid{grid-template-columns:1fr}
[data-dsh-afr] .afr-modal-layer{padding:24px 12px}
}
`

    const LIMIT_FIELDS = [
      { key: 'maxItems', label: '每轮最多提醒', unit: '条', kind: 'int', min: 1, max: 200, step: 1 },
      { key: 'maxChars', label: '提醒总字数上限', unit: '字', kind: 'int', min: 200, max: 100000, step: 1 },
      { key: 'maxFeedBytes', label: '单个文件最大', unit: 'MB', kind: 'mb', step: 'any' },
      { key: 'maxTextChars', label: '纯文本每份最多', unit: '字', kind: 'int', min: 200, max: 100000, step: 1 },
    ]

    const EMPTY_STATE = {
      filePath: '',
      exists: false,
      global: {
        enabled: true,
        maxItems: DEFAULT_MAX_ITEMS,
        maxChars: DEFAULT_MAX_CHARS,
        maxTextChars: DEFAULT_MAX_TEXT_CHARS,
        maxFeedBytes: DEFAULT_MAX_FEED_BYTES,
      },
      workspaces: [],
      previews: {},
    }

    function errorText(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function useStyle() {
      useEffect(() => {
        if (typeof document === 'undefined') return undefined
        if (document.getElementById('dsh-afr-style')) return undefined
        const style = document.createElement('style')
        style.id = 'dsh-afr-style'
        style.textContent = CSS
        document.head.appendChild(style)
        return undefined
      }, [])
    }

    function endpoint() {
      const provided = globalThis.__DSH_AI_FEED_REMINDER_SETTINGS__
      if (!provided || typeof provided.path !== 'string' || typeof provided.token !== 'string') return null
      return { path: provided.path, token: provided.token }
    }

    async function apiCall(target, action, body) {
      let res
      try {
        res = await fetch(`${target.path}/${action}`, {
          method: body === undefined ? 'GET' : 'POST',
          cache: 'no-store',
          credentials: 'same-origin',
          headers: body === undefined
            ? { [TOKEN_HEADER]: target.token }
            : { [TOKEN_HEADER]: target.token, 'content-type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        })
      } catch (error) {
        return { ok: false, errors: [`请求设置接口失败：${errorText(error)}`] }
      }
      let data = null
      try {
        data = await res.json()
      } catch {
        data = null
      }
      if (!res.ok) {
        const payload = data !== null && typeof data === 'object' ? data : {}
        const errors = Array.isArray(payload.errors) && payload.errors.length > 0
          ? payload.errors.map((item) => String(item))
          : [`设置接口返回 HTTP ${res.status}`]
        return { ...payload, ok: false, errors }
      }
      if (data === null || typeof data !== 'object') return { ok: false, errors: ['设置接口没有返回有效数据'] }
      return data
    }

    function errorListOf(data, fallback) {
      if (Array.isArray(data?.errors) && data.errors.length > 0) return data.errors.map((item) => String(item))
      if (typeof data?.error === 'string' && data.error !== '') return [data.error]
      return [fallback]
    }

    function normalizeGlobal(raw) {
      const source = raw !== null && typeof raw === 'object' ? raw : {}
      const numberOr = (value, fallback) => {
        const number = Number(value)
        return Number.isFinite(number) ? number : fallback
      }
      return {
        enabled: source.enabled !== false,
        maxItems: numberOr(source.maxItems, DEFAULT_MAX_ITEMS),
        maxChars: numberOr(source.maxChars, DEFAULT_MAX_CHARS),
        maxTextChars: numberOr(source.maxTextChars, DEFAULT_MAX_TEXT_CHARS),
        maxFeedBytes: numberOr(source.maxFeedBytes, DEFAULT_MAX_FEED_BYTES),
      }
    }

    function normalizeWorkspace(raw) {
      const source = raw !== null && typeof raw === 'object' ? raw : {}
      return {
        name: typeof source.name === 'string' ? source.name : '',
        path: typeof source.path === 'string' ? source.path : '',
        files: Array.isArray(source.files) ? source.files.filter((item) => typeof item === 'string') : [],
        enabled: source.enabled !== false,
        sessionScope: source.sessionScope === 'selected' ? 'selected' : 'all',
        sessionIds: Array.isArray(source.sessionIds) ? source.sessionIds.filter((item) => typeof item === 'string') : [],
      }
    }

    function normalizeState(raw) {
      const source = raw !== null && typeof raw === 'object' ? raw : {}
      return {
        filePath: typeof source.filePath === 'string' ? source.filePath : '',
        exists: source.exists === true,
        global: normalizeGlobal(source.global),
        workspaces: Array.isArray(source.workspaces) ? source.workspaces.map(normalizeWorkspace) : [],
        previews: source.previews !== null && typeof source.previews === 'object' ? source.previews : {},
      }
    }

    function buildPayload(global, workspaces) {
      return {
        global: {
          enabled: global.enabled !== false,
          maxItems: global.maxItems,
          maxChars: global.maxChars,
          maxTextChars: global.maxTextChars,
          maxFeedBytes: global.maxFeedBytes,
        },
        workspaces: workspaces.map((workspace) => ({
          name: typeof workspace.name === 'string' ? workspace.name : '',
          path: typeof workspace.path === 'string' ? workspace.path : '',
          files: Array.isArray(workspace.files) ? workspace.files.slice() : [],
          enabled: workspace.enabled !== false,
          sessionScope: workspace.sessionScope === 'selected' ? 'selected' : 'all',
          sessionIds: workspace.sessionScope === 'selected' && Array.isArray(workspace.sessionIds)
            ? workspace.sessionIds.slice()
            : [],
        })),
      }
    }

    function previewFor(previews, workspaceIndex, fileIndex) {
      if (previews === null || typeof previews !== 'object') return undefined
      return previews[`${workspaceIndex}:${fileIndex}`]
    }

    function previewByteSize(preview) {
      if (preview === null || typeof preview !== 'object') return null
      const candidates = [preview.bytes, preview.byteLength, preview.size, preview.fileSize, preview.fileBytes]
      for (const candidate of candidates) {
        if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0) return candidate
      }
      return null
    }

    function formatByteSize(bytes) {
      const value = Number(bytes)
      if (!Number.isFinite(value) || value < 0) return ''
      if (value < 1024) return `${Math.round(value)} B`
      const kb = value / 1024
      if (kb < 1024) return `${kb.toFixed(1)} KB`
      return `${(kb / 1024).toFixed(1)} MB`
    }

    function fileState(previews, workspaceIndex, files) {
      if (!Array.isArray(files) || files.length === 0) return { kind: 'none', bytes: null, title: '' }
      let allOk = true
      let firstFailure = ''
      for (let index = 0; index < files.length; index += 1) {
        const preview = previewFor(previews, workspaceIndex, index)
        if (!preview || preview.ok !== true) {
          allOk = false
          if (firstFailure === '' && preview && typeof preview === 'object') {
            firstFailure = typeof preview.error === 'string' ? preview.error : (typeof preview.message === 'string' ? preview.message : '')
          }
        }
      }
      if (!allOk) return { kind: 'missing', bytes: null, title: firstFailure }
      return { kind: 'ok', bytes: previewByteSize(previewFor(previews, workspaceIndex, 0)), title: '' }
    }

    function cardState(workspace, previews, workspaceIndex) {
      if (workspace.enabled === false) {
        return { gray: true, dot: 'off', status: '已停用，不会提醒', badge: null, files: { kind: 'none', bytes: null, title: '' } }
      }
      const files = fileState(previews, workspaceIndex, workspace.files)
      if (files.kind === 'none') {
        return { gray: false, dot: 'off', status: '没有提醒文件，不会提醒', badge: null, files }
      }
      if (files.kind === 'ok') {
        const size = files.bytes === null ? '' : ` · ${formatByteSize(files.bytes)}`
        return { gray: false, dot: 'ok', status: '下次 AI 回复时会带上提醒', badge: { className: 'ok', text: `文件正常${size}` }, files }
      }
      return { gray: false, dot: 'err', status: '文件找不到，改好之前不会提醒', badge: { className: 'err', text: '找不到这个文件' }, files }
    }

    function scopeText(workspace) {
      if (workspace.sessionScope === 'selected') {
        const count = Array.isArray(workspace.sessionIds) ? workspace.sessionIds.length : 0
        return count === 0 ? '仅指定 0 个会话（不提醒）' : `仅指定 ${count} 个会话`
      }
      return '全部会话'
    }

    function formatMb(bytes) {
      const value = Number(bytes)
      if (!Number.isFinite(value)) return ''
      return String(Number((value / 1048576).toFixed(2)))
    }

    function draftsFromGlobal(global) {
      return {
        maxItems: String(global.maxItems),
        maxChars: String(global.maxChars),
        maxFeedBytes: formatMb(global.maxFeedBytes),
        maxTextChars: String(global.maxTextChars),
      }
    }

    function limitValue(field, raw) {
      const text = String(raw === null || raw === undefined ? '' : raw).trim()
      if (text === '') return ''
      const number = Number(text)
      if (!Number.isFinite(number)) return text
      return field.kind === 'mb' ? Math.round(number * 1048576) : number
    }

    function Switch(props) {
      const children = props.children
      return h('label', { className: 'afr-switch' },
        h('input', {
          type: 'checkbox',
          checked: props.checked === true,
          disabled: props.disabled === true,
          'aria-label': props.label,
          onChange: (event) => props.onChange(event.target.checked),
        }),
        h('span', { className: 'afr-switch-track' }),
        children === undefined || children === null ? null : h('span', { className: 'afr-switch-text' }, children))
    }

    function AdvancedSettings(props) {
      const global = props.global
      const [drafts, setDrafts] = useState(() => draftsFromGlobal(global))
      useEffect(() => {
        setDrafts(draftsFromGlobal(global))
      }, [global.maxItems, global.maxChars, global.maxTextChars, global.maxFeedBytes, props.resetToken])
      const fields = LIMIT_FIELDS.map((field) => ({
        ...field,
        display: field.kind === 'mb' ? formatMb(global[field.key]) : String(global[field.key]),
      }))
      const commit = (field) => {
        if (props.disabled === true) return
        const draft = drafts[field.key] === null || drafts[field.key] === undefined ? '' : String(drafts[field.key])
        if (draft === field.display) return
        const next = { ...global, [field.key]: limitValue(field, draft) }
        props.onCommit(next)
      }
      return h('details', { className: 'afr-advanced' },
        h('summary', null, '高级设置（一般不用改）'),
        h('div', { className: 'afr-adv-body' },
          h('div', { className: 'afr-adv-grid' },
            ...fields.map((field) => h('label', { key: field.key, className: 'afr-adv-field' },
              h('span', { className: 'afr-adv-label' }, field.label),
              h('span', { className: 'afr-unit-input' },
                h('input', {
                  type: 'number',
                  value: drafts[field.key],
                  min: field.min,
                  max: field.max,
                  step: field.step,
                  disabled: props.disabled === true,
                  'aria-label': `${field.label}（${field.unit}）`,
                  onChange: (event) => {
                    const value = event.target.value
                    setDrafts((current) => ({ ...current, [field.key]: value }))
                  },
                  onBlur: () => commit(field),
                }),
                h('span', { className: 'afr-unit' }, field.unit))))),
          h('p', { className: 'afr-adv-note' }, '这些都是防止提醒太长把对话塞爆的上限，保持默认即可。'),
          h('p', { className: 'afr-adv-note' }, `配置文件：${props.filePath}`)))
    }

    function ScopePicker(props) {
      const value = props.value
      const disabled = props.disabled === true
      const selected = value.sessionScope === 'selected'
      const selectedIds = Array.isArray(value.sessionIds) ? value.sessionIds : []
      const workspacePath = typeof value.path === 'string' ? value.path : ''
      const target = useMemo(() => endpoint(), [])
      const [sessions, setSessions] = useState([])
      const [loading, setLoading] = useState(false)
      const [notice, setNotice] = useState('')
      const [query, setQuery] = useState('')
      const [manualId, setManualId] = useState('')
      const [manualNotice, setManualNotice] = useState('')

      useEffect(() => {
        if (!selected) return undefined
        const rawPath = workspacePath.trim()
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
          setNotice(`读取会话列表失败：${errorText(error)}；仍可在下面手动填写完整会话 ID。`)
        }).finally(() => {
          if (!cancelled) setLoading(false)
        })
        return () => { cancelled = true }
      }, [selected, workspacePath, query, target])

      const toggle = (id, checked) => {
        props.onChange({
          sessionIds: checked
            ? [...selectedIds.filter((item) => item !== id), id]
            : selectedIds.filter((item) => item !== id),
        })
      }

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
        if (!selectedIds.includes(id)) props.onChange({ sessionIds: [...selectedIds, id] })
        setManualId('')
        setManualNotice('')
      }

      return h('div', { className: 'afr-field' },
        h('span', { className: 'afr-field-label' }, '提醒范围'),
        h('div', { className: 'afr-radio-group', role: 'radiogroup', 'aria-label': '提醒范围' },
          h('label', { className: 'afr-radio' },
            h('input', {
              type: 'radio',
              name: 'afr-session-scope',
              checked: !selected,
              disabled,
              onChange: () => props.onChange({ sessionScope: 'all' }),
            }),
            h('span', null, '全部会话')),
          h('label', { className: 'afr-radio' },
            h('input', {
              type: 'radio',
              name: 'afr-session-scope',
              checked: selected,
              disabled,
              onChange: () => props.onChange({ sessionScope: 'selected' }),
            }),
            h('span', null, '仅指定会话'))),
        !selected
          ? h('p', { className: 'afr-hint' }, '这个工作区下的所有会话都会收到提醒（子代理除外）。')
          : h('div', { className: 'afr-session-panel' },
              h('input', {
                className: 'afr-input',
                type: 'search',
                value: query,
                placeholder: '按会话标题搜索',
                'aria-label': '按会话标题搜索',
                disabled,
                autoComplete: 'off',
                onChange: (event) => setQuery(event.target.value),
              }),
              notice !== '' ? h('p', { className: 'afr-hint', role: 'status' }, notice) : null,
              loading
                ? h('p', { className: 'afr-hint', role: 'status' }, '正在读取会话列表…')
                : sessions.length === 0
                  ? (notice === '' ? h('p', { className: 'afr-hint' }, '这个工作区下暂时没有可勾选的会话；你仍然可以在下面手动填写完整会话 ID。') : null)
                  : h('div', { className: 'afr-session-list', role: 'group', 'aria-label': '可勾选会话' },
                      ...sessions.map((item) => h('label', { key: item.id, className: 'afr-session-item', title: item.id },
                        h('input', {
                          type: 'checkbox',
                          checked: selectedIds.includes(item.id),
                          disabled,
                          'aria-label': `选择会话 ${item.title || '（无标题会话）'} ${item.shortId || ''}`,
                          onChange: (event) => toggle(item.id, event.target.checked),
                        }),
                        h('span', { className: 'afr-session-title' }, item.title || '（无标题会话）'),
                        item.shortId ? h('span', { className: 'afr-session-id' }, item.shortId) : null))),
              h('p', { className: 'afr-session-summary' }, `已选 ${selectedIds.length} 个会话`),
              h('details', { className: 'afr-manual' },
                h('summary', null, '找不到？手动填完整会话 ID'),
                h('div', { className: 'afr-manual-body' },
                  h('input', {
                    className: 'afr-input afr-mono',
                    type: 'text',
                    value: manualId,
                    placeholder: '完整会话 ID',
                    'aria-label': '完整会话 ID',
                    disabled,
                    spellCheck: false,
                    autoComplete: 'off',
                    onChange: (event) => { setManualId(event.target.value); setManualNotice('') },
                  }),
                  h('button', { type: 'button', className: 'afr-btn afr-btn-sm', disabled, onClick: addManual }, '添加')),
                manualNotice !== '' ? h('p', { className: 'afr-hint', role: 'alert', style: { marginTop: '6px' } }, manualNotice) : null)))
    }

    function WorkspaceForm(props) {
      const editor = props.editor
      const saving = props.saving === true
      const value = editor.value
      const files = Array.isArray(value.files) ? value.files : []
      const disabled = saving
      const errors = Array.isArray(props.errors) ? props.errors : []
      const setFiles = (next) => props.onPatch({ files: next })
      return h('div', {
        className: 'afr-modal-layer',
        onClick: (event) => {
          if (event.target === event.currentTarget && !saving) props.onCancel()
        },
      },
        h('div', { className: 'afr-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'afr-modal-title' },
          h('div', { className: 'afr-modal-head' },
            h('h2', { className: 'afr-modal-title', id: 'afr-modal-title' }, editor.index === null ? '添加工作区' : '编辑工作区')),
          h('div', { className: 'afr-modal-body' },
            errors.length > 0
              ? h('div', { className: 'afr-error', role: 'alert' },
                  h('ul', null, errors.map((message, index) => h('li', { key: index }, message))))
              : null,
            h('label', { className: 'afr-field' },
              h('span', { className: 'afr-field-label' }, '工作区名称'),
              h('input', {
                className: 'afr-input',
                type: 'text',
                value: value.name,
                disabled,
                autoComplete: 'off',
                'aria-label': '工作区名称',
                onChange: (event) => props.onPatch({ name: event.target.value }),
              }),
              h('span', { className: 'afr-hint' }, '列表里显示，也会作为提醒的小标题')),
            h('label', { className: 'afr-field' },
              h('span', { className: 'afr-field-label' }, '根目录'),
              h('input', {
                className: 'afr-input afr-mono',
                type: 'text',
                value: value.path,
                disabled,
                autoComplete: 'off',
                spellCheck: false,
                'aria-label': '根目录',
                onChange: (event) => props.onPatch({ path: event.target.value }),
              }),
              h('span', { className: 'afr-hint' }, '这个工作区文件夹的绝对路径')),
            h('div', { className: 'afr-field' },
              h('span', { className: 'afr-field-label' }, '提醒文件'),
              h('div', { className: 'afr-feed-rows' },
                ...files.map((file, index) => h('div', { className: 'afr-feed-row', key: `file-${index}` },
                  h('input', {
                    className: 'afr-input afr-mono',
                    type: 'text',
                    value: file,
                    disabled,
                    autoComplete: 'off',
                    spellCheck: false,
                    'aria-label': `提醒文件 ${index + 1}`,
                    onChange: (event) => setFiles(files.map((item, itemIndex) => itemIndex === index ? event.target.value : item)),
                  }),
                  h('button', {
                    type: 'button',
                    className: 'afr-text-btn afr-danger',
                    disabled,
                    onClick: () => setFiles(files.filter((_, itemIndex) => itemIndex !== index)),
                  }, '删除')))),
              h('button', {
                type: 'button',
                className: 'afr-add-btn',
                disabled,
                onClick: () => setFiles([...files, '']),
              }, '＋ 再加一个文件'),
              h('p', { className: 'afr-hint' }, '写相对路径从根目录算；可以是待办列表 JSON，也可以是普通文字文件。')),
            h(ScopePicker, { value, disabled, onChange: props.onPatch }),
            h('div', { className: 'afr-field' },
              h(Switch, {
                checked: value.enabled !== false,
                disabled,
                label: '启用这个工作区',
                onChange: (checked) => props.onPatch({ enabled: checked }),
              }, '启用这个工作区'),
              h('p', { className: 'afr-hint' }, '关掉后保留配置，只是不发提醒。'))),
          h('div', { className: 'afr-modal-foot' },
            h('button', { type: 'button', className: 'afr-btn', disabled, onClick: props.onCancel }, '取消'),
            h('button', { type: 'button', className: 'afr-btn afr-btn-primary', disabled, onClick: props.onSubmit }, '保存'))))
    }

    function DeleteConfirm(props) {
      const workspace = props.workspace
      return h('div', {
        className: 'afr-modal-layer',
        onClick: (event) => {
          if (event.target === event.currentTarget && !props.saving) props.onCancel()
        },
      },
        h('div', { className: 'afr-modal afr-modal-sm', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'afr-confirm-title' },
          h('div', { className: 'afr-modal-head' },
            h('h2', { className: 'afr-modal-title', id: 'afr-confirm-title' }, '把这个工作区从名单里删掉？')),
          h('div', { className: 'afr-modal-body' },
            h('div', { className: 'afr-path-box' },
              h('div', null, workspace.name || '（没填名称）'),
              h('div', { className: 'afr-mono' }, workspace.path || '（没填根目录）')),
            h('p', { className: 'afr-hint' }, '只从名单里去掉这一条，不动磁盘上的任何文件，也不影响别的工作区。')),
          h('div', { className: 'afr-modal-foot' },
            h('button', { type: 'button', className: 'afr-btn', disabled: props.saving === true, onClick: props.onCancel }, '留着'),
            h('button', { type: 'button', className: 'afr-btn afr-btn-danger', disabled: props.saving === true, onClick: props.onConfirm }, '删掉这一条'))))
    }

    function SettingsPage() {
      useStyle()
      const target = useMemo(() => endpoint(), [])
      const [data, setData] = useState(EMPTY_STATE)
      const [loading, setLoading] = useState(true)
      const [saving, setSaving] = useState(false)
      const [errors, setErrors] = useState([])
      const [editor, setEditor] = useState(null)
      const [editorErrors, setEditorErrors] = useState([])
      const [pendingDelete, setPendingDelete] = useState(null)
      const [toastSeq, setToastSeq] = useState(0)
      const [advancedReset, setAdvancedReset] = useState(0)

      const applyData = useCallback((raw) => {
        setData(normalizeState(raw))
        const nextErrors = Array.isArray(raw?.errors)
          ? raw.errors.map((item) => String(item))
          : (typeof raw?.error === 'string' && raw.error !== '' ? [raw.error] : [])
        setErrors(nextErrors)
        setAdvancedReset((value) => value + 1)
      }, [])

      const fetchState = useCallback(async () => {
        if (!target) {
          setLoading(false)
          setErrors(['设置接口没有注入。请刷新页面；还不行就关掉 DSH 窗口重开后再试。'])
          return
        }
        setLoading(true)
        setErrors([])
        try {
          const result = await apiCall(target, 'state')
          if (!result || result.ok !== true) {
            setErrors(errorListOf(result, '读取设置失败'))
            return
          }
          applyData(result)
        } catch (error) {
          setErrors([`读取设置失败：${errorText(error)}`])
        } finally {
          setLoading(false)
        }
      }, [target, applyData])

      useEffect(() => {
        void fetchState()
      }, [fetchState])

      useEffect(() => {
        if (!toastSeq) return undefined
        const timer = setTimeout(() => setToastSeq(0), 2000)
        if (timer && typeof timer.unref === 'function') timer.unref()
        return () => clearTimeout(timer)
      }, [toastSeq])

      const modalOpen = editor !== null || pendingDelete !== null
      useEffect(() => {
        if (!modalOpen) return undefined
        if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return undefined
        const onKeyDown = (event) => {
          if (event.key !== 'Escape' && event.key !== 'Esc') return
          if (saving) return
          setEditor(null)
          setEditorErrors([])
          setPendingDelete(null)
        }
        document.addEventListener('keydown', onKeyDown)
        return () => {
          if (typeof document.removeEventListener === 'function') document.removeEventListener('keydown', onKeyDown)
        }
      }, [modalOpen, saving])

      useEffect(() => {
        if (!modalOpen) return undefined
        if (typeof document === 'undefined' || !document.body || !document.body.style) return undefined
        const previous = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => { document.body.style.overflow = previous }
      }, [modalOpen])

      const commitChange = useCallback(async (nextGlobal, nextWorkspaces, previous) => {
        if (!target || saving) return false
        setSaving(true)
        setErrors([])
        setData({ ...previous, global: nextGlobal, workspaces: nextWorkspaces })
        try {
          const result = await apiCall(target, 'save', buildPayload(nextGlobal, nextWorkspaces))
          if (!result || result.ok !== true) {
            setErrors(errorListOf(result, '保存没有成功'))
            setData(previous)
            setAdvancedReset((value) => value + 1)
            return false
          }
          applyData(result)
          setToastSeq((value) => value + 1)
          return true
        } catch (error) {
          setErrors([`保存没有成功：${errorText(error)}`])
          setData(previous)
          setAdvancedReset((value) => value + 1)
          return false
        } finally {
          setSaving(false)
        }
      }, [target, saving, applyData])

      const handleMaster = (enabled) => {
        if (saving) return
        const previous = data
        void commitChange({ ...data.global, enabled }, data.workspaces, previous)
      }

      const handleCardToggle = (workspaceIndex, enabled) => {
        if (saving) return
        const previous = data
        const nextWorkspaces = data.workspaces.map((workspace, index) => index === workspaceIndex ? { ...workspace, enabled } : workspace)
        void commitChange(data.global, nextWorkspaces, previous)
      }

      const handleAdvancedCommit = (nextGlobal) => {
        if (saving) return
        const previous = data
        void commitChange(nextGlobal, data.workspaces, previous)
      }

      const openEditor = (workspaceIndex) => {
        if (saving) return
        setErrors([])
        setEditorErrors([])
        if (workspaceIndex === null) {
          setEditor({
            index: null,
            value: {
              name: '',
              path: '',
              files: [DEFAULT_FEED_PATH],
              enabled: true,
              sessionScope: 'all',
              sessionIds: [],
            },
          })
          return
        }
        const workspace = data.workspaces[workspaceIndex]
        if (!workspace) return
        setEditor({ index: workspaceIndex, value: normalizeWorkspace(workspace) })
      }

      const patchEditor = (patch) => {
        setEditor((current) => current === null ? current : { ...current, value: { ...current.value, ...patch } })
        setEditorErrors([])
      }

      const cancelEditor = () => {
        if (saving) return
        setEditor(null)
        setEditorErrors([])
      }

      const submitEditor = async () => {
        if (editor === null || saving) return
        if (!target) {
          setEditorErrors(['设置接口没有注入。'])
          return
        }
        const previous = data
        const nextWorkspaces = editor.index === null
          ? [...previous.workspaces, editor.value]
          : previous.workspaces.map((workspace, index) => index === editor.index ? editor.value : workspace)
        setSaving(true)
        setEditorErrors([])
        setErrors([])
        try {
          const result = await apiCall(target, 'save', buildPayload(previous.global, nextWorkspaces))
          if (!result || result.ok !== true) {
            setEditorErrors(errorListOf(result, '保存没有成功'))
            return
          }
          applyData(result)
          setEditor(null)
          setToastSeq((value) => value + 1)
        } catch (error) {
          setEditorErrors([`保存没有成功：${errorText(error)}`])
        } finally {
          setSaving(false)
        }
      }

      const askDelete = (workspaceIndex) => {
        if (saving) return
        setErrors([])
        setPendingDelete(workspaceIndex)
      }

      const cancelDelete = () => {
        if (saving) return
        setPendingDelete(null)
      }

      const confirmDelete = () => {
        if (pendingDelete === null || saving) return
        const previous = data
        const nextWorkspaces = previous.workspaces.filter((_, index) => index !== pendingDelete)
        setPendingDelete(null)
        void commitChange(previous.global, nextWorkspaces, previous)
      }

      const global = data.global
      const workspaces = data.workspaces
      const busy = Boolean(target) && !loading && !saving ? false : true
      const enabledCount = workspaces.filter((workspace) => workspace.enabled !== false).length
      const summaryText = global.enabled === false
        ? '总开关已关：所有工作区都不会提醒'
        : `现在有 ${enabledCount} 个工作区会提醒`

      const errorsNode = errors.length > 0
        ? h('div', { className: 'afr-error', role: 'alert' },
            h('ul', null, errors.map((message, index) => h('li', { key: index }, message))))
        : null

      const loadingNode = loading && workspaces.length === 0
        ? h('div', { className: 'afr-loading' }, '正在读取设置…')
        : null

      const emptyNode = !loading && errors.length === 0 && workspaces.length === 0
        ? h('div', { className: 'afr-empty' }, '还没有工作区，点「＋ 添加工作区」开始。')
        : null

      const cards = workspaces.map((workspace, workspaceIndex) => {
        const card = cardState(workspace, data.previews, workspaceIndex)
        const badge = card.badge === null
          ? null
          : h('span', {
              className: `afr-badge ${card.badge.className}`,
              title: card.files.title || undefined,
            }, card.badge.text)
        return h('article', { key: `workspace-${workspaceIndex}`, className: `afr-card${card.gray ? ' is-off' : ''}` },
          h('div', { className: 'afr-ws-head' },
            h('div', { className: 'afr-ws-ident' },
              h('h2', { className: 'afr-ws-name' }, workspace.name || DEFAULT_NAME),
              h('div', { className: 'afr-ws-path' }, workspace.path)),
            h('div', { className: 'afr-ws-actions' },
              h(Switch, {
                checked: workspace.enabled !== false,
                disabled: busy,
                label: `启用或停用 ${workspace.name || DEFAULT_NAME}`,
                onChange: (checked) => handleCardToggle(workspaceIndex, checked),
              }, workspace.enabled !== false ? '已启用' : '已停用'),
              h('button', {
                type: 'button',
                className: 'afr-text-btn',
                disabled: busy,
                onClick: () => openEditor(workspaceIndex),
              }, '编辑'),
              h('button', {
                type: 'button',
                className: 'afr-text-btn afr-danger',
                disabled: busy,
                onClick: () => askDelete(workspaceIndex),
              }, '删除'))),
          h('div', { className: 'afr-ws-body' },
            h('div', { className: 'afr-meta-row' },
              h('span', { className: 'afr-meta-label' }, '提醒文件'),
              workspace.files.length > 0
                ? h('code', { className: 'afr-code' }, workspace.files[0])
                : h('span', { className: 'afr-meta-value' }, '没配提醒文件'),
              workspace.files.length > 1
                ? h('span', { className: 'afr-more' }, `等 ${workspace.files.length} 个`)
                : null,
              badge),
            h('div', { className: 'afr-meta-row' },
              h('span', { className: 'afr-meta-label' }, '提醒范围'),
              h('span', { className: 'afr-meta-value' }, scopeText(workspace)))),
          h('div', { className: 'afr-status' },
            h('span', { className: `afr-dot ${card.dot}` }),
            h('span', null, card.status)))
      })

      const editorNode = editor === null
        ? null
        : h(WorkspaceForm, {
            key: 'workspace-editor',
            editor,
            saving,
            errors: editorErrors,
            onPatch: patchEditor,
            onCancel: cancelEditor,
            onSubmit: submitEditor,
          })

      const deleteNode = pendingDelete !== null && workspaces[pendingDelete] !== undefined
        ? h(DeleteConfirm, {
            key: 'workspace-delete',
            workspace: workspaces[pendingDelete],
            saving,
            onCancel: cancelDelete,
            onConfirm: confirmDelete,
          })
        : null

      return h('section', { 'data-dsh-afr': '', className: 'afr-root' },
        h('div', { className: 'afr-page' },
          h('header', { className: 'afr-head' },
            h('div', null,
              h('h1', { className: 'afr-title' }, '黑猪 ai 提醒'),
              h('p', { className: 'afr-sub' }, '在每个工作区放一份提醒文件，AI 每次回你之前会先读它。')),
            h('div', { className: 'afr-master' },
              h('span', { className: 'afr-master-label' }, '总开关'),
              h(Switch, {
                checked: global.enabled !== false,
                disabled: busy,
                label: '总开关',
                onChange: handleMaster,
              }),
              h('span', { className: 'afr-master-state' }, global.enabled !== false ? '已开启' : '已关闭'))),
          h('div', { className: 'afr-toolbar' },
            h('p', { className: `afr-summary${global.enabled === false ? ' is-warn' : ''}` }, summaryText),
            h('div', { className: 'afr-toolbar-actions' },
              h('button', {
                type: 'button',
                className: 'afr-btn',
                disabled: busy,
                onClick: () => { void fetchState() },
              }, '重新读一遍'),
              h('button', {
                type: 'button',
                className: 'afr-btn afr-btn-primary',
                disabled: busy,
                onClick: () => openEditor(null),
              }, '＋ 添加工作区'))),
          errorsNode,
          loadingNode,
          emptyNode,
          workspaces.length > 0 ? h('section', { className: 'afr-cards', 'aria-label': '工作区列表' }, ...cards) : null,
          h(AdvancedSettings, {
            global,
            filePath: data.filePath,
            disabled: busy,
            onCommit: handleAdvancedCommit,
            resetToken: advancedReset,
          }),
          h('p', { className: 'afr-foot' },
            '怎么生效：AI 每次准备回复时才会读提醒文件，文件没变不重读；插件不会自己叫醒会话。子目录里的会话，用离它最近的那条配置。')),
        editorNode,
        deleteNode,
        h('div', {
          className: `afr-toast${toastSeq > 0 ? ' show' : ''}`,
          role: 'status',
          'aria-live': 'polite',
        }, toastSeq > 0 ? '已保存' : ''))
    }

    function SectionIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 16
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        'aria-hidden': true,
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
