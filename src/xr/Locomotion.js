import { PLAYER, STAMINA, COURTYARD } from '../config.js';

/** Smooth locomotion, snap/smooth turn, toggle sprint and crouch (spec s14). */
export class Locomotion {
  constructor() {
    this.yaw = 0;
    this.sprinting = false;
    this.crouching = false;
    this.stamina = STAMINA.max;
    this.snapArmed = true;
    this.moveSpeed = PLAYER.walkSpeed;
    this.sprintSpeed = PLAYER.sprintSpeed;
    this.crouchSpeed = PLAYER.crouchSpeed;
    this.snapTurnDeg = PLAYER.snapTurnDeg;
    this.turnSensitivity = 1;
    this.height = PLAYER.defaultHeight;
    this.prevLeftClick = false;
    this.prevRightClick = false;
    this.carryMass = 0;
    this.world = null;
    this.building = null;
    this.comfort = false;
    this.seated = false;
  }

  toggleSprint() {
    if (this.sprinting) {
      this.sprinting = false;
      return;
    }
    if (this.stamina < STAMINA.minToSprint) return;
    this.sprinting = true;
    this.crouching = false;
  }

  toggleCrouch() {
    this.crouching = !this.crouching;
    if (this.crouching) this.sprinting = false;
  }

  update(dt, input, rig) {
    if (input.left.stickPress && !this.prevLeftClick) this.toggleSprint();
    if (input.right.stickPress && !this.prevRightClick) this.toggleCrouch();
    this.prevLeftClick = input.left.stickPress;
    this.prevRightClick = input.right.stickPress;

    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - STAMINA.sprintDrain * dt);
      if (this.stamina <= 0) this.sprinting = false;
    } else {
      const recover = STAMINA.recover * (1 + (this.skillBonus || 0));
    this.stamina = Math.min(STAMINA.max, this.stamina + recover * dt);
    }

    const turnX = Math.abs(input.right.stickX) < 0.15 ? 0 : input.right.stickX;
    if (this.snapTurnDeg > 0) {
      if (Math.abs(turnX) < 0.35) this.snapArmed = true;
      else if (this.snapArmed && Math.abs(turnX) > 0.7) {
        this.yaw -= Math.sign(turnX) * THREE_DEG(this.snapTurnDeg);
        this.snapArmed = false;
      }
    } else {
      this.yaw -= turnX * this.turnSensitivity * 1.7 * dt;
    }

    let speed = this.moveSpeed;
    if (this.sprinting) speed = this.sprintSpeed;
    if (this.crouching) speed = this.crouchSpeed;
    speed *= Math.max(0.55, 1 - this.carryMass * 0.025);

    const lx = Math.abs(input.left.stickX) < 0.15 ? 0 : input.left.stickX;
    const ly = Math.abs(input.left.stickY) < 0.15 ? 0 : input.left.stickY;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const dx = (lx * cos + ly * sin) * speed * dt;
    const dz = (-lx * sin + ly * cos) * speed * dt;
    rig.position.x += dx;
    rig.position.z += dz;

    if (this.world && this.world.mode !== 'courtyard') {
      const resolved = this.world.resolvePlayer(rig.position.x, rig.position.z);
      rig.position.x = resolved.x;
      rig.position.z = resolved.z;
    } else {
      const limit = COURTYARD.size * 0.5 - 1.2;
      rig.position.x = Math.max(-limit, Math.min(limit, rig.position.x));
      rig.position.z = Math.max(-limit, Math.min(limit, rig.position.z));
    }
    if (this.building?.resolveCollision) {
      const built = this.building.resolveCollision(rig.position.x, rig.position.z);
      rig.position.x = built.x;
      rig.position.z = built.z;
    }

    const eye = this.crouching ? PLAYER.crouchHeight : (this.seated ? Math.max(1.05, this.height - 0.45) : this.height);
    rig.userData.eyeHeight = eye;
    return { speed, eye, moving: Math.hypot(lx, ly) > 0.08 };
  }
}

function THREE_DEG(d) {
  return (d * Math.PI) / 180;
}
