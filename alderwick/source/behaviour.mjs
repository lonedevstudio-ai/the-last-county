import { nodes } from './layout.mjs'
import { protectedSite, perimeterJob as outside } from './rules.mjs'
import { terrain, distance } from './navigation.mjs'
import { workPoint } from './town.mjs'
const sq = (x, y) => x * x + y * y
const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1]

// This controller owns all human steps. Job records keep their original
// destination, materials and timers while a temporary escape path is active.
export function behaviour(sim, s, B, trees, road) {
  const map = terrain(B, trees)
  sim.sight = map.sight
  const d = sim.data,
    sites = s.sites
  const inRefuge = (i, j) =>
    j?.arrived && !outside(j) && (j === s.care[i] || j.op === 'hide' || protectedSite(sites[j.id]))
  function observe(i, p, a, c) {
    const now = sim.tick
    c.known ??= []
    for (let k = 0; k < sites.length; k++) {
      if (!sites[k].owned) continue
      const b = B[k]
      if (sq(b.x - p[0], b.y - p[1]) > 16 * 16 || c.known.includes(k)) continue
      if (map.sight(...p, b.x, b.y, k)) c.known.push(k)
    }
    // A survivor may remember a threat around a corner for a few seconds.
    // Only visible positions refresh that memory.
    const seen = []
    let danger = false
    for (let z = sim.people; z < sim.count; z++) {
      const enemy = sim.agents[z]
      if (enemy.dead || enemy.riseUntil) continue
      const k = z * 9,
        x = d[k],
        y = d[k + 1],
        dx = p[0] - x,
        dy = p[1] - y,
        r = sq(dx, dy)
      if (r > 34 * 34 || !map.sight(...p, x, y)) continue
      const vx = d[k + 2],
        vy = d[k + 3],
        speed = Math.hypot(vx, vy)
      const id = z - sim.people
      const approach = (dx * vx + dy * vy) / Math.sqrt(r + 0.01)
      const heading = approach > Math.max(0.28, speed * 0.52)
      // Outside crews scan every tick. A pursuer is a reason to break off
      // work immediately, even while upgrading an intact wall.
      const working = outside(s.jobs[i]) && s.jobs[i].arrived
      if (r < 6.5 ** 2 || (r < (working ? 22 : 17) ** 2 && heading)) danger = true
      seen.push({ id, x, y, r, vx, vy, until: now + 36 })
    }
    for (const old of a.knownThreats || []) {
      if (old.until <= now || seen.some((k) => k.id === old.id) || map.sight(...p, old.x, old.y)) continue
      old.r = sq(p[0] - old.x, p[1] - old.y)
      seen.push(old)
    }
    const previous = a.knownThreats
    a.knownThreats = seen.sort((u, v) => u.r - v.r).slice(0, 8)
    a.observeAt = now + 4
    if (a.travel && a.knownThreats.some((e) => e.r < 30 * 30 && !previous?.some((old) => old.id === e.id)))
      a.travel.refresh = a.travel.check = now
    if (danger) a.alarmUntil = now + 25
  }
  function prepare(i) {
    const a = sim.agents[i],
      c = s.crew[i]
    a.busy = true
    c.known ??= []
    const p = [d[i * 9], d[i * 9 + 1]]
    if (
      !a.observeAt ||
      sim.tick >= a.observeAt ||
      sim.tick + 5 < a.observeAt ||
      (outside(s.jobs[i]) && s.jobs[i].arrived && a.observeAt !== sim.tick + 4)
    )
      observe(i, p, a, c)
    return p
  }
  function closestDoor(id, p, z) {
    const options = map.doors[id]
    let best = Infinity,
      door = options[0]
    for (const q of options) {
      const score = distance(p, q) + 4 * map.danger(...q, z) + (map.clear(...p, ...q, true) ? 0 : 2)
      if (score < best) {
        door = q
        best = score
      }
    }
    return door
  }
  function path(j, i, id, point) {
    const a = sim.agents[i],
      p = prepare(i)
    const goal = point || closestDoor(id, p, a.knownThreats || [])
    Object.assign(j, { pos: p, route: [goal], gate: goal, destination: id })
    a.travel = null
  }
  function refuge(i, p, medical = false, exclude = -1) {
    const c = s.crew[i],
      z = sim.agents[i].knownThreats || []
    let best = Infinity,
      out = null
    for (const id of c.known) {
      const q = sites[id]
      if (!q?.owned || exclude === id) continue
      const goal = closestDoor(id, p, z)
      const defend = protectedSite(q)
      if (!medical && !defend && (map.danger(...goal, z) > 4 || distance(p, goal) < 6)) continue
      let score = distance(p, goal) + map.danger(...goal, z) * (defend ? 0.45 : 3) - (defend ? 14 : 0)
      if (medical && defend && q.sector === 2 && !q.off) score -= 300
      if (score < best) {
        best = score
        out = { id, goal }
      }
    }
    return out
  }
  function medical(i) {
    const p = prepare(i)
    return refuge(i, p, true)?.id
  }
  function move(i, p, q, speed) {
    const k = i * 9,
      dx = q[0] - p[0],
      dy = q[1] - p[1],
      n = Math.hypot(dx, dy)
    const f = Math.min(1, speed / Math.max(0.00001, n))
    p[0] += dx * f
    p[1] += dy * f
    d[k] = p[0]
    d[k + 1] = p[1]
    d[k + 2] = dx * f * 10
    d[k + 3] = dy * f * 10
    return f === 1
  }
  function fieldTarget(i, p, z) {
    let best = Infinity,
      goal = null
    // Roam between connected parts of the village, not random distant sites.
    for (const q of nodes) {
      const r = distance(p, q)
      if (r < 9 || r > 52) continue
      const score = r * 0.17 + sim.rand() * 12 + map.danger(...q, z) * 4
      if (score < best) {
        best = score
        goal = q
      }
    }
    return goal || nodes[0]
  }
  function unsafe(p, route, z) {
    if (!z.length) return false
    let a = p,
      left = 13
    for (const b of route) {
      if (left <= 0) break
      for (const e of z) {
        const dx = b[0] - a[0],
          dy = b[1] - a[1]
        const t = Math.max(0, Math.min(1, ((e.x - a[0]) * dx + (e.y - a[1]) * dy) / (sq(dx, dy) + 0.0001)))
        const x = a[0] + dx * t,
          y = a[1] + dy * t
        if (sq(x - e.x, y - e.y) < 8 * 8 && map.sight(x, y, e.x, e.y)) return true
      }
      left -= distance(a, b)
      a = b
    }
    return false
  }
  function walk(i, j, speed) {
    const a = sim.agents[i],
      c = s.crew[i],
      t = sim.tick
    const p = prepare(i),
      z = a.knownThreats || []
    const k = 9 * i
    const sheltered = inRefuge(i, j)
    if (j?.arrived && !j.route.length && sheltered) {
      c.intent = ''
      a.escape = null
      a.mode = 0
      a.safe = true
      return false
    }
    if (t % 4 === i % 4) {
      const r = road(p)
      a.a = r.a
      a.b = r.b
      a.progress = r.t
    }
    if (j && j.gate == null && (j.route.length || outside(j))) {
      // Convert an in-flight route from the old shortest-road format.
      const pickup = s.drops.find((v) => v.key === j.pickup)?.pos
      j.arrived = false
      path(j, i, j.cargo ? j.to : j.collectVehicle ? j.garage : j.id, pickup)
      if (j.station != null) j.route.push(workPoint(B[j.id], j.station))
    }
    if (j) j.destination ??= j.cargo ? j.to : j.collectVehicle ? j.garage : j.id
    const reached = j && !j.route.length && !j.pickup
    const protectedGoal =
      reached && j.destination != null && protectedSite(sites[j.destination]) && !outside(j)
    const alarm = a.alarmUntil > t && !protectedGoal
    if (protectedGoal) a.escape = null
    if (
      alarm &&
      (!a.escape || (t >= a.escape.until && (a.escape.id < 0 || !protectedSite(sites[a.escape.id]))))
    ) {
      const known = refuge(i, p, false, outside(j) ? j.id : -1)
      const escape = known || { id: -1, goal: null }
      if (!known) {
        const cover = map.plan(p, null, z)
        escape.goal = cover.at(-1) || p.slice()
      }
      a.escape = { ...escape, until: t + 32 }
      if (j && (j.arrived || !j.route.length || j.station != null)) {
        j.gate ??= j.pos.slice()
        j.route = [j.gate]
        if (j.station != null) j.route.push(workPoint(B[j.id], j.station))
        j.arrived = false
      }
      if (outside(j)) j.evacuated = true
      a.travel = null
    }
    if (a.escape) {
      const e = a.escape
      if (
        j &&
        e.id >= 0 &&
        e.id === j.destination &&
        !outside(j) &&
        !j.pickup &&
        distance(e.goal, p) < 0.15 &&
        protectedSite(sites[e.id])
      ) {
        j.gate = e.goal
        j.route = j.station != null ? [workPoint(B[e.id], j.station)] : []
        j.pos = p
        a.escape = null
        a.travel = null
      } else if (!alarm && (e.id < 0 || distance(e.goal, p) < 0.15 || t > e.until + 45)) {
        a.escape = null
        a.travel = null
      } else if (e.id >= 0 && !sites[e.id]?.owned) {
        a.escape = null
        a.travel = null
      }
    }
    const flee = a.escape
    a.mode = flee ? 1 : 0
    a.speed = flee ? (j ? Math.max(5.6, speed * 10) : 4.1) : speed * 10
    a.safe = false
    d.fill(0, k + 2, k + 5)
    if (!flee && j && !j.route.length) {
      a.travel = null
      c.intent = ''
      delete j.evacuated
      if (!j.pickup && sites[j.destination]?.owned && !c.known.includes(j.destination))
        c.known.push(j.destination)
      return false
    }
    if (!flee && !j && !a.patrol) a.patrol = fieldTarget(i, p, z)
    // A blocked front entrance must not strand a job when the rear is clear.
    if (
      !flee &&
      j &&
      !j.pickup &&
      z.length &&
      same(j.route[0], j.gate) &&
      t % 10 === i % 10 &&
      map.danger(...j.gate, z) >= 5
    ) {
      const door = closestDoor(j.destination, p, z)
      if (map.danger(...door, z) + 2 < map.danger(...j.gate, z)) j.route[0] = j.gate = door
    }
    const goal = flee ? flee.goal : j ? j.route[0] : a.patrol
    const inside = !flee && j?.station != null && !same(goal, j.gate)
    const remaining = distance(p, goal)
    let nav = a.travel
    if (flee && remaining < 0.16) {
      a.safe = flee.id >= 0 && !!protectedSite(sites[flee.id])
      c.intent = flee.id >= 0 ? 'Sheltering at ' + (flee.id + 1) : 'In cover'
      return true
    }
    if (!nav || !same(nav.goal, goal) || (!nav.steps.length && remaining > 0.1) || t >= nav.check) {
      const initial = !nav || !same(nav.goal, goal) || !nav.steps.length
      const replan = initial || unsafe(p, nav.steps, z) || (z.length && t >= nav.refresh)
      if (replan) {
        let steps = inside ? [goal] : map.plan(p, goal, z, !!j?.motor)
        if (!steps.length && remaining <= 0.1) steps = [goal]
        if (flee && steps.length && z.length) {
          const close = z[0],
            next = steps[0]
          if (
            sq(next[0] - close.x, next[1] - close.y) < sq(p[0] - close.x, p[1] - close.y) - 1 &&
            close.r < 100
          ) {
            const cover = map.plan(p, null, z)
            if (cover.length) steps = cover
          }
        }
        nav = a.travel = { goal, steps, check: t + 7, refresh: t + 26, detour: !!z.length }
      } else nav.check = t + 6
    }
    const target = nav.steps[0]
    const rush = a.speed / 10
    const stalled =
      !target ||
      (!flee &&
        !inside &&
        z.some((e) => sq(target[0] - e.x, target[1] - e.y) < 4.7 ** 2 && map.sight(...target, e.x, e.y)))
    c.intent = stalled
      ? 'Waiting for a clear path'
      : flee
        ? flee.id >= 0
          ? 'Retreating to ' + (flee.id + 1)
          : 'Seeking cover'
        : nav.detour && z.length
          ? 'Avoiding zombies'
          : !j
            ? 'Scouting'
            : ''
    if (stalled) {
      nav.check = t + 5
      return true
    }
    if (move(i, p, target, rush)) {
      nav.steps.shift()
      if (!nav.steps.length && distance(p, goal) < 0.1) {
        a.travel = null
        if (!flee) {
          if (j) j.route.shift()
          else a.patrol = null
        }
      }
    }
    if (j) j.pos = p
    return true
  }
  return { path, walk, medical, map, prepare }
}
