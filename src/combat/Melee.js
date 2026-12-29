import * as THREE from 'three';

/** Velocity melee with mass, two-hand grip, blocking, shove and stamina. */
export class Melee {
  constructor() {
    this.cooldown = 0;
    this.weapons = {
      plank: { damage: 1, reach: 1.35, wear: 0.08, twoHand: true, mass: 1.6, block: 0.45, blunt: true },
      brick: { damage: 1, reach: 0.9, wear: 0.12, twoHand: false, mass: 2.4, block: 0.2, blunt: true },
      bottle: { damage: 1, reach: 0.85, wear: 0.2, twoHand: false, mass: 0.6, block: 0.1, blunt: true },
      crate: { damage: 2, reach: 1.1, wear: 0.1, twoHand: true, mass: 4.2, block: 0.35, blunt: true },
      timber: { damage: 2, reach: 1.4, wear: 0.07, twoHand: true, mass: 3.4, block: 0.4, blunt: true },
      bat: { damage: 2, reach: 1.45, wear: 0.05, twoHand: true, mass: 1.1, block: 0.55, blunt: true },
      hammer: { damage: 2, reach: 1.15, wear: 0.06, twoHand: false, mass: 0.9, block: 0.3, blunt: true },
      pipe: { damage: 2, reach: 1.3, wear: 0.05, twoHand: true, mass: 1.4, block: 0.5, blunt: true },
      crowbar: { damage: 2, reach: 1.2, wear: 0.04, twoHand: false, mass: 1.3, block: 0.4, blunt: true, stab: true },
      shovel: { damage: 2, reach: 1.5, wear: 0.06, twoHand: true, mass: 1.8, block: 0.5, blunt: true },
      axe: { damage: 2, reach: 1.25, wear: 0.05, twoHand: true, mass: 1.6, block: 0.45, blunt: true, stab: true },
      pan: { damage: 1, reach: 0.95, wear: 0.07, twoHand: false, mass: 1.0, block: 0.5, blunt: true },
      saw: { damage: 1, reach: 1.05, wear: 0.1, twoHand: false, mass: 0.7, block: 0.15, blunt: true },
      knife: { damage: 2, reach: 0.72, wear: 0.04, twoHand: false, mass: 0.28, block: 0.12, blunt: false, stab: true },
      screwdriver: { damage: 1, reach: 0.7, wear: 0.08, twoHand: false, mass: 0.3, block: 0.08, blunt: false, stab: true },
      drill: { damage: 1, reach: 0.85, wear: 0.11, twoHand: false, mass: 1.2, block: 0.22, blunt: true },
      torch: { damage: 1, reach: 0.8, wear: 0.14, twoHand: false, mass: 0.35, block: 0.12, blunt: true },
      chair: { damage: 2, reach: 1.2, wear: 0.16, twoHand: true, mass: 3.2, block: 0.4, blunt: true },
      rifle: { damage: 1, reach: 1.15, wear: 0.03, twoHand: true, mass: 3.1, block: 0.35, blunt: true }
    };
    this._tip = new THREE.Vector3();
    this._axis = new THREE.Vector3();
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  profile(item) {
    return this.weapons[item?.type] || { damage: 1, reach: 0.8, wear: 0.15, twoHand: false, mass: item?.mass || 1, block: 0.15, blunt: true };
  }

  wearStage(item) {
    const d = item?.durability ?? 1;
    if (item?.broken || d <= 0) return 'broken';
    if (d < 0.28) return 'critical';
    if (d < 0.62) return 'worn';
    return 'sound';
  }

  applyWear(item, mesh, amount) {
    if (!item) return this.wearStage(item);
    item.durability = Math.max(0, (item.durability ?? 1) - amount);
    const stage = this.wearStage(item);
    if (mesh?.material?.color) {
      if (stage === 'broken') mesh.material.color.set(0x2a241e);
      else if (stage === 'critical') mesh.material.color.set(0x4a3828);
      else if (stage === 'worn') mesh.material.color.set(0x5a4a38);
    }
    if (item.durability <= 0) {
      item.broken = true;
      item.durability = 0;
    }
    return stage;
  }

  isBlocking(heldMesh, eyeY, playerPos) {
    if (!heldMesh) return false;
    const item = heldMesh.userData.item;
    const weapon = this.profile(item);
    const y = heldMesh.position.y;
    if (y < eyeY - 0.55 || y > eyeY + 0.18) return false;
    if (!playerPos) return y > eyeY - 0.28;
    const dx = heldMesh.position.x - playerPos.x;
    const dz = heldMesh.position.z - playerPos.z;
    const reach = 0.58 + weapon.block * 0.35;
    if (Math.hypot(dx, dz) >= reach) return false;
    if (item?.broken) return weapon.block > 0.35 && Math.hypot(dx, dz) < 0.5;
    return true;
  }

  emptyHandBlock(handPos, eyeY, playerPos) {
    if (!handPos || !playerPos) return false;
    if (handPos.y < eyeY - 0.35) return false;
    return Math.hypot(handPos.x - playerPos.x, handPos.z - playerPos.z) < 0.55;
  }

  swingCost(weapon, speed, twoHanded) {
    return (0.035 + weapon.mass * 0.028) * Math.min(1.8, speed / 2.4) * (twoHanded ? 1.28 : 1);
  }

  tryPush(handPos, handVel, zombies, react, heldMesh = null) {
    const speed = handVel.length();
    const minSpeed = heldMesh ? 1.35 : 1.7;
    if (this.cooldown > 0 || speed < minSpeed) return null;
    const weapon = heldMesh ? this.profile(heldMesh.userData.item) : null;
    const reach = heldMesh ? Math.min(1.25, 0.72 + (weapon?.reach || 0.8) * 0.28) : 0.9;
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.x - handPos.x, z.z - handPos.z);
      if (d < reach && Math.abs((z.y || 0) + 1.15 - handPos.y) < 0.9) {
        const force = speed > 2.6 || (weapon && weapon.mass > 1.5) ? 2 : 1;
        react(z, force, { zone: 'body', dirX: handVel.x, dirZ: handVel.z, push: true });
        this.cooldown = 0.38;
        if (heldMesh?.userData.item) this.applyWear(heldMesh.userData.item, heldMesh, 0.02);
        return { push: true, held: !!heldMesh, zombie: z, force };
      }
    }
    return null;
  }

  tryHit(heldMesh, handVel, zombies, react, twoHanded = false, stamina = 1) {
    if (!heldMesh || this.cooldown > 0) return null;
    if (heldMesh.userData.item?.broken || heldMesh.userData.embedded) return null;
    const item = heldMesh.userData.item;
    const weapon = this.profile(item);
    const speed = handVel.length();
    const minSpeed = stamina < 0.12 ? 2.1 : 1.35;
    if (speed < minSpeed) return null;
    const staminaScale = 0.35 + 0.65 * Math.max(0, Math.min(1, stamina));
    const wearScale = 0.45 + 0.55 * Math.max(0, item?.durability ?? 1);
    const energy = speed * weapon.mass * (twoHanded ? 1.45 : 1) * staminaScale * wearScale * (heldMesh.userData.combatScale || 1);
    this.tipPosition(heldMesh, weapon, this._tip);
    let best = null;
    let bestD = weapon.reach + (twoHanded ? 0.18 : 0);
    let hitY = this._tip.y;
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.x - this._tip.x, z.z - this._tip.z);
      const dy = Math.abs(this._tip.y - ((z.y || 0) + 1.15));
      if (d < bestD && dy < 1.2) {
        best = z;
        bestD = d;
        hitY = this._tip.y;
      }
    }
    if (!best) return null;
    const localY = hitY - (best.y || 0);
    const zone = localY > 1.42 ? 'head' : localY < 0.55 ? 'legs' : localY > 1.05 && Math.abs(this._tip.x - best.x) > 0.18 ? 'arms' : 'body';
    let force = energy > 4.6 || weapon.damage > 1 || twoHanded ? 2 : 1;
    if (zone === 'head' && energy > 3.4) force = Math.max(force, 2);
    if (zone === 'head' && (weapon.stab || energy > 6.2)) force = 3;
    if (stamina < 0.15) force = Math.min(force, 1);
    react(best, force, { zone, dirX: handVel.x, dirZ: handVel.z, twoHanded });
    this.cooldown = twoHanded ? 0.4 : 0.3;
    let stage = this.wearStage(item);
    let shattered = false;
    if (item) {
      const wear = weapon.wear * (twoHanded ? 0.75 : 1) * Math.min(1.6, energy / 4);
      stage = this.applyWear(item, heldMesh, item.type === 'bottle' ? 1 : wear);
      shattered = item.type === 'bottle' && item.broken;
    }
    return {
      zombie: best,
      force,
      speed,
      energy,
      twoHanded,
      zone,
      wearStage: stage,
      broken: !!item?.broken,
      shattered,
      staminaCost: this.swingCost(weapon, speed, twoHanded)
    };
  }

  tipPosition(mesh, weapon, out) {
    this._axis.set(0, 0, -1).applyQuaternion(mesh.quaternion);
    return out.copy(mesh.position).addScaledVector(this._axis, Math.min(0.42, weapon.reach * 0.28));
  }
}
