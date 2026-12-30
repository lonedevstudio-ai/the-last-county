// Specialist order is part of the save format. Append new facilities.
export const ranks = ['', 'Makeshift', 'Functional', 'Professional', 'Industrial', 'Advanced']
export const roman = ['–', 'I', 'II', 'III', 'IV', 'V']
export const professions = [
  'Builder',
  'Supply runner',
  'Doctor',
  'Engineer',
  'Farmer',
  'Researcher',
  'Blacksmith',
  'Guard',
  'Nurse',
  'Carpenter',
  'Mechanic',
]
export const thresholds = [0, 12, 32, 60, 100]
export const branches = {
  construction: [
    'Construction',
    'Measured plans',
    'Load-bearing frames',
    'Industrial halls',
    'Modular arcologies',
  ],
  fortification: [
    'Fortification',
    'Secure entrances',
    'Sentry platforms',
    'Active perimeter',
    'Layered strongholds',
  ],
  medicine: ['Medicine', 'Sterile practice', 'Clinical surgery', 'Critical care', 'Regenerative care'],
  infection: [
    'Infection treatment',
    'Exposure screening',
    'Isolation wards',
    'Infection therapy',
    'Experimental suppression',
  ],
  agriculture: ['Agriculture', 'Irrigation', 'Protected crops', 'Climate control', 'Vertical farms'],
  equipment: [
    'Weapons and equipment',
    'Reliable gear',
    'Field armoury',
    'Specialist loadouts',
    'Elite outfitting',
  ],
  engineering: [
    'Engineering',
    'Service tools',
    'Pressure systems',
    'Heavy machinery',
    'Composite engineering',
  ],
  electricity: ['Electricity', 'Grid basics', 'Electrical systems', 'Battery banks', 'Interconnected grids'],
  manufacturing: ['Manufacturing', 'Sheet rolling', 'Steel production', 'Reinforcement', 'Advanced alloys'],
  logistics: [
    'Logistics',
    'Stock rotation',
    'Freight handling',
    'Dispatch planning',
    'Regional distribution',
  ],
  transport: ['Transportation', 'Load carts', 'Motor transport', 'Convoys', 'Heavy haulage'],
  communications: [
    'Communications',
    'Distress beacons',
    'Long-range radio',
    'Recon network',
    'Regional relay',
  ],
  automation: [
    'Automation',
    'Instrument design',
    'Process controls',
    'Automated lines',
    'Autonomous industry',
  ],
  training: [
    'Survivor training',
    'Apprenticeships',
    'Professional drills',
    'Specialist instruction',
    'Master classes',
  ],
}
const depends = {
  construction: 'engineering',
  fortification: 'construction',
  medicine: 'manufacturing',
  infection: 'medicine',
  agriculture: 'engineering',
  equipment: 'manufacturing',
  engineering: 'manufacturing',
  electricity: 'engineering',
  manufacturing: 'construction',
  logistics: 'training',
  transport: 'engineering',
  communications: 'electricity',
  automation: 'electricity',
  training: 'communications',
}
export const studies = {}
for (const [branch, labels] of Object.entries(branches)) {
  for (let level = 2; level <= 5; level++) {
    const key = branch + level
    const prereqs = level === 2 ? [] : [branch + (level - 1), depends[branch] + (level - 1)]
    if (level >= 4 && branch !== 'electricity' && !prereqs.includes('electricity3'))
      prereqs.push('electricity3')
    const extra = {
      medicine: 'Herbs',
      infection: 'Medicine',
      agriculture: 'Water',
      equipment: 'Metal',
      engineering: 'Tools',
      electricity: 'Metal',
      manufacturing: 'Scrap',
      logistics: 'Cloth',
      transport: 'Tools',
      communications: 'Scrap',
      automation: 'Metal',
      training: 'Food',
      construction: 'Wood',
      fortification: 'Stone',
    }[branch]
    const rank = level - 1
    studies[key] = {
      key,
      label: labels[rank],
      branch,
      rank,
      station: level === 2 ? 0 : level === 3 ? 1 : 2,
      level: rank,
      role: 'Researcher',
      tech: prereqs,
      cost: {
        Notes: rank,
        [extra]: rank,
        ...(level >= 4 ? { Circuits: level - 3 } : {}),
        ...(level === 5 ? { Data: 2 } : {}),
      },
      sec: [0, 16, 32, 60, 100][rank],
      out: {},
    }
  }
}
// Each column names the equipment actually installed at that rank.
const data = [
  [
    'Construction Workshop',
    'Carpenter',
    'construction',
    'Woodworking bench|Material processor|Construction rig',
    'Timber yard|Joinery shop|Tower yard|Gate foundry|Fortress works',
  ],
  [
    'Forge and Metalworks',
    'Blacksmith',
    'manufacturing',
    'Furnace|Anvil|Metalworking bench|Ore processor',
    'Coal hearth|Rolling mill|Steel mill|Reinforcement press|Alloy crucible',
  ],
  [
    'Medical Facility',
    'Doctor',
    'medicine',
    'Treatment bed|Medical bench|Medicine storage|Diagnostics',
    'First aid bay|Clinic|Operating theatre|Isolation unit|Suppression suite',
  ],
  [
    'Agricultural Facility',
    'Farmer',
    'agriculture',
    'Farming plots|Food processor|Produce storage',
    'Open beds|Irrigated plots|Greenhouses|Chilled hydroponics|Vertical farm',
  ],
  [
    'Weapons Workshop',
    'Guard',
    'equipment',
    'Equipment bench|Repair station|Secure storage',
    'Hand tools|Field equipment|Ammunition line|Specialist shop|Elite armoury',
  ],
  [
    'Research Laboratory',
    'Researcher',
    'automation',
    'Research desk|Scientific instruments|Experimental bench',
    'Blueprint desk|Materials lab|Systems lab|Engineering lab|Experimental lab',
    { Wood: 5, Cloth: 2, Tools: 1 },
  ],
  [
    'Barracks',
    'Guard',
    'training',
    'Bunks|Training yard|Guard post',
    'Bunkroom|Apprentice hall|Patrol school|Officer school|Academy',
    { Wood: 6, Cloth: 3, Stone: 2 },
  ],
  [
    'Warehouse',
    'Supply runner',
    'logistics',
    'Loading bay|Sorting bench|Storage racks',
    'Depot|Pallet store|Freight hub|Dispatch terminal|Distribution centre',
    { Wood: 6, Planks: 2 },
  ],
  [
    'Power Station',
    'Engineer',
    'electricity',
    'Generator|Switchboard|Battery rack',
    'Portable generator|Efficient generator|Wind turbine|Storage array|Town grid',
    { Metal: 3, Scrap: 4, Tools: 1 },
  ],
  [
    'Water Treatment Plant',
    'Engineer',
    'engineering',
    'Rain collector|Purifier|Clean tank',
    'Rain barrels|Sand filters|Pump house|Recycling plant|Closed loop',
    { Stone: 5, Metal: 1, Wood: 3 },
  ],
  [
    'Garage',
    'Mechanic',
    'transport',
    'Vehicle bay|Repair lift|Cargo rack',
    'Service shed|Cart shed|Motor pool|Convoy depot|Heavy depot',
    { Scrap: 4, Metal: 2, Wood: 4 },
  ],
  [
    'Communications Centre',
    'Engineer',
    'communications',
    'Radio desk|Aerial|Recon console',
    'Local radio|Beacon station|Repeater|Recon centre|Relay network',
    { Scrap: 4, Cloth: 2, Metal: 2 },
  ],
  [
    'Command Centre',
    'Builder',
    'logistics',
    'Planning table|Dispatch desk|Security console',
    'Site office|District office|Control room|Operations centre|Town command',
    { Wood: 6, Stone: 2, Tools: 1 },
  ],
]
export const facilities = data.map(([title, role, branch, stations, tiers, cost], id) => ({
  id,
  title,
  role,
  branch,
  stations: stations.split('|'),
  tiers: tiers.split('|'),
  cost,
  recipes: [],
}))
export const slug = (id) => id.replace(/([a-z])([A-Z])/g, '$1 $2')
const bag = (text) =>
  Object.fromEntries(
    text
      ? text.split(' ').map((item) => {
          const [, n, k] = item.match(/^(\d*)([A-Za-z]+)$/)
          return [k, Number(n || 1)]
        })
      : [],
  )
