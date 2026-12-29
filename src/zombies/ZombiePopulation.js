/**
 * Persistent population records and lightweight courtyard migration.
 * World-scale region migration expands with the streamed map.
 */
export class ZombiePopulation {
  constructor() {
    this.records = [];
    this.migrateTimer = 0;
  }

  seed(count) {
    this.records = [];
    for (let i = 0; i < count; i++) {
      this.records.push({
        id: `z-${i}`,
        appearance: i % 6,
        region: 'courtyard-test',
        dormant: i % 11 === 0,
        x: 0,
        z: 0
      });
    }
    return this.records;
  }

  syncFrom(zombies) {
    for (let i = 0; i < zombies.length; i++) {
      const rec = this.records[i];
      if (!rec) continue;
      rec.x = zombies[i].x;
      rec.z = zombies[i].z;
      rec.dormant = zombies[i].state === 'dormant';
      rec.state = zombies[i].state;
    }
  }

  update(dt, zombies) {
    this.migrateTimer += dt;
    this.syncFrom(zombies);
    if (this.migrateTimer < 8) return;
    this.migrateTimer = 0;
    for (const z of zombies) {
      if (z.state !== 'wandering' && z.state !== 'idle') continue;
      if (Math.random() > 0.18) continue;
      z.homeX += (Math.random() - 0.5) * 6;
      z.homeZ += (Math.random() - 0.5) * 6;
      z.region = z.homeX > 0 ? 'courtyard-east' : 'courtyard-west';
    }
  }
}
