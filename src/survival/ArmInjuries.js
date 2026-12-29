/** Left and right arm injuries only, per spec section 17. */
export class ArmInjuries {
  constructor() {
    this.left = freshArm();
    this.right = freshArm();
  }

  arm(side) {
    return side === 'left' ? this.left : this.right;
  }

  wound(side, type = 'cut', severity = 0.25) {
    const arm = this.arm(side);
    arm.severity = Math.min(1, arm.severity + severity);
    arm.bleeding = Math.min(1, arm.bleeding + severity * 0.6);
    if (type === 'bite') arm.bite = true;
    if (type === 'bruise') arm.bruise = Math.min(1, arm.bruise + severity);
    if (type === 'fracture') arm.fracture = true;
  }

  bandage(side) {
    const arm = this.arm(side);
    if (arm.bleeding <= 0 && arm.severity <= 0) return false;
    arm.bleeding = Math.max(0, arm.bleeding - 0.45);
    arm.bandaged = true;
    return true;
  }

  update(dt) {
    for (const arm of [this.left, this.right]) {
      if (arm.bleeding > 0 && !arm.bandaged) arm.severity = Math.min(1, arm.severity + arm.bleeding * dt * 0.02);
      if (arm.bandaged) {
        arm.bleeding = Math.max(0, arm.bleeding - dt * 0.03);
        arm.severity = Math.max(0, arm.severity - dt * 0.01);
        if (arm.severity <= 0.02) arm.bandaged = false;
      }
    }
  }

  gripScale(side) {
    return Math.max(0.35, 1 - this.arm(side).severity * 0.6);
  }

  combatScale(side) {
    const arm = this.arm(side);
    return Math.max(0.4, 1 - arm.severity * 0.5 - (arm.fracture ? 0.2 : 0));
  }
}

function freshArm() {
  return { severity: 0, bleeding: 0, bruise: 0, fracture: false, bite: false, bandaged: false };
}
