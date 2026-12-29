/**
 * Persistent population records. Phase 1 keeps an in-memory crowd;
 * Phase 3 will migrate groups across the streamed world.
 */
export class ZombiePopulation {
  constructor() {
    this.records = [];
  }

  seed(count) {
    this.records = [];
    for (let i = 0; i < count; i++) {
      this.records.push({
        id: `z-${i}`,
        appearance: i % 6,
        region: 'courtyard-test',
        dormant: false
      });
    }
    return this.records;
  }
}
