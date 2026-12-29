export const LootTables = {
  residential: ['Tin of beans', 'Box of matches', 'Wool blanket', 'Kitchen knife'],
  shop: ['Bottled water', 'Batteries', 'Crackers'],
  pub: ['Bag of nuts', 'Bottle of ale', 'Box of matches']
};

export function rollLoot(kind, seed) {
  const table = LootTables[kind] || LootTables.residential;
  return table[Math.abs(seed) % table.length];
}
