import * as THREE from 'three';

/**
 * Close shamblers can seize a forearm. A second grab piles on and can
 * knock the player down. Shove or wrench free before the bite lands.
 */
export class Grapple {
  constructor() {
    this.active = null;
    this.grabs = [];
    this.cooldown = 0;
    this.overwhelm = 0;
    this._hand = new THREE.Vector3();
    this._other = new THREE.Vector3();
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.overwhelm = Math.max(0, this.overwhelm - dt);
    for (const grab of this.grabs) grab.time += dt;
    this.active = this.grabs[0] || null;
  }

  tryStart(hit, playerPos, grab) {
    if (this.cooldown > 0 || !hit?.zombie) return null;
    const z = hit.zombie;
    if (z.state === 'dead') return null;
    if (this.grabs.some((g) => g.zombie === z)) return this.active;
    const d = Math.hypot(z.x - playerPos.x, z.z - playerPos.z);
    if (d > 1.45) return null;
    const used = new Set(this.grabs.map((g) => g.hand));
    let side = hit.side === 'left' ? 0 : 1;
    if (used.has(side)) side = side === 0 ? 1 : 0;
    if (used.has(side) && this.grabs.length >= 2) return this.active;
    const entry = { zombie: z, hand: side, time: 0, biteIn: this.biteDelay || 2.15 };
    this.grabs.push(entry);
    z.grappling = true;
    z.grappleHand = side;
    this.active = this.grabs[0];
    if (this.grabs.length >= 2) this.overwhelm = 1.4;
    return entry;
  }

  pullHands(player, presenting, grab) {
    for (const entry of this.grabs) {
      const z = entry.zombie;
      player.handWorldPosition(entry.hand, presenting, this._hand);
      const held = grab.held[entry.hand];
      if (held && !held.userData.embedded) {
        held.position.x += (z.x - held.position.x) * 0.18;
        held.position.z += (z.z - held.position.z) * 0.18;
      }
    }
  }

  tryShove(grab, player, presenting) {
    if (!this.grabs.length) return null;
    const entry = this.grabs[this.grabs.length - 1];
    const z = entry.zombie;
    const grabbed = entry.hand;
    const other = grabbed === 0 ? 1 : 0;
    player.handWorldPosition(other, presenting, this._other);
    player.handWorldPosition(grabbed, presenting, this._hand);
    const otherVel = grab.handVel[other];
    const grabbedVel = grab.handVel[grabbed];
    const towardZombie = (pos, vel) => {
      const dx = z.x - pos.x;
      const dz = z.z - pos.z;
      const len = Math.hypot(dx, dz) || 1;
      return (vel.x * dx + vel.z * dz) / len;
    };
    const shove = towardZombie(this._other, otherVel);
    const yank = grabbedVel.length();
    const distOther = Math.hypot(z.x - this._other.x, z.z - this._other.z);
    const need = this.grabs.length > 1 ? 1.45 : 1.15;
    if ((distOther < 1.15 && shove > need) || yank > 2.1 || otherVel.length() > 1.8) {
      return this.releaseOne(entry, 'shove');
    }
    return null;
  }

  biteDue() {
    return this.grabs.find((g) => g.time >= g.biteIn) || null;
  }

  piled() {
    return this.grabs.length >= 2;
  }

  releaseOne(entry, reason = 'release') {
    if (!entry) return null;
    const done = { ...entry, reason, grapple: true };
    if (entry.zombie) {
      entry.zombie.grappling = false;
      entry.zombie.grappleHand = -1;
    }
    this.grabs = this.grabs.filter((g) => g !== entry);
    this.active = this.grabs[0] || null;
    if (!this.grabs.length) this.cooldown = 0.8;
    return done;
  }

  release(reason = 'release') {
    const entry = this.grabs[0];
    return this.releaseOne(entry, reason);
  }
}
