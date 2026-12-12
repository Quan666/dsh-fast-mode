const openai = new Set(['openai-responses', 'openai-completions', 'openai-codex-responses'])

export function capability(id, api) {
  const name = id.toLowerCase().split('/').pop().replace(/\((?:low|medium|high|xhigh|none|auto)\)$/, '')
  if (openai.has(api) && /^gpt-(?:6(?:\.[123])?-(?:astra|sol)|5\.[45]|5\.3-codex)(?:-\d{4}-\d{2}-\d{2})?$/.test(name)) {
    return { family: 'openai', api }
  }
  if (api === 'anthropic-messages' && /^claude-(?:opus-5(?:-5)?|fable-5-2|mythos-5-2)(?:-\d{8})?$/.test(name)) {
    return { family: 'anthropic', api, beta: /^claude-opus-5(?:-\d{8})?$/.test(name) }
  }
}

export function withSpeed(options, caps) {
  const out = { ...options, async onPayload(payload, model) {
    const body = await options.onPayload?.(payload, model) ?? payload
    if (model.api !== caps.api) return body
    return caps.family === 'openai' ? { ...body, service_tier: 'priority' } : { ...body, speed: 'fast' }
  } }
  if (caps.beta) {
    const headers = new Headers(options.headers)
    const beta = new Set((headers.get('anthropic-beta') || '').split(',').map(x => x.trim()).filter(Boolean))
    beta.add('fast-mode-2026-02-01')
    headers.set('anthropic-beta', [...beta].join(','))
    out.headers = Object.fromEntries(headers)
  }
  return out
}

// DSH 0.3.0-alpha.1 doesn't forward onPayload. Keep its prepared snapshot and
// all conversion, credential, cancellation and stream handling intact. Only
// the current request gets a facade; the shared SDK collection is never edited.
export function bindAdapter(adapter, resolve) {
  const original = adapter.streamWithSnapshot
  const prior = Object.getOwnPropertyDescriptor(adapter, 'streamWithSnapshot')
  function dispatch(req, snapshot) {
    if (req.purpose !== undefined || !req.sessionId) return original.call(this, req, snapshot)
    const target = resolve(req, snapshot)
    if (!target) return original.call(this, req, snapshot)
    const { caps, state } = target
    const models = snapshot.models
    const facade = {
      getModel: models.getModel.bind(models),
      streamSimple(model, context, options) {
        return models.streamSimple(model, context, model.api === caps.api ? withSpeed(options, caps) : options)
      },
    }
    const run = fast => original.call(this, req, fast ? { ...snapshot, models: facade } : snapshot)
    return monitor(run, state, caps)
  }
  adapter.streamWithSnapshot = dispatch
  return () => {
    if (adapter.streamWithSnapshot !== dispatch) return
    if (prior) Object.defineProperty(adapter, 'streamWithSnapshot', prior)
    else delete adapter.streamWithSnapshot
  }
}

async function* monitor(run, state, caps) {
  if (state.until > Date.now()) return yield* run(false)
  state.status = 'requested'
  let started = false
  let fallback = false
  function rejected(err) {
    const status = err?.status ?? err?.failure?.status ?? err?.cause?.status
    if (started || ![400, 403, 429].includes(status) || !/service_tier|priority tier|fast.mode|\bspeed\b/i.test(err.message)) return false
    state.until = Date.now() + (status === 429 ? 60000 : 1800000)
    state.status = 'cooldown'
    return true
  }
  try {
    for await (const chunk of run(true)) {
      if (chunk.type === 'finish' && chunk.reason?.kind === 'error' && rejected(chunk.reason.failure)) {
        fallback = true
        break
      }
      started = true
      const response = chunk.replayState?.response
      const tier = caps.family === 'openai' ? response?.service_tier : response?.usage?.speed
      if (tier === 'priority' || tier === 'fast') state.status = 'confirmed'
      if (tier === 'default' || tier === 'standard') state.status = 'standard'
      yield chunk
    }
  } catch (err) {
    // Never replay after partial output or on ambiguous connectivity errors.
    if (!rejected(err)) throw err
    fallback = true
  }
  if (fallback) yield* run(false)
}
