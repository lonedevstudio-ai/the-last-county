/** Opposite-hand bandage and fictional treatment interactions. */
export class MedicalInteractions {
  constructor(injuries, infection) {
    this.injuries = injuries;
    this.infection = infection;
  }

  treatArm(side) {
    return this.injuries.bandage(side);
  }

  treatInfection() {
    this.infection.treat(0.4);
    return this.infection.stage;
  }

  applyHeld(grab, player, presenting, handPos) {
    const held = grab.held.find((mesh) => {
      const type = mesh?.userData.item?.type;
      return type === 'bandage' || type === 'cloth' || type === 'splint' || type === 'antiseptic' || type === 'antiviral';
    });
    if (!held) return null;
    const item = held.userData.item;
    player.handWorldPosition(0, presenting, handPos.left);
    player.handWorldPosition(1, presenting, handPos.right);
    const leftNear = handPos.left.distanceTo(held.position) < 0.28 || held === grab.held[1] && handPos.left.distanceTo(handPos.right) < 0.32;
    const rightNear = handPos.right.distanceTo(held.position) < 0.28 || held === grab.held[0] && handPos.right.distanceTo(handPos.left) < 0.32;
    let side = null;
    if (this.injuries.left.severity > 0 && (held === grab.held[1] || leftNear)) side = 'left';
    if (this.injuries.right.severity > 0 && (held === grab.held[0] || rightNear)) side = side || 'right';
    if (!side) {
      if (this.injuries.left.severity >= this.injuries.right.severity && this.injuries.left.severity > 0) side = 'left';
      else if (this.injuries.right.severity > 0) side = 'right';
    }
    if (item.type === 'antiviral') {
      this.infection.treat(0.85);
      item.stored = true;
      item.slot = 'consumed';
      item.mesh.visible = false;
      return { infection: this.infection.stage };
    }
    if (item.type === 'antiseptic') {
      this.infection.treat(0.28);
      item.stored = true;
      item.slot = 'consumed';
      item.mesh.visible = false;
      return { infection: this.infection.stage };
    }
    if (!side) return null;
    this.injuries.bandage(side);
    if (item.type === 'splint') this.injuries.arm(side).fracture = false;
    item.stored = true;
    item.slot = 'consumed';
    item.mesh.visible = false;
    held.userData.heldBy = -1;
    return { bandaged: side };
  }
}
