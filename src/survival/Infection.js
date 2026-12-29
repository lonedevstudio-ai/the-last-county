/** Fictional infection progression. Default mode is treatable. */
export class Infection {
  constructor() {
    this.mode = 'treatable';
    this.level = 0;
    this.stage = 'none';
  }

  expose(amount = 0.2) {
    if (this.mode === 'disabled') return;
    this.level = Math.min(1, this.level + amount);
    this.refresh();
  }

  treat(amount = 0.45) {
    if (amount < 0.5 && this.level > 0.6) amount *= 0.65;
    if (this.mode === 'disabled') return;
    this.level = Math.max(0, this.level - amount);
    this.refresh();
  }

  update(dt) {
    if (this.mode === 'disabled' || this.level <= 0) return;
    this.level = Math.min(1, this.level + dt * 0.0015);
    this.refresh();
  }

  refresh() {
    if (this.level <= 0) this.stage = 'none';
    else if (this.level < 0.3) this.stage = 'localised';
    else if (this.level < 0.6) this.stage = 'fever';
    else if (this.level < 0.85) this.stage = 'severe weakness';
    else this.stage = 'critical';
  }
}
