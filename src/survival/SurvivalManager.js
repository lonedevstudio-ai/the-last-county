/** Hunger, thirst, stamina and fatigue. Rates are deliberately slow. */
export class SurvivalManager {
  constructor() {
    this.health = 1;
    this.hunger = 0.82;
    this.thirst = 0.78;
    this.stamina = 1;
    this.fatigue = 0.12;
    this.phase = 6;
  }

  update(dt, moving, sprinting, crouching, scale = 1) {
    this.hunger = Math.max(0, this.hunger - dt * 0.0016 * scale);
    this.thirst = Math.max(0, this.thirst - dt * 0.0022 * scale);
    this.fatigue = Math.min(1, this.fatigue + dt * (sprinting ? 0.004 : moving ? 0.0015 : 0.0006));
    if (this.hunger < 0.2 || this.thirst < 0.2) this.health = Math.max(0.15, this.health - dt * 0.004);
    if (crouching) this.fatigue = Math.max(0, this.fatigue - dt * 0.001);
  }

  eat(amount = 0.22) {
    this.hunger = Math.min(1, this.hunger + amount);
  }

  drink(amount = 0.28) {
    this.thirst = Math.min(1, this.thirst + amount);
  }

  sleep() {
    this.fatigue = Math.max(0, this.fatigue - 0.55);
    this.hunger = Math.max(0, this.hunger - 0.06);
    this.thirst = Math.max(0, this.thirst - 0.05);
  }

  snapshot() {
    return {
      health: this.health,
      hunger: this.hunger,
      thirst: this.thirst,
      stamina: this.stamina,
      fatigue: this.fatigue
    };
  }
}
