import { ANIM, attackHitActive, clipDuration } from './ZombieAnimation.js';
import { appearanceByIndex } from './ZombieAppearances.js';

export const STATES = [
  'dormant', 'idle', 'wandering', 'investigating', 'pursuing',
  'attacking', 'searching', 'staggered', 'knockedDown', 'recovering', 'dead'
];

/**
 * State-based shambler AI. Sight and sound only — zombies do not automatically
 * know the player position. Crowd-test mode keeps the Phase 1 wander.
 */
export class ZombieAI {
  constructor(navigation) {
    this.enabled = true;
    this.hunt = false;
    this.navigation = navigation;
    this.sounds = [];
  }

  emitSound(x, z, radius, life = 0.45) {
    this.sounds.push({ x, z, radius, life });
  }

  decaySounds(dt) {
    for (const s of this.sounds) s.life -= dt;
    this.sounds = this.sounds.filter((s) => s.life > 0);
  }

  resetCrowd(zombie, index) {
    const cols = 10;
    const row = Math.floor(index / cols);
    const col = index % cols;
    zombie.x = (col - (cols - 1) / 2) * 1.55 + ((row % 2) * 0.35);
    zombie.z = -2.5 - row * 1.7;
    zombie.y = 0;
    zombie.yaw = Math.PI + ((index % 5) - 2) * 0.18;
    zombie.homeX = zombie.x;
    zombie.homeZ = zombie.z;
    zombie.wander = 0.35 + (index % 5) * 0.08;
    zombie.mode = index % 3 === 0 ? 'idle' : index % 3 === 1 ? 'slow' : 'fast';
    zombie.state = index % 11 === 0 ? 'dormant' : zombie.mode === 'idle' ? 'idle' : 'wandering';
    zombie.lastKnownX = zombie.x;
    zombie.lastKnownZ = zombie.z;
    zombie.lostSight = 0;
    zombie.attackSide = index % 2 === 0 ? 'left' : 'right';
    zombie.attackHit = false;
    zombie.stateTime = Math.random() * 2;
    zombie.health = 3;
  }

  updateCrowd(zombie, dt, time) {
    if (zombie.previewAnim) return;
    if (zombie.mode === 'idle') {
      zombie.desiredAnim = ANIM.idle;
      zombie.yaw += Math.sin(time * 0.3 + zombie.phase) * dt * 0.15;
      return;
    }
    const fast = zombie.mode === 'fast';
    zombie.desiredAnim = fast ? ANIM.fastShamble : ANIM.slowShamble;
    const speed = (fast ? 0.85 : 0.48) * zombie.appearanceTiming;
    zombie.yaw += Math.sin(time * zombie.wander + zombie.phase) * dt * 0.7;
    zombie.x += Math.sin(zombie.yaw) * speed * dt;
    zombie.z += Math.cos(zombie.yaw) * speed * dt;
    const dx = zombie.x - zombie.homeX;
    const dz = zombie.z - zombie.homeZ;
    if (dx * dx + dz * dz > 6) {
      zombie.yaw = Math.atan2(zombie.homeX - zombie.x, zombie.homeZ - zombie.z);
    }
    if (zombie.z > 8) zombie.z = 8;
  }

