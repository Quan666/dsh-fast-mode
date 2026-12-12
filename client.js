window.__ModuleLoader__.load({
  id: 'dsh-fast-mode',
  factory(require) {
    const React = require('react');
    const { createElement: h, useRef, useState, useEffect, useSyncExternalStore } = React;
    const ns = 'dsh-fast-mode';
    const slot = 'conversation.input.right';
    const messages = {
      zh: { label:'快速模式', cost:'开启可能额外计费', cooldown:'冷却中，暂用标准速度', standard:'上游使用标准速度', requested:'尚未收到上游确认', confirmed:'上游已确认', error:'同步失败，点击重试' },
      en: { label:'Fast mode', cost:'May cost extra', cooldown:'Cooling down at standard speed', standard:'Provider used standard speed', requested:'Not yet confirmed', confirmed:'Confirmed by provider', error:'Sync failed. Click to retry' },
    };
    const css = `
      .dsfm-trigger{appearance:none;background:none;border:0;padding:0;cursor:pointer;display:flex;align-self:center;align-items:center;justify-content:center;line-height:0;box-sizing:border-box;flex:none;width:28px;height:28px;border-radius:50%;transition:background .15s,color .15s;color:var(--dsw-alias-label-secondary);margin-block:0;margin-inline-end:-19px}
      .dsfm-trigger>svg{display:block;width:12px;height:12px;transform:translateY(.5px)}
      @media(max-width:600px){.dsfm-trigger{margin-inline-end:-4px}}
      .dsfm-trigger[aria-pressed=true]{color:light-dark(#8947ec,#bc9aff)}
      .dsfm-trigger:hover{background:color-mix(in srgb,currentColor 8%,transparent)}
      .dsfm-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
      .dsfm-trigger[data-error=true]{box-shadow:inset 0 0 0 1px var(--dsw-alias-state-error-primary)}
      @media(prefers-reduced-motion:reduce){.dsfm-trigger{transition:none}}
    `;
    function Control({ ctx, t, sessionId, provider, model, refreshers, running }) {
      const [state, setState] = useState(null);
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState(false);
      const active = useRef(null);
      const wasRunning = useRef(running);
      const sync = React.useCallback(async enabled => {
        if (active.current?.writing) return;
        active.current?.controller.abort();
        const controller = new AbortController();
        const writing = typeof enabled === 'boolean';
        active.current = { controller, writing };
        setBusy(writing);
        const payload = {sessionId, provider, model};
        if (writing) payload.enabled = enabled;
        try {
          const call = async () => {
            const result = await ctx.connection.rpc.call('/fast-mode', writing ? 'set' : 'get', payload, controller.signal);
            if (!result.ok) throw new Error(result.error.message);
            return result.value;
          };
          let next;
          try { next = await call(); }
          catch (err) {
            if (writing || controller.signal.aborted) throw err;
            next = await call();
          }
          if (!controller.signal.aborted) { setState(next); setError(false); }
        } catch {
          if (!controller.signal.aborted) setError(true);
        } finally {
          if (active.current?.controller === controller) { active.current = null; setBusy(false); }
        }
      }, [ctx, sessionId, provider, model]);
      useEffect(() => {
        const refresh = changed => { if (!changed || changed === sessionId) sync(); };
        refreshers.add(refresh);
        sync();
        return () => { refreshers.delete(refresh); active.current?.controller.abort(); active.current = null; };
      }, [sync, refreshers, sessionId]);
      useEffect(() => {
        if (wasRunning.current && running === false && state?.enabled) sync();
        wasRunning.current = running;
      }, [running, state?.enabled, sync]);
      if (!state?.supported) return null;
      const enabled = state.enabled === true;
      const description = t(error ? 'error' : enabled ? state.status || 'requested' : 'cost');
      return h(React.Fragment,null,
        h('style',null,css),
        h('button', {type:'button',className:'dsfm-trigger', 'aria-label':t('label'),
          'aria-description':description, 'aria-pressed':enabled, 'aria-busy':busy, 'aria-disabled':busy,
          'data-error':error, onClick:()=>{ if (!busy) sync(!enabled); }},
          h('svg', {width:12,height:12,viewBox:'0 0 20 20','aria-hidden':true},
            h('path',{d:'M12.6 1.8 2.5 11.5h5.9l-1.3 6.7 10.4-10H11z',stroke:'currentColor',strokeWidth:1.9,strokeLinejoin:'round',fill:enabled?'currentColor':'none'}))));
    }
    return {
      inject: ['slots','locale','connection','modelDirectories','uiSession.sessionStatus'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, messages), 'dsh-fast-mode: translations');
        const t = ctx.locale.bind(ns);
        const refreshers = new Set();
        ctx.on('command/executed', (sessionId, name) => {
          if (name === 'fast') for (const refresh of refreshers) refresh(sessionId);
        });
        ctx.on('connection/reset', () => { for (const refresh of refreshers) refresh(); });
        function Entry({ sessionId, useSessionStatus }) {
          const running = useSessionStatus(table => table.get(sessionId)?.running);
          const {store} = ctx.modelDirectories.directoryFor(sessionId);
          const {current, routable, pending} = useSyncExternalStore(store.subscribe, store.getSnapshot);
          useSyncExternalStore(React.useCallback(cb=>ctx.locale.subscribe(cb),[]),()=>ctx.locale.getSnapshot());
          if (!current || !routable || pending) return null;
          const {provider, model} = current;
          return h(Control,{key:JSON.stringify([sessionId,provider,model]),ctx,t,refreshers,running,sessionId,provider,model});
        }
        ctx.slots.inject(slot,()=>ctx.slots.register({name:slot,id:ns,order:0},Entry));
      },
    };
  },
});
