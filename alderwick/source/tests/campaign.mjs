import assert from 'node:assert/strict'
import { buildBoard, defencesMesh } from '../board.mjs'
import { neighbours, forts, levels, daytime } from '../economy.mjs'
global.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }
const board = buildBoard(),
  B = board.buildings
global.self = global
Date.now = () => 13821
let message, step
global.postMessage = (m) => (message = m)
global.setInterval = (fn) => (step = fn)
await import('../worker.mjs')
const run = (data) => onmessage({ data })
function start(level, save) {
  run({ start: true, level, buildings: B, active: true, save })
}
const order = (id, op, rest = {}) => run({ command: { id, op, ...rest } })
const advance = (n) => {
  for (let i = 0; i < n; i++) step()
}
for (const level in levels) {
  start(level)
  assert.equal(message.people, levels[level].people)
  assert.equal(message.count, levels[level].zombies)
  advance(7500)
  assert(message.frame.people.every(Number.isFinite))
  assert(message.frame.zombies.every(Number.isFinite))
  console.log(level, message.tick, daytime(message.tick))
}
start('Easy')
const ready = structuredClone(message.save)
for (const a of ready.agents) a.cool = 1e7
start('Easy', ready)
const s = message.s
function job(i, op) {
  order(i, op)
  assert(s.jobs.some((j) => j?.op === op) || s.sites[i].queue.some((j) => j.op === op), op + ' ' + s.log[0])
  for (
    let n = 0;
    n < 8000 && (s.jobs.some((j) => j?.op === op) || s.sites[i].queue.some((j) => j.op === op));
    n++
  )
    step()
  assert(
    !s.jobs.some((j) => j?.op === op) && !s.sites[i].queue.some((j) => j.op === op),
    op + ' at ' + i + ' ' + JSON.stringify(s.sites[i]),
  )
}
for (const i of [5, 7]) {
  for (const op of ['scavenge', 'claim', 'wall']) job(i, op)
}
const fs = forts(s.sites, neighbours(B))
assert.deepEqual(fs, [[5, 7]])
assert(defencesMesh(board, fs, s).geometry.attributes.position.count > 100)
job(5, 'sector0')
job(5, 'recipe0')
const before = s.stock.Wood
order(5, 'trade', { to: 7, good: 'Wood', target: 6 })
advance(500)
assert.equal(s.sites[7].local.Wood, 6)
assert.equal(s.stock.Wood, before)
order(5, 'removeRoute', { key: s.routes[0].key })
job(7, 'sector3')
assert.equal(s.sites[7].local.Wood, 0)
for (const i of [5, 7]) {
  const q = s.sites[i]
  for (const k in s.stock) q.local[k] = 2000
  q.floor = 200000
  q.rank = 3
  q.bench = [3, 3, 3, 3]
  q.manual = true
}
for (const c of s.crew) c.xp = { Carpenter: 100, Guard: 100, Builder: 100 }
for (const k of ['fortification', 'equipment']) for (const r of [2, 3, 4]) s.learned[k + r] = true
Object.assign(s.sites[6], {
  sector: 8,
  rank: 3,
  bench: [3, 3, 3],
  turbine: true,
  grid: true,
  wall: 1,
  integrity: 150,
  owned: true,
  local: {},
})
for (let i = 0; i < 3; i++) {
  job(5, 'research')
  job(7, 'wall')
}
job(7, 'sector4')
s.sites[7].rank = 3
s.sites[7].bench = [3, 3, 3]
for (let i = 0; i < 3; i++) job(7, 'research')
assert.deepEqual(s.research, { arms: 3, walls: 3 })
order(5, 'recipe0', { repeat: true })
advance(40)
run({ save: true })
const v = structuredClone(message.save)
advance(100)
const expected = structuredClone(message.s)
start('Easy', v)
advance(100)
assert.deepEqual(message.s, expected)
console.log('economy, construction, research, trade, restore pass')
for (const [tick, damage] of [
  [0, 10],
  [5998, 10],
  [5999, 20],
  [10198, 20],
  [10199, 10.5],
]) {
  start('Easy')
  const v = structuredClone(message.save)
  v.tick = tick
  v.data[45] = v.data[0]
  v.data[46] = v.data[1]
  v.agents[5] = { ...v.agents[0], mode: 2 }
  start('Easy', v)
  advance(1)
  assert.equal(message.s.hp[0], 100 - damage)
}
console.log('damage pass')
for (const manual of [false, true]) {
  start('Easy')
  const init = structuredClone(message.save)
  init.s.sites[5].owned = init.s.sites[7].owned = true
  init.s.sites[5].local.Wood = 12
  init.s.sites[0].local.Wood = 0
  for (const a of init.agents) a.cool = 1e6
  start('Easy', init)
  order(5, 'trade', { to: 7, good: 'Wood', target: 6, who: 0 })
  for (let t = 0; t < 500 && !message.s.jobs[0].cargo; t++) step()
  assert.equal(message.s.jobs[0].cargo, 3)
  advance(12)
  run({ save: true })
  const v = structuredClone(message.save)
  v.s.hp[0] = 10
  v.agents[0].cool = 0
  const pos = v.data.slice(0, 2)
  v.agents[5].busy = true
  v.agents[5].disperse = 0
  v.data[45] = pos[0]
  v.data[46] = pos[1]
  start('Easy', v)
  step()
  assert.equal(message.s.hp[0], 0)
  assert.deepEqual(message.s.drops[0].pos, pos)
  run({ save: true })
  start('Easy', structuredClone(message.save))
  if (manual) order(1, 'recover')
  else advance(51)
  assert(message.s.drops[0].assigned != null)
  // A recovery crew should wait while the killer is standing on the load.
  advance(80)
  assert.equal(message.s.drops.length, 1)
  run({ save: true })
  const cleared = structuredClone(message.save)
  cleared.data[45] = 179
  cleared.data[46] = 28
  start('Easy', cleared)
  advance(650)
  assert.equal(message.s.drops.length, 0)
  assert.equal(message.s.sites[7].local.Wood, 6)
  assert.equal(message.s.stock.Wood, 12)
  console.log(manual ? 'manual' : 'auto', 'cargo recovery pass')
}
start('Easy')
const q = structuredClone(message.save)
q.s.sites[5].owned = true
q.s.sites[5].local.Medicine = 2
q.s.sites[0].local.Medicine = 0
q.s.crew[1].known = [5]
q.s.hp[1] = 70
q.s.care[1] = { infected: true }
for (const a of q.agents) a.cool = 1e6
start('Easy', q)
step()
assert(message.s.care[1].route)
for (let n = 0; n < 1300 && message.s.care[1]; n++) step()
assert.equal(message.s.care[1], null)
assert.equal(message.s.stock.Medicine, 1)
assert.equal(message.s.hp[1], 100)
console.log('quarantine passed')
