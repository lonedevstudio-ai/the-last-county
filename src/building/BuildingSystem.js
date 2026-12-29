import { Fortification } from './Fortification.js';
import { Crafting } from './Crafting.js';

export class BuildingSystem {
  constructor(scene) {
    this.phase = 8;
    this.fortification = scene ? new Fortification(scene) : null;
    this.crafting = new Crafting();
  }

  tryBarricade(inventory, position, yaw) {
    if (!this.crafting.craftBarricade(inventory)) return null;
    return this.fortification.place(position, yaw);
  }
}