const techFor = (branch, rank) => (rank > 1 ? [branch + rank] : [])
function make(id, rank, station, label, cost, out, branch, secs, role, action) {
  const f = facilities[id]
  const tech = techFor(branch || f.branch, rank)
  if (rank >= 4 && !tech.includes('electricity3')) tech.push('electricity3')
  f.recipes.push({
    label,
    cost: bag(cost),
    out: bag(out),
    rank,
    station,
    role: role || f.role,
    level: Math.max(1, rank - 1),
    tech,
    sec: secs || [0, 8, 13, 21, 34, 50][rank],
    action,
  })
}
// Plain strings are abstract inventory tokens, never real-world manufacturing instructions.
function line(id, rows) {
  for (const row of rows) make(id, ...row)
}
export function populate(original, base) {
  for (let i = 0; i < 5; i++) {
    const f = facilities[i],
      src = original[i]
    f.cost = src.cost
    const station = [
      [0, 1, 0, 1],
      [0, 0, 1, 3],
      [2, 1, 2],
      [0, 2, 0],
      [2, 0, 1],
    ][i]
    src.recipes.forEach(([label, cost, out, sec], k) => {
      const rank = i === 4 && k === 1 ? 3 : i === 4 && k === 2 ? 2 : 1
      f.recipes.push({
        label,
        cost,
        out,
        sec,
        rank,
        station: station[k],
        tech: techFor(f.branch, rank),
        role: f.role,
        level: Math.max(1, rank - 1),
      })
    })
  }
  line(0, [
    [1, 0, 'Carve bed frames', '2Wood Cloth', 'Beds'],
    [1, 1, 'Pack storage crates', '2Wood', '2Crates'],
    [1, 2, 'Timber barricade panels', '2Wood', '2Panels'],
    [2, 0, 'Reinforced doors', '2Planks Fittings', 'Doors', 'fortification'],
    [2, 2, 'Wooden gates', '2Planks Nails', 'Gates', 'fortification'],
    [2, 1, 'Fit window shutters', 'Planks Nails', '2Shutters', 'fortification'],
    [3, 2, 'Metal barricades', 'Plates Fittings', '2Barriers', 'fortification'],
    [3, 0, 'Observation towers', '3Planks Plates Tools', 'Towers', 'fortification'],
    [3, 1, 'Guard positions', 'Planks Plates', 'Posts', 'fortification'],
    [4, 1, 'Reinforced wall modules', '2Steel 2Stone', '2WallKits', 'fortification'],
    [4, 2, 'Powered gates', 'Reinforcement Circuits', 'PoweredGates', 'fortification'],
    [4, 0, 'Floodlight masts', 'Circuits Plates', 'Lights', 'electricity'],
    [5, 2, 'Fortress defences', 'Alloy 2Reinforcement Circuits', 'FortressKits', 'fortification'],
  ])
  line(1, [
    [1, 1, 'Forge nails', 'Metal', '4Nails'],
    [1, 2, 'Make fittings', 'Metal Scrap', '3Fittings'],
    [2, 2, 'Roll metal plates', '2Metal', '3Plates'],
    [2, 1, 'Improved tools', 'Tools Plates', '2FineTools', 'engineering'],
    [2, 3, 'Repair kits', 'Fittings Cloth', '2RepairKits', 'engineering'],
    [3, 0, 'Cast steel components', '3Metal Charcoal', '3Steel'],
    [3, 1, 'Protective armour', 'Steel 2Cloth', 'Armour', 'equipment'],
    [4, 2, 'Reinforced structural components', '2Steel Plates', '2Reinforcement'],
    [5, 0, 'Advanced alloys', '2Steel Circuits', '2Alloy'],
    [5, 1, 'High-grade armour', 'Alloy Armour', 'HeavyArmour', 'equipment'],
  ])
  line(2, [
    [1, 1, 'Bandages', 'Cloth', '3Bandages', null, 6, 'Nurse'],
    [1, 0, 'Splints', 'Wood Cloth', '2Splints', null, 7, 'Nurse'],
    [2, 1, 'Medical kits', 'Medicine Bandages', '2Medkits'],
    [2, 2, 'Disinfectant', 'Herbs Water', '2Disinfectant', 'infection', 12, 'Nurse'],
    [3, 3, 'Antibiotics', '2Medicine Water', '2Antibiotics', 'infection'],
    [3, 1, 'Surgical kits', 'Medkits Tools', 'SurgicalKits'],
    [4, 3, 'Advanced infection treatments', 'Antibiotics Disinfectant Data', '2Treatments', 'infection'],
    [5, 1, 'Experimental suppressants', 'Treatments 2Data', '2Suppressants', 'infection'],
  ])
  line(3, [
    [1, 0, 'Prepare planting beds', 'Wood', '2PlantBeds'],
    [1, 1, 'Pack field rations', '3Food', '4Rations'],
    [2, 1, 'Water filters', 'Charcoal Cloth', '3Filters'],
    [2, 0, 'Irrigated crops', 'Water PlantBeds', '16Food'],
    [3, 0, 'Greenhouse crops', '2Water Fittings', '26Food'],
    [3, 2, 'Preserved food', '5Food Water', '9Rations'],
    [4, 0, 'Automated irrigation', '2Water Filters', '40Food', 'automation'],
    [4, 2, 'Cold storage', '8Food Water', '18Rations'],
    [5, 1, 'Vertical farm harvest', '3Water Filters', '64Food'],
  ])
  line(4, [
    [1, 0, 'Basic melee equipment', 'Wood Scrap', 'Melee'],
    [2, 1, 'Field repair kits', 'Metal Cloth', '2RepairKits'],
    [2, 0, 'Improved equipment', 'Melee Fittings', 'Gear'],
    [3, 0, 'Advanced weapon equipment', 'Weapons Steel Gear', 'AdvancedGear'],
    [3, 2, 'Secure ammunition batch', 'Gunpowder Metal Crates', '14Ammo'],
    [4, 1, 'Specialist equipment upgrade', 'AdvancedGear Circuits', 'SpecialistGear'],
    [5, 0, 'Elite equipment', 'SpecialistGear Alloy', 'EliteGear'],
    [5, 2, 'Elite modifications', 'Circuits Alloy Data', 'Mods'],
  ])
  line(5, [
    [1, 0, 'Record blueprints', 'Wood', '4Notes'],
    [1, 1, 'Survey materials', '', '2Notes'],
    [1, 2, 'Recover electronics', '2Scrap', '2Circuits'],
    [2, 0, 'Manufacturing diagrams', 'Scrap', '8Notes', 'manufacturing'],
    [2, 1, 'Prototype circuits', 'Metal Scrap', '5Circuits', 'electricity'],
    [3, 1, 'Systems analysis', '2Notes Circuits', '4Data', 'electricity'],
    [3, 2, 'Specialist study', 'Notes Herbs', '2Data', 'medicine'],
    [4, 2, 'Automated analysis', '3Notes', '8Data'],
    [4, 0, 'Engineering archive', 'Data', '18Notes', 'engineering'],
    [5, 2, 'Experimental technology', '2Data Alloy', '3Cores'],
  ])
  line(6, [
    [1, 0, 'Sew bedding', '2Cloth', 'Beds'],
    [1, 2, 'Post a sentry', 'Food', '', null, 7, 'Guard', 'guard'],
    [2, 1, 'Field drills', 'Rations', '', null, 18, 'Guard', 'drill'],
    [3, 2, 'Patrol formation', 'Rations Water', '', null, 22, 'Guard', 'patrol'],
    [4, 1, 'Officer instruction', '2Rations Data', '', null, 30, 'Guard', 'officer'],
    [5, 1, 'Master training', '2Rations Cores', '', null, 42, 'Guard', 'master'],
  ])
  line(7, [
    [1, 1, 'Reclaim packing', 'Crates', '2Wood'],
    [1, 2, 'Expand storage', '2Crates', '', null, 9, null, 'expand'],
    [2, 1, 'Sort reclaimed goods', '3Scrap', 'Metal Cloth Fittings'],
    [3, 0, 'Assemble freight pallets', '2Crates Plates', '2Pallets'],
    [4, 2, 'Industrial shelving', 'Pallets Steel', '', null, 25, null, 'shelves'],
    [5, 0, 'Regional dispatch', 'Cores Pallets', '', null, 32, null, 'dispatch'],
  ])
  line(8, [
    [1, 0, 'Recover fuel', '2Scrap', '5Fuel'],
    [1, 1, 'Salvage circuits', '2Scrap', 'Circuits'],
    [2, 0, 'Process biofuel', '2Food Water', '8Fuel'],
    [2, 1, 'Assemble relays', 'Circuits Fittings', '2Relays'],
    [3, 0, 'Install wind turbine', '2Plates Relays Parts', '', null, 25, null, 'turbine'],
    [4, 2, 'Fit battery bank', '2Circuits Steel', '', null, 35, null, 'battery'],
    [5, 1, 'Connect regional grid', 'Cores 2Relays', '', null, 50, null, 'grid'],
  ])
  line(9, [
    [1, 0, 'Collect rain', '', '12Rainwater'],
    [1, 1, 'Purify water', '4Rainwater', '4Water'],
    [1, 2, 'Collect drinking water', '', '5Water'],
    [2, 1, 'Filtered water', '10Rainwater Filters', '14Water'],
    [3, 0, 'Bore pump', 'Parts', '24Rainwater'],
    [4, 1, 'Recycling system', '6Rainwater Filters', '28Water', 'automation'],
    [5, 2, 'Closed-loop supply', '5Rainwater', '50Water'],
  ])
  line(10, [
    [1, 1, 'Reclaim mechanical parts', '2Scrap', '3Parts'],
    [1, 0, 'Service transport', 'Parts', '', null, 10, null, 'service'],
    [2, 0, 'Build handcart', '2Planks Parts', '', null, 16, null, 'cart'],
    [2, 2, 'Fit cargo rack', 'Crates Fittings', '', null, 14, null, 'rack'],
    [3, 0, 'Restore van', '3Parts 2Plates Fuel', '', null, 28, null, 'van'],
    [3, 1, 'Vehicle overhaul', 'RepairKits', '', null, 14, null, 'service'],
    [4, 2, 'Convoy trailers', 'Steel Pallets', '', null, 36, null, 'trailer'],
    [5, 0, 'Heavy transport', 'Alloy Cores 2Parts', '', null, 45, null, 'truck'],
  ])
  line(11, [
    [1, 0, 'Recruit by radio', '2Food Water', '', null, 24, null, 'recruit'],
    [1, 1, 'Scout the district', 'Food', '', null, 12, null, 'scout'],
    [2, 1, 'Detect distress signal', 'Food Circuits', '', null, 20, null, 'signal'],
    [2, 2, 'Build alarms', 'Fittings Circuits', 'Alarms', 'fortification'],
    [3, 0, 'Rescue party', '2Rations Medkits', '', null, 28, null, 'rescue'],
    [4, 2, 'Aerial reconnaissance', 'Data Fuel', '', null, 25, null, 'recon'],
    [5, 1, 'Connect settlements', 'Cores Relays', '', null, 45, null, 'relay'],
  ])
  line(12, [
    [1, 0, 'Organise local crews', 'Food', '', null, 12, null, 'organise'],
    [2, 1, 'Coordinate distribution', 'Notes', '', null, 15, null, 'expedite'],
    [3, 2, 'Coordinate sentries', 'Relays', '', 'fortification', 24, null, 'watch'],
    [4, 0, 'Research oversight', 'Data', '', 'automation', 35, null, 'oversight'],
    [5, 2, 'Regional command', 'Cores Data', '', 'communications', 45, null, 'command'],
  ])
  const all = new Set([...base, 'Water', 'Fuel', 'Rainwater'])
  for (const f of facilities)
    for (const r of f.recipes) for (const k of [...Object.keys(r.cost), ...Object.keys(r.out)]) all.add(k)
  return [...all]
}
export const installations = {
  Panels: ['Outer timber screen', 1, 45],
  Shutters: ['Reinforced windows', 2, 65],
  Doors: ['Reinforced entry', 2, 90],
  Gates: ['Wooden gate', 2, 85],
  Alarms: ['Perimeter alarm', 2, 10],
  Posts: ['Guard position', 3, 45],
  Barriers: ['Metal barriers', 3, 160],
  Towers: ['Observation tower', 3, 80],
  WallKits: ['Reinforced walls', 4, 280],
  PoweredGates: ['Powered gate', 4, 140],
  Lights: ['Floodlights', 4, 25],
  FortressKits: ['Fortress perimeter', 5, 460],
}
export const effects = {
  guard: 'Deploy a guard until recalled',
  drill: '12 XP for stationed crew',
  patrol: 'Longer patrol range for 3 minutes',
  officer: '26 XP for stationed crew',
  master: '45 XP for stationed crew',
  expand: 'Add 100 local storage',
  shelves: 'Add 300 local storage',
  dispatch: 'Add 6 cargo per trip from here',
  turbine: 'Generate without fuel',
  battery: 'Store spare electricity for outages',
  grid: 'Connect every claimed site',
  service: 'Restore vehicle condition',
  cart: '4 extra cargo per trip',
  rack: '2 extra cargo',
  van: '8 extra cargo and double speed',
  trailer: '6 extra cargo',
  truck: '14 extra cargo and double speed',
  recruit: 'One new survivor',
  scout: 'Locate nearby threats for 90 s',
  signal: 'Locate a rescue party',
  rescue: 'Bring in two survivors',
  recon: 'Map threats for 5 minutes',
  relay: 'Share reconnaissance and remote coordination across forts',
  organise: 'Faster local jobs for 2 minutes',
  expedite: 'Faster deliveries for 3 minutes',
  watch: 'Boost perimeter range for 3 minutes',
  oversight: 'Accelerate research for 4 minutes',
  command: 'Coordinate work and security for 5 minutes',
}
