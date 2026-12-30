import { initialise, evolve, populationTick } from './chronicle.mjs'
import { VillageSim, paths } from './sim.mjs'
import { nodes, edges, exits, SURVIVORS, ZOMBIES, randomSeed } from './layout.mjs'
import {
  daytime,
  legacyOffset,
  populationLimit,
  resources,
  levels,
  initial,
  shortage,
  describe,
  researchFor,
  neighbours,
  names,
  rations,
  title,
} from './economy.mjs'
import { migrate, totals, credit, skill, protectedSite } from './rules.mjs'
import { settlement, workPoint } from './town.mjs'
let town,
  sim,
  s,
  B,
  near,
  timer,
  speed = 1,
  active = false,
  dirty = false
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
function road(p) {
  let best = Infinity,
    out
  for (const [a, b] of edges) {
    const [x, y] = nodes[a],
      dx = nodes[b][0] - x,
      dy = nodes[b][1] - y,
      t = Math.max(0, Math.min(1, ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy))),
      q = [x + t * dx, y + t * dy]
    if (dist(q, p) < best) {
      best = dist(q, p)
      out = { a, b, q, t }
    }
  }
  return out
}
function start(d) {
  B = d.buildings
  near = neighbours(B)
  const people = d.save?.s.hp.length || levels[d.level].people,
    zombies = levels[d.level].zombies
  sim = new VillageSim(Date.now(), people)
  sim.zombieSpeed = levels[d.level].speed
  sim.resize(zombies)
  s = {
    clockOffset: 0,
    drops: [],
    nextDrop: 1,
    care: Array(people).fill(null),
    hp: Array(people).fill(100),
    level: d.level,
    stock: { ...initial, Water: 14, Fuel: 2 },
    sites: B.map((b, id) => ({ sector: -1, wall: 0, threat: id > 2 && id % 3 === 0 ? 1 + (id % 4) : 0 })),
    jobs: Array(people).fill(null),
    research: { arms: 0, walls: 0 },
    log: ['Starter supplies at Chapel 01. Scavenge, claim and build a barricade.'],
  }
  if (d.save) {
    const v = d.save
    s = v.s
    s.clockOffset ??= legacyOffset(v.tick)
    sim.resize(v.agents.length - people)
    sim.active.set(v.data)
    Object.assign(sim, { tick: v.tick, noiseUntil: v.bell, rand: randomSeed(v.seed) })
    v.agents.forEach((a, i) => Object.assign(sim.agents[i], a))
  } else {
    const spawn = [53, 42, 33, 48, 27, 0, 38, 23, 21, 45, 14, 40, 10, 29, 8, 35]
    for (let i = 0; i < sim.count; i++) {
      const [a, b] =
        edges[
          (i < people ? [25, 7, 34, 28, 31, 37, 46, 16, 21, 42, 35, 2][i] : spawn[i - people]) ??
            (i * 13 + 3) % edges.length
        ]
      const f = 0.32 + sim.rand() * 0.36
      Object.assign(sim.agents[i], { a, b, progress: f })
      for (let k = 0; k < 2; k++) sim.data[i * 9 + k] = nodes[a][k] * (1 - f) + nodes[b][k] * f
    }
  }
  migrate(s)
  initialise(s, sim, d.settings)
  town = settlement(s, B, sim, near, { note, release, path, road })
  town.utilities(false)
  s.limit = populationLimit(s.level, sim.tick, s.clockOffset)
  s.nextSpawn ??= sim.tick
  dirty = true
}
function note(m) {
  s.log.unshift(m)
  s.log.length = Math.min(6, s.log.length)
  dirty = true
}
function release(i) {
  const a = sim.agents[i],
    r = road([sim.data[i * 9], sim.data[i * 9 + 1]])
  Object.assign(a, { a: r.a, b: r.b, progress: r.t, busy: false, safe: false, goal: -1, until: 0 })
  s.jobs[i] = null
  if (s.care[i]?.pos) {
    a.busy = true
    a.safe = !!s.care[i].arrived
  } else sim.data.set(r.q, i * 9)
}
function path(j, who, id, point) {
  const b = point ? { x: point[0], y: point[1] } : B[id],
    r = road([b.x, b.y])
  const start = road([sim.data[who * 9], sim.data[who * 9 + 1]])
  const route = [start.q]
  let from,
    to,
    score = Infinity
  for (let u of [start.a, start.b])
    for (let v of [r.a, r.b]) {
      const cost = dist(start.q, nodes[u]) + paths[u][v] + dist(nodes[v], r.q)
      if (cost < score) {
        score = cost
        from = u
        to = v
      }
    }
  if (start.a !== r.a || start.b !== r.b) {
    route.push(nodes[from])
    while (from !== to) {
      from = exits[from].find(
        (n) => Math.abs(paths[from][to] - paths[n][to] - dist(nodes[from], nodes[n])) < 0.001,
      )
      route.push(nodes[from])
    }
  }
  route.push(r.q)
  const f = Math.min(0.85, (b.h / 2 + 1) / Math.max(1, dist([b.x, b.y], r.q)))
  route.push(point || [b.x + (r.q[0] - b.x) * f, b.y + (r.q[1] - b.y) * f])
  Object.assign(j, { route, pos: [sim.data[who * 9], sim.data[who * 9 + 1]] })
}
function recover(drop) {
  if (!drop || drop.assigned != null) return
  const i = town.choose(drop.id, { role: 'Supply runner' }, true)
  if (i < 0) return
  const { id, to, good, pos } = drop
  const j = (s.jobs[i] = { id, to, good, cargo: 0, op: 'trade', label: 'Recovery', pickup: drop.key })
  path(j, i, id, pos)
  sim.agents[i].busy = true
  drop.assigned = i
  note(names[i] + ' sent for dropped ' + good)
}
function lost(i) {
  const j = s.jobs[i],
    k = i * 9,
    a = sim.agents[i]
  a.busy = a.safe = a.dead = true
  s.care[i] = s.jobs[i] = null
  for (const r of s.routes) if (r.who === i) r.who = -1
  if (j?.cargo) {
    s.drops.push({
      key: s.nextDrop++,
      pos: [sim.data[k], sim.data[k + 1]],
      id: j.id,
      to: j.to,
      good: j.good,
      cargo: j.cargo,
      auto: sim.tick + 50,
    })
    note(names[i] + ' died · ' + j.cargo + ' ' + j.good + ' dropped')
  } else {
    if (j?.pickup) {
      const drop = s.drops.find((x) => x.key === j.pickup)
      drop.assigned = null
      drop.auto = sim.tick + 50
    }
    if (j?.cost) credit(s.sites[j.id].local, j.cost)
    note(names[i] + ' died from a zombie attack')
  }
}
function command(c) {
  if (c.op === 'sleep') {
    if (s.sleeping) s.sleeping = false
    else if (daytime(sim.tick, s.clockOffset).night) s.sleeping = true
    return
  }
  if (c.op === 'recover') return recover(s.drops.find((x) => x.key === c.id))
  town.command(c)
}
function consume(q, good) {
  if (!q?.local[good]) return false
  q.local[good]--
  return true
}
// Rising enemies reserve a slot immediately. They cannot chase, attack or be targeted underground.
function waves() {
  const t = sim.tick,
    cap = populationLimit(s.level, t, s.clockOffset)
  if (cap !== s.limit) {
    s.limit = cap
    note('Dawn · Zombie limit increased to ' + cap)
  }
  let vacant = -1
  for (let k = sim.people; k < sim.count; k++) {
    const a = sim.agents[k]
    if (a.dead && vacant < 0) vacant = k
    if (a.riseUntil && t >= a.riseUntil) {
      a.busy = a.safe = false
      a.riseUntil = 0
      a.mode = 2
    }
  }
  if (t < s.nextSpawn || (vacant < 0 && sim.count - sim.people >= cap)) return
  // Sample dry streets and keep new spawns away from survivors, fortifications and one another.
  let best = -Infinity,
    spot
  for (let n = 0; n < 52; n++) {
    const [a, b] = edges[Math.floor(sim.rand() * edges.length)]
    if ((a === 6 && b === 7) || (a === 18 && b === 19)) continue
    const f = 0.08 + 0.84 * sim.rand(),
      x = nodes[a][0] * (1 - f) + nodes[b][0] * f,
      y = nodes[a][1] * (1 - f) + nodes[b][1] * f
    if (
      B.some((q, i) => protectedSite(s.sites[i]) && Math.hypot(q.x - x, q.y - y) < Math.max(q.w, q.h) / 2 + 3)
    )
      continue
    let distance = 100
    for (let i = 0; i < sim.count; i++) {
      if (sim.agents[i].dead) continue
      const dx = sim.data[9 * i] - x,
        dy = sim.data[9 * i + 1] - y
      distance = Math.min(distance, (dx * dx + dy * dy) / (i < sim.people ? 16 : 1))
    }
    if (distance > best) {
      best = distance
      spot = { a, b, f, x, y }
    }
  }
  if (!spot) {
    s.nextSpawn = t + 10
    return
  }
  const { a, b, f, x, y } = spot
  if (vacant < 0) {
    vacant = sim.count
    sim.resize(sim.count - sim.people + 1)
  }
  sim.data.set([x, y, 0, 0, 0, 0, 0, 0, 0], 9 * vacant)
  sim.agents[vacant] = {
    a,
    b,
    progress: f,
    goal: -1,
    mode: 2,
    until: 0,
    threat: -1,
    disperse: 0,
    speed: 1,
    busy: true,
    safe: true,
    riseUntil: t + 30,
  }
  s.nextSpawn = t + 30
  dirty = true
}
function work() {
  const d = sim.data,
    t = sim.tick
  town.tick()
  for (const drop of s.drops) if (drop.auto <= t) recover(drop)
  const walls = []
  const night = daytime(t, s.clockOffset).night
  s.sites.forEach((q, id) => {
    if (!protectedSite(q)) return
    const b = B[id],
      m = q.mods
    const guard = s.jobs.findIndex((j, i) => j?.id === id && j.op === 'guard' && j.arrived && !s.care[i])
    const extra =
      (m.Towers ? 2 : 0) +
      (m.Alarms ? 1 : 0) +
      (m.Lights && night && q.powered ? 3 : 0) +
      (m.PoweredGates && q.powered ? 1 : 0) +
      (guard >= 0 ? 2 + Number(!!m.Posts) : 0) +
      (town.buff('watch', id) || town.buff('command', id) ? 2 : 0)
    walls.push({
      id,
      x: b.x,
      y: b.y,
      radius: Math.max(b.w, b.h) / 2 + [0, 2, 4, 6, 9][q.wall] + extra,
      guard,
    })
  })
  // Protect the middle of a joined street as well as the two buildings.
  const paths = []
  for (const w of walls)
    for (const k of near[w.id])
      if (k > w.id && protectedSite(s.sites[k])) {
        const dx = B[k].x - w.x,
          dy = B[k].y - w.y
        paths.push({ w, dx, dy, len: dx * dx + dy * dy })
      }
  function corridor(x, y) {
    for (const { w, dx, dy, len } of paths) {
      const u = ((x - w.x) * dx + (y - w.y) * dy) / len
      if (u > 0 && u < 1 && (x - w.x - u * dx) ** 2 + (y - w.y - u * dy) ** 2 < 3.24) return w
    }
  }
  const nearby = s.hp.map((hp, i) => {
    if (!hp) return null
    const j = s.jobs[i]
    if (j?.arrived) return s.sites[j.id]
    const b = B.find((b) => s.sites[b.id].owned && Math.hypot(b.x - d[9 * i], b.y - d[9 * i + 1]) < 7)
    return b ? s.sites[b.id] : null
  })
  for (let z = sim.people; z < sim.count; z++) {
    const a = sim.agents[z],
      x = d[z * 9],
      y = d[z * 9 + 1]
    if (a.riseUntil || a.dead || a.disperse > t) continue
    const fort = walls.find((w) => (w.x - x) ** 2 + (w.y - y) ** 2 < w.radius * w.radius) || corridor(x, y)
    if (fort) {
      const q = s.sites[fort.id]
      if (fort.guard >= 0 && q.local.Weapons && consume(q, 'Ammo')) {
        a.hp = Math.max(0, a.hp - 100)
        if (!a.hp) {
          a.dead = a.busy = a.safe = true
          if (s.nextSpawn <= t) s.nextSpawn = t + 30
          continue
        }
      }
      const hit =
        (((night ? 2 : 1) * a.attack) / 10) *
        (q.mods.Shutters ? 0.8 : 1) *
        (q.mods.Doors ? 0.85 : 1) *
        (q.mods.Gates ? 0.9 : 1) *
        (q.mods.Barriers ? 0.7 : 1) *
        (q.mods.FortressKits ? 0.5 : 1) *
        (fort.guard >= 0 ? 0.5 : 1)
      q.integrity = Math.max(0, q.integrity - hit)
      if (!q.integrity) note('Breach at ' + title(fort.id, q) + ' · repair perimeter')
      for (const id of near[fort.id])
        if (protectedSite(s.sites[id]) && Math.hypot(B[id].x - x, B[id].y - y) < fort.radius + 3)
          a.disperse = t + 110
      a.disperse = Math.max(a.disperse || 0, t + 65)
      a.goal = (z + t) % nodes.length
      a.until = 0
      continue
    }
    for (let i = 0; i < sim.people; i++) {
      const h = sim.agents[i],
        r = Math.hypot(x - d[9 * i], y - d[9 * i + 1])
      if (h.safe || !s.hp[i]) continue
      const site = nearby[i],
        gear = site?.local || {}
      const bonus = gear.EliteGear
        ? 5
        : gear.SpecialistGear
          ? 4
          : gear.AdvancedGear
            ? 3
            : gear.Gear
              ? 2
              : gear.Melee
                ? 1
                : 0
      const extra = site && town.buff('patrol', s.jobs[i]?.id ?? s.cache) ? 2 : 0
      if (
        ((gear.Weapons || bonus >= 3) &&
          r < [4, 7, 10, 14][s.research.arms] + bonus + extra + (gear.Mods ? 2 : 0) &&
          consume(site, 'Ammo')) ||
        (bonus && r < 2.4 && !(h.melee > t))
      ) {
        h.melee = t + 16
        // The first hit drives the zombie off. A second hit frees a slot.
        a.hp = Math.max(0, a.hp - 50)
        if (!a.hp) {
          a.dead = a.busy = a.safe = true
          if (!s.nextSpawn || s.nextSpawn <= t) s.nextSpawn = t + 30
          dirty = true
          break
        }
        a.wounded = true
        a.disperse = t + 80 + 50 * s.research.arms
        a.goal = (z + t) % nodes.length
        a.until = 0
        if (s.research.arms === 3)
          for (let k = sim.people; k < sim.count; k++)
            if (Math.hypot(x - d[k * 9], y - d[k * 9 + 1]) < 6)
              Object.assign(sim.agents[k], { disperse: t + 150, goal: (k + t) % nodes.length, until: 0 })
        break
      }
      if (r < 2 && !(h.cool > t)) {
        h.cool = t + 35
        const damage = (night ? 2 : 1) * a.attack * (gear.HeavyArmour ? 0.45 : gear.Armour ? 0.7 : 1)
        s.hp[i] = Math.max(0, Math.round((s.hp[i] - damage) * 100) / 100)
        note(names[i] + ' hit · −' + Number(damage.toFixed(2)) + ' HP')
        const care = (s.care[i] ??= { infected: false })
        if (sim.rand() < (s.learned.infection2 ? 0.54 : 0.65)) care.infected = true
        if (!s.hp[i]) lost(i)
      }
    }
  }
  s.jobs.forEach((j, i) => {
    if (!s.hp[i]) return
    const care = s.care[i],
      agent = sim.agents[i]
    if (care) {
      const k = i * 9
      if (!care.route) {
        let best = Infinity
        s.sites.forEach((site, id) => {
          if (site.owned) {
            const l =
              Math.hypot(B[id].x - d[k], B[id].y - d[k + 1]) -
              (site.sector === 2 && protectedSite(site) && !site.off ? 300 : 0)
            if (l < best) {
              care.id = id
              best = l
            }
          }
        })
        if (care.id !== undefined) {
          path(care, i, care.id)
          agent.busy = true
          agent.safe = false
          note(names[i] + ' returning for quarantine')
        }
      }
      if (care.route) {
        if (care.route.length) {
          const p = care.pos,
            q = care.route[0],
            f = Math.min(1, (s.hp[i] ? 0.51 : 0.29) / Math.max(0.001, dist(p, q)))
          d[k + 2] = q[0] - p[0]
          d[k + 3] = q[1] - p[1]
          p[0] += f * d[k + 2]
          p[1] += f * d[k + 3]
          d.set(p, k)
          if (f === 1) care.route.shift()
          return
        }
        agent.safe = true
        d.set(care.pos, k)
        d.fill(0, k + 2, k + 5)
        const ward = s.sites[care.id],
          clinic = ward.sector === 2 && protectedSite(ward) && !ward.off
        const doctor = clinic
          ? s.jobs.reduce(
              (n, j, k) =>
                j?.id === care.id && j.arrived && k !== i && !s.care[k]
                  ? Math.max(n, skill(s.crew[k], 'Doctor'), skill(s.crew[k], 'Nurse'))
                  : n,
              0,
            )
          : 0
        const factor = clinic
          ? 1 +
            0.09 * (ward.bench[0] - 1) +
            0.08 * (ward.bench[3] - 1) +
            0.13 * doctor +
            (ward.powered ? 0.12 : 0)
          : 1
        const supply = (keys) => keys.find((k) => consume(ward, k))
        if (!care.arrived) {
          care.arrived = true
          const item = supply(
            care.sick
              ? ['Medkits', 'Antibiotics', 'Medicine']
              : ['SurgicalKits', 'Medkits', 'Splints', 'Bandages'],
          )
          care.until = t + Math.ceil(((clinic ? 150 : 250) * (item ? 0.65 : 1)) / factor)
          if (clinic)
            for (const [m, j] of s.jobs.entries())
              if (j?.arrived && j.id === care.id && !s.care[m]) {
                const c = s.crew[m],
                  r = c.role === 'Nurse' ? 'Nurse' : 'Doctor'
                c.xp[r] = Math.min(100, (c.xp[r] || 0) + 5)
              }
          note(names[i] + ' entered quarantine')
        }
        if (t < care.until && !care.treating) return
        if (care.infected && !care.treating) {
          care.treating = true
          care.until = t + Math.ceil((clinic ? 450 : 900) / factor)
          note(names[i] + ' tested positive')
        }
        if (care.treating && !care.treated) {
          const med = supply(['Suppressants', 'Treatments', 'Antibiotics', 'Medicine', 'Disinfectant'])
          if (med) {
            care.treated = med
            const delay = {
              Suppressants: 20,
              Treatments: 50,
              Antibiotics: 95,
              Medicine: 180,
              Disinfectant: 280,
            }[med]
            care.until = Math.min(care.until, t + Math.ceil(delay / factor))
          }
        }
        if (t < care.until) return
        s.hp[i] = Math.min(100, Math.max(60, s.hp[i]) + 40)
        s.care[i] = null
        agent.safe = false
        agent.cool = t + 150
        note(names[i] + (care.infected ? ' recovered' : ' tested clear'))
        if (j) {
          path(
            j,
            i,
            j.cargo ? j.to : j.collectVehicle ? j.garage : j.id,
            s.drops.find((x) => x.key === j.pickup)?.pos,
          )
          if (j.station != null) j.route.push(workPoint(B[j.id], j.station))
          j.arrived = false
        } else release(i)
        return
      }
    }

    if (!j) return
    const a = sim.agents[i],
      b = B[j.id],
      site = s.sites[j.id],
      k = i * 9

    if (j.route.length) {
      const p = j.pos,
        q = j.route[0],
        l = dist(p, q),
        f = Math.min(
          1,
          ((a.hurt > t ? 0.21 : 0.48) *
            (j.op === 'trade'
              ? (j.motor ? 2 : 1) *
                (1 + 0.08 * (skill(s.crew[i], 'Supply runner') - 1)) *
                (town.buff('expedite', j.id) ? 1.45 : 1)
              : 1)) /
            Math.max(0.001, l),
        )
      d[k + 2] = q[0] - p[0]
      d[k + 3] = q[1] - p[1]
      p[0] += f * d[k + 2]
      p[1] += f * d[k + 3]
      d.set(p, k)
      if (f === 1) j.route.shift()
      return
    }
    d.set(j.pos, k)
    d.fill(0, k + 2, k + 5)
    town.advance(i, j)
  })
}
let lastSavedPeriod = -1
function send(save = false, frame = false, exiting = false) {
  s.stock = totals(s)
  s.alive = sim.count - sim.people
  for (let i = sim.people; i < sim.count; i++) if (sim.agents[i].dead) s.alive--
  const msg = { s, exiting, tick: sim.tick, bell: Math.max(0, sim.noiseUntil - sim.tick) }
  if (save || dirty || Math.floor(sim.tick / 30) !== lastSavedPeriod)
    msg.save = {
      s,
      tick: sim.tick,
      bell: sim.noiseUntil,
      seed: sim.rand.state(),
      data: Array.from(sim.active),
      agents: sim.agents.slice(0, sim.count),
    }
  if (msg.save) lastSavedPeriod = Math.floor(sim.tick / 30)
  dirty = false
  if (frame) {
    const people = new Float32Array(SURVIVORS * 4),
      zombies = new Float32Array(ZOMBIES * 4)
    sim.snapshot(people, zombies)
    const pace = new Float32Array(ZOMBIES)
    for (let z = sim.people; z < sim.count; z++)
      pace[z - sim.people] = sim.zombieSpeed * (sim.agents[z].baseSpeed || 1)
    msg.pace = pace
    Object.assign(msg, {
      frame: { people, zombies },
      people: sim.people,
      count: sim.count - sim.people,
      hunting: sim.hunting,
      fleeing: sim.fleeing,
    })
  }
  postMessage(msg)
}
function step() {
  const repeats = s.sleeping ? 30 : 1
  for (let n = 0; n < repeats; n++) {
    if ((sim.tick + 1 + s.clockOffset) % 10200 === 0) {
      const next = sim.tick + 1
      evolve(s, sim, false, next)
    }
    sim.advance()
    for (let i = 0; i < sim.people; i++) {
      const p = s.care[i]?.pos || s.jobs[i]?.pos
      if (p) sim.data.set(p, i * 9)
    }
    waves()
    evolve(s, sim)
    work()
    populationTick(s, sim, town, note)
    if (s.sleeping && (!daytime(sim.tick, s.clockOffset).night || !s.hp.some(Boolean))) {
      s.sleeping = false
      break
    }
  }
  send(false, true)
}
self.onmessage = ({ data: d }) => {
  if (d.frame) return
  if (d.start) start(d)
  if (!sim) return
  if (d.settings && !d.start) {
    s.settings = structuredClone(d.settings)
    evolve(s, sim, true)
  }
  if (d.command) command(d.command)
  if (d.bell) sim.bell()
  if (d.active !== undefined) {
    active = d.active
    speed = d.speed || 1
    clearInterval(timer)
    if (active) timer = setInterval(step, 100 / speed)
  }
  send(true, !!d.start, d.exiting)
}
