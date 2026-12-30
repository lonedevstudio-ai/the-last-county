import { names, sectors, resources, shortage, describe, title, daytime, rations } from './economy.mjs'
import { professions, thresholds, studies } from './catalog.mjs'
import {
  spec,
  needs,
  lock,
  qualified,
  skill,
  staff,
  seats,
  cap,
  room,
  count,
  credit,
  busy,
  incoming,
  reserved,
  wallHP,
  protectedSite,
  perimeterJob,
  beds,
  population,
} from './rules.mjs'
import { capacity, reservedPeople, atTime } from './chronicle.mjs'
const free = (j) => !j || j.op === 'standby'
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const has = (q, k, n = 1) => (q.local[k] || 0) >= n
const use = (q, k, n = 1) => {
  if (!has(q, k, n)) return false
  q.local[k] -= n
  return true
}
const award = (c, k, n) => {
  if (k) c.xp[k] = Math.min(100, (c.xp[k] || 0) + n)
}
const byPriority = (a, b) => b.priority - a.priority || a.key - b.key
const reservedOutput = (s, id) => {
  const j = busy(s, id)
  return Math.max(count(j?.out || {}), count(j?.cost || {}))
}
export function settlement(s, B, sim, near, { note, release, path, road }) {
  const sites = s.sites
  const buff = (key, id) =>
    s.buffs[key]?.until > sim.tick && (s.radio || dist(B[id], B[s.buffs[key].id]) <= 48)
  const at = (i, id) => s.jobs[i]?.arrived && s.jobs[i].id === id && !s.care[i] && s.hp[i]
  function walk(i, j, target = j.id) {
    const a = sim.agents[i]
    s.jobs[i] = j
    a.busy = true
    a.safe = false
    a.until = 0
    j.arrived = false
    path(j, i, target)
    if (j.op !== 'trade' && j.op !== 'guard' && j.station != null)
      j.route.push(workPoint(B[target], j.station))
  }
  function onSite(i, id, op = 'standby') {
    walk(i, { id, op, label: op === 'guard' ? 'Guard duty' : 'On station', total: 0, done: 0 })
  }
  function choose(id, r, haul = false) {
    let best = -Infinity,
      who = -1
    for (let i = 0; i < s.crew.length; i++) {
      const c = s.crew[i]
      if (!free(s.jobs[i]) || !s.hp[i] || s.care[i]?.route) continue
      if (haul) {
        if (c.home !== -1 && c.role !== 'Supply runner' && c.home !== id) continue
      } else if (!qualified(s, id, i, r)) continue
      const score =
        (c.home === id ? 220 : 0) +
        (c.role === r.role ? 115 : 0) +
        skill(c, r.role) * 18 -
        Math.hypot(B[id].x - sim.data[i * 9], B[id].y - sim.data[i * 9 + 1]) * 0.48
      if (score > best) {
        who = i
        best = score
      }
    }
    return who
  }
  function cancel(i) {
    const j = s.jobs[i]
    if (!j) return
    if (j.op === 'trade' && j.cargo) {
      j.ending = true
      return note('Cargo in transit · finishing this delivery')
    }
    if (j.pickup) {
      const d = s.drops.find((x) => x.key === j.pickup)
      if (d) {
        d.assigned = null
        d.auto = sim.tick + 50
      }
    }
    if (j.cost) credit(sites[j.id].local, j.cost)
    release(i)
    note(names[i] + ' recalled')
  }
  function command(c) {
    const { op, id, good, to, who } = c,
      q = sites[id]
    if (op === 'stop' || op === 'removeRoute') {
      const key = op === 'stop' ? s.jobs[id]?.routeKey : c.key
      if (key != null) s.routes = s.routes.filter((r) => r.key !== key)
      for (const [i, j] of s.jobs.entries())
        if (j?.op === 'trade' && (op === 'stop' ? i === id : j.routeKey === key)) cancel(i)
      return
    }
    if (op === 'recall') {
      if (s.crew[who]) cancel(who)
      return
    }
    if (op === 'routePriority') {
      const r = s.routes.find((r) => r.key === c.key)
      if (r) r.priority = (r.priority % 3) + 1
      return
    }
    if (op === 'assign') {
      if (!s.crew[who] || !s.hp[who] || (!q?.owned && id !== -1)) return
      if (!free(s.jobs[who]) || s.care[who]) return note('Finish the current job or recall this survivor.')
      if (id !== -1 && staff(s, id).length >= seats(q)) return note('No free workspaces here')
      s.crew[who].home = id
      if (id < 0) release(who)
      else onSite(who, id)
      return note(names[who] + (id < 0 ? ' released to field crew' : ' moving to ' + title(id, q)))
    }
    if (!q) return
    if (op === 'trade') {
      if (
        !resources.includes(good) ||
        !sites[to]?.owned ||
        id === to ||
        !(q.owned || q.looted || id === s.cache) ||
        s.routes.length >= 96
      )
        return note('Check source, destination and route limit')
      const r = {
        key: s.nextRoute++,
        id,
        to,
        good,
        priority: [1, 2, 3].includes(c.priority) ? c.priority : 2,
        target: Math.max(1, Math.min(500, c.target | 0 || 6)),
        once: !!c.once,
        vehicle: c.vehicle !== false,
        who: c.who ?? -1,
      }
      if (s.routes.some((a) => a.id === id && a.to === to && a.good === good && !a.once && !r.once))
        return note('Route already exists. Edit its target or remove it.')
      s.routes.push(r)
      note('Route added · ' + good)
      schedule()
      return
    }
    if (op === 'minimum' && resources.includes(good)) {
      q.min[good] = Math.max(0, Math.min(cap(q), c.target | 0))
      q.priority[good] = c.priority || 2
      return note(good + ' reserve set to ' + q.min[good])
    }
    if (op === 'power') {
      q.off = !q.off
      utilities(false)
      return
    }
    if (op === 'auto') {
      q.manual = !q.manual
      return
    }
    if (op === 'cancel') {
      const i = s.jobs.indexOf(busy(s, id))
      if (i >= 0) cancel(i)
      return
    }
    if (op === 'remove' || op === 'promote') {
      const a = q.queue.find((j) => j.key === c.key)
      if (a) {
        if (op === 'remove') q.queue.splice(q.queue.indexOf(a), 1)
        else {
          a.priority = (a.priority % 3) + 1
          q.queue.sort(byPriority)
        }
      }
      return
    }
    const r = spec(s, id, op),
      l = lock(s, id, op, r)
    if (l) return note(l)
    if (q.queue.length >= 16) return note('Queue full · 16 orders')
    if (
      !op.startsWith('recipe') &&
      !op.startsWith('field') &&
      (q.queue.some((x) => x.op === op) || busy(s, id)?.op === op)
    )
      return note('Order already scheduled')
    if (op === 'guard') {
      const i = choose(id, r)
      if (i < 0) return note('Assign an available guard')
      onSite(i, id, 'guard')
      return note(names[i] + ' assigned to guard')
    }
    if (op.startsWith('sector') && (q.queue.length || busy(s, id)))
      return note('Finish or cancel current orders before conversion')
    if (q.queue.some((j) => j.op.startsWith('sector')) || busy(s, id)?.op.startsWith('sector'))
      return note('Wait for conversion')
    const production = count(r.out) > 0 && op !== 'scavenge'
    q.queue.push({
      key: s.serial++,
      op,
      repeat: production && !!c.repeat,
      target: production ? Math.min(500, Math.max(0, c.target | 0)) : 0,
      priority: [1, 2, 3].includes(c.priority) ? c.priority : 2,
      amount: production ? Math.max(1, Math.min(99, c.amount | 0)) : 1,
    })
    q.queue.sort(byPriority)
    note('Queued · ' + r.label)
    schedule()
  }
  function startOrder(id, o, r, i) {
    const q = sites[id]
    credit(q.local, r.cost, -1)
    const link = o.op === 'wall' && !q.wall && near[id].some((k) => sites[k].wall)
    q.queue.splice(q.queue.indexOf(o), 1)
    const j = { ...r, ...o, id, link, total: 10 * (r.sec + (link ? 4 : 0)), done: 0 }
    walk(i, j)
    note(names[i] + ' → ' + title(id, q) + ' · ' + r.label)
  }
  function demands(id) {
    const q = sites[id],
      a = {}
    function ask(k, n, p) {
      if (n > 0) a[k] = { target: Math.max(n, a[k]?.target || 0), priority: Math.max(p, a[k]?.priority || 0) }
    }
    for (const k in q.min) ask(k, q.min[k], q.priority[k] || 2)
    for (const o of q.queue) {
      const r = spec(s, id, o.op)
      if (!r || lock(s, id, o.op, r) || met(q, o, r)) continue
      for (const k in r.cost) ask(k, r.cost[k], o.priority)
    }
    if (q.owned && !q.manual) {
      if (q.nursery) {
        ask('Food', 6, 3)
        ask('Water', 6, 3)
      }
      if (q.staffed || busy(s, id) || q.sector === 2 || id === s.cache) {
        ask('Food', 3, 2)
        ask('Water', 3, 2)
      }
      if (q.sector === 8 && !q.turbine && !q.off) ask('Fuel', 3, 3)
      if (q.sector === 10 && q.vehicle > 1) ask('Fuel', 2, 2)
      if (q.sector === 2 || s.care.some((c) => c?.id === id)) ask('Medicine', 2, 3)
      if (q.mods.Posts || s.jobs.some((j) => j?.op === 'guard' && j.id === id)) ask('Ammo', 4, 2)
    }
    return a
  }
  function met(q, o, r) {
    return o.target > 0 && (q.local[Object.keys(r.out)[0]] || 0) >= o.target
  }
  function schedule() {
    const requests = [],
      orders = []
    for (const [id, q] of sites.entries()) {
      if (!q.queue.length) continue
      for (const o of [...q.queue]) {
        const r = spec(s, id, o.op)
        if (!r) {
          q.queue.splice(q.queue.indexOf(o), 1)
          continue
        }
        if (met(q, o, r)) continue
        orders.push({ id, o, r, priority: o.priority, key: o.key })
      }
    }
    for (const { id, o, r } of orders.sort(byPriority)) {
      const q = sites[id]
      if (busy(s, id) || needs(s, id, o.op, r) || room(s, id) + count(r.cost) < count(r.out)) continue
      const i = choose(id, r)
      if (i >= 0) startOrder(id, o, r, i)
    }
    const need = sites.map((_, id) => demands(id))
    const surplus = (i, k) =>
      Math.max(0, (sites[i].local[k] || 0) - (need[i][k]?.target || 0) - reserved(s, i, k))
    for (const r of s.routes) requests.push(r)
    for (const [to, q] of sites.entries()) {
      q.requests = {}
      for (const [good, z] of Object.entries(need[to])) {
        const n = z.target - (q.local[good] || 0) - incoming(s, to, good)
        if (n <= 0) continue
        q.requests[good] = n
        if (
          q.manual ||
          s.routes.some(
            (r) => r.to === to && r.good === good && r.target >= z.target && has(sites[r.id], good),
          )
        )
          continue
        let id = -1,
          d = Infinity
        for (let a = 0; a < sites.length; a++) {
          if (a === to || !surplus(a, good) || !has(sites[a], good)) continue
          const len = dist(B[a], B[to]) / (sites[a].sector === 7 ? 1.6 : 1)
          if (len < d) {
            d = len
            id = a
          }
        }
        if (id !== -1) requests.push({ id, to, good, ...z, key: 1e6 + to, auto: true })
      }
    }
    for (const r of requests.sort(byPriority)) {
      const { id, to, good } = r,
        q = sites[id]
      if (s.jobs.some((j) => j?.op === 'trade' && j.good === good && j.to === to && j.id === id)) continue
      const avail = r.auto
        ? surplus(id, good)
        : Math.max(
            0,
            (q.local[good] || 0) -
              Math.max(q.min[good] || 0, ...q.queue.map((o) => spec(s, id, o.op)?.cost[good] || 0)) -
              reserved(s, id, good),
          )
      let n = Math.min(
        avail,
        r.once ? r.target : r.target - (sites[to].local[good] || 0) - incoming(s, to, good),
        room(s, to),
      )
      if (n <= 0) continue
      const i = r.who >= 0 && s.hp[r.who] ? r.who : choose(id, { role: 'Supply runner' }, true)
      if (i < 0 || !s.hp[i] || !free(s.jobs[i]) || s.care[i]) continue
      let garage = -1
      if (r.vehicle !== false)
        garage = sites.findIndex(
          (g, k) =>
            g.sector === 10 &&
            g.vehicle &&
            g.condition > 0 &&
            !g.off &&
            !s.jobs.some((j) => j?.garage === k) &&
            (g.vehicle === 1 || has(g, 'Fuel')),
        )
      const g = sites[garage]
      const load =
        3 +
        Math.floor((skill(s.crew[i], 'Supply runner') - 1) / 2) +
        (q.sector === 7 ? q.bench[0] - 1 + (q.dispatch ? 6 : 0) : 0) +
        (g ? [0, 4, 8, 14][g.vehicle] + (g.rack ? 2 : 0) + (g.trailer ? 6 : 0) : 0)
      n = Math.min(n, load)
      if (g?.vehicle > 1 && id === garage && good === 'Fuel' && n >= q.local.Fuel) garage = -1
      const j = {
        id,
        to,
        good,
        op: 'trade',
        label: garage >= 0 ? 'Collect transport' : 'Collect ' + good,
        cargo: 0,
        planned: garage < 0 ? Math.min(n, load - (g ? load - 3 : 0)) : n,
        garage,
        routeKey: r.auto ? undefined : r.key,
        collectVehicle: garage >= 0,
      }
      walk(i, j, garage >= 0 ? garage : id)
    }
    for (const [i, c] of s.crew.entries())
      if (c.home >= 0 && s.hp[i] && !s.jobs[i] && !s.care[i]) onSite(i, c.home)
  }
  function transport(i, j) {
    const { id, to, good } = j,
      q = sites[id],
      dest = sites[to],
      r = s.routes.find((a) => a.key === j.routeKey)
    if (j.pickup) {
      const n = s.drops.findIndex((d) => d.key === j.pickup)
      if (n < 0) return release(i)
      j.cargo = s.drops.splice(n, 1)[0].cargo
      delete j.pickup
    } else if (j.collectVehicle) {
      const g = sites[j.garage]
      if (g.sector !== 10 || !g.vehicle || (g.vehicle > 1 && !use(g, 'Fuel'))) {
        delete j.garage
        j.planned = Math.min(j.planned, 3)
      } else {
        g.condition = Math.max(0, g.condition - (g.vehicle === 1 ? 3 : 6))
        j.motor = g.vehicle >= 2
        j.vehicle = g.vehicle
      }
      j.collectVehicle = false
      j.label = 'Collect ' + good
      return walk(i, j, id)
    } else if (j.cargo) {
      if (count(dest.local) + reservedOutput(s, to) + j.cargo > cap(dest)) {
        j.label = 'Storage full · free space'
        return
      }
      dest.local[good] = (dest.local[good] || 0) + j.cargo
      award(s.crew[i], 'Supply runner', 4)
      note(names[i] + ' delivered ' + j.cargo + ' ' + good + ' to ' + title(to, dest))
      j.cargo = 0
      release(i)
      return
    } else {
      const n = Math.min(
        j.planned ?? 3,
        Math.max(0, (q.local[good] || 0) - (q.min[good] || 0)),
        room(s, to) + (j.planned || 0),
      )
      if (n <= 0) return release(i)
      use(q, good, n)
      j.planned = 0
      j.cargo = n
      if (r?.once) {
        r.target -= n
        if (r.target <= 0) s.routes.splice(s.routes.indexOf(r), 1)
      }
    }
    j.label = 'Deliver ' + good
    walk(i, j, to)
  }
  function utilities(burn) {
    const generators = []
    s.radio = false
    for (const [id, q] of sites.entries()) {
      q.staffed = s.crew.filter((c, i) => at(i, id)).length
      q.demand =
        (q.rank >= 3 ? Math.max(1, q.rank - 2) : 0) + (q.mods.Lights ? 1 : 0) + (q.mods.PoweredGates ? 1 : 0)
      q.powered = !q.off && q.demand === 0
      if (q.sector !== 8) continue
      q.demand = 0
      q.supply = 0
      q.spare = 0
      if (q.off || !protectedSite(q)) {
        q.powered = false
        continue
      }
      if (burn && !(q.until > sim.tick) && !q.turbine && use(q, 'Fuel'))
        q.until = sim.tick + 600 + 240 * (q.bench[0] - 1)
      const live = q.turbine || q.until > sim.tick
      q.supply = live
        ? 4 * q.bench[0] + (q.turbine ? 4 : 0)
        : q.battery
          ? Math.min(q.charge, 2 * q.bench[2])
          : 0
      q.spare = q.supply
      q.powered = !!q.supply
      generators.push({ q, id, live })
    }
    for (const [i, q] of sites.entries())
      if (q.demand && !q.off) {
        const g = generators.find(
          (g) => g.q.spare >= q.demand && (g.q.grid || dist(B[i], B[g.id]) <= 26 + 14 * g.q.bench[1]),
        )
        if (g) {
          g.q.spare -= q.demand
          q.powered = true
          q.source = g.id
        } else delete q.source
      }
    if (burn)
      for (const { q, live } of generators)
        if (q.battery)
          q.charge = Math.min(q.bench[2] * 200, Math.max(0, q.charge + (live ? q.spare : q.spare - q.supply)))
    s.radio = sites.some((q) => q.sector === 11 && q.relay && q.powered)
  }
  function ration() {
    const groups = new Map()
    for (let i = 0; i < s.hp.length; i++)
      if (s.hp[i]) {
        const id = s.care[i]?.arrived
          ? s.care[i].id
          : s.jobs[i]?.arrived
            ? s.jobs[i].id
            : s.crew[i].home >= 0
              ? s.crew[i].home
              : s.cache
        if (!groups.has(id)) groups.set(id, [])
        groups.get(id).push(i)
      }
    for (const [id, crew] of groups) {
      const q = sites[id]
      for (let j = 0; j < crew.length; j += 3) {
        const fed = use(q, 'Rations') || use(q, 'Food'),
          wet = use(q, 'Water')
        for (const i of crew.slice(j, j + 3)) {
          const c = s.crew[i]
          c.hungry = !fed
          c.dry = !wet
          if (!wet && !fed && !s.care[i] && sim.rand() < 0.12) s.care[i] = { sick: true }
        }
      }
    }
  }
  function recruit(id, child) {
    if (child ? population(s) >= 36 : reservedPeople(s) >= capacity(s)) return false
    let i = s.hp.indexOf(0)
    if (i < 0) {
      i = sim.people
      const zombies = sim.count - sim.people
      sim.data.copyWithin((i + 1) * 9, i * 9, sim.count * 9)
      for (let n = sim.count; n > i; n--) sim.agents[n] = sim.agents[n - 1]
      for (let k = 0; k < i; k++) if (sim.agents[k].threat >= i) sim.agents[k].threat++
      sim.people++
      sim.resize(zombies)
    }
    const b = B[id],
      r = road([b.x, b.y])
    sim.agents[i] = {
      a: r.a,
      b: r.b,
      progress: r.t,
      goal: -1,
      mode: 0,
      speed: 1,
      until: 0,
      disperse: 0,
      threat: -1,
      cool: sim.tick + 120,
    }
    sim.data.set([...r.q, 0, 0, 0, 0, 0, 0, 0], i * 9)
    s.hp[i] = 100
    s.care[i] = s.jobs[i] = null
    const role = professions[(child?.uid ?? i) % professions.length]
    s.crew[i] = {
      role,
      xp: { [role]: child ? 6 + Math.min(30, child.lessons * 3) : 12 },
      home: -1,
      adult: true,
      uid: child?.uid ?? s.uid++,
      parents: child?.parents,
      known: [id],
      born: atTime(s, sim.tick) - 18 * 365 * 1440,
      happiness: 70,
    }
    note(names[i] + ' joined at ' + title(id, b))
    return true
  }
  function complete(i, j, q) {
    const { op, id, action: a } = j,
      c = s.crew[i]
    if (op === 'clear') q.threat = 0
    if (op === 'claim') q.owned = true
    if (op === 'wall') {
      q.wall++
      q.integrity = wallHP(q)
    }
    if (op === 'repair') q.integrity = wallHP(q)
    if (op === 'scavenge') q.looted = true
    if (['residence', 'nursery', 'school'].includes(op)) q[op] = true
    if (op === 'bed') q.beds = (q.beds || 0) + 1
    if (op === 'crate') q.extra += 40
    if (op === 'research') s.research[j.branch]++
    if (op.startsWith('study:')) s.learned[op.slice(6)] = true
    if (op.startsWith('fit:')) {
      const k = op.slice(4)
      q.mods[k] = true
      q.integrity = wallHP(q)
    }
    if (op.startsWith('sector')) {
      q.off = false
      if (q.sector >= 0) q.archive[q.sector] = { rank: q.rank, bench: q.bench }
      q.sector = +op.slice(6)
      const old = q.archive[q.sector]
      q.rank = old?.rank || 1
      q.bench = old?.bench || sectors[q.sector].stations.map(() => 1)
      q.floor = Math.max(q.floor || 0, count(q.local) + incoming(s, id))
    }
    if (op === 'upgrade') q.rank++
    if (op.startsWith('bench')) q.bench[+op.slice(5)]++
    if (j.train) {
      c.role = j.role
      c.xp[j.role] = Math.max(c.xp[j.role] || 0, thresholds[Math.min(4, skill(c, j.role))])
    } else award(c, j.role, Math.max(3, Math.min(12, Math.ceil(j.sec / 3))))
    if (j.out) credit(q.local, j.out)
    if (a) {
      if (['recruit', 'rescue'].includes(a)) {
        if ((a === 'rescue' && !s.signals) || reservedPeople(s) + (a === 'rescue' ? 2 : 1) > capacity(s)) {
          credit(q.local, j.cost)
          return release(i)
        }
        recruit(id)
        if (a === 'rescue') {
          recruit(id)
          s.signals--
        }
      } else if (a === 'signal') s.signals++
      else if (a === 'scout' || a === 'recon') s.scout = sim.tick + (a === 'scout' ? 900 : 3000)
      else if (['drill', 'officer', 'master'].includes(a)) {
        for (const k of staff(s, id))
          if (at(k, id)) award(s.crew[k], s.crew[k].role, { drill: 12, officer: 26, master: 45 }[a])
      } else if (a === 'expand' || a === 'shelves') q.extra += a === 'expand' ? 100 : 300
      else if (['rack', 'trailer', 'grid', 'battery', 'turbine', 'dispatch', 'relay'].includes(a)) q[a] = true
      else if (['cart', 'van', 'truck'].includes(a)) {
        q.vehicle = { cart: 1, van: 2, truck: 3 }[a]
        q.condition = 100
      } else if (a === 'service') q.condition = 100
      else if (a === 'guard') {
        onSite(i, id, 'guard')
        return
      } else
        s.buffs[a] = {
          id,
          until:
            sim.tick +
            ({ organise: 120, expedite: 180, watch: 180, oversight: 240, command: 300, patrol: 180 }[a] ||
              120) *
              10,
        }
    }
    note(title(id, q) + ' · ' + (describe(j.out || {}) || j.label + ' complete'))
    if (j.repeat || j.target || j.amount > 1)
      q.queue.push({
        key: s.serial++,
        op,
        priority: j.priority || 2,
        repeat: j.repeat,
        target: j.target || 0,
        amount: Math.max(1, (j.amount || 1) - 1),
      })
    release(i)
  }
  function advance(i, j) {
    const q = sites[j.id],
      a = sim.agents[i],
      c = s.crew[i]
    j.arrived = true
    a.safe = (!!protectedSite(q) && !perimeterJob(j)) || j.op === 'hide'
    if (j.op === 'trade') return transport(i, j)
    if (j.op === 'clear') {
      // Resolve each indoor encounter during the timed sweep. Cleared rooms
      // stay clear if the survivor has to withdraw before the final room.
      j.initialThreat ??= q.threat
      const left = Math.max(1, j.initialThreat - Math.floor(j.done / 40))
      if (q.threat > left) {
        q.threat = left
        note('Clearing ' + title(j.id, q) + ' · ' + left + ' remaining')
      }
    }
    if (j.op === 'standby' || j.op === 'hide' || j.op === 'guard') {
      if (j.op === 'guard' && sim.tick % 100 === 0) award(c, 'Guard', 2)
      return
    }
    if (j.station != null && (q.off || (j.rank >= 3 && !q.powered && q.sector !== 8))) {
      j.stalled = 'Restore power'
      return
    }
    if (q.wall && !q.integrity && j.op !== 'repair' && !j.op.startsWith('field')) {
      // Release the slot for repairs, preserving ingredients.
      credit(q.local, j.cost)
      q.queue.push({
        key: s.serial++,
        op: j.op,
        priority: j.priority || 2,
        amount: j.amount || 1,
        target: j.target || 0,
        repeat: j.repeat,
      })
      release(i)
      return
    }
    j.stalled = ''
    const tier = skill(c, j.role)
    j.done +=
      (c.hungry ? 0.5 : 1) *
      (c.dry ? 0.8 : 1) *
      (1 +
        0.12 * (tier - 1) +
        0.08 * ((q.bench[j.station] || 1) - 1) +
        (c.role === j.role ? 0.13 : 0) +
        (q.local.FineTools ? 0.12 : 0) +
        (buff('organise', j.id) || buff('command', j.id) ? 0.24 : 0) +
        ((j.branch || j.op.startsWith('study:')) && buff('oversight', j.id) ? 0.45 : 0))
    if (j.done >= j.total) complete(i, j, q)
  }
  function tick() {
    if (sim.tick % 10 === 0) {
      utilities(true)
      if (sim.tick % 600 === 0) ration()
      if (s.scout > sim.tick || s.radio)
        for (const [id, q] of sites.entries()) {
          let n = 0
          for (let k = sim.people; k < sim.count; k++)
            if (
              !sim.agents[k].dead &&
              Math.hypot(sim.data[k * 9] - B[id].x, sim.data[k * 9 + 1] - B[id].y) < 15
            )
              n++
          q.intel = n
        }
    }
    if (sim.tick % 10 === 1) schedule()
  }
  return { command, tick, utilities, advance, buff, choose, schedule, recruit }
}
export function workPoint(b, n) {
  const x = (n % 2 ? 1 : -1) * b.w * 0.22,
    y = (n >= 2 ? 1 : -1) * b.h * 0.22
  return [
    b.x + x * Math.cos(b.angle) - y * Math.sin(b.angle),
    b.y + x * Math.sin(b.angle) + y * Math.cos(b.angle),
  ]
}
