/** Hit-zone damage, knockback and stagger vs knockdown. */
export class DamageSystem {
  apply(zombie, force, react, extra = {}) {
    const zone = extra.zone || 'body';
    const scaled = zone === 'head' ? force + (extra.lethalHead ? 2 : 1) : zone === 'arms' ? Math.max(1, force - 0) : force;
    react(zombie, scaled, extra);
    return {
      zombie,
      force: scaled,
      zone,
      knockdown: scaled >= 2,
      killed: zombie.health <= 0 || zombie.state === 'dead'
    };
  }

  impactForce(speed, mass, twoHanded) {
    const energy = speed * mass * (twoHanded ? 1.45 : 1);
    return energy > 4.6 ? 2 : 1;
  }

  zoneFromHeight(zombie, hitY) {
    const local = hitY - (zombie.y || 0);
    if (local > 1.42) return 'head';
    if (local < 0.55) return 'legs';
    return 'body';
  }
}
