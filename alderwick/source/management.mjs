import {
  atTime,
  residents,
  capacity,
  reservedPeople,
  adultAge,
  suitability,
  residential,
  space,
  stages,
  lifeStage,
  remaining,
} from './chronicle.mjs'
import {
  levels,
  sectors,
  resources,
  title,
  wallNames,
  names,
  describe,
  shortage,
  forts,
  tech,
  researchFor,
  daytime,
} from './economy.mjs'
import { ranks, roman, studies, branches, professions, installations, slug, thresholds } from './catalog.mjs'
import {
  spec,
  needs,
  lock,
  skill,
  rankName,
  staff,
  cap,
  seats,
  operational,
  stage,
  wallHP,
  busy,
  field,
  explain,
  result,
  count,
  incoming,
  beds,
  population,
} from './rules.mjs'
const priorities = ['', 'Low', 'Normal', 'Essential']
const cycle = (v, arr) => arr[(arr.indexOf(v) + 1) % arr.length]
const progress = (j) =>
  (j.evacuated && 'Work paused · ' + Math.floor((100 * j.done) / j.total) + '% saved') ||
  j.stalled ||
  (!j.arrived
    ? 'Travelling'
    : !j.total
      ? j.label
      : Math.floor((100 * j.done) / j.total) + '% · ' + Math.ceil((j.total - j.done) / 10) + 's base')
