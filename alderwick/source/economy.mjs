// Shared by the simulation and the flat / immersive menus.
export const levels = {
  Easy: { people: 5, zombies: 5, speed: 1, damage: 1 },
  Normal: { people: 8, zombies: 15, speed: 1, damage: 1 },
  Hard: { people: 12, zombies: 40, speed: 1.25, damage: 1.25 },
}
export const names = [
  'Mae',
  'Arthur',
  'Jude',
  'Priya',
  'Finn',
  'Nina',
  'Cal',
  'Rosa',
  'Ezra',
  'Bea',
  'Tom',
  'Ada',
  'Mo',
  'Kim',
  'Ash',
  'Pat',
  'Lucy',
  'Lin',
  'Jay',
  'Sam',
  'Eli',
  'Vic',
  'Robin',
  'Ali',
  'Anya',
  'Joel',
  'Ben',
  'Sky',
  'Gus',
  'Mel',
  'Dan',
  'Jo',
  'Leo',
  'Ian',
  'Eve',
  'Kit',
]
const originalResources = [
  'Wood',
  'Stone',
  'Metal',
  'Scrap',
  'Cloth',
  'Food',
  'Herbs',
  'Sulfur',
  'Charcoal',
  'Gunpowder',
  'Planks',
  'Tools',
  'Medicine',
  'Ammo',
  'Weapons',
]
export const initial = {
  Wood: 12,
  Stone: 6,
  Metal: 3,
  Scrap: 4,
  Cloth: 3,
  Food: 16,
  Herbs: 2,
  Sulfur: 1,
  Charcoal: 2,
  Gunpowder: 1,
  Planks: 2,
  Tools: 1,
  Medicine: 2,
  Ammo: 0,
  Weapons: 0,
}
const oldSectors = [
  {
    title: 'Workshop',
    group: 'Materials & defence',
    icon: 'wood',
    cost: { Wood: 4, Stone: 2 },
    recipes: [
      ['Gather timber', {}, { Wood: 8 }, 10],
      ['Quarry stone', {}, { Stone: 6 }, 10],
      ['Mill planks', { Wood: 3 }, { Planks: 4 }, 8],
      ['Gather scrap', {}, { Scrap: 5 }, 9],
    ],
  },
  {
    title: 'Forge',
    group: 'Metalwork',
    icon: 'metal',
    cost: { Stone: 8, Wood: 4, Metal: 2 },
    recipes: [
      ['Fire the kiln', { Wood: 3 }, { Charcoal: 4 }, 8],
      ['Smelt metal', { Scrap: 2, Charcoal: 1 }, { Metal: 3 }, 10],
      ['Forge tools', { Metal: 1, Stone: 2, Wood: 1 }, { Tools: 2 }, 9],
      ['Mine sulfur', {}, { Sulfur: 3 }, 12],
    ],
  },
  {
    title: 'Infirmary',
    group: 'Healthcare',
    icon: 'cross',
    cost: { Wood: 6, Cloth: 2, Herbs: 1 },
    recipes: [
      ['Gather herbs', {}, { Herbs: 4 }, 10],
      ['Prepare medicine', { Herbs: 2, Cloth: 1 }, { Medicine: 3 }, 9],
      ['Salvage cloth', {}, { Cloth: 3 }, 10],
    ],
  },
  {
    title: 'Farm',
    group: 'Provisions',
    icon: 'food',
    cost: { Wood: 6, Stone: 3 },
    recipes: [
      ['Harvest food', {}, { Food: 8 }, 12],
      ['Weave cloth', {}, { Cloth: 4 }, 9],
      ['Grow herbs', {}, { Herbs: 3 }, 9],
    ],
  },
  {
    title: 'Armoury',
    group: 'Weapons & ammunition',
    icon: 'shield',
    cost: { Metal: 6, Planks: 5, Tools: 2 },
    recipes: [
      ['Recover powder', { Scrap: 2, Sulfur: 1 }, { Gunpowder: 3 }, 12],
      ['Restock ammo', { Gunpowder: 1, Metal: 1 }, { Ammo: 6 }, 9],
      ['Restore weapons', { Metal: 2, Planks: 2, Tools: 1 }, { Weapons: 1 }, 14],
    ],
  },
]
import { populate, facilities, slug } from './catalog.mjs'
export const resources = populate(oldSectors, originalResources)
export const sectors = facilities
export const tech = {
  arms: [
    [
      'Field sights',
      { Weapons: 3, Tools: 8, Metal: 12, Ammo: 16 },
      60,
      'Armed patrols repel threats at 7 m.',
    ],
    [
      'Precision optics',
      { Weapons: 7, Tools: 18, Metal: 26, Ammo: 45, Gunpowder: 12 },
      150,
      'Patrols cover 10 m and repel for longer.',
    ],
    [
      'Elite arsenal',
      { Weapons: 12, Metal: 60, Tools: 36, Ammo: 100, Gunpowder: 30 },
      300,
      '14 m patrol range. One shot drives off a group.',
    ],
  ],
  walls: [
    ['Stonework', { Stone: 28, Planks: 12, Tools: 6 }, 60, 'Unlock stone walls with a 4 m safe zone.'],
    [
      'Steel plating',
      { Stone: 50, Metal: 32, Tools: 15, Charcoal: 18 },
      150,
      'Unlock steel walls with a 6 m safe zone.',
    ],
    [
      'Citadel walls',
      { Stone: 100, Metal: 72, Planks: 50, Tools: 30 },
      300,
      'Unlock bastions with a 9 m safe zone.',
    ],
  ],
}
export const defences = [
  ['Build barricade', { Wood: 8, Stone: 3 }, {}, 8],
  ['Stone wall', { Stone: 12, Planks: 3 }, {}, 15],
  ['Steel wall', { Metal: 12, Tools: 3 }, {}, 22],
  ['Bastion', { Metal: 24, Stone: 18, Tools: 6 }, {}, 32],
]
export const wallNames = ['Unfortified', 'Timber', 'Stone', 'Steel', 'Bastion']
export const types = [
  'Chapel',
  'Farmhouse',
  'Manor',
  'Cottage',
  'Barn',
  'Store',
  'House',
  'Garage',
  'Lodge',
  'Mill',
]
export const title = (id, site) =>
  (sectors[site?.sector]?.title || types[id === 0 ? 0 : 1 + ((id - 1) % 9)]) +
  ' ' +
  String(id + 1).padStart(2, '0')
