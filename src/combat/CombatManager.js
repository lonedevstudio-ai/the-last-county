import { Melee } from './Melee.js';
import { FirearmGameplay } from './FirearmGameplay.js';
import { DamageSystem } from './DamageSystem.js';
import { ProtectiveEquipment } from './ProtectiveEquipment.js';

export class CombatManager {
  constructor() {
    this.phase = 7;
    this.melee = new Melee();
    this.firearm = new FirearmGameplay();
    this.damage = new DamageSystem();
    this.armor = new ProtectiveEquipment();
    this.firearm.giveStarter(6);
  }

  update(dt, grab, zombies, react, camera, trigger) {
    this.melee.update(dt);
    this.firearm.update(dt);
    const hits = [];
    for (let i = 0; i < 2; i++) {
      const held = grab.held[i];
      if (!held) continue;
      const hit = this.melee.tryHit(held, grab.handVel[i], zombies, react);
      if (hit) hits.push(hit);
    }
    if (trigger && this.firearm.ammo > 0) {
      const shot = this.firearm.fire(camera.position, zombies, react);
      if (shot) hits.push(shot);
    }
    return hits;
  }
}
