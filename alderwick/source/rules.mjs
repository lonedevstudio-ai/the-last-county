import {
  sectors,
  tech,
  defences,
  loot,
  describe,
  shortage,
  resources,
  researchFor,
  wallNames,
  names,
} from './economy.mjs'
import { thresholds, studies, installations, ranks, roman, professions, slug, effects } from './catalog.mjs'
export const count = (bag) => Object.values(bag).reduce((a, b) => a + b, 0)
export function credit(bag, goods, sign = 1) {
  for (const [k, n] of Object.entries(goods)) bag[k] = (bag[k] || 0) + n * sign
}
export function totals(s) {
  const a = Object.fromEntries(resources.map((k) => [k, 0]))
  for (const q of s.sites) credit(a, q.local)
  return a
}
export function skill(c, role) {
  if (!role) return 1
  let xp = c.xp[role] || 0
  if (role === 'Doctor' || role === 'Nurse')
    xp = Math.max(xp, (c.xp[role === 'Doctor' ? 'Nurse' : 'Doctor'] || 0) * 0.6)
  return thresholds.filter((t) => xp >= t).length
}
export const rankName = (n) => roman[n] + ' ' + ranks[n]
export const staff = (s, id) => s.crew.flatMap((c, i) => (c.home === id && s.hp[i] ? [i] : []))
export const cap = (q) =>
  Math.max(
    q.floor || 0,
    100 +
      60 * q.rank +
      (q.extra || 0) +
      (q.sector === 7 ? 220 * q.rank + 60 * q.bench[2] : q.sector === 9 ? 30 * q.bench[2] : 0),
  )
export const wallHP = (q) =>
  [0, 150, 350, 700, 1250][q.wall] + Object.keys(q.mods).reduce((n, k) => n + installations[k][2], 0)
// Perimeter crews are on the exposed side, even during upgrades.
export const perimeterJob = (j) => j?.op === 'wall' || j?.op === 'repair' || !!j?.op?.startsWith('fit:')
export const protectedSite = (q) => q.wall && q.integrity > 0
export const seats = (q) => (q.sector === 6 ? 3 + q.rank + q.bench[0] : 2 + q.rank)
export const beds = (s) =>
  s.initialPeople +
  3 +
  s.sites.reduce(
    (n, q) => n + (q.sector === 6 ? 2 + q.rank + q.bench[0] : 0) + (q.beds || 0) + (q.residence ? 2 : 0),
    0,
  )
export const population = (s) => s.hp.filter(Boolean).length
export const busy = (s, id) =>
  s.jobs.find((j) => j?.id === id && !['trade', 'post', 'guard', 'standby'].includes(j.op))