  updateHunt(zombie, dt, time, sense) {
    if (zombie.previewAnim || zombie.state === 'dead') {
      zombie.desiredAnim = ANIM.death;
      return null;
    }
    zombie.stateTime += dt;
    const appearance = appearanceByIndex(zombie.appearance);

    if (zombie.grappling) {
      zombie.desiredAnim = zombie.attackSide === 'left' ? ANIM.leftSwipe : ANIM.rightSwipe;
      zombie.yaw = Math.atan2(sense.x - zombie.x, sense.z - zombie.z);
      return null;
    }
    if (zombie.state === 'staggered') {
      zombie.desiredAnim = ANIM.stagger;
      const hold = zombie.hitZone === 'head' ? 0.78 : zombie.hitZone === 'arms' ? 0.62 : 0.55;
      if (zombie.stateTime > hold) this.setState(zombie, 'pursuing');
      return null;
    }
    if (zombie.state === 'knockedDown') {
      zombie.desiredAnim = ANIM.knockdown;
      const hold = zombie.hitZone === 'legs' ? 1.35 : zombie.hitZone === 'head' ? 1.15 : 0.95;
      if (zombie.stateTime > hold) this.setState(zombie, 'recovering');
      return null;
    }
    if (zombie.state === 'recovering') {
      zombie.desiredAnim = ANIM.recovery;
      const hold = zombie.hitZone === 'legs' ? 1.55 : 1.25;
      if (zombie.stateTime > hold) this.setState(zombie, 'idle');
      return null;
    }
    if (zombie.state === 'dormant') {
      zombie.desiredAnim = ANIM.idle;
      if (this.heardSound(zombie) || this.canSee(zombie, sense)) this.setState(zombie, 'investigating');
      return null;
    }

    const seen = this.canSee(zombie, sense);
    if (seen) {
      zombie.lastKnownX = sense.x;
      zombie.lastKnownZ = sense.z;
      zombie.lostSight = 0;
    } else {
      zombie.lostSight += dt;
    }

    const dist = Math.hypot(sense.x - zombie.x, sense.z - zombie.z);
    if (zombie.state === 'attacking') {
      zombie.desiredAnim = zombie.attackSide === 'left' ? ANIM.leftSwipe : ANIM.rightSwipe;
      this.faceToward(zombie, sense.x, sense.z, dt, 7.5);
      const clip = zombie.desiredAnim;
      const u = zombie.animTime / Math.max(0.001, clipDuration(clip, appearance));
      if (u > 0.22 && u < 0.62 && dist > 0.85) {
        this.navigation.steerToward(zombie, sense.x, sense.z, 1.15 * zombie.appearanceTiming, dt);
      }
      let hit = null;
      if (!zombie.attackHit && attackHitActive(clip, zombie.animTime, appearance) && dist < 1.7) {
        zombie.attackHit = true;
        hit = { zombie, side: zombie.attackSide };
      }
      if (zombie.animTime >= clipDuration(clip, appearance)) {
        zombie.attackSide = zombie.attackSide === 'left' ? 'right' : 'left';
        this.setState(zombie, seen ? 'pursuing' : 'searching');
      }
      return hit;
    }

    if (seen && dist < 1.55) {
      this.setState(zombie, 'attacking');
      zombie.attackHit = false;
      zombie.animTime = 0;
      zombie.desiredAnim = zombie.attackSide === 'left' ? ANIM.leftSwipe : ANIM.rightSwipe;
      this.faceToward(zombie, sense.x, sense.z, dt, 10);
      return null;
    }

    if (seen) {
      this.setState(zombie, 'pursuing');
      zombie.desiredAnim = ANIM.fastShamble;
      this.faceToward(zombie, sense.x, sense.z, dt, 5.5);
      const lunge = dist < 3.2 ? 1.28 : 1;
      const tx = zombie.surroundX ?? sense.x;
      const tz = zombie.surroundZ ?? sense.z;
      const slotDist = Math.hypot(tx - zombie.x, tz - zombie.z);
      if (zombie.surroundX != null && slotDist > 0.45 && dist > 1.7) {
        this.navigation.steerToward(zombie, tx, tz, 0.95 * zombie.appearanceTiming, dt);
      } else {
        this.navigation.steerToward(zombie, sense.x, sense.z, 0.95 * lunge * zombie.appearanceTiming, dt);
      }
      return null;
    }

    const heard = this.heardSound(zombie);
    if (heard) {
      zombie.lastKnownX = heard.x;
      zombie.lastKnownZ = heard.z;
      this.setState(zombie, 'investigating');
    }

    if (zombie.state === 'pursuing' && zombie.lostSight > 0.4) this.setState(zombie, 'searching');

    if (zombie.state === 'investigating' || zombie.state === 'searching') {
      zombie.desiredAnim = ANIM.slowShamble;
      const left = this.navigation.steerToward(zombie, zombie.lastKnownX, zombie.lastKnownZ, 0.55 * zombie.appearanceTiming, dt);
      if (left < 0.6 && zombie.stateTime > 2.2) this.setState(zombie, 'wandering');
      return null;
    }

    if (zombie.state === 'idle' || zombie.stateTime > 3.5) {
      if (zombie.state === 'idle' && zombie.stateTime > 2.4) this.setState(zombie, 'wandering');
    }

    if (zombie.state === 'wandering') {
      zombie.desiredAnim = ANIM.slowShamble;
      const left = this.navigation.steerToward(zombie, zombie.homeX, zombie.homeZ, 0.42 * zombie.appearanceTiming, dt);
      if (left < 0.5) {
        zombie.homeX += Math.sin(time * 0.2 + zombie.phase) * 2.5;
        zombie.homeZ += Math.cos(time * 0.17 + zombie.phase) * 2.5;
        this.navigation.clamp(zombie);
      }
      return null;
    }

    zombie.desiredAnim = ANIM.idle;
    zombie.yaw += Math.sin(time * 0.4 + zombie.phase) * dt * 0.2;
    return null;
  }

