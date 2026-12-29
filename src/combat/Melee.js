/** Velocity melee with mass, two-hand grip, blocking and empty-hand push. */
export class Melee {
  constructor() {
    this.cooldown = 0;
    this.weapons = {
      plank: { damage: 1, reach: 1.35, wear: 0.08, twoHand: true, mass: 1.6, block: 0.45 },
      brick: { damage: 1, reach: 0.9, wear: 0.12, twoHand: false, mass: 2.4, block: 0.2 },
      bottle: { damage: 1, reach: 0.85, wear: 0.2, twoHand: false, mass: 0.6, block: 0.1 },
      crate: { damage: 2, reach: 1.1, wear: 0.1, twoHand: true, mass: 4.2, block: 0.35 },
      timber: { damage: 2, reach: 1.4, wear: 0.07, twoHand: true, mass: 3.4, block: 0.4 },
      bat: { damage: 2, reach: 1.45, wear: 0.05, twoHand: true, mass: 1.1, block: 0.55 },
      hammer: { damage: 2, reach: 1.15, wear: 0.06, twoHand: false, mass: 0.9, block: 0.3 },
      pipe: { damage: 2, reach: 1.3, wear: 0.05, twoHand: true, mass: 1.4, block: 0.5 },
      crowbar: { damage: 2, reach: 1.2, wear: 0.04, twoHand: false, mass: 1.3, block: 0.4 },
      shovel: { damage: 2, reach: 1.5, wear: 0.06, twoHand: true, mass: 1.8, block: 0.5 },
      axe: { damage: 2, reach: 1.25, wear: 0.05, twoHand: true, mass: 1.6, block: 0.45 },
      pan: { damage: 1, reach: 0.95, wear: 0.07, twoHand: false, mass: 1.0, block: 0.5 },
      saw: { damage: 1, reach: 1.05, wear: 0.1, twoHand: false, mass: 0.7, block: 0.15 }
    };
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  profile(item) {
    return this.weapons[item?.type] || { damage: 1, reach: 0.8, wear: 0.15, twoHand: false, mass: item?.mass || 1, block: 0.15 };
  }

  isBlocking(heldMesh, eyeY, playerPos) {
    if (!heldMesh) return false;
    const y = heldMesh.position.y;
    if (y < eyeY - 0.55 || y > eyeY + 0.15) return false;
    if (!playerPos) return y > eyeY - 0.28;
    const dx = heldMesh.position.x - playerPos.x;
    const dz = heldMesh.position.z - playerPos.z;
    return Math.hypot(dx, dz) < 0.72;
  }

  emptyHandBlock(handPos, eyeY, playerPos) {
    if (!handPos || !playerPos) return false;
    if (handPos.y < eyeY - 0.35) return false;
    return Math.hypot(handPos.x - playerPos.x, handPos.z - playerPos.z) < 0.55;
  }

  tryPush(handPos, handVel, zombies, react) {
    if (this.cooldown > 0 || handVel.length() < 1.7) return null;
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.x - handPos.x, z.z - handPos.z);
      if (d < 0.9 && Math.abs((z.y || 0) + 1.15 - handPos.y) < 0.85) {
        react(z, handVel.length() > 2.8 ? 2 : 1);
        this.cooldown = 0.38;
        return { push: true, zombie: z, force: handVel.length() > 2.8 ? 2 : 1 };
      }
    }
    return null;
  }

  tryHit(heldMesh, handVel, zombies, react, twoHanded = false) {
    if (!heldMesh || this.cooldown > 0) return null;
    if (heldMesh.userData.item?.broken) return null;
    const item = heldMesh.userData.item;
    const weapon = this.profile(item);
    const speed = handVel.length();
    if (speed < 1.35) return null;
    const energy = speed * weapon.mass * (twoHanded ? 1.4 : 1);
    let best = null;
    let bestD = weapon.reach + (twoHanded ? 0.18 : 0);
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.x - heldMesh.position.x, z.z - heldMesh.position.z);
      const dy = Math.abs(heldMesh.position.y - ((z.y || 0) + 1.15));
      if (d < bestD && dy < 1.15) {
        best = z;
        bestD = d;
      }
    }
    if (!best) return null;
    const force = (energy > 4.6 || weapon.damage > 1 || twoHanded ? 2 : 1) * (heldMesh.userData.combatScale || 1);
    react(best, force);
    this.cooldown = twoHanded ? 0.4 : 0.3;
    if (item) {
      item.durability = (item.durability ?? 1) - weapon.wear * (twoHanded ? 0.75 : 1) * Math.min(1.6, energy / 4);
      if (item.durability <= 0) {
        item.broken = true;
        item.durability = 0;
        heldMesh.material.color.set(0x3a332c);
      }
    }
    return { zombie: best, force, speed, energy, twoHanded };
  }
}
