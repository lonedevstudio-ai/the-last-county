import { countySettlements, countyWoods } from '../world/CountyLayout.js';

const REGIONS = () => [
  ...countySettlements(),
  ...countyWoods().map((w) => ({ ...w, kind: 'woodland' })),
  { id: 'fields', kind: 'field', x: 100, z: 200, radius: 180 },
  { id: 'lanes', kind: 'road', x: 40, z: -40, radius: 220 }
];

/**
 * Persistent county population. Nearby records become active shamblers.
 * Distant records keep migrating without spawning in front of the player.
 */
export class ZombiePopulation {
  constructor() {
    this.records = [];
    this.migrateTimer = 0;
    this.world = false;
  }

  seed(count, world = false) {
    this.world = world;
    this.records = [];
    const regions = REGIONS();
    for (let i = 0; i < count; i++) {
      const region = world ? regions[i % regions.length] : { id: 'courtyard-test', x: 0, z: 0, kind: 'courtyard' };
      const ang = (i * 2.3) % (Math.PI * 2);
      const rad = world ? 8 + (i % 7) * 4 : 0;
      this.records.push({
        id: `z-${i}`,
        appearance: i % 6,
        region: region.id,
        kind: region.kind || 'village',
        dormant: i % 5 === 0,
        wanderer: i % 3 !== 0,
        x: region.x + Math.cos(ang) * rad,
        z: region.z + Math.sin(ang) * rad,
        state: i % 5 === 0 ? 'dormant' : 'wandering'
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

  update(dt, zombies, player = null) {
    this.migrateTimer += dt;
    this.syncFrom(zombies);
    if (this.migrateTimer < 8) return;
    this.migrateTimer = 0;
    const regions = REGIONS();
    for (const rec of this.records) {
      if (rec.state === 'dead') continue;
      if (Math.random() > 0.22) continue;
      if (rec.dormant && Math.random() > 0.3) continue;
      const dest = regions[Math.floor(Math.random() * regions.length)];
      rec.region = dest.id;
      rec.kind = dest.kind || rec.kind;
      rec.x += (dest.x - rec.x) * 0.08 + (Math.random() - 0.5) * 10;
      rec.z += (dest.z - rec.z) * 0.08 + (Math.random() - 0.5) * 10;
      rec.dormant = rec.kind === 'village' || rec.kind === 'town' ? Math.random() < 0.25 : false;
    }
    if (!player || !this.world) {
      for (const z of zombies) {
        if (z.state !== 'wandering' && z.state !== 'idle') continue;
        z.homeX += (Math.random() - 0.5) * 6;
        z.homeZ += (Math.random() - 0.5) * 6;
      }
      return;
    }
    this.activateNearby(zombies, player);
  }

  activateNearby(zombies, player) {
    for (let i = 0; i < zombies.length; i++) {
      const rec = this.records[i];
      const z = zombies[i];
      if (!rec || !z || z.state === 'dead') continue;
      const dist = Math.hypot(rec.x - player.x, rec.z - player.z);
      if (dist > 110) {
        z.x = rec.x;
        z.z = rec.z;
        z.homeX = rec.x;
        z.homeZ = rec.z;
        z.state = rec.dormant ? 'dormant' : 'wandering';
        continue;
      }
      const inFront = this.inFront(player, rec.x, rec.z);
      if (dist < 18 && inFront && Math.hypot(z.x - player.x, z.z - player.z) > 30) {
        continue;
      }
      if (Math.hypot(z.x - rec.x, z.z - rec.z) > 40) {
        z.x = rec.x;
        z.z = rec.z;
        z.homeX = rec.x;
        z.homeZ = rec.z;
        z.state = rec.dormant ? 'dormant' : 'wandering';
      }
    }
  }

  inFront(player, x, z) {
    const dx = x - player.x;
    const dz = z - player.z;
    const yaw = player.yaw || 0;
    const fx = Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const len = Math.hypot(dx, dz) || 1;
    return (dx / len) * fx + (dz / len) * fz > 0.35;
  }

  snapshot() {
    return this.records.map((r) => ({ ...r }));
  }

  restore(records) {
    if (Array.isArray(records) && records.length) this.records = records.map((r) => ({ ...r }));
  }
}