export const loot = (id) => ({
  Wood: 6,
  Stone: 3,
  Food: 2,
  ...[
    { Medicine: 2, Cloth: 3 },
    { Food: 7, Herbs: 3 },
    { Tools: 2, Metal: 3 },
    { Cloth: 3, Herbs: 2 },
    { Wood: 10, Planks: 3 },
    { Stone: 5, Sulfur: 3 },
    { Scrap: 4, Metal: 2 },
    { Ammo: 4, Tools: 1 },
    { Gunpowder: 2, Charcoal: 3 },
  ][id % 9],
})
export const describe = (bag) =>
  Object.entries(bag)
    .filter(([, n]) => n > 0)
    .map(([name, n]) => n + ' ' + slug(name).toLowerCase())
    .join(' · ')
export const shortage = (stock, cost) =>
  Object.fromEntries(
    Object.entries(cost)
      .filter(([k, n]) => (stock[k] || 0) < n)
      .map(([k, n]) => [k, n - (stock[k] || 0)]),
  )
export const researchFor = (sector) => (sector === 0 ? 'walls' : sector === 4 ? 'arms' : null)
export const clock = (tick) =>
  [Math.floor(tick / 36000), Math.floor(tick / 600) % 60, Math.floor(tick / 10) % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':')
export const rations = (n) => Math.ceil(n / 3)
export function neighbours(buildings) {
  return buildings.map((b) =>
    buildings.filter((q) => b !== q && Math.hypot(b.x - q.x, b.y - q.y) <= 14.5).map((q) => q.id),
  )
}
export function forts(sites, near) {
  const result = [],
    seen = new Set()
  for (let i = 0; i < sites.length; i++)
    if (sites[i].wall && !seen.has(i)) {
      const ids = [i]
      seen.add(i)
      for (const id of ids)
        for (const j of near[id])
          if (sites[j].wall && !seen.has(j)) {
            ids.push(j)
            seen.add(j)
          }
      result.push(ids)
    }
  return result
}
import { TICK, ZOMBIES } from './layout.mjs'
const lightTicks = (10 * 60000) / TICK,
  darkTicks = (7 * 60000) / TICK,
  cycle = lightTicks + darkTicks
// Preserve the old 08:00-based clock without changing any job or combat deadlines.
export function legacyOffset(t) {
  const elapsed = 120 + Math.floor(t / 5),
    minute = elapsed % 1440
  return (
    Math.floor(elapsed / 1440) * cycle +
    (minute < 840
      ? Math.ceil((minute * lightTicks) / 840)
      : lightTicks + Math.ceil(((minute - 840) * darkTicks) / 600)) -
    t
  )
}
export function populationLimit(level, t, offset = 0) {
  return Math.min(ZOMBIES, levels[level].zombies + 5 * Math.floor((t + offset) / cycle))
}
// Monotonic minutes since the first 06:00. Daylight and night have different rates.
export function gameMinutes(t, offset = 0) {
  const elapsed = t + offset,
    phase = elapsed % cycle
  return (
    1440 * Math.floor(elapsed / cycle) +
    (phase < lightTicks ? (phase * 840) / lightTicks : 840 + ((phase - lightTicks) * 600) / darkTicks)
  )
}
export function daytime(t, offset = 0) {
  const elapsed = t + offset
  const minutes = 360 + Math.floor(gameMinutes(t, offset)),
    hour = (minutes % 1440) / 60
  return {
    hour,
    night: hour >= 20 || hour < 6,
    label:
      'Day ' +
      (1 + Math.floor(elapsed / cycle)) +
      ' · ' +
      String(Math.floor(hour)).padStart(2, '0') +
      ':' +
      String(minutes % 60).padStart(2, '0'),
  }
}