export const field = [
  ['Collect timber', { Wood: 5 }],
  ['Gather stone', { Stone: 4 }],
  ['Forage', { Food: 5, Herbs: 1 }],
  ['Draw drinking water', { Water: 5 }],
  ['Salvage materials', { Scrap: 3, Metal: 1, Cloth: 1 }],
  ['Salvage planks', { Planks: 2, Tools: 1 }],
]
export function operational(q) {
  if (!q.owned) return q.threat ? 'Infested' : 'Unclaimed'
  if (!q.wall) return 'Claimed'
  if (!q.integrity) return 'Breached'
  if (q.sector < 0) return 'Secured'
  if (q.off) return 'Offline'
  if (!q.powered) return q.demand ? 'No grid power' : 'No fuel'
  if (!q.staffed) return 'Awaiting crew'
  return 'Operational'
}
export function stage(q, joined) {
  if (!q.owned) return 'Unclaimed'
  if (!q.wall) return 'Claimed'
  if (q.sector < 0) return joined ? 'Connected fortress' : 'Secured'
  if (joined) return 'Connected fortress'
  return q.rank > 1 ? 'Upgraded' : operational(q) === 'Operational' ? 'Operational' : 'Specialised'
}
export const nextCosts = [
  null,
  null,
  { Wood: 6, Stone: 4, Tools: 1 },
  { Planks: 6, Metal: 4, Fittings: 2 },
  { Steel: 4, Plates: 4, Circuits: 2 },
  { Reinforcement: 5, Steel: 6, Data: 2 },
]
export const benchCosts = [
  null,
  null,
  { Wood: 3, Metal: 1 },
  { Fittings: 2, Plates: 2 },
  { Steel: 3, Circuits: 2 },
  { Reinforcement: 2, FineTools: 2, Data: 1 },
]
export function spec(s, id, op) {
  const q = s.sites[id]
  if (!q || typeof op !== 'string') return
  const f = sectors[q.sector],
    n = q.rank + 1
  const job = (label, cost = {}, out = {}, sec = 10, role = 'Builder', level = 1, tech = [], extra = {}) => ({
    label,
    cost,
    out,
    sec,
    role,
    level,
    tech,
    ...extra,
  })
  if (op === 'clear' && !q.owned && q.threat)
    return job('Clear ' + q.threat + ' zombies', {}, {}, 4 + q.threat * 4, 'Guard')
  if (op === 'scavenge' && !q.looted) return job('Scavenge', {}, loot(id), 5, 'Supply runner')
  if (op === 'claim' && !q.owned) return job('Take over', {}, {}, 6)
  if (op === 'hide') return job('Hideaway', {}, {}, 0)
  if (!q.owned) return
  if (op === 'wall' && defences[q.wall]) {
    const [label, cost, out, sec] = defences[q.wall]
    return job(label, cost, out, sec, 'Builder', Math.max(q.wall, 1), [], { needWall: q.wall })
  }
  if (/^field[0-5]$/.test(op)) {
    const [name, out] = field[+op.slice(5)]
    return job(name, {}, out, 14, 'Supply runner')
  }
  if (op === 'repair' && q.wall && q.integrity < wallHP(q))
    return job('Repair perimeter', q.local.RepairKits ? { RepairKits: 1 } : { Wood: 3, Stone: 1 }, {}, 8)
  if (!q.wall) return
  if (op === 'residence' && !q.residence) return job('Build residential wing', { Wood: 6, Cloth: 2 }, {}, 14)
  if (op === 'nursery' && (q.residence || q.sector === 6) && !q.nursery)
    return job('Build nursery', { Beds: 1, Cloth: 2, Wood: 4 }, {}, 18, 'Nurse')
  if (op === 'school' && (q.residence || q.sector === 6) && !q.school)
    return job('Build schoolroom', { Planks: 3, Notes: 3 }, {}, 20, 'Researcher')
  if (op === 'bed' && (q.beds || 0) < 3) return job('Install bed', { Beds: 1 }, {}, 6)
  if (op === 'crate' && (q.extra || 0) < 200) return job('Add storage · +40', { Crates: 1 }, {}, 6)
  if (op.startsWith('fit:')) {
    const key = op.slice(4),
      m = installations[key]
    if (m && !q.mods[key])
      return job(
        'Install ' + m[0],
        { [key]: 1 },
        {},
        6 * m[1],
        'Builder',
        Math.max(1, m[1] - 1),
        m[1] > 1 ? ['fortification' + m[1]] : [],
      )
  }
  if (op === 'guard') return job('Guard perimeter', {}, {}, 0, 'Guard')
  if (/^sector\d+$/.test(op)) {
    const sec = sectors[+op.slice(6)]
    if (sec && f !== sec) return job('Build ' + sec.title, sec.cost, {}, 10)
  }
  if (!f) return
  if (op === 'upgrade' && n <= 5)
    return job(
      'Upgrade to ' + rankName(n),
      nextCosts[n],
      {},
      [0, 0, 14, 24, 40, 65][n],
      'Builder',
      n - 1,
      ['construction' + n],
      { info: f.tiers[n - 1] },
    )
  if (/^bench\d+$/.test(op)) {
    const station = +op.slice(5),
      k = q.bench[station] + 1
    if (k <= 5)
      return job(
        f.stations[station] + ' ' + roman[k],
        benchCosts[k],
        {},
        6 * k,
        f.role,
        k - 1,
        [f.branch + k],
        { rank: k, info: 'Upgrade only this station' },
      )
  }
  if (/^recipe\d+$/.test(op)) return f.recipes[+op.slice(6)]
  if (op.startsWith('study:') && f.id === 5 && !s.learned[op.slice(6)]) return studies[op.slice(6)]
  if (op === 'research') {
    const branch = researchFor(f.id),
      idx = s.research[branch],
      a = tech[branch]?.[idx]
    if (a)
      return job(
        a[0],
        a[1],
        {},
        a[2],
        f.role,
        idx + 1,
        [(branch === 'walls' ? 'fortification' : 'equipment') + (idx + 2)],
        { rank: idx + 1, station: 0, info: a[3], branch },
      )
  }
  if (op.startsWith('train:') && f.id === 6) {
    const [, i, r] = op.split(':'),
      role = professions[r],
      who = s.crew[i]
    if (!who || !role || !s.hp[i]) return
    const level = skill(who, role)
    if (level >= 5 && who.role === role) return
    const tier = Math.min(level, 4)
    return job(
      'Train ' + names[i] + ' · ' + role,
      { Food: 2, Water: 1 },
      {},
      10 * tier,
      role,
      1,
      tier > 1 ? ['training' + tier] : [],
      { who: +i, rank: tier, station: 1, train: true },
    )
  }
}
export function lock(s, id, op, r = spec(s, id, op)) {
  const q = s.sites[id],
    f = sectors[q.sector],
    a = r?.action
  if (!r) return 'Already complete or unavailable here'
  if (q.threat && ['claim', 'scavenge', 'hide'].includes(op)) return 'Clear the building first'
  if (r.rank > q.rank) return 'Building ' + rankName(r.rank)
  if (r.station != null && q.bench[r.station] < r.rank) return f.stations[r.station] + ' ' + rankName(r.rank)
  if (r.needWall > s.research.walls)
    return 'Research ' + tech.walls[r.needWall - 1][0] + ' at Construction Workshop'
  const missing = r.tech.filter((k) => !s.learned[k])
  if (missing.length) return 'Research ' + missing.map((k) => studies[k].label).join(' + ')
  if (r.key || r.branch) {
    const same = (o) => (r.key ? o.op === op : o.op === 'research' && o.branch === r.branch)
    if (s.jobs.some((j) => j && same(j))) return 'Study in progress'
  }
  if (a === 'rescue' && !s.signals) return 'Detect a distress signal first'
  if (a === 'recruit' || a === 'rescue') {
    const need = a === 'recruit' ? 1 : 2
    const reserved = (s.young?.length || 0) + (s.pregnancies?.length || 0)
    if (population(s) + need + reserved > (s.settings?.family.capacity || 36))
      return 'Population limit · check settings'
    if (population(s) + need + reserved > beds(s)) return 'Install beds or build Barracks'
  }
  if (['rack', 'service', 'trailer'].includes(a) && !q.vehicle) return 'Build transport here first'
  if (a === 'service' && q.condition >= 100) return 'Already serviced'
  if (['cart', 'van', 'truck'].includes(a) && q.vehicle >= { cart: 1, van: 2, truck: 3 }[a])
    return 'Vehicle already fitted'
  if (['rack', 'trailer', 'grid', 'battery', 'turbine', 'dispatch', 'relay'].includes(a) && q[a])
    return 'Already installed'
  if (['expand', 'shelves'].includes(a) && q.extra >= 1500) return 'Storage expansion limit'
  if (q.wall && !q.integrity && !['repair', 'hide'].includes(op) && !op.startsWith('field'))
    return 'Repair the breach'
  if (r.station != null) {
    if (q.off) return 'Switch utilities on'
    if (r.rank >= 3 && !q.powered && q.sector !== 8) return 'Supply electricity'
  }
  if (r.train && s.crew[r.who].home !== id) return 'Assign trainee here'
  return ''
}
export function qualified(s, id, i, r) {
  if (!s.hp[i] || s.care[i]?.route) return false
  if (r.who != null && r.who !== i) return false
  const c = s.crew[i]
  return (c.home === id || c.home === -1) && skill(c, r.role) >= r.level
}
export function needs(s, id, op, r = spec(s, id, op)) {
  const l = lock(s, id, op, r)
  if (l) return l
  const q = s.sites[id],
    m = describe(shortage(q.local, r.cost))
  if (m) return 'Request ' + m
  if (count(q.local) - count(r.cost) + count(r.out) > cap(q)) return 'Storage full · export goods'
  if (!s.crew.some((_, i) => qualified(s, id, i, r) && (!s.jobs[i] || s.jobs[i].op === 'standby')))
    return 'Need free ' + r.role + ' ' + roman[r.level]
  return ''
}
export function explain(r, f) {
  return [
    r.rank ? 'Facility ' + roman[r.rank] : '',
    r.station != null ? f.stations[r.station] + ' ' + roman[r.rank] : '',
    r.role + ' ' + roman[r.level],
    r.sec ? r.sec + 's' : 'Until recalled',
    r.tech.map((k) => studies[k].label).join(' + '),
  ]
    .filter(Boolean)
    .join(' · ')
}
export const result = (r) => describe(r.out) || effects[r.action] || r.info || ''
export const incoming = (s, id, k) =>
  [...s.jobs, ...s.drops].reduce(
    (n, j) => n + (j?.to === id && (!k || j.good === k) ? j.cargo || j.planned || 0 : 0),
    0,
  )
