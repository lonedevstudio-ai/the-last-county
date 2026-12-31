import * as THREE from 'three';
import { CROWD_COUNTS } from '../config.js';
import { Renderer } from './Renderer.js';
import { AssetManager } from './AssetManager.js';
import { PerformanceManager } from './PerformanceManager.js';
import { SpatialGrid } from './SpatialGrid.js';
import { WorldManager } from '../world/WorldManager.js';
import { ZombieManager } from '../zombies/ZombieManager.js';
import { XRManager } from '../xr/XRManager.js';
import { ControllerInput } from '../xr/ControllerInput.js';
import { PlayerRig } from '../xr/PlayerRig.js';
import { HandCalibration } from '../xr/HandCalibration.js';
import { Locomotion } from '../xr/Locomotion.js';
import { PhysicalGrab } from '../inventory/PhysicalGrab.js';
import { Inventory } from '../inventory/Inventory.js';
import { SurvivalManager } from '../survival/SurvivalManager.js';
import { ArmInjuries } from '../survival/ArmInjuries.js';
import { Infection } from '../survival/Infection.js';
import { MedicalInteractions } from '../survival/MedicalInteractions.js';
import { CombatManager } from '../combat/CombatManager.js';
import { BuildingSystem } from '../building/BuildingSystem.js';
import { LootManager } from '../loot/LootManager.js';
import { AudioManager } from '../audio/AudioManager.js';
import { SaveManager } from '../save/SaveManager.js';
import { SkillManager } from '../survival/SkillManager.js';
import { DeathSystem } from '../survival/DeathSystem.js';
import { MainMenu } from '../ui/MainMenu.js';
import { PauseMenu } from '../ui/PauseMenu.js';
import { SettingsPanel } from '../ui/Settings.js';
import { PerformanceHUD } from '../ui/PerformanceHUD.js';
import { Wristwatch } from '../ui/Wristwatch.js';
import { QualitySettings } from './QualitySettings.js';
import { VrMenu } from '../ui/VrMenu.js';
import { VrOnboarding } from '../ui/VrOnboarding.js';
import { BUILD_VERSION } from '../version.js';
import { terrainHeight } from '../world/Noise.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.rendererWrap = new Renderer(canvas);
    this.renderer = this.rendererWrap.renderer;
    this.camera = this.rendererWrap.camera;
    this.scene = new THREE.Scene();
    this.assets = new AssetManager();
    this.perf = new PerformanceManager();
    this.grid = new SpatialGrid(4);
    this.world = new WorldManager(this.scene);
    this.zombies = new ZombieManager(this.scene, this.world.navigation);
    this.playerHits = 0;
    this.hunt = false;
    this._sensePos = new THREE.Vector3();
    this._soundTimer = 0;
    this.xr = new XRManager(this.renderer);
    this.input = new ControllerInput();
    this.player = new PlayerRig(this.scene, this.camera, this.renderer);
    this.calibration = new HandCalibration();
    this.locomotion = new Locomotion();
    this.locomotion.world = this.world;
    this.grab = new PhysicalGrab(this.scene);
    this.inventory = null;
    this.survival = new SurvivalManager();
    this.injuries = new ArmInjuries();
    this.infection = new Infection();
    this.medical = new MedicalInteractions(this.injuries, this.infection);
    this.combat = new CombatManager();
    this.building = new BuildingSystem(this.scene);
    this.loot = new LootManager();
    this.audio = new AudioManager();
    this.save = new SaveManager();
    this.skills = new SkillManager();
    this.death = new DeathSystem();
    this.menu = new MainMenu();
    this.pause = new PauseMenu();
    this.hud = new PerformanceHUD();
    this.watch = new Wristwatch();
    this.quality = new QualitySettings();
    this.vrMenu = new VrMenu();
    this.onboarding = new VrOnboarding();
    this.debug = false;
    this.countyEntered = false;
    this.seated = false;
    this.settings = null;
    this.started = false;
    this.pitch = 0;
    this.errors = [];
    this.modeLabel = document.getElementById('mode-label');
    this.toastEl = document.getElementById('toast');
  }

  async boot() {
    this.menu.setStatus('Streaming the county…');
    this.inventory = new Inventory(this.scene, this.player.rig, this.grab);
    this.grab.inventory = this.inventory;
    this.combat.armor.attachRig(this.player.rig);
    this.inventory.armor = this.combat.armor;
    this.inventory.holsters = this.combat.holsters;
    this.grab.armor = this.combat.armor;
    this.grab.holsters = this.combat.holsters;
    this.zombies.horde = this.combat.horde;
    this.zombies.fortification = this.building.fortification;
    this.locomotion.building = this.building;
    this.inventory.spawnStarterItems({ x: -18, y: terrainHeight(-18, -28), z: -28 });
    this.world.loot = this.loot;
    this.world.inventory = this.inventory;
    this.zombies.setCount(40);
    this.locomotion.height = this.calibration.height;
    this.player.applyCalibration(this.calibration);
    this.settings = new SettingsPanel(document, this.calibration, this.locomotion);
    const saved = this.save.loadSettings();
    if (saved.moveSpeed) this.locomotion.moveSpeed = saved.moveSpeed;
    if (typeof saved.snapTurnDeg === 'number') this.locomotion.snapTurnDeg = saved.snapTurnDeg;
    if (saved.turnSensitivity) this.locomotion.turnSensitivity = saved.turnSensitivity;
    this.settings.syncFromState();
    await this.save.open();
    this.applyDifficulty(saved.difficulty || 'survivor');

    this.hud.attachVrPanel(THREE, this.camera);
    this.watch.attach(this.player.desktopHands[0]);
    this.vrMenu.attach(this.camera);
    this.onboarding.attach(this.camera);
    this.placeYardStations();
    this.quality.apply(this);
    await this.xr.checkSupport();
    this.bindUi();
    this.bindMobile();
    this.assets.markReady();
    this.assets.loadCharacterManifest();
    this.menu.setStatus(this.xr.supported
      ? 'Ready. Enter the courtyard, or Enter VR on a Quest headset.'
      : 'Ready in desktop/mobile preview. Enter VR needs a WebXR headset browser.');
    this.menu.ready();

    const params = new URLSearchParams(location.search);
    this.debug = params.get('debug') === '1';
    window.__LAST_COUNTY_DEBUG__ = this.debug;
    this.applyDebugUi();
    this.showVersion();
    if (params.get('autostart') === '1' || params.has('count') || params.get('mode')) {
      this.start();
      if (this.debug && params.get('mode') === 'lineup') this.zombies.showLineup();
      else if (this.debug && (params.get('mode') === 'courtyard' || params.has('count'))) this.enterCourtyard();
      else this.enterVillage();
      if (this.debug && params.has('count')) this.setCrowd(Number(params.get('count')));
    }

    this.renderer.setAnimationLoop((time, frame) => this.frame(time, frame));
    this.exposeDebug();
  }

  bindUi() {
    document.getElementById('btn-start').addEventListener('click', () => {
      this.start();
      this.enterVillage();
    });
    document.getElementById('btn-new').addEventListener('click', () => {
      this.start();
      this.enterVillage();
    });
    document.getElementById('btn-continue').addEventListener('click', () => this.continueGame());
    document.getElementById('btn-load').addEventListener('click', () => this.continueGame());
    document.getElementById('btn-difficulty').addEventListener('click', () => this.settings.toggle(true));
    document.getElementById('btn-controls').addEventListener('click', () => this.showMenuNote('Quest: left stick move, right stick turn, grip grab, trigger use, Y pause. Desktop: WASD, mouse, E, click, Y.'));
    document.getElementById('btn-credits').addEventListener('click', () => this.showMenuNote('THE LAST COUNTY. Original game code. Three.js is MIT licensed.'));
    document.getElementById('btn-resume').addEventListener('click', () => this.pause.setOpen(false));
    document.getElementById('btn-save').addEventListener('click', () => this.saveGame());
    document.getElementById('btn-pause-load').addEventListener('click', () => this.continueGame());
    document.getElementById('btn-export').addEventListener('click', () => this.exportSave());
    document.getElementById('btn-import').addEventListener('click', () => document.getElementById('import-file').click());
    document.getElementById('btn-pause-settings').addEventListener('click', () => this.settings.toggle(true));
    document.getElementById('import-file').addEventListener('change', (e) => this.importSaveFile(e));
    const enterVr = () => this.enterVr();
    document.getElementById('btn-vr').addEventListener('click', enterVr);
    document.getElementById('btn-vr-hud').addEventListener('click', enterVr);
    for (const count of CROWD_COUNTS) {
      document.getElementById(`btn-crowd-${count}`).addEventListener('click', () => this.setCrowd(count));
    }
    document.getElementById('btn-lineup').addEventListener('click', () => {
      this.zombies.showLineup();
      this.player.rig.position.set(0, 0, 3.4);
      this.locomotion.yaw = 0;
      this.pitch = 0;
      this.camera.rotation.x = 0;
      this.modeLabel.textContent = 'Six shambler appearances';
      this.toast('Line-up: torn shirt, construction, office, hooded, heavyset, gaunt.');
    });
    document.getElementById('btn-anim').addEventListener('click', () => {
      this.zombies.cycleAnimations();
      this.toast(this.zombies.animPreview ? 'Cycling idle, shambles, swipes, stagger, knockdown, recovery, death.' : 'Crowd behaviour restored.');
    });
    document.getElementById('btn-hunt').addEventListener('click', () => {
      this.hunt = !this.hunt;
      this.zombies.setHunt(this.hunt);
      document.getElementById('btn-hunt').classList.toggle('active', this.hunt);
      this.modeLabel.textContent = this.hunt ? 'Hunt mode · sight and sound' : `Crowd test · ${this.zombies.count} shamblers`;
      this.toast(this.hunt ? 'Hunt mode: zombies use sight, sound and local navigation.' : 'Crowd test restored.');
    });
    document.getElementById('btn-village').addEventListener('click', () => this.enterVillage());
    document.getElementById('btn-courtyard').addEventListener('click', () => this.enterCourtyard());
    this.canvas.addEventListener('click', () => {
      if (!this.started || this.renderer.xr.isPresenting) return;
      if (document.pointerLockElement !== this.canvas) this.canvas.requestPointerLock?.();
    });
    document.addEventListener('pointerlockchange', () => {
      this.input.mouse.locked = document.pointerLockElement === this.canvas;
    });
  }

  bindMobile() {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (!coarse) return;
    document.getElementById('mobile').classList.remove('hidden');
    bindStick(document.getElementById('stick-move'), (x, y) => {
      this.input.mobileMove.x = x;
      this.input.mobileMove.y = y;
    });
    bindStick(document.getElementById('stick-look'), (x, y) => {
      this.input.mobileLook.x = x;
      this.input.mobileLook.y = y;
    });
    document.getElementById('mob-sprint').addEventListener('click', () => this.locomotion.toggleSprint());
    document.getElementById('mob-crouch').addEventListener('click', () => this.locomotion.toggleCrouch());
    const grabBtn = document.getElementById('mob-grab');
    grabBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.input.desktopGrab = true;
    });
    grabBtn.addEventListener('touchend', () => {
      this.input.desktopGrab = false;
    });
  }

  start() {
    this.started = true;
    this.menu.hide();
    document.getElementById('hud').classList.remove('hidden');
    this.hud.show();
    if (!this.countyEntered && !this.debug) this.enterVillage();
  }

  applyDebugUi() {
    for (const el of document.querySelectorAll('.debug-only')) {
      el.classList.toggle('hidden', !this.debug);
    }
  }

  showVersion() {
    const label = document.getElementById('build-version');
    if (label) label.textContent = `Build ${BUILD_VERSION}`;
  }

  placeYardStations() {
    const x = -164;
    const z = -404;
    const y = terrainHeight(x, z);
    if (this.building.group) this.building.group.position.set(x, y, z);
    if (this.building.farming?.group) this.building.farming.group.position.set(x, y, z);
    this.building.setCourtyardVisible(this.world.mode === 'county' || this.world.mode === 'village');
  }

  enterVillage() {
    this.world.setMode('county');
    this.world.weather.setState('rain');
    this.placeYardStations();
    const y = terrainHeight(-18, -28);
    this.player.rig.position.set(-18, y, -28);
    this.world.prime(-18, -28);
    this.locomotion.yaw = -Math.PI / 2;
    this.countyEntered = true;
    this.zombies.setCount(Math.min(40, this.quality.values.zombieCap), true);
    this.hunt = true;
    this.zombies.setHunt(true);
    this.modeLabel.textContent = 'Last County · abandoned house';
    this.toast('You wake in an abandoned house. Rain outside. No power. Explore the county.');
  }

  enterCourtyard() {
    if (!this.debug) {
      this.enterVillage();
      return;
    }
    this.world.setMode('courtyard');
    if (this.building.group) this.building.group.position.set(0, 0, 0);
    if (this.building.farming?.group) this.building.farming.group.position.set(0, 0, 0);
    this.building.setCourtyardVisible(true);
    this.player.rig.position.set(0, 0, 6.5);
    this.locomotion.yaw = 0;
    this.setCrowd(40);
  }

  setCrowd(count) {
    this.zombies.setCount(count);
    this.hunt = false;
    this.zombies.setHunt(false);
    document.getElementById('btn-hunt')?.classList.remove('active');
    this.modeLabel.textContent = `Crowd test · ${count} shamblers`;
    for (const n of CROWD_COUNTS) {
      document.getElementById(`btn-crowd-${n}`).classList.toggle('active', n === count);
    }
  }

  async enterVr() {
    try {
      if (!this.started) this.start();
      if (!this.countyEntered) this.enterVillage();
      await this.xr.enter();
      this.hud.setVrVisible(true);
      this.watch.attach(this.player.gripObject(0));
      this.onboarding.show(14);
      this.toast(`VR session started. Build ${BUILD_VERSION}.`);
    } catch (err) {
      this.toast(err.message || 'Could not start VR.');
    }
  }

  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), 2800);
  }

  frame(time, frame) {
    const now = performance.now();
    const dt = this.perf.beginFrame(now);
    const presenting = this.renderer.xr.isPresenting;
    if (presenting) this.renderer.xr.updateCamera(this.camera);

    if (presenting) {
      this.input.sampleXR(this.renderer.xr.getSession());
      this.combat.bindSession(this.renderer.xr.getSession());
    } else this.input.sampleDesktop();

    if (this.started && !this.pause.open) {
      this.updateDesktopLook(dt, presenting);
      const move = this.locomotion.update(dt, this.input, this.player.rig);
      this.player.applyCalibration(this.calibration);
      this.player.update(dt, this.input, this.locomotion, presenting);
      this.input.useConsumed = false;
      this.grab.gripScale = [this.injuries.gripScale('left'), this.injuries.gripScale('right')];
      this.grab.combatScale = [this.injuries.combatScale('left'), this.injuries.combatScale('right')];
      this.player.collideHands(presenting, this.grab.props);
      for (const mesh of this.world.chunks.furniture || []) {
        if (!this.grab.props.includes(mesh)) this.grab.addProp(mesh, 0.28);
      }
      this.grab.update(dt, this.input, this.player, presenting);
      this.inventory.update(dt, this.input, this.player, presenting);
      this.locomotion.carryMass = this.inventory.carryMass();
      this.locomotion.skillBonus = this.skills.bonus('stamina');
      const cam = this.camera;
      const sense = this.makeSense(cam, move);
      this._soundTimer += dt;
      if (this.hunt && move && move.moving && this._soundTimer > 0.28) {
        const radius = this.locomotion.sprinting ? 14 : this.locomotion.crouching ? 3 : 6.5;
        this.zombies.ai.emitSound(sense.x, sense.z, radius);
        this._soundTimer = 0;
      }
      this.zombies.update(dt, time * 0.001, cam, sense);
      if (this.zombies.lastHits.length) {
        this.playerHits += this.zombies.lastHits.length;
        const blocked = this.combat.blocking(this.grab, this.player.rig.userData.eyeHeight || 1.7, this.player, presenting);
        const events = this.combat.handlePlayerHits(this.zombies.lastHits, this.grab, this.player, presenting, blocked);
        for (const event of events) {
          if (event.grapple) {
            this.toast(this.combat.grapple.piled() ? 'They are piling on. Shove them off or you will go down.' : 'A shambler has hold of your arm. Shove it off.');
            continue;
          }
          const side = event.hit?.side === 'left' ? 'left' : 'right';
          this.applyZombieWound(side, blocked || event.blocked);
        }
      }
      if (this.combat.grapple.active) {
        this.combat.haptics.pulse(this.combat.grapple.active.hand === 0 ? 'left' : 'right', 0.4, 24);
      }
      if (this.input.keys.has('KeyF')) {
        this.zombies.reactNearest(sense.x, sense.z, 1);
        this.input.keys.delete('KeyF');
      }
      if (this.input.keys.has('KeyG')) {
        this.zombies.reactNearest(sense.x, sense.z, 2);
        this.input.keys.delete('KeyG');
      }
      if (this.input.keys.has('KeyV')) this.input.keys.delete('KeyV');
      const hits = this.combat.update(
        dt,
        this.grab,
        this.zombies.zombies,
        (zombie, force, extra) => this.zombies.ai.react(zombie, force, extra),
        cam,
        this.input,
        this.player,
        presenting,
        {
          session: presenting ? this.renderer.xr.getSession() : null,
          stamina: this.locomotion.stamina,
          inventory: this.inventory,
          drainStamina: (amount) => {
            this.locomotion.stamina = Math.max(0, this.locomotion.stamina - amount);
          },
          onNoise: (x, z, kind) => {
            if (kind === 'gunshot') this.combat.horde.emitGunshot(this.zombies.ai, x, z);
            else this.combat.horde.emitMelee(this.zombies.ai, x, z);
          }
        }
      );
      if (hits.length) {
        const first = hits[0];
        if (first.firearm && !first.dry) this.audio.gunshot();
        else this.audio.cue(first.reload || first.chamber ? 420 : 140, 0.07);
        this.toast(this.combatToast(first));
        if (first.bite) this.applyZombieWound(first.hand === 0 ? 'left' : 'right', false);
        if (first.piled) {
          this.locomotion.stamina = Math.max(0, this.locomotion.stamina - 0.12);
          this.toast('Knocked down by the pile. Get up and shove.');
        }
        if (!first.reload && !first.chamber && !first.eject && !first.dry) this.skills.add('combat', 1);
      }
      if (!this.combat.holdingFirearm(this.grab)) {
        this.building.update({
          dt,
          input: this.input,
          grab: this.grab,
          inventory: this.inventory,
          player: this.player,
          presenting,
          yaw: this.locomotion.yaw,
          toast: (msg) => {
            this.toast(msg);
            if (/Crafted|Sawed|completed|Planted|Harvested/.test(msg)) {
              this.skills.add(/Crafted/.test(msg) ? 'crafting' : /Sawed|completed/.test(msg) ? 'construction' : 'gathering', 1);
            }
            if (/Slept/.test(msg)) {
              this.world.dayNight.timeOfDay = (this.world.dayNight.timeOfDay + 0.28) % 1;
              this.skills.add('survival', 1);
            }
          },
          world: this.world,
          audio: this.audio,
          survival: this.survival,
          raining: this.world.weather.raining
        });
      }
      if ((this.input.left.trigger > 0.8 || this.input.right.trigger > 0.8) && !this.input.useConsumed) {
        const treated = this.medical.applyHeld(this.grab, this.player, presenting, this._medHands || (this._medHands = { left: new THREE.Vector3(), right: new THREE.Vector3() }));
        if (treated) {
          this.input.useConsumed = true;
          this.toast(treated.bandaged ? `Bandaged ${treated.bandaged} arm.` : `Infection ${treated.infection}.`);
          this.skills.add('medical', 1);
        }
      }
      this.survival.stamina = this.locomotion.stamina;
      this.survival.update(dt, !!(move && move.moving), this.locomotion.sprinting, this.locomotion.crouching, this.death.preset().hunger);
      this.injuries.update(dt);
      this.infection.update(dt);
      this.save.autosaveTimer += dt;
      if (this.save.autosaveTimer > 30) {
        this.save.autosaveTimer = 0;
        this.saveGame(true);
      }
      if (this.survival.health <= 0.12 || (this.infection.stage === 'critical' && this.death.settings.infection === 'fatal')) {
        this.handleDeath();
      }
      this.player.handWorldPosition(0, presenting, this._sensePos);
      const eyeY = this.player.rig.userData.eyeHeight || 1.7;
      cam.getWorldPosition(this._camWorld || (this._camWorld = new THREE.Vector3()));
      const raised = this._sensePos.y > eyeY - 0.18 && Math.hypot(this._sensePos.x - this._camWorld.x, this._sensePos.z - this._camWorld.z) < 0.45;
      if (this.input.keys.has('KeyT')) {
        this.watch.setVisible(!this.watch.visible);
        this.input.keys.delete('KeyT');
      } else if (presenting) {
        this.watch.setVisible(raised);
      }
      this.player.setBandages(this.injuries.left.bandaged, this.injuries.right.bandaged);
      this.spoilFood(dt);
      this.watch.update(this.survival, this.infection, this.injuries, this.world.dayNight.clockLabel());
      this.quality.adapt(this, this.perf.fps, dt);
      this.world.update(dt, this.player.rig.position);
      this.audio.updateWorld(dt, { x: this.player.rig.position.x, z: this.player.rig.position.z, yaw: this.locomotion.yaw }, this.zombies.zombies, this.world.weather, !!(move && move.moving));
      if (this.world.mode === 'village' || this.world.mode === 'county') {
        this.world.interact.update(this.input, cam, this.world, (msg) => this.toast(msg), this.player, this.inventory, this.grab);
      }
    } else {
      this.zombies.update(dt, time * 0.001, this.camera);
    }

    const pausePressed = this.input.left.secondary || this.input.keys.has('KeyY') || (!presenting && this.input.right.primary);
    if (pausePressed) {
      if (!this._pauseLatch) {
        this.pause.toggle();
        this.vrMenu.setVisible(this.pause.open && presenting, 'pause');
        if (this.pause.open) this.onboarding.hide();
        this._pauseLatch = true;
      }
    } else this._pauseLatch = false;
    if (presenting && this.pause.open) {
      this.vrMenu.point(this.input.right.stickY, this.input.right.trigger, this);
    }

    this.onboarding.update();
    this.rendererWrap.render(this.scene, this.camera);
    this.perf.captureRenderer(this.renderer);
    const zstats = this.zombies.stats();
    this.hud.update(this.perf.snapshot({ zombies: zstats.zombies, lod: zstats.lod }));
    this.hud.setVrVisible(presenting);
  }

  makeSense(camera, move) {
    camera.getWorldPosition(this._sensePos);
    return {
      x: this._sensePos.x,
      z: this._sensePos.z,
      y: this._sensePos.y,
      yaw: this.locomotion.yaw,
      crouching: this.locomotion.crouching,
      sprinting: this.locomotion.sprinting,
      moving: !!(move && move.moving)
    };
  }

  updateDesktopLook(dt, presenting) {
    if (presenting) return;
    const mouse = this.input.consumeMouse();
    this.locomotion.yaw -= mouse.dx * 0.0022;
    this.pitch -= mouse.dy * 0.0022;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch));
    this.camera.rotation.x = this.pitch;
    this.locomotion.yaw -= this.input.mobileLook.x * dt * 1.6;
    this.pitch -= this.input.mobileLook.y * dt * 1.2;
    if (this.input.keys.has('KeyQ')) this.locomotion.yaw += dt * 1.8;
    if (this.input.keys.has('KeyE') && !this.input.desktopGrab) {
      /* E is grab; snap turn uses buttons in HUD-less preview via mouse */
    }
    if (this.input.keys.has('KeyZ')) this.locomotion.yaw += (30 * Math.PI) / 180;
    if (this.input.keys.has('KeyX')) this.locomotion.yaw -= (30 * Math.PI) / 180;
    if (this.input.keys.has('KeyZ')) this.input.keys.delete('KeyZ');
    if (this.input.keys.has('KeyX')) this.input.keys.delete('KeyX');
  }

  setSeated(on) {
    const next = !!on;
    if (this.seated === next) return;
    this.seated = next;
    this.locomotion.seated = next;
    this.toast(next ? 'Seated mode.' : 'Standing mode.');
  }

  spoilFood(dt) {
    for (const item of this.inventory.records) {
      if (!item.food) continue;
      item.age = (item.age || 0) + dt;
      const chilled = this.building.farming?.fridge?.powered;
      if (!item.spoiled && item.age > (chilled ? 420 : 180)) item.spoiled = true;
    }
  }

  showMenuNote(text) {
    const el = document.getElementById('menu-extra');
    el.textContent = text;
    el.classList.remove('hidden');
  }

  applyDifficulty(name) {
    this.death.setDifficulty(name);
    this.combat.applyDifficulty(name);
    this.infection.mode = this.death.settings.infection;
    const select = document.getElementById('set-difficulty');
    if (select) select.value = this.death.difficulty;
  }

  snapshot() {
    return {
      player: {
        x: this.player.rig.position.x,
        y: this.player.rig.position.y,
        z: this.player.rig.position.z,
        yaw: this.locomotion.yaw
      },
      survival: this.survival.snapshot(),
      infection: { level: this.infection.level, stage: this.infection.stage, mode: this.infection.mode },
      injuries: { left: { ...this.injuries.left }, right: { ...this.injuries.right } },
      inventory: this.inventory.items.serialize(),
      skills: this.skills.snapshot(),
      structures: JSON.parse(localStorage.getItem('tlc-fortify-v2') || '{}'),
      containers: this.world.containers.saved,
      timeOfDay: this.world.dayNight.timeOfDay,
      weather: this.world.weather.state,
      difficulty: this.death.difficulty,
      death: this.death.settings,
      mode: this.world.mode,
      population: this.zombies.population.snapshot()
    };
  }

  async saveGame(silent = false) {
    await this.save.saveWorld(this.snapshot());
    if (!silent) this.toast('Game saved.');
  }

  async continueGame() {
    const data = await this.save.loadWorld();
    if (!data) {
      this.toast('No save found.');
      return;
    }
    this.start();
    this.applySave(data);
    this.toast('Save loaded.');
  }

  applySave(data) {
    if (data.mode === 'county' || data.mode === 'village') this.enterVillage();
    if (data.player) {
      this.player.rig.position.set(data.player.x, data.player.y || 0, data.player.z);
      this.locomotion.yaw = data.player.yaw || 0;
    }
    if (data.survival) Object.assign(this.survival, data.survival);
    if (data.infection) {
      this.infection.level = data.infection.level || 0;
      this.infection.mode = data.infection.mode || 'treatable';
      this.infection.refresh();
    }
    if (data.injuries) {
      Object.assign(this.injuries.left, data.injuries.left || {});
      Object.assign(this.injuries.right, data.injuries.right || {});
    }
    if (data.skills) this.skills.restore(data.skills, true);
    if (typeof data.timeOfDay === 'number') this.world.dayNight.timeOfDay = data.timeOfDay;
    if (data.weather) this.world.weather.setState(data.weather);
    if (data.difficulty) this.applyDifficulty(data.difficulty);
    if (data.death) this.death.settings = { ...this.death.settings, ...data.death };
    if (data.containers) {
      this.world.containers.saved = data.containers;
      this.world.containers.persist();
    }
    if (data.population) this.zombies.population.restore(data.population);
  }

  exportSave() {
    const blob = new Blob([this.save.exportSave(this.snapshot())], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'the-last-county-save.json';
    a.click();
    this.toast('Save exported.');
  }

  async importSaveFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const data = this.save.importSave(text);
    await this.save.saveWorld(data);
    this.applySave(data);
    this.toast('Save imported.');
  }

  applyZombieWound(side, blocked) {
    const hit = this.combat.armor.resolveHit(side, blocked ? 0.08 : 0.22);
    if (hit.wounded) this.injuries.wound(side, 'bite', hit.severity);
    else this.injuries.wound(side, 'bruise', hit.severity);
    this.infection.expose(blocked || hit.blocked ? 0.05 : 0.18);
    this.survival.health = Math.max(0.1, this.survival.health - (blocked || hit.blocked ? 0.03 : 0.08));
    this.combat.haptics.pulse(side, blocked || hit.blocked ? 0.3 : 0.7, 50);
    this.toast(hit.blocked || blocked ? 'Attack turned by guard or armour.' : `Hit by a shambler (${this.playerHits}).`);
  }

  combatToast(hit) {
    if (hit.reload) return `Magazine seated (${hit.ammo}).`;
    if (hit.chamber) return 'Round chambered.';
    if (hit.eject) return 'Magazine out.';
    if (hit.dry) return 'Empty or not chambered.';
    if (hit.firearm && hit.hit === false) return 'No target.';
    if (hit.firearm) return hit.zone === 'head' ? 'Head shot.' : 'Hit.';
    if (hit.embedded) return 'Blade stuck. Pull it out.';
    if (hit.pulled) return 'Weapon pulled free.';
    if (hit.shoveOff) return 'Shoved the shambler off.';
    if (hit.push) return 'Shoved.';
    if (hit.shattered) return 'The bottle shattered.';
    if (hit.broken) return 'The weapon broke.';
    if (hit.wearStage === 'critical') return 'The weapon is about to fail.';
    if (hit.zone === 'head') return 'Head hit.';
    return 'Hit.';
  }

  handleDeath() {
    if (this.death.dead) return;
    if (this.death.settings.mode === 'permanent') {
      this.death.kill(this.player.rig.position, this.inventory);
      this.toast('You died. Permanent death is enabled.');
      this.pause.setOpen(true);
      return;
    }
    this.death.kill(this.player.rig.position, this.inventory);
    this.death.respawn(this);
    this.skills.restore(this.skills.snapshot(), this.death.settings.preserveSkills);
    this.toast('You died. The world remains. Recover what you dropped.');
  }

  exposeDebug() {
    const game = this;
    window.__LAST_COUNTY__ = {
      ready: true,
      game,
      setCount: (n) => game.setCrowd(n),
      showLineup: () => game.zombies.showLineup(),
      setHunt: (on) => {
        game.hunt = !!on;
        game.zombies.setHunt(game.hunt);
      },
      enterVillage: () => game.enterVillage(),
      survival: () => ({
        ...game.survival.snapshot(),
        infection: game.infection.stage,
        leftArm: game.injuries.left,
        rightArm: game.injuries.right,
        watch: game.watch.visible
      }),
      worldStats: () => ({
        mode: game.world.mode,
        chunks: game.world.chunks.stats(),
        containers: game.world.containers.containers.length,
        doors: game.world.chunks.doors.length
      }),
      placeCombatTarget: (ahead = 1.15) => {
        const z = game.zombies.zombies.find((s) => s.state !== 'dead') || game.zombies.zombies[0];
        if (!z) return null;
        game.camera.getWorldPosition(game._sensePos);
        const look = game.camera.getWorldDirection(new THREE.Vector3());
        z.x = game._sensePos.x + look.x * ahead;
        z.z = game._sensePos.z + look.z * ahead;
        z.y = terrainHeight(z.x, z.z);
        z.yaw = Math.atan2(game._sensePos.x - z.x, game._sensePos.z - z.z);
        z.health = 3;
        z.state = 'idle';
        z.desiredAnim = 'idle';
        game.hunt = true;
        game.zombies.setHunt(true);
        return { id: z.id, x: z.x, z: z.z, health: z.health, state: z.state };
      },
      forceGrapple: (count = 1) => {
        const living = game.zombies.zombies.filter((s) => s.state !== 'dead');
        const started = [];
        for (let i = 0; i < count; i++) {
          const z = living[i];
          if (!z) break;
          started.push(game.combat.grapple.tryStart({ zombie: z, side: i === 0 ? 'right' : 'left' }, game.player.rig.position, game.grab));
        }
        return count === 1 ? started[0] : started;
      },
      holdItem: (type, hand = 1) => {
        const item = game.inventory.records.find((i) => i.type === type && !i.broken);
        if (!item) return null;
        if (item.stored && game.inventory.slots) game.inventory.slots.detach(item);
        item.stored = false;
        item.holstered = false;
        const other = hand === 0 ? 1 : 0;
        if (game.grab.held[hand]) game.grab.release(hand);
        game.player.handWorldPosition(hand, game.renderer.xr.isPresenting, game._sensePos);
        item.mesh.position.copy(game._sensePos);
        item.mesh.userData.heldBy = hand;
        item.mesh.userData.velocity.set(0, 0, 0);
        game.grab.held[hand] = item.mesh;
        if (item.mesh.parent !== game.scene) game.scene.attach(item.mesh);
        return { type, hand, other };
      },
      forceHorde: () => {
        game.hunt = true;
        game.zombies.setHunt(true);
        game.camera.getWorldPosition(game._sensePos);
        game.combat.horde.roamTimer = 0;
        game.combat.horde.beginRoam(game.zombies.zombies, { x: game._sensePos.x, z: game._sensePos.z });
        return game.combat.horde.event;
      },
      combatStats: () => ({
        ammo: game.combat.firearm.ammo,
        reserve: game.combat.firearm.reserve,
        condition: game.combat.firearm.condition,
        chambered: game.combat.firearm.chambered,
        magIn: game.combat.firearm.magIn,
        armor: { ...game.combat.armor.slots },
        twoHand: game.combat.twoHanded(game.grab),
        stamina: game.locomotion.stamina,
        embedded: !!game.combat.stabbing.embed,
        grappling: !!game.combat.grapple.active,
        lastHitZone: game.zombies.zombies.find((z) => z.hitZone)?.hitZone || null,
        lastHits: game.combat.lastHits,
        haptics: game.combat.haptics.last.slice(),
        horde: { ...game.combat.horde.stats, event: !!game.combat.horde.event, attract: game.combat.horde.attract, threat: game.combat.horde.threat },
        grabs: game.combat.grapple.grabs.length,
        piled: game.combat.grapple.piled(),
        difficulty: game.combat.difficulty,
        weapons: Object.keys(game.combat.melee.weapons),
        heldDurability: game.grab.held.map((mesh) => mesh?.userData.item ? {
          type: mesh.userData.item.type,
          durability: mesh.userData.item.durability,
          broken: !!mesh.userData.item.broken,
          stage: game.combat.melee.wearStage(mesh.userData.item)
        } : null)
      }),
      buildStats: () => ({
        pieces: game.building.fortification.boards.length,
        claimed: game.building.fortification.claimed,
        kind: game.building.buildKind,
        pending: game.building.pending,
        barrel: game.building.farming.barrel.water,
        generator: game.building.farming.generator
      }),
      xrState: () => ({
        presenting: game.renderer.xr.isPresenting,
        mode: game.world.mode,
        version: BUILD_VERSION,
        rig: game.player.rig.position.toArray(),
        yaw: game.locomotion.yaw,
        sprinting: game.locomotion.sprinting,
        crouching: game.locomotion.crouching,
        pause: game.pause.open,
        vrMenu: game.vrMenu.group.visible,
        onboarding: game.onboarding.group.visible,
        held: game.grab.held.map((mesh) => mesh?.userData.item?.type || null),
        hands: [0, 1].map((i) => {
          const p = game.player.handWorldPosition(i, game.renderer.xr.isPresenting, new THREE.Vector3());
          return { x: p.x, y: p.y, z: p.z, visible: game.player.hands[i].visible };
        }),
        camera: game.camera.getWorldPosition(new THREE.Vector3()).toArray(),
        courtyardVisible: !!game.world.courtyard.visible,
        chunks: game.world.chunks.stats()
      }),
      stats: () => game.perf.snapshot(game.zombies.stats()),
      triangleReport: () => game.zombies.model.report(),
      rendererTriangles: () => game.perf.triangles,
      errors: game.errors
    };
  }
}

function bindStick(el, cb) {
  const rect = () => el.getBoundingClientRect();
  const handle = (touch) => {
    const r = rect();
    const x = ((touch.clientX - r.left) / r.width) * 2 - 1;
    const y = ((touch.clientY - r.top) / r.height) * 2 - 1;
    cb(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  };
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    handle(e.changedTouches[0]);
  }, { passive: false });
  el.addEventListener('touchmove', (e) => {
    e.preventDefault();
    handle(e.changedTouches[0]);
  }, { passive: false });
  el.addEventListener('touchend', () => cb(0, 0));
}
