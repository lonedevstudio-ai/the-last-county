import { ANIM } from './ZombieAnimation.js';

/**
 * Phase 1 crowd behaviour: idle and shambling with randomised timing.
 * Full sight/sound/state AI is Phase 3 and will extend this module.
 */
export class ZombieAI {
  constructor() {
    this.enabled = true;
    this.phase = 1;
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
  }

  update(zombie, dt, time) {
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
}
