export class SettingsPanel {
  constructor(root, calibration, locomotion) {
    this.root = root;
    this.panel = root.getElementById('settings');
    this.calibration = calibration;
    this.locomotion = locomotion;
    this.bind();
    this.syncFromState();
  }

  bind() {
    const r = this.root;
    r.getElementById('btn-settings').addEventListener('click', () => this.toggle(true));
    r.getElementById('btn-settings-close').addEventListener('click', () => this.toggle(false));
    const apply = () => this.apply();
    for (const id of [
      'set-height', 'set-move', 'set-snap', 'set-turn',
      'set-difficulty', 'set-infection', 'set-death',
      'set-res', 'set-zcap', 'set-view', 'set-veg', 'set-shadows', 'set-tex', 'set-weather', 'set-animq', 'set-seated',
      'cal-l-x', 'cal-l-y', 'cal-l-z', 'cal-l-pitch', 'cal-l-yaw', 'cal-l-roll',
      'cal-r-x', 'cal-r-y', 'cal-r-z', 'cal-r-pitch', 'cal-r-yaw', 'cal-r-roll'
    ]) {
      r.getElementById(id).addEventListener('input', apply);
    }
  }

  toggle(open) {
    this.panel.classList.toggle('hidden', !open);
  }

  syncFromState() {
    const r = this.root;
    r.getElementById('set-height').value = this.calibration.height;
    r.getElementById('set-move').value = this.locomotion.moveSpeed;
    r.getElementById('set-snap').value = String(this.locomotion.snapTurnDeg);
    r.getElementById('set-turn').value = this.locomotion.turnSensitivity;
    this.writeHand('l', this.calibration.left);
    this.writeHand('r', this.calibration.right);
  }

  writeHand(prefix, hand) {
    const r = this.root;
    r.getElementById(`cal-${prefix}-x`).value = hand.x;
    r.getElementById(`cal-${prefix}-y`).value = hand.y;
    r.getElementById(`cal-${prefix}-z`).value = hand.z;
    r.getElementById(`cal-${prefix}-pitch`).value = hand.pitch;
    r.getElementById(`cal-${prefix}-yaw`).value = hand.yaw;
    r.getElementById(`cal-${prefix}-roll`).value = hand.roll;
  }

  readHand(prefix, hand) {
    const r = this.root;
    hand.x = Number(r.getElementById(`cal-${prefix}-x`).value);
    hand.y = Number(r.getElementById(`cal-${prefix}-y`).value);
    hand.z = Number(r.getElementById(`cal-${prefix}-z`).value);
    hand.pitch = Number(r.getElementById(`cal-${prefix}-pitch`).value);
    hand.yaw = Number(r.getElementById(`cal-${prefix}-yaw`).value);
    hand.roll = Number(r.getElementById(`cal-${prefix}-roll`).value);
  }

  apply() {
    const r = this.root;
    this.calibration.height = Number(r.getElementById('set-height').value);
    this.locomotion.height = this.calibration.height;
    this.locomotion.moveSpeed = Number(r.getElementById('set-move').value);
    this.locomotion.snapTurnDeg = Number(r.getElementById('set-snap').value);
    this.locomotion.turnSensitivity = Number(r.getElementById('set-turn').value);
    const difficulty = r.getElementById('set-difficulty')?.value;
    const infection = r.getElementById('set-infection')?.value;
    const deathMode = r.getElementById('set-death')?.value;
    if (window.__LAST_COUNTY__?.game) {
      const game = window.__LAST_COUNTY__.game;
      if (difficulty) game.applyDifficulty(difficulty);
      if (infection) {
        game.death.settings.infection = infection;
        game.infection.mode = infection;
      }
      if (deathMode) game.death.settings.mode = deathMode;
      game.quality.set('resolution', Number(r.getElementById('set-res').value));
      game.quality.set('zombieCap', Number(r.getElementById('set-zcap').value));
      game.quality.set('viewDistance', Number(r.getElementById('set-view').value));
      game.quality.set('vegetation', Number(r.getElementById('set-veg').value));
      game.quality.set('shadows', Number(r.getElementById('set-shadows').value));
      game.quality.set('textures', Number(r.getElementById('set-tex').value));
      game.quality.set('weather', Number(r.getElementById('set-weather').value));
      game.quality.set('animation', Number(r.getElementById('set-animq').value));
      game.quality.apply(game);
      game.setSeated(r.getElementById('set-seated').value === '1');
    }
    this.readHand('l', this.calibration.left);
    this.readHand('r', this.calibration.right);
    this.calibration.save({
      moveSpeed: this.locomotion.moveSpeed,
      snapTurnDeg: this.locomotion.snapTurnDeg,
      turnSensitivity: this.locomotion.turnSensitivity
    });
  }
}