export const reserved = (s, id, k) =>
  s.jobs.reduce((n, j) => n + (j?.id === id && j.good === k ? j.planned || 0 : 0), 0)
export function room(s, id) {
  const q = s.sites[id],
    j = busy(s, id)
  return cap(q) - count(q.local) - incoming(s, id) - Math.max(count(j?.out || {}), count(j?.cost || {}))
}
export function migrate(s) {
  const legacy = !s.version || s.version < 5
  s.initialPeople ??= s.hp.length
  s.crew ??= s.hp.map((_, i) => ({
    home: -1,
    role: professions[i % professions.length],
    xp: { [professions[i % professions.length]]: 12 },
  }))
  s.learned ??= {}
  s.routes ??= []
  s.nextRoute ??= 1
  s.serial ??= 1
  s.buffs ??= {}
  s.signals ??= 0
  s.cache ??= Math.max(
    0,
    s.sites.findIndex((q) => q.owned),
  )
  s.sites.forEach((q, id) => {
    q.local ??= {}
    q.queue ??= []
    q.min ??= {}
    q.priority ??= {}
    q.mods ??= {}
    q.extra ??= 0
    q.rank ??= q.sector >= 0 ? 1 : 0
    q.bench ??= sectors[q.sector]?.stations.map(() => 1) || []
    q.threat ??= 0
    q.integrity ??= wallHP(q)
    q.powered ??= true
    q.charge ??= 0
    q.archive ??= {}
    q.condition ??= 0
    q.vehicle ??= 0
  })
  if (legacy) {
    credit(s.sites[s.cache].local, s.stock || {})
    for (const [i, j] of s.jobs.entries()) {
      if (!j) continue
      if (j.op === 'trade') {
        const route = { key: s.nextRoute++, id: j.id, to: j.to, good: j.good, target: 6, priority: 2 }
        s.routes.push(route)
        j.routeKey = route.key
      }
      j.legacy = true
    }
    for (const [id, q] of s.sites.entries()) {
      const j = busy(s, id)
      q.floor = Math.max(
        cap(q),
        count(q.local) + incoming(s, id) + Math.max(count(j?.out || {}), count(j?.cost || {})),
      )
    }
  }
  s.version = 5
  s.stock = totals(s)
}
