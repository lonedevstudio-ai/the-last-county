import assert from 'node:assert/strict'
import { terrain, distance } from '../navigation.mjs'
import {
  m,
  start,
  order,
  advance,
  step,
  fixture,
  read,
  until,
  site,
  buildings as B,
  trees,
} from './harness.mjs'
Date.now = () => 13821
const map = terrain(B, trees)
assert(!map.sight(78, 45, 78, 57))
assert(map.sight(78, 45, 78, 51, 0))
let pairs = 0
for (const [i, [p]] of map.doors.entries())
  for (const [j, doors] of map.doors.entries()) {
    if (i === j) continue
    const dest = doors[i % doors.length]
    let pos = p
    for (const q of map.plan(p, dest, [])) {
      assert(map.clear(...pos, ...q), 'blocked segment ' + i + ' ' + j + ' ' + pos + ' ' + q)
      pos = q
    }
    assert(distance(pos, dest) < 0.1, 'unreachable ' + i + ' ' + j)
    pairs++
  }
console.log(pairs, 'ordered building pairs checked for solid geometry, trees and river crossings')
function single() {
  const v = fixture()
  for (let i = 1; i < 5; i++) {
    v.s.hp[i] = 0
    Object.assign(v.agents[i], { dead: true, safe: true, busy: true })
  }
  for (let i = 5; i < 10; i++) {
    v.data.splice(9 * i, 4, 175, 32, 0, 0)
    v.agents[i].busy = true
  }
  v.s.sites[0].manual = true
  return v
}
const pos = () => Array.from(m.frame.people.slice(0, 2))
const gate = map.doors[5][0]
function threaten(v, p, d = 11) {
  v.data.splice(45, 4, p[0], p[1] - d, 0, 1)
  Object.assign(v.agents[5], {
    busy: false,
    a: 3,
    b: 2,
    progress: 0.05,
    mode: 3,
    threat: 0,
    until: v.tick + 30,
    last: 2,
  })
}
for (const upgrade of [false, true]) {
  const v = single()
  const id = 5
  const q = site(v, id, -1, 1, upgrade ? { Stone: 12, Planks: 3 } : { Wood: 8, Stone: 3 })
  if (!upgrade) q.wall = q.integrity = 0
  v.s.research.walls = 3
  v.s.crew[0].xp.Builder = 100
  q.manual = true
  const base = upgrade ? 7 : 41
  site(v, base).manual = true
  v.data.splice(0, 2, ...gate)
  start(v)
  order(id, 'wall')
  until(() => m.s.jobs[0]?.done > m.s.jobs[0]?.total * 0.4, 200)
  const p = pos(),
    before = read(),
    done = before.s.jobs[0].done
  assert.equal(before.agents[0].safe, false)
  assert.equal(before.s.crew[0].known.includes(base), upgrade)
  assert.equal(before.s.sites[5].local.Stone, 0)
  threaten(before, p)
  start(before)
  step()
  const next = pos(),
    mode = m.frame.people[3],
    running = read()
  assert.equal(running.s.jobs[0].done, done, 'no further work after spotting an approaching zombie')
  assert.equal(running.agents[0].escape?.id, upgrade ? base : -1)
  assert.equal(running.s.jobs[0].arrived, false)
  assert.equal(running.s.jobs[0].evacuated, true)
  assert(distance(next, p) > 0.15, 'builder begins retreat on this tick')
  assert.equal(mode, 1)
  start(JSON.parse(JSON.stringify(running)))
  advance(9)
  assert.equal(m.s.jobs[0].done, done)
  assert(distance(pos(), p) > 2, 'builder left the worksite')
  const safe = read()
  safe.data.splice(45, 4, 176, 35, 0, 0)
  safe.agents[5].busy = true
  start(safe)
  until(() => !m.s.jobs[0], 500)
  assert.equal(m.s.sites[id].wall, upgrade ? 2 : 1)
  assert.equal(m.s.sites[id].local.Stone, 0)
  assert.equal(m.s.sites[id].queue.length, 0)
  console.log(
    upgrade ? 'Barricade upgrade' : 'First timber perimeter',
    'paused during pursuit, fled, reloaded, resumed and completed with one material reservation',
  )
}
{
  const v = single()
  site(v, 5).manual = true
  site(v, 41).manual = true
  v.s.care[0] = { infected: true }
  v.s.hp[0] = 70
  v.data.splice(0, 2, 78, 55)
  start(v)
  step()
  assert.equal(m.s.care[0].route, undefined)
  const near = read()
  near.data.splice(0, 2, ...gate)
  start(near)
  advance(5)
  assert.equal(m.s.care[0].id, 5)
  const saved = read()
  assert.deepEqual(saved.s.crew[0].known, [5])
  start(saved)
  assert.deepEqual(m.s.crew[0].known, [5])
  console.log('Undiscovered bases excluded from quarantine, personal discovery persists')
}
{
  // A carrier cannot unload remotely or lose a load during a diversion.
  const v = single()
  site(v, 5, -1, 1, { Wood: 3 }).manual = true
  site(v, 41).manual = true
  v.data.splice(0, 2, ...gate)
  start(v)
  order(5, 'trade', { who: 0, to: 41, good: 'Wood', once: true, vehicle: false, target: 3 })
  until(() => m.s.jobs[0]?.cargo === 3, 100)
  const carrying = read()
  carrying.agents[0].observeAt = 0
  threaten(carrying, gate)
  start(carrying)
  step()
  const saved = read()
  assert.equal(saved.agents[0].escape?.id, 5)
  assert(!saved.s.crew[0].known.includes(41))
  assert.equal(saved.s.jobs[0].cargo, 3)
  assert.equal(saved.s.sites[5].local.Wood, 0)
  assert.equal(saved.s.sites[41].local.Wood || 0, 0)
  saved.agents[5].busy = true
  saved.data.splice(45, 4, 178, 32, 0, 0)
  start(saved)
  until(() => m.s.sites[41].local.Wood === 3, 700)
  assert(!m.s.jobs[0])
  assert.equal(m.s.sites[5].local.Wood, 0)
  assert(m.s.crew[0].known.includes(41))
  console.log(
    'Pursued courier retains cargo through flight and reload, learns destination only after approaching',
  )
}
{
  // With the chapel between them neither side should see through the building.
  const v = single()
  v.data.splice(0, 2, 78, 45)
  v.data.splice(45, 4, 78, 57, 0, -1)
  start(v)
  step()
  const a = read().agents[0]
  assert.equal(a.knownThreats.length, 0)
  assert(!a.escape)
  const north = map.plan([115, 34], [147, 34], [{ x: 131, y: 34, vx: -1, vy: 0 }])
  assert(
    north.some((q) => Math.abs(q[1] - 91) < 2),
    'detour by the southern bridge when northern crossing is watched',
  )
  console.log('Chapel blocks detection and a watched bridge prompts a detour')
}
{
  const v = single()
  site(v, 41).manual = true
  site(v, 8).manual = true
  v.data.splice(0, 2, ...gate)
  v.s.drops.push({ key: 1, pos: gate, id: 41, to: 8, good: 'Wood', cargo: 2, auto: 0 })
  start(v)
  until(() => m.s.jobs[0]?.cargo === 2, 30)
  assert.deepEqual(m.s.crew[0].known, [], 'finding a crate cannot reveal the distant base it came from')
  const old = read()
  delete old.s.crew[0].known
  delete old.s.jobs[0].gate
  delete old.s.jobs[0].destination
  old.s.jobs[0].route = [
    [78, 51],
    [100, 32],
  ]
  start(old)
  until(() => m.s.sites[8].local.Wood === 2, 500)
  assert.deepEqual(m.s.crew[0].known, [8])
  console.log('Remote pickup reveals no hidden base, old in-flight delivery migrates and finishes')
}
for (const op of ['repair', 'fit:Panels']) {
  const v = single()
  const q = site(v, 5, -1, 1, { Panels: 1, Wood: 3, Stone: 1 })
  q.integrity = 70
  q.manual = true
  v.data.splice(0, 2, ...gate)
  start(v)
  order(5, op)
  until(() => m.s.jobs[0]?.done > 10, 100)
  const p = pos(),
    snap = read(),
    done = snap.s.jobs[0].done
  threaten(snap, p)
  start(snap)
  step()
  assert.equal(m.s.jobs[0].done, done)
  assert.equal(m.s.jobs[0].evacuated, true)
  assert.equal(m.frame.people[3], 1)
  console.log(op, 'crew leaves exposed job immediately')
}
