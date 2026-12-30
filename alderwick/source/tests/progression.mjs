import assert from 'node:assert/strict'
import { m, step, start, order, advance, fixture, read, site, until, msg, enabled } from './harness.mjs'
import { modifiers, atTime, lifeStage, initialise, populationTick, suitability } from '../chronicle.mjs'
import { gameMinutes, daytime } from '../economy.mjs'
import { VillageSim } from '../sim.mjs'
assert.deepEqual(
  [0, 5999, 6000, 10200].map((t) => Math.floor(gameMinutes(t))),
  [0, 839, 840, 1440],
)
for (const day of [0, 1, 2, 9, 19, 20, 40]) {
  const v = fixture()
  v.tick = 10200 * day
  const a = v.agents[5]
  Object.assign(a, { baseSpeed: 0.7, baseHealth: 150, hp: 35, maxHP: 150, baseDamage: 15, type: 'Heavy' })
  start(v)
  step()
  const w = read(),
    r = w.agents[5],
    x = 1 + Math.min(day, 20) * 0.05
  assert(Math.abs(r.maxHP - 150 * x) < 0.0001)
  assert.equal(r.hp, 35)
  assert.equal(r.type, 'Heavy')
  assert(Math.abs(r.attack - 15 * x) < 0.0001)
  assert(Math.abs(m.pace?.[0] || 0) < 0.0001)
  start(w)
  step()
  assert(Math.abs(m.pace[0] - 0.7 * x) < 1e-6)
  const o = read().agents[5]
  assert.equal(o.maxHP, r.maxHP)
  assert.equal(o.hp, r.hp)
  if (day === 20) {
    const cfg = structuredClone(m.s.settings)
    cfg.evolution.speed = [2, 60]
    cfg.evolution.health = [1, 15]
    cfg.evolution.damage = [8, 25]
    msg({ settings: cfg })
    assert.deepEqual(m.s.evolution, { days: 20, speed: 1.4, health: 1.15, damage: 1.25 })
    cfg.evolution.enabled = false
    msg({ settings: cfg })
    assert.equal(read().agents[5].hp, 35)
    assert.equal(m.s.evolution.speed, 1)
  }
}
console.log('Evolution, individual bases, wounded HP, 20 day cap, custom caps, toggle and saves OK')
const v = fixture()
v.tick = 10197
v.s.settings.family.growth = true
v.s.settings.family.chance = 100
const q = site(v, 5, 6, 1, { Food: 60, Water: 60 })
q.nursery = true
q.school = true
const w = site(v, 7, 2, 1, { Medicine: 10, Food: 40, Water: 40 })
v.s.crew[2].home = 7
v.s.nextCheck = 1500
start(v)
msg({ active: false })
assert(!enabled)
msg({ active: true })
assert(enabled)
order(0, 'sleep')
step()
assert.equal(m.tick, 10200)
assert(!m.s.sleeping)
assert.equal(m.s.evolution.days, 1)
assert.equal(m.s.limit, 10)
assert.equal(m.s.alive, 6)
assert.equal(read().agents.at(-1).maxHP, 105)
until(() => m.s.jobs[2]?.arrived)
assert(!suitability(m.s, 5))
let save = read()
save.s.sites[5].local.Food = 0
assert.match(suitability(save.s, 5), /food/)
save = read()
save.s.sites[7].local.Medicine = 0
assert.match(suitability(save.s, 5), /clinic/)
save = read()
save.s.sites[5].integrity = 1
assert.match(suitability(save.s, 5), /Repair/)
save = read()
save.s.settings.family.capacity = 5
assert.match(suitability(save.s, 5), /capacity/)
save = read()
save.s.settings.family.growth = false
assert.match(suitability(save.s, 5), /disabled/)
save = read()
save.s.crew.forEach((c) => (c.adult = false))
save.s.nextCheck = 0
start(save)
step()
assert.equal(m.s.pregnancies.length, 0)
save.s.crew.forEach((c) => (c.adult = true))
save.s.nextCheck = 0
start(save)
until(() => m.s.pregnancies.length > 0, 7500)
const preg = m.s.pregnancies[0]
assert(preg.due - preg.start >= 1440 && preg.due - preg.start <= 2880)
const ss = read()
assert.equal(ss.s.sites[7].local.Medicine, 9)
ss.s.settings.family.growth = false
start(ss)
assert.deepEqual(m.s.pregnancies[0], preg)
function jump(time) {
  const v = read()
  let t = v.tick
  while (gameMinutes(t + 1) <= time + 1e-8) t++
  v.tick = t - 1
  start(v)
  step()
}
jump(preg.due - 1)
assert.equal(m.s.young.length, 0)
jump(preg.due + 1)
assert.equal(m.s.young.length, 1)
assert.equal(lifeStage(m.s.young[0].age / 60), 0)
for (const [hour, stage] of [
  [23.9, 0],
  [24.01, 1],
  [71.98, 1],
  [72.1, 2],
  [119.9, 2],
]) {
  jump(preg.due + hour * 60)
  assert.equal(lifeStage(m.s.young[0].age / 60), stage)
}
jump(preg.due + 120 * 60 + 1)
assert.equal(m.s.young.length, 0)
assert.equal(m.people, 6)
assert(m.s.crew[5].adult)
const ns = read(),
  z = ns.agents.length - 6
start(ns)
assert.equal(m.people, 6)
assert.equal(m.count, z)
advance(100)
assert(m.frame.people.every(Number.isFinite))
assert(m.frame.zombies.every(Number.isFinite))
console.log(
  'Dawn, sleep, pause, household checks, voluntary adults, pregnancy, newborn, child, teen, adult, recruitment indexing and reload OK',
)
