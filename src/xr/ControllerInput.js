/** Quest Touch Plus + desktop/mobile preview input, normalised to one state object. */
export class ControllerInput {
  constructor() {
    this.left = emptyHand('left');
    this.right = emptyHand('right');
    this.keys = new Set();
    this.mouse = { dx: 0, dy: 0, down: false, locked: false };
    this.mobileMove = { x: 0, y: 0 };
    this.mobileLook = { x: 0, y: 0 };
    this.desktopGrab = false;
    this.bindDesktop();
  }

  bindDesktop() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyE') this.desktopGrab = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyE') this.desktopGrab = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.mouse.locked) return;
      this.mouse.dx += e.movementX;
      this.mouse.dy += e.movementY;
    });
    window.addEventListener('mousedown', () => {
      this.mouse.down = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
  }

  consumeMouse() {
    const dx = this.mouse.dx;
    const dy = this.mouse.dy;
    this.mouse.dx = 0;
    this.mouse.dy = 0;
    return { dx, dy };
  }

  sampleXR(session) {
    this.left = emptyHand('left');
    this.right = emptyHand('right');
    if (!session) return;
    for (const source of session.inputSources) {
      if (!source.gamepad) continue;
      const hand = source.handedness === 'left' ? this.left : this.right;
      const gp = source.gamepad;
      const axes = gp.axes || [];
      const axis = (i) => {
        const v = axes[i];
        return typeof v === 'number' && Number.isFinite(v) ? v : 0;
      };
      hand.stickX = axes.length >= 4 ? axis(2) : axis(0);
      hand.stickY = axes.length >= 4 ? axis(3) : axis(1);
      hand.trigger = buttonValue(gp, 0);
      hand.grip = buttonValue(gp, 1);
      hand.stickPress = buttonPressed(gp, 3);
      hand.thumbTouch = buttonTouched(gp, 3) || Math.hypot(hand.stickX, hand.stickY) > 0.12;
      hand.primary = buttonPressed(gp, 4);
      hand.secondary = buttonPressed(gp, 5);
      hand.connected = true;
    }
  }

  sampleDesktop() {
    const k = this.keys;
    this.left.stickX = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + this.mobileMove.x;
    this.left.stickY = (k.has('KeyS') ? 1 : 0) - (k.has('KeyW') ? 1 : 0) + this.mobileMove.y;
    this.left.stickPress = k.has('ShiftLeft') || k.has('ShiftRight');
    this.right.stickPress = k.has('KeyC');
    this.right.primary = k.has('KeyY');
    this.left.trigger = this.mouse.down ? 1 : 0;
    this.right.trigger = this.mouse.down ? 1 : 0;
    this.left.grip = this.desktopGrab ? 1 : 0;
    this.right.grip = this.desktopGrab ? 1 : 0;
    this.left.thumbTouch = Math.hypot(this.left.stickX, this.left.stickY) > 0.1;
    this.right.thumbTouch = false;
    this.left.connected = true;
    this.right.connected = true;
  }
}

function emptyHand(side) {
  return {
    side,
    stickX: 0,
    stickY: 0,
    trigger: 0,
    grip: 0,
    stickPress: false,
    thumbTouch: false,
    primary: false,
    secondary: false,
    connected: false
  };
}

function buttonValue(gp, i) {
  const b = gp.buttons[i];
  if (!b) return 0;
  return typeof b === 'object' ? b.value : b;
}

function buttonPressed(gp, i) {
  const b = gp.buttons[i];
  if (!b) return false;
  return typeof b === 'object' ? b.pressed : b > 0.5;
}

function buttonTouched(gp, i) {
  const b = gp.buttons[i];
  if (!b) return false;
  return typeof b === 'object' ? !!b.touched : b > 0.1;
}
