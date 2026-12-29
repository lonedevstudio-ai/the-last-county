import { COURTYARD } from '../config.js';

/**
 * Local courtyard navigation: bounds, wall slide, and neighbour separation.
 * Full building/navmesh navigation arrives with the world phases.
 */
export class Navigation {
  constructor() {
    this.ready = true;
    this.limit = COURTYARD.size * 0.5 - 1.1;
    this.village = false;
    this.buildings = [];
    this._near = [];
  }

  clamp(zombie) {
    const limit = this.village ? 980 : this.limit;
    zombie.x = Math.max(-limit, Math.min(limit, zombie.x));
    zombie.z = Math.max(-limit, Math.min(limit, zombie.z));
  }

  separate(zombie, grid, radius = 0.85) {
    grid.queryRadius(zombie.x, zombie.z, radius, this._near);
    let sx = 0;
    let sz = 0;
    for (const other of this._near) {
      if (other === zombie || other.state === 'dead') continue;
      const dx = zombie.x - other.x;
      const dz = zombie.z - other.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 0.0001 || d2 > radius * radius) continue;
      const d = Math.sqrt(d2);
      const push = (radius - d) / radius;
      sx += (dx / d) * push;
      sz += (dz / d) * push;
    }
    zombie.x += sx * 0.08;
    zombie.z += sz * 0.08;
    this.clamp(zombie);
  }

  steerToward(zombie, tx, tz, speed, dt) {
    const dx = tx - zombie.x;
    const dz = tz - zombie.z;
    const dist = Math.hypot(dx, dz) || 1;
    const desired = Math.atan2(dx, dz);
    let diff = desired - zombie.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    zombie.yaw += Math.max(-2.4 * dt, Math.min(2.4 * dt, diff));
    if (dist > 0.35) {
      zombie.x += Math.sin(zombie.yaw) * speed * dt;
      zombie.z += Math.cos(zombie.yaw) * speed * dt;
    }
    this.avoidBuildings(zombie);
    this.clamp(zombie);
    return dist;
  }

  avoidBuildings(zombie) {
    for (const b of this.buildings || []) {
      const dx = zombie.x - b.x;
      const dz = zombie.z - b.z;
      const c = Math.cos(-(b.rot || 0));
      const s = Math.sin(-(b.rot || 0));
      let lx = dx * c - dz * s;
      let lz = dx * s + dz * c;
      const hw = b.w * 0.5 + 0.4;
      const hd = b.d * 0.5 + 0.4;
      if (Math.abs(lx) > hw || Math.abs(lz) > hd) continue;
      const doorOpen = b.door && b.door.open;
      const inDoor = Math.abs(lx) < 0.6 && lz > b.d * 0.5 - 0.8;
      if (doorOpen && inDoor) continue;
      const inside = Math.abs(lx) < b.w * 0.5 - 0.35 && Math.abs(lz) < b.d * 0.5 - 0.35;
      if (inside && doorOpen) continue;
      const penX = hw - Math.abs(lx);
      const penZ = hd - Math.abs(lz);
      if (penX < penZ) lx += Math.sign(lx || 1) * penX;
      else lz += Math.sign(lz || 1) * penZ;
      const wc = Math.cos(b.rot || 0);
      const ws = Math.sin(b.rot || 0);
      zombie.x = b.x + lx * wc - lz * ws;
      zombie.z = b.z + lx * ws + lz * wc;
    }
  }

  lineBlocked(ax, az, bx, bz) {
    if (!this.village) {
      const limit = COURTYARD.size * 0.5 - 0.2;
      return Math.abs(ax) > limit || Math.abs(az) > limit || Math.abs(bx) > limit || Math.abs(bz) > limit;
    }
    for (const b of this.buildings || []) {
      if (segmentHitsBuilding(ax, az, bx, bz, b)) return true;
    }
    return false;
  }
}

function segmentHitsBuilding(ax, az, bx, bz, b) {
  const samples = 6;
  for (let i = 1; i < samples; i++) {
    const t = i / samples;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const dx = x - b.x;
    const dz = z - b.z;
    const c = Math.cos(-(b.rot || 0));
    const s = Math.sin(-(b.rot || 0));
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const inDoor = b.door?.open && Math.abs(lx) < 0.55 && Math.abs(lz) > b.d * 0.5 - 0.5;
    if (!inDoor && Math.abs(lx) < b.w * 0.5 && Math.abs(lz) < b.d * 0.5) return true;
  }
  return false;
}
