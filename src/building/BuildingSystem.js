import * as THREE from 'three';
import { Fortification } from './Fortification.js';
import { Crafting } from './Crafting.js';
import { Farming } from './Farming.js';
import { ConstructionTools } from './ConstructionTools.js';

const BUILD_KINDS = [
  'barricade', 'windowboard', 'doorbrace',
  'foundation', 'floor', 'wall', 'roof', 'door', 'window',
  'fence', 'gate', 'storage', 'workbench', 'bed', 'crate'
];

const MATERIAL_COST = {
  barricade: { plank: 1 },
  windowboard: { plank: 1 },
  doorbrace: { plank: 1 },
  foundation: { plank: 2 },
  floor: { plank: 2 },
  wall: { plank: 2 },
  roof: { plank: 2 },
  door: { plank: 1, screws: 1 },
  window: { plank: 1, screws: 1 },
  fence: { plank: 1 },
  gate: { plank: 1, screws: 1 },
  storage: { plank: 2, nails: 1 },
  workbench: { plank: 2, nails: 1 },
  bed: { plank: 2, cloth: 1 },
  crate: { plank: 1, nails: 1 }
};

const FINISH_TOOL = {
  door: ['screwdriver', 'drill'],
  window: ['screwdriver', 'drill'],
  gate: ['screwdriver', 'drill'],
  storage: ['hammer', 'drill'],
  workbench: ['hammer'],
  bed: ['hammer'],
  crate: ['hammer']
};

/** Claim, fortify, construct, craft and farm through held tools and proximity. */
export class BuildingSystem {
  constructor(scene) {
    this.phase = 8;
    this.scene = scene;
    this.fortification = scene ? new Fortification(scene) : null;
    this.crafting = new Crafting();
    this.farming = scene ? new Farming(scene) : null;
    this.tools = new ConstructionTools();
    this.group = scene ? new THREE.Group() : null;
    this.workbench = null;
    this.storage = null;
    this.bed = null;
    this.ghost = null;
    this.buildKind = 'wall';
    this.kindIndex = 2;
    this.pending = null;
    this.benchItems = [];
    this.claimHouse = null;
    this.windows = [];
    this._latch = false;
    this._cycleLatch = false;
    this._hand = new THREE.Vector3();
    this._head = new THREE.Vector3();
    if (scene) {
      scene.add(this.group);
      this.spawnStations();
    }
  }

