import assert from 'node:assert/strict'
import { sectors, resources, initial, describe } from '../economy.mjs'
import { studies, professions, installations } from '../catalog.mjs'
import { spec, lock, cap, credit, needs, count, room } from '../rules.mjs'
import { m, step, start, advance, order, read, site, fixture, until, msg } from './harness.mjs'
const base = fixture()
function ranked(v, id = 5, type = 0, rank = 5) {
  const q = site(v, id, type, rank, {})
  for (const c of v.s.crew) for (const role of professions) c.xp[role] = 100
  for (const k in studies) v.s.learned[k] = true
  q.manual = true
  if (type !== 8) Object.assign(site(v, 4, 8, 5, {}), { turbine: true, grid: true })
  return q
}
function run(i, op, n = 2400) {
  order(i, op)
  assert(
    m.s.jobs.some((j) => j?.id === i && j.op === op),
    'did not start ' + op + ' ' + m.s.log[0] + ' ' + needs(m.s, i, op),
  )
  until(() => !m.s.jobs.some((j) => j?.id === i && j.op === op), n)
}
{
  const v = structuredClone(base)
  delete v.s.version
  delete v.s.cache
  v.s.stock = { ...initial }
  for (const q of v.s.sites) {
    delete q.local
    delete q.rank
    delete q.bench
    delete q.floor
  }
  Object.assign(v.s.sites[5], { owned: true, sector: 1, local: { Wood: 7, Planks: 3 }, wall: 2 })
  v.s.stock.Metal = 9999
  v.s.jobs[0] = { op: 'trade', id: 5, to: 7, cargo: 3, good: 'Food', route: [], pos: [7, 9] }
  v.s.sites[7].owned = true
  start(v)
  assert.equal(m.s.sites[5].local.Wood, 19)
  assert.equal(m.s.sites[5].local.Metal, 9999)
  assert.equal(m.s.sites[5].bench.length, 4)
  assert(cap(m.s.sites[5]) >= count(m.s.sites[5].local))
  for (let i = 0; i < 3; i++) start(read())
  assert.equal(m.s.stock.Wood, 19)
  assert.equal(m.s.routes.length, 1)
  step()
  assert.equal(m.s.sites[7].local.Food, 3)
  console.log(
    'Legacy migration, overflow protection, original sectors, local and shared stores, loaded cargo and idempotent reload',
  )
}
{
  const v = structuredClone(base)
  site(v, 5, 0, 1, { Wood: 4 })
  site(v, 7, 1, 1, { Wood: 1 })
  start(v)
  order(7, 'recipe0')
  assert.equal(m.s.sites[7].queue.length, 1)
  assert.equal(m.s.sites[7].local.Wood, 1)
  assert.equal(m.s.sites[7].local.Charcoal, undefined)
  until(() => m.s.jobs.some((j) => j?.cargo && j.to === 7))
  const inTransit = read()
  assert.equal(inTransit.s.sites[7].local.Wood, 1)
  assert.equal(inTransit.s.stock.Wood + inTransit.s.jobs.reduce((n, j) => n + (j?.cargo || 0), 0), 17)
  start(inTransit)
  until(() => m.s.sites[7].local.Charcoal === 4)
  assert.equal(m.s.stock.Wood, 14)
  const x = m.s.sites[5].local.Wood
  order(5, 'minimum', { good: 'Wood', target: x, priority: 3 })
  order(5, 'trade', { good: 'Wood', to: 7, target: 4, once: true })
  advance(120)
  assert.equal(m.s.sites[5].local.Wood, x)
  order(5, 'minimum', { good: 'Wood', target: 0, priority: 3 })
  until(() => m.s.sites[7].local.Wood > 0)
  msg({ command: { op: 'removeRoute', key: m.s.routes[0]?.key ?? -5 } })
  const y = m.s.stock.Wood
  order(5, 'recipe0', { target: 13, priority: 3 })
  until(() => m.s.sites[5].local.Wood >= 13)
  advance(400)
  assert(m.s.sites[5].local.Wood < 21)
  console.log(
    'No remote spending, request, reservation, automatic dispatch, transit reload, reserve and target stock',
  )
}
{
  const v = structuredClone(base)
  const q = ranked(v, 5, 5, 1)
  v.s.learned = {}
  q.local = { Wood: 12, Notes: 5, Metal: 6, Tools: 2, Stone: 8, Scrap: 2 }
  start(v)
  assert.match(lock(m.s, 5, 'upgrade'), /Measured/)
  assert.match(lock(m.s, 5, 'bench0'), /Building/)
  run(5, 'study:construction2')
  run(5, 'upgrade')
  assert.equal(m.s.sites[5].rank, 2)
  assert.equal(m.s.sites[5].bench[0], 1)
  assert.match(lock(m.s, 5, 'bench0'), /Instrument/)
  run(5, 'study:automation2')
  run(5, 'bench0')
  assert.deepEqual(m.s.sites[5].bench, [2, 1, 1])
  console.log('Lab research unlock, building rank separate from bench, gated station')
}
{
  const v = structuredClone(base),
    q = ranked(v, 5, 1, 5)
  q.local = { Metal: 3, Charcoal: 1 }
  v.s.sites[4].off = true
  start(v)
  const k = sectors[1].recipes.findIndex((r) => r.out.Steel)
  assert.match(lock(m.s, 5, 'recipe' + k), /electricity/)
  order(4, 'power')
  order(5, 'recipe' + k)
  advance(20)
  const snap = read()
  assert.equal(snap.s.sites[5].local.Metal, 0)
  order(5, 'cancel')
  assert.equal(m.s.sites[5].local.Metal, 3)
  start(snap)
  until(() => m.s.sites[5].local.Steel === 3)
  assert.equal(m.s.sites[5].local.Metal, 0)
  console.log('Power interlock, local reservation, recall refund and in-progress reload')
}
{
  const v = structuredClone(base),
    q = ranked(v, 5, 10, 5)
  q.local = { Fuel: 10, Wood: 30 }
  q.vehicle = 2
  q.condition = 90
  site(v, 7, 7, 1, {})
  start(v)
  order(5, 'trade', { to: 7, good: 'Wood', target: 9, once: true })
  until(() => m.s.jobs.some((j) => j?.cargo === 9))
  assert.equal(m.s.sites[5].local.Fuel, 9)
  assert.equal(m.s.sites[5].condition, 84)
  until(() => m.s.sites[7].local.Wood === 9)
  assert.equal(m.s.sites[5].local.Wood, 21)
  console.log('Garage pickup, vehicle, wear, fuel, exact delivery')
}
{
  const v = structuredClone(base),
    q = site(v, 5, 6, 1, { Food: 5, Water: 5 })
  start(v)
  order(5, 'assign', { who: 0 })
  until(() => m.s.jobs[0].arrived)
  run(5, 'train:0:2')
  assert.equal(m.s.crew[0].role, 'Doctor')
  assert(m.s.crew[0].xp.Doctor >= 12)
  order(-1, 'assign', { who: 0 })
  assert.equal(m.s.crew[0].home, -1)
  console.log('Physical assignment, training, role XP, transfer')
}
let made = 0
for (const f of sectors) {
  const v = structuredClone(base)
  const q = ranked(v, 5, f.id)
  for (const [k, r] of f.recipes.entries()) {
    const x = structuredClone(v),
      site = x.s.sites[5]
    Object.assign(site.local, r.cost)
    if (['rack', 'service', 'trailer'].includes(r.action)) site.vehicle = 1
    if (r.action === 'rescue') x.s.signals = 1
    if (f.id === 8) site.until = 100000
    start(x)
    const op = 'recipe' + k
    try {
      assert(!lock(m.s, 5, op), lock(m.s, 5, op))
      run(5, op)
      for (const [k, n] of Object.entries(r.out)) assert.equal(m.s.sites[5].local[k], n)
      assert(Object.values(m.s.sites[5].local).every((n) => n >= 0))
      if (r.rank > 1) {
        m.s.sites[5].bench[r.station] = r.rank - 1
        assert(lock(m.s, 5, op))
      }
      made++
    } catch (e) {
      console.error(f.title, r.label, m.s.log[0])
      throw e
    }
  }
}
console.log(made, 'recipe and facility actions executed')
let researched = 0
for (const r of Object.values(studies)) {
  const v = structuredClone(base)
  const q = ranked(v, 5, 5, r.rank)
  q.local = { ...r.cost }
  v.s.learned = {}
  const op = 'study:' + r.key
  if (r.tech.length) assert(lock(v.s, 5, op))
  for (const key of r.tech) v.s.learned[key] = true
  start(v)
  run(5, op)
  assert(m.s.learned[r.key])
  researched++
}
console.log(researched, 'lab studies executed at minimum station rank')
