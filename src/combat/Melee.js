/** Velocity-based melee using held everyday weapons. */
export class Melee {
  constructor() {
    this.cooldown = 0;
    this.weapons = {
      plank: { damage: 1, reach: 1.35, wear: 0.08 },
      brick: { damage: 1, reach: 0.9, wear: 0.12 },
      bottle: { damage: 1, reach: 0.85, wear: 0.2 },
      crate: { damage: 2, reach: 1.1, wear: 0.1 },
      bat: { damage: 2, reach: 1.45, wear: 0.05 },
      hammer: { damage: 2, reach: 1.15, wear: 0.06 },
      pipe: { damage: 2, reach: 1.3, wear: 0.05 }
    };
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  tryHit(heldMesh, handVel, zombies, react) {
    if (!heldMesh || this.cooldown > 0) return null;
    const item = heldMesh.userData.item;
    const weapon = this.weapons[item?.type] || { damage: 1, reach: 0.8, wear: 0.15 };
    const speed = handVel.length();
    if (speed < 1.6) return null;
    let best = null;
    let bestD = weapon.reach;
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.x - heldMesh.position.x, z.z - heldMesh.position.z);
      if (d < bestD) {
        best = z;
        bestD = d;
      }
    }
    if (!best) return null;
    const force = speed > 3.4 || weapon.damage > 1 ? 2 : 1;
    react(best, force);
    this.cooldown = 0.35;
    if (item) {
      item.durability = (item.durability ?? 1) - weapon.wear;
      if (item.durability <= 0) item.broken = true;
    }
    return { zombie: best, force, speed };
  }
}
