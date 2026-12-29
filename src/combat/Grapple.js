import * as THREE from 'three';

/**
 * Close shamblers can seize a forearm. The player must shove or wrench free
 * before the bite lands. Armour still matters if the grab is not broken.
 */
export class Grapple {
  constructor() {
    this.active = null;
    this.cooldown = 0;
    this._hand = new THREE.Vector3();
    this._other = new THREE.Vector3();
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.active) this.active.time += dt;
  }

  tryStart(hit, playerPos, grab) {
    if (this.active || this.cooldown > 0 || !hit?.zombie) return null;
    const z = hit.zombie;
    if (z.state === 'dead') return null;
    const d = Math.hypot(z.x - playerPos.x, z.z - playerPos.z);
    if (d > 1.35) return null;
    const side = hit.side === 'left' ? 0 : 1;
    this.active = { zombie: z, hand: side, time: 0, biteIn: 2.15 };
    z.grappling = true;
    z.grappleHand = side;
    return this.active;
  }

  pullHands(player, presenting, grab) {
    if (!this.active) return;
    const z = this.active.zombie;
    const i = this.active.hand;
    player.handWorldPosition(i, presenting, this._hand);
    const targetX = z.x;
    const targetZ = z.z;
    const held = grab.held[i];
    if (held && !held.userData.embedded) {
      held.position.x += (targetX - held.position.x) * 0.18;
      held.position.z += (targetZ - held.position.z) * 0.18;
    }
  }

  tryShove(grab, player, presenting) {
    if (!this.active) return null;
    const z = this.active.zombie;
    const grabbed = this.active.hand;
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
    if ((distOther < 1.15 && shove > 1.15) || yank > 2.1 || otherVel.length() > 1.8) {
      return this.release('shove');
    }
    return null;
  }

  biteDue() {
    return this.active && this.active.time >= this.active.biteIn;
  }

  release(reason = 'release') {
    if (!this.active) return null;
    const done = { ...this.active, reason, grapple: true };
    if (this.active.zombie) {
      this.active.zombie.grappling = false;
      this.active.zombie.grappleHand = -1;
    }
    this.active = null;
    this.cooldown = 0.8;
    return done;
  }
}
