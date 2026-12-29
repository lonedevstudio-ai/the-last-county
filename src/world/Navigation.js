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
    this._near = [];
  }

  clamp(zombie) {
    const limit = this.village ? 420 : this.limit;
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
    this.clamp(zombie);
    return dist;
  }

  lineBlocked(ax, az, bx, bz) {
    const limit = COURTYARD.size * 0.5 - 0.2;
    return Math.abs(ax) > limit || Math.abs(az) > limit || Math.abs(bx) > limit || Math.abs(bz) > limit;
  }
}