  setState(zombie, state) {
    if (zombie.state === state) return;
    zombie.state = state;
    zombie.stateTime = 0;
  }

  faceToward(zombie, x, z, dt, rate) {
    const facing = Math.atan2(x - zombie.x, z - zombie.z);
    let diff = facing - zombie.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    zombie.yaw += diff * Math.min(1, rate * dt);
  }

  canSee(zombie, sense) {
    const dx = sense.x - zombie.x;
    const dz = sense.z - zombie.z;
    const dist = Math.hypot(dx, dz);
    const range = sense.crouching ? 8 : sense.sprinting ? 16 : 13;
    if (dist > range) return false;
    const facing = Math.atan2(dx, dz);
    let diff = facing - zombie.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.15) return false;
    if (this.navigation.lineBlocked(zombie.x, zombie.z, sense.x, sense.z)) return false;
    return true;
  }

  heardSound(zombie) {
    let best = null;
    let bestD = Infinity;
    for (const s of this.sounds) {
      const d = Math.hypot(s.x - zombie.x, s.z - zombie.z);
      if (d <= s.radius && d < bestD) {
        best = s;
        bestD = d;
      }
    }
    return best;
  }

  react(zombie, force = 1, extra = {}) {
    if (zombie.state === 'dead') return;
    zombie.health -= force;
    zombie.grappling = false;
    zombie.hitZone = extra.zone || 'body';
    zombie.hitLean = extra.zone === 'head' ? 0.18 : extra.zone === 'legs' ? 0.1 : 0.08;
    const dirX = extra.dirX || 0;
    const dirZ = extra.dirZ || 0;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.05) {
      const push = extra.push ? 0.32 : extra.zone === 'head' ? 0.26 : extra.zone === 'legs' ? 0.12 : 0.16;
      zombie.x += (dirX / len) * push;
      zombie.z += (dirZ / len) * push;
      zombie.yaw = Math.atan2(-dirX, -dirZ) + (extra.zone === 'head' ? 0.35 : extra.zone === 'arms' ? -0.2 : 0);
    }
    if (zombie.health <= 0) {
      this.setState(zombie, 'dead');
      zombie.desiredAnim = ANIM.death;
      zombie.animTime = 0;
      return;
    }
    if (force >= 2 || extra.zone === 'legs') {
      this.setState(zombie, 'knockedDown');
      zombie.desiredAnim = ANIM.knockdown;
    } else {
      this.setState(zombie, 'staggered');
      zombie.desiredAnim = ANIM.stagger;
    }
    zombie.animTime = 0;
  }
}
