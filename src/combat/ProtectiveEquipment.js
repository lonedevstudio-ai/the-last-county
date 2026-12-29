/** Arm protection reduces injury chance from shambler hits. */
export class ProtectiveEquipment {
  constructor() {
    this.left = 0;
    this.right = 0;
  }

  wear(side, amount = 0.35) {
    if (side === 'left') this.left = Math.min(1, this.left + amount);
    else this.right = Math.min(1, this.right + amount);
  }

  mitigate(side, severity) {
    const armor = side === 'left' ? this.left : this.right;
    return severity * (1 - armor * 0.55);
  }
}
