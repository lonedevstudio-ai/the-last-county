/** Applies melee/firearm force and reports stagger vs knockdown. */
export class DamageSystem {
  apply(zombie, force, react) {
    react(zombie, force);
    return {
      zombie,
      force,
      knockdown: force >= 2,
      killed: zombie.health <= 0 || zombie.state === 'dead'
    };
  }

  impactForce(speed, mass, twoHanded) {
    const energy = speed * mass * (twoHanded ? 1.4 : 1);
    return energy > 4.6 ? 2 : 1;
  }
}
