import * as THREE from 'three';
import { BUILD_VERSION } from '../version.js';

/** World-space pause/settings panel for VR, selected with the trigger. */
export class VrMenu {
  constructor() {
    this.group = new THREE.Group();
    this.group.visible = false;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 768;
    this.canvas.height = 640;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.6),
      new THREE.MeshBasicMaterial({ map: this.texture, side: THREE.DoubleSide })
    );
    this.group.add(this.mesh);
    this.mode = 'pause';
    this.hover = 0;
    this.items = [];
  }

  attach(camera) {
    camera.add(this.group);
    this.group.position.set(0, -0.05, -1.15);
  }

  setVisible(on, mode = 'pause') {
    this.group.visible = on;
    this.mode = mode;
    if (on) this.draw();
  }

  draw() {
    const ctx = this.canvas.getContext('2d');
    ctx.fillStyle = '#141610';
    ctx.fillRect(0, 0, 768, 640);
    ctx.fillStyle = '#c4b48a';
    ctx.font = '36px serif';
    ctx.fillText(this.mode === 'settings' ? 'SETTINGS' : this.mode === 'calibrate' ? 'CALIBRATE' : 'PAUSED', 36, 56);
    ctx.font = '20px sans-serif';
    ctx.fillText(`Build ${BUILD_VERSION}`, 36, 612);
    ctx.font = '36px serif';
    this.items = this.mode === 'settings'
      ? ['Resume', 'Snap turn', 'Smooth turn', 'Vignette', 'Seated', 'Standing', 'Calibrate hands']
      : this.mode === 'calibrate'
        ? ['Nudge left', 'Nudge right', 'Save calibration', 'Back']
        : ['Resume', 'Save', 'Load', 'Settings'];
    ctx.font = '26px sans-serif';
    this.items.forEach((label, i) => {
      ctx.fillStyle = i === this.hover ? '#8a3b2a' : '#24271f';
      ctx.fillRect(36, 84 + i * 52, 460, 44);
      ctx.fillStyle = '#e6e1d4';
      ctx.fillText(label, 52, 114 + i * 52);
    });
    this.texture.needsUpdate = true;
  }

  point(stickY, trigger, game) {
    if (!this.group.visible) return false;
    if (stickY > 0.6) this.hover = Math.min(this.items.length - 1, this.hover + 1);
    if (stickY < -0.6) this.hover = Math.max(0, this.hover - 1);
    this.draw();
    if (trigger < 0.8) return true;
    const choice = this.items[this.hover];
    if (choice === 'Resume') {
      game.pause.setOpen(false);
      this.setVisible(false);
    } else if (choice === 'Save') game.saveGame();
    else if (choice === 'Load') game.continueGame();
    else if (choice === 'Settings') this.setVisible(true, 'settings');
    else if (choice === 'Quality low') {
      game.quality.set('resolution', 0.75);
      game.quality.set('zombieCap', 24);
      game.quality.apply(game);
    } else if (choice === 'Quality high') {
      game.quality.set('resolution', 1);
      game.quality.set('zombieCap', 40);
      game.quality.apply(game);
    }     else if (choice === 'Seated') game.setSeated(true);
    else if (choice === 'Standing') game.setSeated(false);
    else if (choice === 'Snap turn') game.locomotion.snapTurnDeg = 30;
    else if (choice === 'Smooth turn') game.locomotion.snapTurnDeg = 0;
    else if (choice === 'Vignette') game.vignette.setEnabled(!game.vignette.enabled);
    else if (choice === 'Calibrate hands') this.setVisible(true, 'calibrate');
    else if (choice === 'Nudge left') game.nudgeCalibration('left');
    else if (choice === 'Nudge right') game.nudgeCalibration('right');
    else if (choice === 'Save calibration') {
      game.calibration.save();
      game.toast('Hand calibration saved.');
    } else if (choice === 'Back') this.setVisible(true, 'settings');
    return true;
  }
}
