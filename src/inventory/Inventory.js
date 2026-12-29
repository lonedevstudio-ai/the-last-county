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
  }

  spawnStarterItems() {
    const placements = [
      ['crate', 0.6, 0.16, 4.6],
      ['brick', -0.5, 0.05, 4.7],
      ['can', 0.15, 0.07, 4.3],
      ['plank', -0.1, 0.02, 4.0],
      ['bottle', 0.9, 0.11, 4.2],
      ['ration', 0.35, 0.04, 4.8],
      ['bat', 1.2, 0.08, 4.5],
      ['hammer', -0.8, 0.06, 4.4],
      ['pipe', 0.5, 0.05, 3.9]
    ];
    for (const [type, x, y, z] of placements) {
      const item = this.items.create(type, { x, y, z });
      this.grab.addProp(item.mesh, item.radius);
      this.records.push(item);
    }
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
    if (this.backpack.tryStore(item)) {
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