  spawnStations() {
    this.farming.spawn({ x: 7.2, z: 2.2 });
    this.workbench = this.makeStation(0x5a4634, 4.6, 0.45, 2.4, [1.2, 0.9, 0.6]);
    this.storage = this.makeStation(0x4a4034, 3.2, 0.4, 2.4, [0.8, 0.8, 0.8]);
    this.bed = this.makeStation(0x4a3a48, 2.0, 0.22, 2.4, [1.6, 0.28, 0.8]);
    this.claimHouse = this.makeCottage(-6.4, 3.2);
    this.ghost = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 2.2, 0.16),
      new THREE.MeshLambertMaterial({ color: 0x88aa77, transparent: true, opacity: 0.38 })
    );
    this.ghost.visible = false;
    this.scene.add(this.ghost);
  }

  makeStation(color, x, y, z, size) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }

  makeCottage(x, z) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    const brick = new THREE.MeshLambertMaterial({ color: 0x7a4336 });
    const add = (w, h, d, px, py, pz) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brick);
      mesh.position.set(px, py, pz);
      root.add(mesh);
      return mesh;
    };
    add(4.2, 0.1, 3.6, 0, 0.05, 0);
    add(4.2, 2.4, 0.16, 0, 1.2, -1.8);
    add(0.16, 2.4, 3.6, -2.1, 1.2, 0);
    add(0.16, 2.4, 3.6, 2.1, 1.2, 0);
    add(1.5, 2.4, 0.16, -1.35, 1.2, 1.8);
    add(1.5, 2.4, 0.16, 1.35, 1.2, 1.8);
    add(1.2, 0.4, 0.16, 0, 2.2, 1.8);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.1, 4), new THREE.MeshLambertMaterial({ color: 0x3f3a34 }));
    roof.position.set(0, 2.9, 0);
    roof.rotation.y = Math.PI / 4;
    root.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.06), new THREE.MeshLambertMaterial({ color: 0x4a3424 }));
    door.position.set(0, 1.05, 1.82);
    root.add(door);
    const windows = [];
    for (const sx of [-1.2, 1.2]) {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.04), new THREE.MeshLambertMaterial({ color: 0x4d5c5a }));
      glass.position.set(sx, 1.5, 1.84);
      root.add(glass);
      windows.push({ mesh: glass, boarded: false, houseId: 'courtyard-cottage' });
    }
    this.group.add(root);
    this.windows.push(...windows);
    return { id: 'courtyard-cottage', root, door, windows, x, z };
  }

  setCourtyardVisible(on) {
    if (this.group) this.group.visible = on;
    if (this.farming?.group) this.farming.group.visible = on;
  }

  resolveCollision(x, z) {
    return this.fortification ? this.fortification.resolve(x, z) : { x, z };
  }

  cycleKind() {
    this.kindIndex = (this.kindIndex + 1) % BUILD_KINDS.length;
    this.buildKind = BUILD_KINDS[this.kindIndex];
    return this.buildKind;
  }

  update(ctx) {
    const { dt, input, grab, inventory, player, presenting, yaw, toast, world, audio, survival } = ctx;
    if (this.farming) this.farming.update(dt, !!ctx.raining);
    this.collectBenchItems(inventory);

    if (input.right.secondary || input.keys?.has?.('KeyB')) {
      if (!this._cycleLatch) {
        const kind = this.cycleKind();
        toast(`Build piece: ${kind}`);
        this._cycleLatch = true;
        input.keys?.delete?.('KeyB');
      }
    } else this._cycleLatch = false;

    const trigger = input.left.trigger > 0.75 || input.right.trigger > 0.75 || input.keys?.has?.('KeyP');
    const hammerSwing = this.tools.heldOf(grab, 'hammer') && this.tools.swinging(grab, 1.55);
    this.updateGhost(grab, player, presenting, yaw);

    if (this.tryConsumeFood(grab, player, presenting, survival, toast, trigger)) {
      input.useConsumed = true;
      return;
    }

    if (!trigger && !hammerSwing) {
      this._latch = false;
      this._swingLatch = false;
      return;
    }
    if (trigger && this._latch) return;
    if (hammerSwing && this._swingLatch && !trigger) return;
    if (trigger) this._latch = true;
    if (hammerSwing) this._swingLatch = true;
    if (input.keys?.has?.('KeyP')) input.keys.delete('KeyP');

    const tool = this.tools.toolOf(grab);
    const held = grab.held[0] || grab.held[1];
    const heldItem = held?.userData.item;
    player.handWorldPosition(grab.held[0] ? 0 : 1, presenting, this._hand);

    if (this.handleFarm(heldItem, inventory, player, toast, trigger, survival)) {
      input.useConsumed = true;
      return;
    }
    if (this.handleCraft(grab, inventory, player, tool, toast)) {
      input.useConsumed = true;
      audio?.cue(210, 0.06);
      return;
    }
    if (this.handleSaw(grab, inventory, toast)) {
      input.useConsumed = true;
      audio?.cue(180, 0.08);
      return;
    }
    if (this.handleRepairOrDismantle(tool, player, inventory, toast)) {
      input.useConsumed = true;
      audio?.cue(160, 0.05);
      return;
    }
    if (this.handleFortifyExisting(grab, inventory, player, world, tool, toast)) {
      input.useConsumed = true;
      audio?.cue(150, 0.06);
      return;
    }
    if (!this.pending && this.handleClaim(tool, player, world, toast)) {
      input.useConsumed = true;
      return;
    }
    if (this.handleConstruct(grab, inventory, player, presenting, yaw, tool, toast, hammerSwing || trigger)) {
      input.useConsumed = true;
      audio?.cue(140, 0.05);
      return;
    }
    if (this.handleBedSleep(player, survival, toast, trigger)) {
      input.useConsumed = true;
      return;
    }
    if (this.handleOpenBuilt(player, toast, trigger, grab)) {
      input.useConsumed = true;
    }
  }

  updateGhost(grab, player, presenting, yaw) {
    if (!this.ghost) return;
    const tool = this.tools.toolOf(grab);
    const holdingMat = grab.held.some((m) => ['plank', 'timber', 'nails', 'screws'].includes(m?.userData.item?.type));
    if (!tool && !holdingMat) {
      this.ghost.visible = false;
      return;
    }
    const pos = player.rig.position.clone();
    pos.x += Math.sin(yaw) * 1.5;
    pos.z += Math.cos(yaw) * -1.5;
    pos.y = 1.1;
    const snapped = this.fortification.snap(pos, yaw, this.buildKind);
    this.ghost.position.copy(snapped.position);
    this.ghost.rotation.y = snapped.yaw;
    this.ghost.visible = true;
    this._snap = snapped;
  }

  handleConstruct(grab, inventory, player, presenting, yaw, tool, toast, acting) {
    if (!acting) return false;
    const holdingBuild = tool === 'hammer' || tool === 'saw' || grab.held.some((m) => m?.userData.item?.type === 'plank');
    if (!holdingBuild && !this.pending) return false;

    if (!this.pending) {
      if (!this.hasMaterials(inventory, this.buildKind)) {
        toast(`Need materials for ${this.buildKind}.`);
        return true;
      }
      const snap = this._snap || { position: player.rig.position.clone(), yaw };
      this.pending = {
        kind: this.buildKind,
        position: snap.position.clone(),
        yaw: snap.yaw,
        hits: 0,
        need: FINISH_TOOL[this.buildKind] ? 2 : 2
      };
      toast(`Aligned ${this.buildKind}. Hammer to fasten.`);
      return true;
    }

    const finishTools = FINISH_TOOL[this.pending.kind] || ['hammer'];
    if (tool && !finishTools.includes(tool) && tool !== 'hammer') {
      toast(`Use ${finishTools.join(' or ')} to finish.`);
      return true;
    }
    this.pending.hits += 1;
    if (this.pending.hits < this.pending.need) {
      toast(`Fastening ${this.pending.kind} (${this.pending.hits}/${this.pending.need}).`);
      return true;
    }
    if (!this.consumeMaterials(inventory, this.pending.kind)) {
      toast('Materials missing.');
      this.pending = null;
      return true;
    }
    this.fortification.place(this.pending.position, this.pending.yaw, this.pending.kind);
    toast(`${this.pending.kind} completed.`);
    this.pending = null;
    return true;
  }

  handleFortifyExisting(grab, inventory, player, world, tool, toast) {
    const plank = grab.held.find((m) => m?.userData.item?.type === 'plank');
    if (!plank) return false;
    const windows = [...this.windows, ...(world?.chunks?.windows || [])];
    for (const win of windows) {
      if (win.boarded) continue;
      const p = win.mesh.getWorldPosition(this._hand.clone());
      if (plank.position.distanceTo(p) < 0.85 || player.rig.position.distanceTo(p) < 1.5) {
        if (tool !== 'hammer' && !this.tools.heldOf(grab, 'hammer')) {
          toast('Hold a hammer to board the window.');
          return true;
        }
        inventory.consume(plank.userData.item);
        win.boarded = true;
        this.fortification.place(p, 0, 'windowboard', { houseId: win.houseId });
        toast('Window barricaded.');
        return true;
      }
    }
    const doors = [];
    if (this.claimHouse) doors.push({ mesh: this.claimHouse.door, houseId: this.claimHouse.id });
    for (const door of world?.chunks?.doors || []) doors.push({ mesh: door.mesh, houseId: 'village' });
    for (const door of doors) {
      const p = door.mesh.getWorldPosition(this._hand.clone());
      if (plank.position.distanceTo(p) < 0.9 || player.rig.position.distanceTo(p) < 1.5) {
        if (!this.tools.heldOf(grab, 'hammer')) {
          toast('Hold a hammer to reinforce the door.');
          return true;
        }
        inventory.consume(plank.userData.item);
        this.fortification.place(p, 0, 'doorbrace', { houseId: door.houseId });
        toast('Door reinforced.');
        return true;
      }
    }
    return false;
  }

  handleClaim(tool, player, world, toast) {
    if (tool !== 'hammer') return false;
    if (this.claimHouse && player.rig.position.distanceTo(this.claimHouse.root.position) < 3.2) {
      this.fortification.claim(this.claimHouse.id);
      toast('Claimed the courtyard cottage.');
      return true;
    }
    if (world?.mode === 'village' || world?.mode === 'county') {
      for (const b of world.chunks.buildings) {
        if (Math.hypot(player.rig.position.x - b.x, player.rig.position.z - b.z) < 5.5) {
          this.fortification.claim(`${b.x.toFixed(1)},${b.z.toFixed(1)}`);
          toast('Claimed this house.');
          return true;
        }
      }
    }
    return false;
  }

  handleRepairOrDismantle(tool, player, inventory, toast) {
    const piece = this.fortification.nearest(player.rig.position);
    if (!piece) return false;
    if (tool === 'hammer' && piece.hp < piece.maxHp) {
      this.fortification.repair(piece);
      toast('Repaired structure.');
      return true;
    }
    if (tool === 'crowbar') {
      const kind = this.fortification.dismantle(piece, true);
      const drop = player.rig.position.clone();
      drop.x += 0.4;
      drop.y = 0.2;
      inventory.spawn('plank', drop);
      if (kind === 'door' || kind === 'window' || kind === 'gate') inventory.spawn('screws', drop.clone().add({ x: 0.2, y: 0, z: 0.1 }));
      toast('Dismantled and recovered materials.');
      return true;
    }
    return false;
  }

  handleSaw(grab, inventory, toast) {
    const saw = this.tools.heldOf(grab, 'saw') || this.tools.heldOf(grab, 'axe');
    const timber = grab.held.find((m) => m?.userData.item?.type === 'timber');
    if (!saw || !timber) return false;
    if (saw.position.distanceTo(timber.position) > 0.55) return false;
    inventory.consume(timber.userData.item);
    const p = timber.position.clone();
    inventory.spawn('plank', { x: p.x + 0.2, y: 0.08, z: p.z });
    inventory.spawn('plank', { x: p.x - 0.2, y: 0.08, z: p.z });
    toast('Sawed timber into planks.');
    return true;
  }

  handleCraft(grab, inventory, player, tool, toast) {
    if (!this.workbench || player.rig.position.distanceTo(this.workbench.position) > 1.7) return false;
    if (tool === 'hammer') {
      const repaired = this.crafting.repairHeld(grab);
      if (repaired) {
        toast('Weapon repaired at the bench.');
        return true;
      }
    }
    const types = this.benchItems.map((item) => item.type);
    const recipe = this.crafting.match(types, tool);
    if (!recipe) return false;
    for (const input of recipe.inputs) {
      const item = this.benchItems.find((b) => b.type === input);
      if (item) inventory.consume(item);
    }
    const count = recipe.count || 1;
    for (let i = 0; i < count; i++) {
      inventory.spawn(recipe.output, {
        x: this.workbench.position.x + 0.15 * i,
        y: 0.95,
        z: this.workbench.position.z
      });
    }
    this.benchItems = [];
    toast(`Crafted ${recipe.output}.`);
    return true;
  }

  collectBenchItems(inventory) {
    if (!this.workbench) return;
    this.benchItems = inventory.records.filter((item) => {
      if (item.stored) return false;
      return item.mesh.position.distanceTo(this.workbench.position) < 0.85;
    });
  }

  handleFarm(heldItem, inventory, player, toast, trigger, survival) {
    if (!this.farming || !trigger) return false;
    const pos = player.rig.position;
    if (this.farming.near(this.farming.barrel.mesh, pos)) {
      if (heldItem?.type === 'bottle' || heldItem?.type === 'water') {
        if (this.farming.barrel.water < 0.08) {
          toast('Rain barrel is empty.');
          return true;
        }
        this.farming.barrel.water -= 0.12;
        heldItem.drink = 0.3;
        heldItem.type = 'water';
        toast('Filled a bottle from the rain barrel.');
        return true;
      }
      if (this.farming.barrel.water > 0.08) {
        this.farming.barrel.water -= 0.1;
        this.farming.tank.water = Math.min(1, this.farming.tank.water + 0.08);
        toast('Scooped rainwater into storage.');
        return true;
      }
      toast('Rain barrel is empty.');
      return true;
    }
    if (this.farming.near(this.farming.tank.mesh, pos) && (heldItem?.drink || heldItem?.type === 'bottle')) {
      if (this.farming.tank.water < 0.08) {
        toast('Water store is empty.');
        return true;
      }
      this.farming.tank.water -= 0.1;
      survival?.drink(0.28);
      toast('Drank from stored water.');
      return true;
    }
    const plot = this.farming.nearestPlot(pos);
    if (plot) {
      if (plot.growth >= 0.8) {
        this.farming.harvest(pos);
        inventory.spawn('greens', { x: pos.x + 0.3, y: 0.1, z: pos.z });
        toast('Harvested greens.');
        return true;
      }
      const seeds = heldItem?.type === 'seeds' ? heldItem : inventory.findLoose('seeds');
      if (this.farming.plant(pos, seeds)) {
        if (seeds) inventory.consume(seeds);
        toast('Planted seeds.');
        return true;
      }
    }
    if (this.farming.near(this.farming.generator.mesh, pos)) {
      if (heldItem?.type === 'fuel') {
        this.farming.generator.fuel = Math.min(1, this.farming.generator.fuel + 0.45);
        inventory.consume(heldItem);
        toast('Refuelled the generator.');
        return true;
      }
      this.farming.generator.on = !this.farming.generator.on;
      toast(this.farming.generator.on ? 'Generator running.' : 'Generator off.');
      return true;
    }
    if (this.farming.near(this.farming.stove.mesh, pos) && heldItem && (heldItem.food || heldItem.type === 'greens' || heldItem.type === 'ration' || heldItem.type === 'can')) {
      this.farming.stove.cooking = heldItem;
      this.farming.stove.timer = 0;
      heldItem.mesh.position.copy(this.farming.stove.mesh.position);
      heldItem.mesh.position.y += 0.3;
      toast('Cooking on the stove.');
      return true;
    }
    if (this.farming.near(this.farming.fridge.mesh, pos)) {
      toast(this.farming.fridge.powered ? 'Fridge is cold. Food keeps here.' : 'Fridge has no power.');
      return true;
    }
    if (this.farming.near(this.farming.pantry.mesh, pos)) {
      toast('Food store. Keep meals here.');
      return true;
    }
    return false;
  }

  handleBedSleep(player, survival, toast, trigger) {
    if (!trigger || !survival) return false;
    const beds = [this.bed, ...this.fortification.boards.filter((b) => b.kind === 'bed').map((b) => b.mesh)];
    for (const bed of beds) {
      if (bed && player.rig.position.distanceTo(bed.position) < 1.4) {
        survival.fatigue = Math.max(0, survival.fatigue - 0.7);
        survival.health = Math.min(1, survival.health + 0.12);
        survival.stamina = 1;
        if (survival.sleep) survival.sleep();
        toast('Slept. Fatigue eased and time passed.');
        return true;
      }
    }
    return false;
  }

  handleOpenBuilt(player, toast, trigger, grab) {
    if (!trigger || grab.held[0] || grab.held[1]) return false;
    const piece = this.fortification.nearest(player.rig.position, 1.5, ['door', 'gate']);
    if (!piece) return false;
    const open = this.fortification.toggleOpen(piece);
    toast(open ? `${piece.kind} opened.` : `${piece.kind} closed.`);
    return true;
  }

  tryConsumeFood(grab, player, presenting, survival, toast, trigger) {
    if (!survival || !trigger) return false;
    player.handWorldPosition(0, presenting, this._hand);
    player.handWorldPosition(1, presenting, this._head);
    const head = player.rig.position.clone();
    head.y = player.rig.userData.eyeHeight || 1.7;
    for (const mesh of grab.held) {
      const item = mesh?.userData.item;
      if (!item) continue;
      if (mesh.position.distanceTo(head) > 0.42) continue;
      if (item.food) {
        survival.eat(item.spoiled ? item.food * 0.4 : item.food);
        mesh.userData.item.stored = true;
        item.slot = 'consumed';
        mesh.visible = false;
        grab.held[grab.held.indexOf(mesh)] = null;
        mesh.userData.heldBy = -1;
        toast(item.spoiled ? 'Ate spoiled food.' : 'Ate.');
        return true;
      }
      if (item.drink) {
        survival.drink(item.drink);
        item.stored = true;
        item.slot = 'consumed';
        mesh.visible = false;
        grab.held[grab.held.indexOf(mesh)] = null;
        mesh.userData.heldBy = -1;
        toast('Drank.');
        return true;
      }
    }
    return false;
  }

  hasMaterials(inventory, kind) {
    const cost = MATERIAL_COST[kind] || { plank: 1 };
    for (const [type, n] of Object.entries(cost)) {
      const have = inventory.records.filter((item) => item.type === type && !item.stored).length;
      if (have < n) return false;
    }
    return true;
  }

  consumeMaterials(inventory, kind) {
    if (!this.hasMaterials(inventory, kind)) return false;
    const cost = MATERIAL_COST[kind] || { plank: 1 };
    for (const [type, n] of Object.entries(cost)) {
      let left = n;
      for (const item of inventory.records) {
        if (left <= 0) break;
        if (item.type === type && !item.stored) {
          inventory.consume(item);
          left -= 1;
        }
      }
    }
    return true;
  }
}
