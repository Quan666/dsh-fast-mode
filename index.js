import { createHash } from 'node:crypto'
import { bindAdapter, capability } from './speed.js'

export const inject = ['connection', 'webServer', 'commands', 'llm', 'storage']
const keyOf = ({ sessionId, provider, model }) => createHash('sha256').update(JSON.stringify([sessionId, provider, model])).digest('hex')
const valid = target => [target?.sessionId, target?.provider, target?.model].every(s => typeof s === 'string' && s.length && s.length <= 512)
const failure = message => ({ ok: false, error: { code: 'fast-mode/error', message, details: {} } })

export async function apply(ctx, config = {}) {
  const states = new Map(), bindings = new Map()
  const backends = ctx.storage.backend
  const name = ['json', 'sqlite'].find(n => backends.names().includes(n))
  const kv = name && await backends.get(name).kv?.open({ name: 'dsh_fast_mode', version: 1, tables: ['enabled'], hasGlobal: false })
  let pending = Promise.resolve()
  ctx.effect(() => async () => {
    for (const release of bindings.values()) release()
    bindings.clear()
    await pending
    await kv?.close()
  })
  if (kv) {
    const { tables } = await kv.loadAll()
    for (const [key, value] of Object.entries(tables.enabled ?? {})) if (value === true) states.set(key, { status: 'requested' })
  }

  function identify(target, snapshot) {
    const model = snapshot?.models?.getModel(target.provider, target.model)
    if (!model || typeof snapshot.models.streamSimple !== 'function') return
    const alias = config?.aliases?.[`${target.provider}/${target.model}`]
    return capability(typeof alias === 'string' ? alias : target.model, model.api)
  }
  function resolve(req, snapshot) {
    const state = states.get(keyOf(req))
    if (!state) return
    const caps = identify(req, snapshot)
    if (caps) return { caps, state }
  }
  // Only attach to pi-ai-compatible instances. No global network patches or
  // provider re-registration. An unknown adapter layout leaves the UI hidden.
  function reconcile() {
    const live = new Set()
    for (const { id } of ctx.llm.listProviders()) {
      const adapter = ctx.llm.adapters?.get(id)?.adapter
      if (typeof adapter?.streamWithSnapshot !== 'function' || typeof adapter.current !== 'function' || typeof adapter.modelOf !== 'function') continue
      live.add(adapter)
      if (!bindings.has(adapter)) bindings.set(adapter, bindAdapter(adapter, resolve))
    }
    for (const [adapter, release] of bindings) if (!live.has(adapter)) { release(); bindings.delete(adapter) }
  }
  reconcile()
  ctx.on('llm/adapters-updated', reconcile)

  async function change(target, action) {
    const adapter = ctx.llm.adapters?.get(target.provider)?.adapter
    const caps = bindings.has(adapter) && identify(target, adapter.current())
    if (!caps) return { supported: false, enabled: false, status: 'off' }
    const key = keyOf(target)
    if (action !== undefined) {
      const enable = action === 'toggle' ? !states.has(key) : action
      if (enable) {
        await kv?.putRecord('enabled', key, true)
        states.set(key, { status: 'requested' })
      } else {
        await kv?.deleteRecord('enabled', key)
        states.delete(key)
      }
    }
    const entry = states.get(key)
    const status = entry?.status === 'cooldown' && entry.until <= Date.now() ? 'requested' : entry?.status
    return { supported: true, family: caps.family, enabled: !!entry, status: status ?? 'off' }
  }
  function operate(target, action) {
    const job = pending.then(() => change(target, action))
    pending = job.catch(() => {})
    return job
  }
  ctx.connection.rpc.handle('/fast-mode', async (endpoint, target, signal, peer) => {
    if (peer.principal.kind !== 'owner' || signal.aborted || !valid(target)) return failure('Invalid request')
    if (endpoint !== 'get' && !(endpoint === 'set' && typeof target.enabled === 'boolean')) return failure('Invalid operation')
    try { return { ok: true, value: await operate(target, endpoint === 'set' ? target.enabled : undefined) } }
    catch { return failure('Could not synchronize fast mode') }
  })
  ctx.commands.register({
    name: 'fast', description: '切换快速模式 · Toggle fast mode (may cost extra)', input: { hint: 'on | off | status' },
    async handler({ agent, rawInput }) {
      const target = { sessionId: agent.id, ...agent.model.current() }
      const arg = rawInput.trim().toLowerCase()
      if (!valid(target) || !['', 'on', 'off', 'status'].includes(arg)) return { kind: 'error', text: '/fast [on | off | status]' }
      const result = await operate(target, arg === 'status' ? undefined : arg === '' ? 'toggle' : arg === 'on')
      if (!result.supported) return { kind: 'error', text: '当前模型或协议不支持快速模式。' }
      return { kind: 'success', text: result.enabled ? `⚡ Fast · ${result.status} · 可能额外计费` : 'Standard · 已关闭快速模式' }
    },
  })
}
