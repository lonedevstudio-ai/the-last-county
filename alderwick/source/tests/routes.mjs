// Replay a fixed spread of courier runs with five live zombies, normal
// combat, no immunity, and one worker. Every fourth run starts at the chapel.
import assert from 'node:assert/strict'
import { terrain, distance } from '../navigation.mjs'
import { nodes, edges, randomSeed } from '../layout.mjs'
import * as api from './harness.mjs'
const { buildings: B, start, site, read, order, trees } = api
const T = terrain(B, trees)
const rng = randomSeed(137),
  tally = {
    tests: 0,
    delivered: 0,
    died: 0,
    hits: 0,
    close: 0,
    exposed: 0,
    steps: 0,
    detoured: 0,
    fled: 0,
    teleport: 0,
  }
Date.now = () => 13821
let onTime = 0
for (let trial = 0; trial < 144; trial++) {
  const id = trial % 4 === 0 ? 0 : Math.floor(rng() * B.length)
  const to = (id + Math.floor(rng() * (B.length - 1)) + 1) % B.length
  start(null)
  const v = read()
  v.seed = trial * 515 + 1
  const a = site(v, id, -1, 1, { Wood: 6 }),
    b = site(v, to)
  a.manual = b.manual = true
  v.s.sites[0].manual = true
  v.s.crew[0].known = [id]
  const P = T.doors[id][0]
  v.data.splice(0, 2, ...P)
  for (let i = 1; i < 5; i++) {
    v.agents[i].safe = v.agents[i].busy = v.agents[i].dead = true
    v.s.hp[i] = 0
  }
  for (let i = 5; i < 10; i++) {
    const e = 1 + Math.floor(rng() * 46)
    const [a, b] = edges[e],
      u = rng()
    Object.assign(v.agents[i], { a, b, progress: u })
    v.data[i * 9] = nodes[a][0] * (1 - u) + nodes[b][0] * u
    v.data[i * 9 + 1] = nodes[a][1] * (1 - u) + nodes[b][1] * u
  }
  start(v)
  order(id, 'trade', { who: 0, to, good: 'Wood', once: true, vehicle: false, target: 3 })
  let p = P,
    hurt = false,
    detour = false,
    run = false
  const s = api.m.s
  let t = 0
  for (; t < 2400 && !s.sites[to].local.Wood && s.hp[0]; t++) {
    api.step()
    if (s.hp[0] < 100) hurt = true
    let { people, zombies } = api.m.frame
    const q = [people[0], people[1]]
    if (distance(q, p) > 0.65) tally.teleport++
    p = q
    if (s.crew[0].intent?.startsWith('Avoid')) detour = true
    if (s.crew[0].intent?.startsWith('Retreat') || s.crew[0].intent === 'Seeking cover') run = true
    let min = Infinity
    for (let k = 0; k < api.m.count * 4; k += 4) {
      if (zombies[k + 3] < 0) continue
      const n = [zombies[k], zombies[k + 1]],
        r = distance(q, n)
      if (r < min && r < 21 && T.sight(...p, ...n)) min = r
    }
    if (min < 4) tally.close++
    if (min < 21) tally.exposed++
    tally.steps++
  }
  tally.tests++
  tally.detoured += +detour
  tally.fled += +run
  if (!s.hp[0]) tally.died++
  if (hurt) tally.hits++
  if (s.sites[to].local.Wood === 3) tally.delivered++
  if (t <= 1100 && s.sites[to].local.Wood === 3) onTime++
  assert.equal(
    s.sites[id].local.Wood +
      (s.sites[to].local.Wood || 0) +
      (s.jobs[0]?.cargo || 0) +
      s.drops.reduce((n, d) => n + d.cargo, 0),
    6,
  )
}
console.log('Courier trials', tally, 'completed within 110 s', onTime)
assert.equal(tally.teleport, 0)
assert(tally.fled > 0 && tally.detoured > 0)
assert(onTime >= 130 && tally.hits <= 5 && tally.delivered >= 140)
