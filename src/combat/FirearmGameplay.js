/** Fictional firearm handling: scarce, magazine-based, no real-world instruction. */
export class FirearmGameplay {
  constructor() {
    this.ammo = 0;
    this.magazine = 0;
    this.cooldown = 0;
  }

  giveStarter(rounds = 6) {
    this.ammo = rounds;
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  fire(origin, zombies, react) {
    if (this.cooldown > 0 || this.ammo <= 0) return null;
    this.ammo -= 1;
    this.cooldown = 0.45;
    let best = null;
    let bestD = 18;
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      const d = Math.hypot(z.x - origin.x, z.z - origin.z);
      if (d < bestD) {
        best = z;
        bestD = d;
      }
    }
    if (!best) return { hit: false, ammo: this.ammo };
    react(best, bestD < 8 ? 2 : 1);
    return { hit: true, ammo: this.ammo, zombie: best };
  }
}
