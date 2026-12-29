/**
 * Quest-budget horde layer on top of the existing shambler pool.
 * Gunshots pull nearby groups, a roaming pack walks the map, close zombies
 * take surround slots, and clustered bodies chew through barricades.
 */
export class HordeDirector {
  constructor() {
    this.event = null;
    this.roamTimer = 18;
    this.attract = null;
    this.surround = [];
    this.pressure = [];
    this.stats = { roaming: 0, attracted: 0, surrounding: 0, piling: 0, barricadeHits: 0 };
    this.threat = 0;
    this.shotWindow = 0;
  }

  emitGunshot(ai, x, z) {
    this.shotWindow = 8;
    this.threat = Math.min(4, this.threat + 1);
    const radius = 92 + this.threat * 16;
    ai.emitSound(x, z, radius, 2.8 + this.threat * 0.35);
    this.attract = { x, z, life: 6.5 + this.threat };
    return { radius, threat: this.threat };
  }

  emitMelee(ai, x, z) {
    ai.emitSound(x, z, 9, 0.7);
  }

  update(dt, zombies, sense, fortification, hunt) {
    this.stats = { roaming: 0, attracted: 0, surrounding: 0, piling: 0, barricadeHits: this.stats.barricadeHits };
    if (this.attract) {
      this.attract.life -= dt;
      if (this.attract.life <= 0) this.attract = null;
    }
    this.shotWindow = Math.max(0, this.shotWindow - dt);
    if (this.shotWindow <= 0) this.threat = Math.max(0, this.threat - dt * 0.25);
    if (!hunt || !sense) return this.stats;

    this.roamTimer -= dt;
    if (!this.event && this.roamTimer <= 0) this.beginRoam(zombies, sense);
    if (this.event) this.stepRoam(dt, zombies, sense);

    this.assignSurround(zombies, sense);
    this.pileBarricades(dt, zombies, sense, fortification);
    return this.stats;
  }

  beginRoam(zombies, sense) {
    const pack = [];
    for (const z of zombies) {
      if (z.state === 'dead' || z.state === 'dormant') continue;
      const d = Math.hypot(z.x - sense.x, z.z - sense.z);
      if (d > 6 && d < 90) pack.push(z);
      if (pack.length >= 10) break;
    }
    if (pack.length < 4) {
      for (const z of zombies) {
        if (z.state === 'dead' || pack.includes(z)) continue;
        pack.push(z);
        if (pack.length >= 8) break;
      }
    }
    if (pack.length < 3) {
      this.roamTimer = 12;
      return;
    }
    const ang = Math.random() * Math.PI * 2;
    this.event = {
      members: pack.map((z) => z.id),
      x: sense.x + Math.cos(ang) * 28,
      z: sense.z + Math.sin(ang) * 28,
      life: 42
    };
    for (const z of pack) {
      z.horde = true;
      z.homeX = this.event.x;
      z.homeZ = this.event.z;
      if (z.state === 'idle' || z.state === 'wandering') z.state = 'investigating';
      z.lastKnownX = this.event.x;
      z.lastKnownZ = this.event.z;
    }
    this.roamTimer = 55;
  }

  stepRoam(dt, zombies, sense) {
    this.event.life -= dt;
    this.event.x += Math.sin(this.event.life * 0.15) * dt * 1.4;
    this.event.z += Math.cos(this.event.life * 0.12) * dt * 1.4;
    let alive = 0;
    for (const z of zombies) {
      if (!z.horde) continue;
      if (z.state === 'dead') {
        z.horde = false;
        continue;
      }
      alive += 1;
      this.stats.roaming += 1;
      if (this.attract) {
        z.lastKnownX = this.attract.x;
        z.lastKnownZ = this.attract.z;
        if (z.state !== 'pursuing' && z.state !== 'attacking') z.state = 'investigating';
        this.stats.attracted += 1;
      } else if (z.state === 'investigating' || z.state === 'wandering') {
        z.lastKnownX = this.event.x;
        z.lastKnownZ = this.event.z;
        z.homeX = this.event.x;
        z.homeZ = this.event.z;
      }
    }
    if (this.event.life <= 0 || alive === 0) {
      for (const z of zombies) z.horde = false;
      this.event = null;
    }
  }

  assignSurround(zombies, sense) {
    const close = [];
    for (const z of zombies) {
      z.surroundX = null;
      z.surroundZ = null;
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.x - sense.x, z.z - sense.z);
      if ((z.state === 'pursuing' || z.state === 'attacking' || z.horde) && d < 9) close.push(z);
    }
    const n = close.length;
    for (let i = 0; i < n; i++) {
      const ang = (i / Math.max(1, n)) * Math.PI * 2 + sense.x * 0.01;
      const radius = n > 4 ? 1.55 : 1.25;
      close[i].surroundX = sense.x + Math.cos(ang) * radius;
      close[i].surroundZ = sense.z + Math.sin(ang) * radius;
      this.stats.surrounding += 1;
    }
  }

  pileBarricades(dt, zombies, sense, fortification) {
    if (!fortification?.boards?.length) return;
    const kinds = new Set(['barricade', 'windowboard', 'doorbrace', 'fence', 'gate', 'door']);
    for (const board of fortification.boards) {
      if (!kinds.has(board.kind)) continue;
      let pile = 0;
      for (const z of zombies) {
        if (z.state === 'dead') continue;
        const d = Math.hypot(z.x - board.x, z.z - board.z);
        if (d < 1.85 && (z.state === 'pursuing' || z.state === 'attacking' || z.horde || z.state === 'investigating')) {
          pile += 1;
          z.pileY = Math.min(0.55, (pile - 1) * 0.12);
          z.y = (z.groundY || 0) + z.pileY;
          z.piling = true;
        }
      }
      if (pile >= 2) {
        this.stats.piling += pile;
        board.pressure = (board.pressure || 0) + dt * pile * 0.22;
        if (board.pressure >= 1) {
          board.pressure = 0;
          fortification.damage(board, 1);
          this.stats.barricadeHits += 1;
        }
      }
    }
    for (const z of zombies) {
      if (!z.piling) z.y = z.groundY || 0;
      z.piling = false;
    }
  }
}
