import { rollLootItems } from './LootTables.js';

/** Turns searched container data into physical world items. */
export class LootManager {
  constructor() {
    this.phase = 9;
    this.rarity = 1;
  }

  reveal(record, inventory, origin) {
    if (!record) return [];
    if (!record.items) {
      record.items = rollLootItems(record.kind, record.id.length * 17, this.rarity);
      record.loot = record.items.map((item) => item.label).join(', ');
    }
    const spawned = [];
    if (!inventory || record.spawned) return spawned;
    record.spawned = true;
    record.items.forEach((entry, i) => {
      const item = inventory.spawn(entry.type, {
        x: origin.x + 0.25 * i,
        y: 0.2,
        z: origin.z + 0.2
      });
      spawned.push(item);
    });
    return spawned;
  }
}
