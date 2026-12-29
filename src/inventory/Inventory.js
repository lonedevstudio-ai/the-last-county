import { ItemManager } from './ItemManager.js';
import { EquipmentSlots } from './EquipmentSlots.js';
import { Backpack } from './Backpack.js';

const SAVE_KEY = 'tlc-inventory-v1';

/** Physical inventory: slots, backpack, weight, drop, persistence. */
export class Inventory {
  constructor(scene, rig, grab) {
    this.scene = scene;
    this.rig = rig;
    this.grab = grab;
    this.items = new ItemManager();
    this.slots = new EquipmentSlots(rig);
    this.backpack = new Backpack(rig, scene);
    this.records = [];
    this.armor = null;
  }

  spawnStarterItems(origin = { x: -18, y: 0, z: -28 }) {
    const placements = [
      ['crate', 0.6, 0.16, 4.6],
      ['brick', -0.5, 0.05, 4.7],
      ['can', 0.15, 0.07, 4.3],
      ['plank', -0.1, 0.02, 4.0],
      ['plank', -0.35, 0.02, 4.05],
      ['timber', 1.7, 0.06, 4.4],
      ['bottle', 0.9, 0.11, 4.2],
      ['water', 1.05, 0.1, 4.15],
      ['ration', 0.35, 0.04, 4.8],
      ['bat', 1.2, 0.08, 4.5],
      ['hammer', -0.8, 0.06, 4.4],
      ['pipe', 0.5, 0.05, 3.9],
      ['crowbar', -1.1, 0.05, 3.8],
      ['shovel', 1.5, 0.05, 3.7],
      ['axe', -1.4, 0.05, 4.1],
      ['pan', 0.2, 0.05, 3.6],
      ['pistol', 1.0, 0.08, 3.5],
      ['knife', 0.85, 0.04, 3.55],
      ['magazine', 1.15, 0.05, 3.45],
      ['ammo', 1.28, 0.04, 3.4],
      ['saw', -0.3, 0.05, 3.4],
      ['screwdriver', 0.7, 0.04, 3.3],
      ['drill', -0.6, 0.08, 3.3],
      ['gloves', 1.3, 0.04, 3.2],
      ['sleeves', -1.2, 0.05, 3.2],
      ['guards', 0.9, 0.05, 3.1],
      ['jacket', -0.2, 0.08, 3.0],
      ['belt', 0.4, 0.04, 3.0],
      ['seeds', 1.6, 0.04, 3.0],
      ['nails', -1.55, 0.04, 3.0],
      ['screws', -1.7, 0.04, 3.05],
      ['cloth', 0.05, 0.03, 2.9],
      ['antiseptic', 0.2, 0.07, 2.85],
      ['fuel', -0.9, 0.12, 2.8],
      ['torch', 0.55, 0.05, 2.8]
    ];
    for (const [type, x, y, z] of placements) {
      this.spawn(type, {
        x: origin.x + x * 0.42,
        y: (origin.y || 0) + y,
        z: origin.z + (z - 3.8) * 0.38
      });
    }
  }

  spawn(type, position) {
    const item = this.items.create(type, position);
    this.grab.addProp(item.mesh, item.radius);
    this.records.push(item);
    return item;
  }

  findLoose(type) {
    return this.records.find((item) => item.type === type && !item.stored && !item.broken);
  }

  consume(item) {
    if (!item) return false;
    item.stored = true;
    item.slot = 'consumed';
    item.mesh.visible = false;
    item.mesh.userData.heldBy = -1;
    item.mesh.userData.velocity.set(0, 0, 0);
    return true;
  }

  carryMass() {
    let mass = 0;
    for (const item of this.records) {
      if (item.stored) mass += item.mass;
    }
    if (this.backpack.heldBy < 0 && this.backpack.mesh.parent === this.rig) mass += 1.1;
    return mass;
  }

  onRelease(mesh, handPos) {
    const item = mesh.userData.item;
    if (!item) return false;
    if (this.armor && this.armor.tryEquip(item, this.rig.position)) {
      this.save();
      return true;
    }
    if (this.backpack.tryStore(item)) {
      this.save();
      return true;
    }
    if (this.holsters && this.holsters.tryStow(item, this.slots)) {
      this.save();
      return true;
    }
    if (this.slots.tryAttach(item)) {
      this.save();
      return true;
    }
    return false;
  }

  tryGrabBackpack(handIndex, handPos) {
    if (this.backpack.heldBy >= 0) return false;
    if (handPos.distanceTo(this.backpack.worldPosition()) > 0.32) return false;
    this.backpack.grab(handIndex);
    return true;
  }

  update(dt, input, player, presenting) {
    this.slots.update();
    this.backpack.update(dt);
    for (let i = 0; i < 2; i++) {
      const grip = i === 0 ? input.left.grip : input.right.grip;
      const trigger = i === 0 ? input.left.trigger : input.right.trigger;
      const pos = player.handWorldPosition(i, presenting, this.backpack._world);
      if (this.backpack.heldBy === i) {
        this.backpack.follow(pos);
        if (trigger > 0.7 && !this._trigLatch) {
          this.backpack.toggleOpen();
          this._trigLatch = true;
        }
        if (trigger < 0.3) this._trigLatch = false;
        if (grip < 0.4) {
          if (pos.distanceTo(this.rig.position) < 0.55) this.backpack.returnToShoulder();
          else this.backpack.drop(this.grab.handVel[i]);
        }
      } else if (grip > 0.65 && !this.grab.held[i]) {
        this.tryGrabBackpack(i, pos);
      }
    }
  }

  save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      items: this.items.serialize(),
      backpackOpen: this.backpack.open
    }));
  }

  load() {
    try {
      return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    } catch {
      return null;
    }
  }
}