export function management(refresh, select, go, send) {
  let stack = []
  function reset() {
    stack = []
  }
  function back() {
    if (!stack.length) return false
    stack.pop()
    refresh()
    return true
  }
  function render({ s, id, mode, tick, near, health, xr, toggle, paused }) {
    const view = stack.at(-1) || { page: mode },
      page = view.page,
      data = view.data || {}
    const q = s.sites[id],
      f = sectors[q?.sector],
      j = busy(s, id)
    const owned = s.sites.flatMap((v, i) => (v.owned ? [i] : []))
    const here = (i) => title(i, s.sites[i])
    const push = (page, data = {}) => {
      stack.push({ page, data })
      refresh()
    }
    const edit = (obj, d) => {
      Object.assign(obj, d)
      refresh(false)
    }
    const act = (op, more = {}, up = false) => {
      send({ op, id, ...more })
      if (up) back()
    }
    const rows = []
    let h = '',
      desc = '',
      foot = s.log[0]
    const add = (label, fn, sub = '', style = '') => rows.push({ label, fn, sub, style })
    const link = (label, page, sub = '', d = {}, style = '') => add(label, () => push(page, d), sub, style)
    const job = (op, quick = false) => {
      const r = spec(s, id, op)
      if (!r) return
      const l = lock(s, id, op, r),
        need = needs(s, id, op, r)
      const summary = [
        r.rank ? roman[r.rank] : '',
        l || describe(r.cost),
        !l && result(r),
        !l && r.sec ? r.sec + 's' : '',
      ]
        .filter(Boolean)
        .join(' · ')
      if (quick && !need)
        add(
          r.label,
          () => act(op),
          summary +
            (op === 'wall' && !q.wall && near[id].some((k) => s.sites[k].wall) ? ' + 4s to link' : ''),
          'primary',
        )
      else
        link(
          r.label,
          'order',
          summary || need,
          { op, amount: 1, priority: 2, target: 0, repeat: false },
          !l ? 'primary' : '',
        )
    }
    const pending = q?.queue.length
    const crew = (id) =>
      staff(s, id)
        .map((k) => names[k])
        .join(', ') || 'Field workers on call'
    const assignment = (i) => (s.crew[i].home < 0 ? 'Field crew' : here(s.crew[i].home))
    const work = (i) => {
      const j = s.jobs[i]
      const name = s.care[i] ? health(i) : j ? j.label + ' · ' + here(j.cargo ? j.to : j.id) : 'Available'
      return [s.crew[i].intent, name].filter(Boolean).join(' · ')
    }
    const member = (i) =>
      link(
        names[i] +
          ' · ' +
          s.crew[i].role +
          ' ' +
          roman[skill(s.crew[i], s.crew[i].role)] +
          ' · ' +
          s.hp[i] +
          ' HP',
        'person',
        work(i),
        { who: i },
        'hp' + s.hp[i],
      )
    function route(id) {
      return { id, to: -1, good: 'Wood', priority: 2, target: 6, once: false, vehicle: true, who: -1 }
    }
    const routes = s.routes.filter((r) => id < 0 || [r.id, r.to].includes(id))
    const groups = forts(s.sites, near)
    const activity = (id) =>
      busy(s, id) ? busy(s, id).label + ' · ' + progress(busy(s, id)) : operational(s.sites[id])
    const power = (q) =>
      q.off
        ? 'Disabled'
        : q.sector === 8
          ? q.supply + ' kW · ' + q.spare + ' free · ' + q.charge + ' stored'
          : q.demand
            ? q.powered
              ? q.demand + ' kW from ' + (q.source + 1)
              : 'Need ' + q.demand + ' kW'
            : 'Passive'
    const defend = (q) =>
      wallNames[q.wall] + (q.wall ? ' · ' + Math.ceil(q.integrity) + ' / ' + wallHP(q) + ' integrity' : '')
    const stock = (k, q) => slug(k) + ' · ' + (q.local[k] || 0)
    const townLink = (i, sub) => add(here(i), () => select(i), sub)
    switch (page) {
      case 'overview': {
        h = 'Settlement'
        desc =
          daytime(tick, s.clockOffset).label +
          ' · ' +
          population(s) +
          ' people · ' +
          owned.length +
          ' sites · ' +
          groups.length +
          ' forts\n' +
          s.stock.Food +
          ' food · ' +
          s.stock.Water +
          ' water · ' +
          s.alive +
          ' / ' +
          s.limit +
          ' zombies'
        link('Buildings', 'sites', 'Sites, jobs and facilities')
        link('Resources', 'total', 'Count by location · starter cache at ' + here(s.cache))
        link('Survivors', 'crew', 'Skills, assignments and quarantine · ' + beds(s) + ' beds')
        link('Crafting', 'network', 'All production queues', { type: 'Crafting' })
        link(
          'Research',
          'research',
          'Technology tree · ' + Object.keys(s.learned).length + ' / ' + Object.keys(studies).length,
        )
        link('Construction', 'network', 'Projects and upgrades', { type: 'Construction' })
        link('Logistics', 'routes', s.routes.length + ' routes · ' + s.drops.length + ' dropped loads')
        link('Defences', 'network', 'Fortresses, guards and repairs', { type: 'Defences' })
        link('Utilities', 'network', 'Power, water and fuel', { type: 'Utilities' })
        link('Population', 'families', residents(s) + ' residents · ' + s.pregnancies.length + ' expecting')
        link('Outbreak', 'outbreak', 'Day ' + (s.evolution.days + 1) + ' · ' + s.alive + ' active')
        link('Activity', 'history', s.log[0])
        add(paused ? 'Resume' : 'Pause', toggle)
        add('Game menu', () => go('pause'), 'Save, options and exit')
        break
      }
      case 'sites':
      case 'network': {
        h = data.type || 'Buildings'
        desc = owned.length
          ? 'Open a site to manage its crew and supplies.'
          : 'Tap the chapel to scavenge and take it over.'
        const ids = owned.slice()
        if (page === 'sites')
          for (const [k, v] of s.sites.entries())
            if (!v.owned && (busy(s, k) || v.looted || v.queue.length || k === s.cache)) ids.push(k)
        if (h === 'Utilities')
          desc =
            s.sites.reduce((n, q) => n + (q.sector === 8 ? q.supply || 0 : 0), 0) +
            ' kW generated · ' +
            s.sites.reduce((n, q) => n + (q.powered ? q.demand || 0 : 0), 0) +
            ' kW used · ' +
            s.stock.Water +
            ' water'
        if (h === 'Defences')
          desc = groups.length + ' perimeters. Barricades within 14.5 m join automatically.'
        for (const i of ids) {
          const v = s.sites[i]
          const t =
            h === 'Utilities'
              ? power(v) + ' · ' + (v.local.Water || 0) + ' water'
              : h === 'Defences'
                ? defend(v) + ' · ' + (groups.find((a) => a.includes(i))?.length || 0) + ' linked'
                : h === 'Crafting'
                  ? activity(i) + ' · ' + v.queue.length + ' queued'
                  : h === 'Construction'
                    ? v.rank
                      ? rankName(v.rank) + ' · ' + activity(i)
                      : activity(i)
                    : activity(i) + ' · ' + crew(i)
          townLink(i, t)
        }
        break
      }
      case 'outbreak': {
        const e = s.evolution,
          d = s.settings.evolution,
          l = levels[s.level],
          night = daytime(tick, s.clockOffset).night
        h = 'Outbreak · Day ' + (e.days + 1)
        desc =
          s.level +
          ' · ' +
          (night ? 'Night ×2 damage' : 'Daylight') +
          ' · ' +
          (d.enabled ? 'Evolution on' : 'Evolution off') +
          '\n' +
          ['speed', 'health', 'damage']
            .map((k) => k + ' ×' + e[k].toFixed(2) + ' · +' + d[k][0] + '% / day · cap +' + d[k][1] + '%')
            .join('\n') +
          '\nEffective speed ×' +
          (l.speed * e.speed).toFixed(2) +
          ' · damage ×' +
          (l.damage * e.damage * (night ? 2 : 1)).toFixed(2)
        add('Zombie Difficulty', () => go('difficulty'))
        break
      }
      case 'families': {
        const time = atTime(s, tick)
        h = 'Population'
        desc =
          residents(s) +
          ' / ' +
          capacity(s) +
          ' residents · ' +
          beds(s) +
          ' beds · ' +
          s.pregnancies.length +
          ' expecting\nAdults choose independently. Provide secure housing, nursery, supplies and a staffed clinic.'
        link('Households', 'households', 'Where families can grow')
        for (const p of s.pregnancies)
          townLink(p.id, names[p.parent] + ' · ' + remaining(p, time) + ' game hours until birth')
        for (const y of s.young)
          townLink(
            y.id,
            stages[lifeStage(y.age / 60)] + ' · ' + Math.floor(y.age / 60) + 'h · ' + y.lessons + ' lessons',
          )
        add('Population growth settings', () => go('population'))
        break
      }
      case 'households':
        h = 'Households'
        desc = 'Build a residential wing at a secured site or use Barracks.'
        for (const i of owned) townLink(i, suitability(s, i) || 'Ready for families')
        break
      case 'history':
        h = 'Activity'
        desc = s.log.join('\n')
        break
      case 'building': {
        h = here(id)
        const joined = near[id].filter((i) => s.sites[i].wall)
        desc =
          [...new Set([stage(q, q.wall && joined.length), operational(q)])].join(' · ') +
          (f ? ' · ' + roman[q.rank] : '') +
          '\n' +
          count(q.local) +
          ' / ' +
          cap(q) +
          ' stored · ' +
          (q.local.Water || 0) +
          ' water · ' +
          power(q)
        if (q.owned) desc += '\n' + crew(id)
        if (s.pregnancies.some((p) => p.id === id) || s.young.some((y) => y.id === id))
          desc +=
            '\n' +
            s.young.filter((y) => y.id === id).length +
            ' young · ' +
            s.pregnancies.filter((p) => p.id === id).length +
            ' expecting'
        if (s.scout > tick || s.radio) desc += '\n' + (q.intel || 0) + ' threats nearby'
        if (j)
          link(
            j.label + ' · ' + progress(j),
            'queue',
            names[s.jobs.indexOf(j)] + ' · ' + pending + ' queued',
            {},
            'primary',
          )
        if (q.threat && j?.op !== 'clear') job('clear', true)
        if (!q.threat && !q.looted && j?.op !== 'scavenge') job('scavenge', true)
        if (!q.threat && !q.owned && j?.op !== 'claim') job('claim', true)
        if (q.owned) {
          if (!q.wall && j?.op !== 'wall') job('wall', true)
          if (q.wall && !q.integrity) job('repair', true)
          if (q.wall && !f)
            link('Convert building', 'convert', 'Choose one of 13 specialisations', {}, 'primary')
          if (f) {
            link(
              'Crafting',
              'craft',
              f.tiers[q.rank - 1] + ' · ' + f.recipes.length + ' orders',
              {},
              'primary',
            )
            link('Workstations', 'benches', q.bench.map((n, i) => f.stations[i] + ' ' + roman[n]).join(' · '))
            if (q.sector === 5 || researchFor(q.sector))
              link('Research', 'research', 'Projects and requirements')
            if (q.sector === 6) link('Training', 'trainees', 'Choose a stationed survivor')
            if (q.sector === 12)
              add('Command dashboard', () => go('overview'), 'All sites, research, routes and assignments')
          }
          if (!j) link('Production queue', 'queue', pending + ' waiting')
          link('Crew & jobs', 'staff', staff(s, id).length + ' / ' + seats(q) + ' assigned · Field gathering')
          if (q.wall)
            link(
              'Housing & education',
              'residence',
              space(q) + ' beds · ' + (q.nursery ? 'Nursery' : 'No nursery'),
            )
          link('Construction & defences', 'build', defend(q))
        }
        link(
          'Local stockpile',
          'stock',
          count(q.local) + ' units · ' + Object.values(q.local).filter(Boolean).length + ' resources',
        )
        if (q.owned || q.looted || s.cache === id)
          link('Supply routes', 'routes', routes.length + ' configured · ' + describe(q.requests || {}))
        if (q.owned) link('Utilities', 'power', power(q))
        if (!q.threat && j?.op !== 'hide') job('hide', true)
        if (!q.owned && pending && !j) link('Queued work', 'queue', pending + ' waiting')
        break
      }
      case 'staff':
        h = 'Crew & jobs'
        desc = crew(id) + ' · ' + staff(s, id).length + ' / ' + seats(q)
        link('Assign or transfer', 'assign', 'Free workers can help at any site')
        for (const i of staff(s, id)) member(i)
        for (let i = 0; i < field.length; i++) job('field' + i)
        break
      case 'crew':
        h = 'Survivors'
        desc = population(s) + ' alive · ' + beds(s) + ' beds · injured workers isolate on return'
        for (let i = 0; i < s.hp.length; i++) member(i)
        link('Activity', 'history')
        break
      case 'person': {
        const i = data.who,
          c = s.crew[i]
        h = names[i] + ' · ' + c.role
        desc =
          s.hp[i] +
          ' HP · ' +
          health(i) +
          ' · age ' +
          adultAge(c, atTime(s, tick)) +
          ' · ' +
          c.happiness +
          '% happy' +
          '\n' +
          assignment(i) +
          ' · ' +
          work(i) +
          '\nKnown bases · ' +
          (c.known?.map((k) => k + 1).join(', ') || 'None seen yet')
        if (s.hp[i]) {
          link('Skills', 'skills', 'Work earns XP · training at Barracks', { who: i })
          if (s.jobs[i] && s.jobs[i].op !== 'standby')
            add('Recall worker', () => act('recall', { who: i }), 'Loaded couriers finish their trip')
          link('Transfer to building', 'transfer', 'Choose a new posting', { who: i })
          if (c.home >= 0) add('Return to field crew', () => act('assign', { id: -1, who: i }, true))
        }
        break
      }
      case 'skills': {
        h = names[data.who] + ' · skills'
        const c = s.crew[data.who]
        const a = professions.map((r) => r + ' ' + roman[skill(c, r)] + ' · ' + (c.xp[r] || 0) + ' XP')
        desc = a.reduce((t, r, i) => t + (i ? (i % 2 ? '    /    ' : '\n') : '') + r, '')
        foot = 'Ranks at ' + thresholds.join(' / ') + ' XP'
        break
      }
      case 'transfer':
        h = 'Transfer ' + names[data.who]
        desc = 'Recall active workers before transfer.'
        for (const i of owned)
          if (s.crew[data.who].home !== i)
            add(
              here(i),
              () => act('assign', { id: i, who: data.who }, true),
              staff(s, i).length + ' / ' + seats(s.sites[i]),
            )
        if (!rows.length) desc = 'Claim another building to transfer here.'
        break
      case 'assign':
        h = 'Assign to ' + here(id)
        desc = 'Only available crew can move. Recall busy survivors first.'
        s.crew.forEach((c, i) => {
          if (s.hp[i] && c.home !== id)
            add(
              names[i] + ' · ' + c.role,
              () => act('assign', { who: i }, true),
              assignment(i) + ' · ' + work(i),
            )
        })
        break
      case 'trainees':
        h = 'Training'
        desc = 'Assign a survivor here, then choose their new profession.'
        link('Assign here', 'assign')
        for (const i of staff(s, id)) link(names[i], 'training', s.crew[i].role, { who: i })
        break
      case 'training':
        h = 'Train ' + names[data.who]
        desc = 'Study to advance one rank and change profession.'
        professions.forEach((r, i) => job('train:' + data.who + ':' + i))
        break
      case 'build':
        h = 'Construction'
        desc =
          defend(q) +
          '\nNeighbours · ' +
          (near[id].map((i) => i + 1).join(', ') || 'None') +
          ' · auto-link in 4s'
        job('repair')
        job('wall')
        if (f) job('upgrade')
        if (q.wall) {
          link(
            'Perimeter systems',
            'defence',
            Object.keys(q.mods).map(slug).join(' · ') || 'Windows, gates, towers and more',
          )
          job('guard', true)
          for (const [i, a] of s.jobs.entries())
            if (a?.op === 'guard' && a.id === id)
              add('Stand down ' + names[i], () => act('recall', { who: i }))
          job('crate')
          job('bed')
          link(
            f ? 'Change specialisation' : 'Convert building',
            'convert',
            'Previous workbench ranks are retained',
          )
        }
        break
      case 'residence':
        h = 'Housing & education'
        desc =
          space(q) +
          ' beds · ' +
          (q.nursery ? 'Nursery' : 'No nursery') +
          ' · ' +
          (q.school ? 'School' : 'No school') +
          '\n' +
          (suitability(s, id) || 'Suitable for families')
        for (const op of ['residence', 'bed', 'nursery', 'school']) job(op)
        link('Population', 'families', 'Families and dependants')
        break
      case 'defence':
        h = 'Perimeter systems'
        desc = 'Installed · ' + (Object.keys(q.mods).map(slug).join(', ') || 'None')
        for (const k in installations) job('fit:' + k)
        break
      case 'convert':
        h = 'Specialise'
        desc = 'Conversion takes 10s. Finish queued work before changing facilities.'
        for (const a of sectors) job('sector' + a.id)
        break
      case 'benches':
        h = 'Workstations'
        desc =
          rankName(q.rank) +
          ' · ' +
          f.tiers[q.rank - 1] +
          '\nEach station needs a building of its target rank.'
        for (const [n, k] of q.bench.entries())
          link(f.stations[n] + ' · ' + roman[k], 'station', rankName(k), { n })
        job('upgrade')
        break
      case 'station': {
        h = f.stations[data.n]
        desc = rankName(q.bench[data.n])
        job('bench' + data.n)
        f.recipes.forEach((r, i) => {
          if (r.station === data.n) job('recipe' + i)
        })
        if (f.id === 5) link('Research tree', 'research')
        break
      }
      case 'craft':
        h = 'Crafting'
        desc = f.tiers[q.rank - 1] + ' · ' + operational(q)
        if (f.id === 10)
          desc +=
            '\n' + ['No vehicle', 'Handcart', 'Van', 'Truck'][q.vehicle] + ' · ' + q.condition + '% condition'
        if (f.id === 11) desc += '\n' + s.signals + ' distress signals'
        if (f.id === 8) desc += '\n' + power(q)
        link('Production queue', 'queue', pending + ' orders waiting')
        f.recipes.forEach((r, i) => job('recipe' + i))
        break
      case 'queue': {
        h = 'Work orders'
        desc = j ? names[s.jobs.indexOf(j)] + ' · ' + j.label + '\n' + progress(j) : 'No active job'
        if (j) add('Recall worker', () => act('cancel'), 'Reserved materials stay at this site', 'danger')
        if (f) link('Add production', 'craft')
        for (const o of q.queue) {
          const r = spec(s, id, o.op)
          if (r)
            link(
              r.label + ' · ' + priorities[o.priority],
              'queued',
              needs(s, id, o.op, r) ||
                (o.target ? 'Maintain ' + o.target : o.repeat ? 'Repeat' : '× ' + o.amount),
              { key: o.key },
            )
        }
        break
      }
      case 'queued': {
        const o = q.queue.find((a) => a.key === data.key)
        h = 'Queued order'
        if (!o) {
          desc = 'This order has left the queue.'
          break
        }
        desc = spec(s, id, o.op)?.label + '\n' + (needs(s, id, o.op) || 'Ready')
        add('Priority · ' + priorities[o.priority], () => act('promote', { key: o.key }))
        add('Remove order', () => act('remove', { key: o.key }, true), '', 'danger')
        break
      }
      case 'order': {
        const r = spec(s, id, data.op)
        h = r?.label || 'Order complete'
        if (!r) {
          desc = 'Return to view available work.'
          break
        }
        const l = lock(s, id, data.op, r),
          w = needs(s, id, data.op, r)
        desc =
          explain(r, f) +
          '\nInputs · ' +
          (describe(r.cost) || 'None') +
          (result(r) ? '\nOutput · ' + result(r) : '') +
          (w ? '\n' + (l ? 'Locked · ' : '') + w : '')
        if (data.op === 'wall' && !q.wall && near[id].some((k) => s.sites[k].wall))
          desc += '\nIncludes 4s to join walls'
        if (data.op.startsWith('sector')) {
          const a = sectors[+data.op.slice(6)]
          desc += '\n' + a.stations.join(' · ')
        }
        if (!l) {
          add(
            w ? 'Queue and wait' : 'Start work',
            () => act(data.op, { ...data }, true),
            w ? 'Requests missing supplies' : 'Uses only local stock',
            'primary',
          )
          add('Priority · ' + priorities[data.priority], () =>
            edit(data, { priority: (data.priority % 3) + 1 }),
          )
          if (count(r.out) && data.op !== 'scavenge') {
            add('Batch count · ' + data.amount, () =>
              edit(data, { amount: cycle(data.amount, [1, 2, 3, 5, 10, 20]), target: 0, repeat: false }),
            )
            add('Repeat · ' + (data.repeat ? 'On' : 'Off'), () =>
              edit(data, { repeat: !data.repeat, target: 0, amount: 1 }),
            )
            add(
              'Target · ' + (data.target || 'Off'),
              () =>
                edit(data, {
                  target: cycle(data.target, [0, 2, 5, 10, 20, 40, 80, 150]),
                  repeat: false,
                  amount: 1,
                }),
              'Maintain local ' + slug(Object.keys(r.out)[0]),
            )
          }
        }
        if (r.tech.length) link('Research requirements', 'research')
        if (q.owned) link('Supply routes', 'routes')
        break
      }
      case 'research': {
        h = 'Research'
        desc = 'Studies need a Research Laboratory. Specialist projects use their own workshop.'
        if (f && researchFor(f.id)) job('research')
        if (!f || f.id !== 5) {
          const labs = owned.filter((i) => s.sites[i].sector === 5)
          for (const i of labs) townLink(i, activity(i))
          for (const branch of ['arms', 'walls']) {
            const z = s.research[branch],
              i = owned.find((k) => researchFor(s.sites[k].sector) === branch)
            link(
              (branch === 'arms' ? 'Patrol weapons' : 'Structural walls') + ' · ' + z + '/3',
              'legacy',
              tech[branch][z]?.[0] || 'Complete',
              { branch, i },
            )
          }
        }
        for (const [k, a] of Object.entries(branches))
          link(
            a[0],
            'branch',
            Object.values(studies).filter((r) => r.branch === k && s.learned[r.key]).length + ' / 4',
            { k },
          )
        break
      }
      case 'legacy':
        h = data.branch === 'arms' ? 'Weapons Workshop' : 'Construction Workshop'
        desc = tech[data.branch]
          .map(
            ([l, c, t, info], i) =>
              (s.research[data.branch] > i ? '✓ ' : '') + l + ' · ' + t + 's · ' + info + '\n' + describe(c),
          )
          .join('\n')
        if (data.i != null) townLink(data.i, 'Open workshop')
        break
      case 'branch':
        h = branches[data.k][0]
        desc = ''
        for (const a of Object.values(studies).filter((a) => a.branch === data.k)) {
          const unlocks = sectors.flatMap((f) =>
            f.recipes.filter((r) => r.tech.includes(a.key)).map((r) => r.label),
          )
          if (data.k === 'construction') unlocks.unshift('Building ' + roman[a.rank + 1])
          if (data.k === 'training') unlocks.unshift('Training ' + roman[a.rank + 1])
          const owners = sectors.filter((f) => f.branch === data.k)
          for (const f of owners) unlocks.push(f.title + ' stations ' + roman[a.rank + 1])
          link(
            (s.learned[a.key] ? '✓ ' : '') + a.label,
            'study',
            unlocks.slice(0, 3).join(', ') || 'Further studies',
            { key: a.key, unlocks },
          )
        }
        break
      case 'study': {
        const r = studies[data.key]
        h = r.label
        desc = explain(r, sectors[5]) + '\n' + describe(r.cost) + '\nUnlocks · ' + data.unlocks.join(', ')
        if (s.learned[r.key]) desc += '\nCompleted'
        else if (f?.id === 5) job('study:' + r.key)
        else {
          desc += '\nOpen a Research Laboratory to start.'
          for (const i of owned) if (s.sites[i].sector === 5) townLink(i, 'Research here')
        }
        break
      }
      case 'total':
      case 'stock': {
        const all = page === 'total'
        h = all ? 'Resources' : 'Local stockpile'
        desc = all
          ? 'Totals exclude cargo and reserved inputs. Tap a resource to find it.'
          : count(q.local) +
            ' / ' +
            cap(q) +
            ' units · ' +
            (q.manual ? 'Automatic orders off' : 'Automatic orders on')
        if (!all) {
          add('Automatic requests · ' + (q.manual ? 'Off' : 'On'), () => act('auto'))
          link('Set reserve', 'goods', 'Choose any resource', { type: 'minimum' })
        }
        for (const k of resources)
          if (all ? s.stock[k] : q.local[k] || q.min[k] || q.requests?.[k] || incoming(s, id, k))
            link(
              all ? slug(k) + ' · ' + s.stock[k] : stock(k, q),
              all ? 'locations' : 'minimum',
              all
                ? 'Find stores'
                : 'Reserve ' +
                    (q.min[k] || 0) +
                    ' · incoming ' +
                    incoming(s, id, k) +
                    ' · short ' +
                    (q.requests?.[k] || 0),
              { good: k, target: q?.min[k] || 0, priority: q?.priority[k] || 2 },
            )
        break
      }
      case 'locations':
        h = slug(data.good)
        desc = 'Choose a stockpile to arrange transport.'
        s.sites.forEach((v, i) => {
          if (v.local[data.good]) townLink(i, v.local[data.good] + ' stored')
        })
        break
      case 'minimum':
        h = slug(data.good)
        desc = 'Protect a local reserve against exports. Requests start below this amount.'
        add('Minimum · ' + data.target, () =>
          edit(data, { target: cycle(data.target, [0, 1, 2, 3, 5, 8, 12, 20, 40, 80, 150]) }),
        )
        add('Priority · ' + priorities[data.priority], () =>
          edit(data, { priority: (data.priority % 3) + 1 }),
        )
        add('Save reserve', () => act('minimum', data, true), '', 'primary')
        break
      case 'power':
        h = 'Utilities'
        desc =
          power(q) +
          '\n' +
          stock('Water', q) +
          ' · ' +
          stock('Fuel', q) +
          '\nRank III+ work uses grid power. Fuel runs a local generator. Couriers carry water.'
        add(q.off ? 'Switch on' : 'Switch off', () => act('power'))
        link('Set reserves', 'goods', 'Food, water, fuel and more', { type: 'minimum' })
        if (f) link('Production', 'craft')
        break
      case 'routes':
        h = 'Logistics'
        desc = 'Runners detour around threats and keep their cargo while they shelter.'
        link('New route', 'route', 'Transfer once or maintain stock', route(id), 'primary')
        if (s.drops.length) link('Dropped cargo', 'drops', s.drops.length + ' loads')
        for (const [k, t] of s.jobs.entries())
          if (t?.op === 'trade' && (id < 0 || t.id === id || t.to === id))
            link(
              names[k] + ' · ' + (s.crew[k].intent || t.label),
              'person',
              t.id + 1 + ' → ' + (t.to + 1) + ' · ' + (t.cargo || t.planned || 0) + ' ' + t.good,
              { who: k },
            )
        for (const r of routes)
          link(
            r.id + 1 + ' → ' + (r.to + 1) + ' · ' + r.good,
            'routeView',
            (r.once ? 'Transfer ' : 'Maintain ') + r.target + ' · ' + priorities[r.priority],
            { key: r.key },
          )
        break
      case 'routeView': {
        const r = s.routes.find((a) => a.key === data.key)
        h = 'Supply route'
        if (!r) {
          desc = 'Route closed'
          break
        }
        desc =
          here(r.id) +
          ' → ' +
          here(r.to) +
          '\n' +
          r.target +
          ' ' +
          r.good +
          ' · ' +
          (r.who < 0 ? 'Automatic runner' : names[r.who])
        add('Priority · ' + priorities[r.priority], () => act('routePriority', { key: r.key }))
        add('Close route', () => act('removeRoute', { key: r.key }, true), '', 'danger')
        break
      }
      case 'route': {
        h = 'New route'
        desc = 'Use a regular runner or let a free survivor collect supplies.'
        link('From · ' + (data.id < 0 ? 'Choose source' : here(data.id)), 'endpoint', '', {
          r: data,
          from: true,
        })
        link('To · ' + (data.to < 0 ? 'Choose destination' : here(data.to)), 'endpoint', '', { r: data })
        link('Cargo · ' + slug(data.good), 'goods', data.id >= 0 ? stock(data.good, s.sites[data.id]) : '', {
          r: data,
        })
        add(
          (data.once ? 'Transfer once' : 'Maintain stock') + ' · ' + data.target,
          () => edit(data, { target: cycle(data.target, [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50, 100]) }),
          'Tap to change quantity',
        )
        add('Mode · ' + (data.once ? 'One trip order' : 'Replenish'), () => edit(data, { once: !data.once }))
        add('Priority · ' + priorities[data.priority], () =>
          edit(data, { priority: (data.priority % 3) + 1 }),
        )
        add('Use vehicles · ' + (data.vehicle ? 'Yes' : 'No'), () => edit(data, { vehicle: !data.vehicle }))
        link('Runner · ' + (data.who < 0 ? 'Automatic' : names[data.who]), 'runner', '', { r: data })
        if (data.id >= 0 && data.to >= 0 && data.id !== data.to)
          add('Start route', () => act('trade', data, true), '', 'primary')
        break
      }
      case 'runner':
        h = 'Choose runner'
        add('Automatic', () => {
          data.r.who = -1
          back()
        })
        s.crew.forEach((c, i) => {
          if (s.hp[i])
            add(
              names[i],
              () => {
                data.r.who = i
                back()
              },
              work(i),
            )
        })
        break
      case 'endpoint':
        h = data.from ? 'Dispatch from' : 'Deliver to'
        desc = 'Claim two sites, or use a scavenged store as the source.'
        s.sites.forEach((v, i) => {
          if (
            data.from ? (v.owned || v.looted || i === s.cache) && i !== data.r.to : v.owned && i !== data.r.id
          )
            add(
              here(i),
              () => {
                data.r[data.from ? 'id' : 'to'] = i
                back()
              },
              count(v.local) + ' stored',
            )
        })
        break
      case 'goods':
        h = 'Choose resource'
        desc = 'Select a material or finished product.'
        for (const good of [...resources].sort((a, b) => a.localeCompare(b))) {
          if (data.r)
            add(
              slug(good),
              () => {
                data.r.good = good
                back()
              },
              (s.sites[data.r.id]?.local[good] || 0) + ' at source',
            )
          else
            add(
              slug(good),
              () => {
                stack.pop()
                push('minimum', { good, target: q.min[good] || 0, priority: q.priority[good] || 2 })
              },
              (q.local[good] || 0) + ' stored',
            )
        }
        break
      case 'drops':
        h = 'Dropped cargo'
        desc = 'Orange crates mark lost supplies. Recovery starts automatically after five seconds.'
        for (const d of s.drops)
          if (d.assigned != null) member(d.assigned)
          else
            add(
              d.cargo + ' ' + d.good + ' → ' + here(d.to),
              () => act('recover', { id: d.key }),
              'Dispatch now',
            )
        break
    }
    return {
      h,
      desc,
      foot,
      rows,
      page,
      deep: stack.length > 0,
      inside: ['benches', 'station', 'craft', 'order', 'queue'].includes(page) && !!f,
    }
  }
  return { render, back, reset }
}
