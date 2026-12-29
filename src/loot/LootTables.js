export const LootTables = {
  residential: [
    { type: 'ration', label: 'Tin of beans' },
    { type: 'cloth', label: 'Tea towel' },
    { type: 'can', label: 'Tin of soup' },
    { type: 'bottle', label: 'Cordial bottle' },
    { type: 'torch', label: 'Kitchen torch' },
    { type: 'hammer', label: 'Claw hammer' },
    { type: 'pan', label: 'Frying pan' },
    { type: 'knife', label: 'Kitchen knife' }
  ],
  shop: [
    { type: 'ration', label: 'Crackers' },
    { type: 'water', label: 'Bottled water' },
    { type: 'can', label: 'Tin of peas' }
  ],
  supermarket: [
    { type: 'ration', label: 'Pasta' },
    { type: 'water', label: 'Water multipack' },
    { type: 'can', label: 'Tin of beans' },
    { type: 'cloth', label: 'Pack of cloths' }
  ],
  pub: [
    { type: 'ration', label: 'Bag of nuts' },
    { type: 'bottle', label: 'Bottle of ale' },
    { type: 'cloth', label: 'Bar towel' }
  ],
  pharmacy: [
    { type: 'bandage', label: 'Bandage' },
    { type: 'antiseptic', label: 'Antiseptic' },
    { type: 'cloth', label: 'Dressing pack' },
    { type: 'antiviral', label: 'Rare infection course' }
  ],
  hospital: [
    { type: 'bandage', label: 'Hospital bandage' },
    { type: 'antiseptic', label: 'Clinic antiseptic' },
    { type: 'splint', label: 'Splint' }
  ],
  police: [
    { type: 'guards', label: 'Forearm guards' },
    { type: 'jacket', label: 'Protective jacket' },
    { type: 'ammo', label: 'Scarce ammunition' },
    { type: 'magazine', label: 'Spare magazine' },
    { type: 'rifle', label: 'Scarce service rifle' }
  ],
  farm: [
    { type: 'seeds', label: 'Seed packet' },
    { type: 'timber', label: 'Timber length' },
    { type: 'shovel', label: 'Shovel' },
    { type: 'fuel', label: 'Fuel can' },
    { type: 'plank', label: 'Fence plank' }
  ],
  garage: [
    { type: 'fuel', label: 'Fuel can' },
    { type: 'pipe', label: 'Steel pipe' },
    { type: 'screwdriver', label: 'Screwdriver' },
    { type: 'drill', label: 'Cordless drill' }
  ],
  hardware: [
    { type: 'nails', label: 'Box of nails' },
    { type: 'screws', label: 'Box of screws' },
    { type: 'timber', label: 'Timber' },
    { type: 'plank', label: 'Plank' },
    { type: 'saw', label: 'Hand saw' },
    { type: 'hammer', label: 'Hammer' }
  ],
  campsite: [
    { type: 'torch', label: 'Camp torch' },
    { type: 'ration', label: 'Camp rations' },
    { type: 'water', label: 'Water bottle' },
    { type: 'cloth', label: 'Groundsheet strip' }
  ]
};

export function rollLoot(kind, seed) {
  const table = LootTables[kind] || LootTables.residential;
  return table[Math.abs(seed) % table.length];
}

export function rollLootItems(kind, seed, rarity = 1) {
  const table = LootTables[kind] || LootTables.residential;
  const count = 1 + (Math.abs(seed) % Math.max(1, Math.round(2 * rarity)));
  const items = [];
  for (let i = 0; i < count; i++) {
    items.push(table[Math.abs(seed + i * 13) % table.length]);
  }
  return items;
}
