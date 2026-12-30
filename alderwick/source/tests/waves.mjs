import assert from 'node:assert/strict'
import { buildBoard } from '../board.mjs'
import { levels, daytime, populationLimit } from '../economy.mjs'
global.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }
const buildings = buildBoard().buildings
let m, step
global.self = global
global.setInterval = (fn) => (step = fn)
global.postMessage = (v) => (m = v)
await import('../worker.mjs')
function start(level, save) {
  onmessage({ data: { start: true, active: true, level, save, buildings } })
}
const save = () => {
  onmessage({ data: { save: true } })
  return structuredClone(m.save)
}
for (const [level, { people, zombies }] of Object.entries(levels)) {
  const mult = level === 'Hard' ? 1.25 : 1
  for (const t of [0, 5999, 10199]) {
    start(level)
    const v = save()
    v.tick = t
    v.agents[people] = { ...v.agents[0], mode: 2 }
    v.data[9 * people] = v.data[0]
    v.data[9 * people + 1] = v.data[1]
    start(level, v)
    step()
    assert.equal(
      m.s.hp[0],
      Math.round((100 - (t === 5999 ? 20 : 10) * mult * (t === 10199 ? 1.05 : 1)) * 100) / 100,
    )
    let cur = save()
    assert(Math.abs(cur.agents[people].speed - 2.85 * mult * (t === 10199 ? 1.05 : 1)) < 1e-6)
    assert.equal(cur.agents[0].speed, 4.1)
  }
  start(level)
  const v = save()
  v.tick = 10198
  start(level, v)
  step()
  assert.equal(m.s.limit, zombies)
  step()
  assert.equal(m.s.alive, zombies + 1)
  assert.equal(m.s.limit, zombies + 5)
  assert.equal(m.frame.zombies[zombies * 4 + 3], 6)
  for (let i = 0; i < 15; i++) step()
  const reload = save()
  start(level, reload)
  assert.equal(m.frame.zombies[zombies * 4 + 3], 6.5)
  for (let i = 0; i < 146; i++) step()
  assert.equal(m.s.alive, zombies + 5)
  assert(m.frame.zombies[zombies * 4 + 3] < 6)
  for (let d = 0; d < 80; d++) assert.equal(populationLimit(level, d * 10200), Math.min(300, zombies + 5 * d))
  console.log(level, 'speed/damage, dawn, mid-rise save OK')
}
start('Hard')
const v = save()
v.tick = 10200 * 52
for (const a of v.agents) a.cool = 1e7
start('Hard', v)
for (let n = 0; n < 8000; n++) step()
assert.equal(m.s.alive, 300)
assert.equal(m.count, 300)
assert(m.frame.zombies.every(Number.isFinite))
const max = save()
max.agents[12].dead = max.agents[12].busy = max.agents[12].safe = true
start('Hard', max)
assert.equal(m.s.alive, 299)
step()
assert.equal(m.s.alive, 300)
assert.equal(m.count, 300)
console.log('300 cap and refill passed')
