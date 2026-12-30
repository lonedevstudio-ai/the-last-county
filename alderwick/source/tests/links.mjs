import assert from 'node:assert/strict'
import { buildBoard } from '../board.mjs'
global.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }
const board = buildBoard(),
  buildings = board.buildings
global.self = global
let m, step
global.postMessage = (data) => (m = data)
global.setInterval = (fn) => (step = fn)
await import('../worker.mjs')
const msg = (data) => onmessage({ data })
const start = (save) => msg({ start: true, active: true, level: 'Easy', buildings, save })
start()
const v = structuredClone(m.save)
v.s.sites[5].owned = v.s.sites[7].owned = true
v.s.sites[5].local.Wood = 12
v.s.sites[0].local.Wood = 0
v.s.sites[0].local.Medicine = 0
v.s.sites[5].manual = true
v.s.sites[7].manual = true
for (const a of v.agents) a.cool = 1e6
start(v)
msg({ command: { id: 5, op: 'trade', who: 0, to: 7, good: 'Wood' } })
for (let n = 0; n < 1000 && !m.s.jobs[0].cargo; n++) step()
assert.equal(m.s.jobs[0].cargo, 3)
msg({ save: true })
const q = structuredClone(m.save)
q.s.sites[5].local.Medicine = 1
q.s.care[0] = { infected: true }
q.s.hp[0] = 40
start(q)
step()
assert(m.s.care[0].route)
for (let n = 0; n < 1000 && !m.s.care[0].arrived; n++) step()
assert(m.s.care[0].arrived)
msg({ save: true })
start(structuredClone(m.save))
for (let n = 0; n < 1000 && !m.s.sites[7].local?.Wood; n++) step()
assert.equal(m.s.sites[7].local.Wood, 3)
assert.equal(m.s.sites[5].local.Medicine, 0)
assert.equal(m.s.stock.Wood, 12)
assert.equal(m.s.sites[5].local.Wood, 9)
console.log(
  'Reload in quarantine with cargo, treatment from local supplies, route resume, stock conservation pass',
)
