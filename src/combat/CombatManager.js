import * as THREE from 'three';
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
    this.firearm.giveStarter();
    this._hand = new THREE.Vector3();
    this._other = new THREE.Vector3();
    this.triggerLatch = false;
  }

  holdingFirearm(grab) {
    return [grab.held[0], grab.held[1]].some((mesh) => mesh?.userData.item?.type === 'pistol');
  }

  pistolMesh(grab) {
    return [grab.held[0], grab.held[1]].find((mesh) => mesh?.userData.item?.type === 'pistol') || null;
  }

  magazineMesh(grab) {
    return [grab.held[0], grab.held[1]].find((mesh) => mesh?.userData.item?.type === 'magazine' || mesh?.userData.item?.type === 'ammo') || null;
  }

  twoHanded(grab) {
    return !!(grab.support && grab.support.mesh);
  }

  blocking(grab, eyeY, player, presenting) {
    const pos = player?.rig?.position;
    if (this.melee.isBlocking(grab.held[0], eyeY, pos) || this.melee.isBlocking(grab.held[1], eyeY, pos)) return true;
    if (!player) return false;
    for (let i = 0; i < 2; i++) {
      if (grab.held[i]) continue;
      player.handWorldPosition(i, presenting, this._hand);
      if (this.melee.emptyHandBlock(this._hand, eyeY, pos)) return true;
    }
    return false;
  }

  update(dt, grab, zombies, react, camera, input, player, presenting) {
    this.melee.update(dt);
    this.firearm.update(dt, grab);
    const hits = [];
    const two = this.twoHanded(grab);
    for (let i = 0; i < 2; i++) {
      const held = grab.held[i];
      if (held) {
        if (held.userData.item?.type === 'pistol') continue;
        held.userData.combatScale = grab.combatScale?.[i] ?? 1;
        const hit = this.melee.tryHit(held, grab.handVel[i], zombies, (z, force) => this.damage.apply(z, force, react), two);
        if (hit) hits.push(hit);
      } else {
        player.handWorldPosition(i, presenting, this._hand);
        const push = this.melee.tryPush(this._hand, grab.handVel[i], zombies, (z, force) => this.damage.apply(z, force, react));
        if (push) hits.push(push);
      }
    }

    const pistol = this.pistolMesh(grab);
    const mag = this.magazineMesh(grab);
    const trigger = input.right.trigger > 0.85 || input.left.trigger > 0.85 || input.keys?.has?.('KeyV');
    if (pistol && mag && pistol.position.distanceTo(mag.position) < 0.22 && trigger) {
      if (this.firearm.reloadFromMagazine(mag.userData.item)) {
        hits.push({ reload: true, ammo: this.firearm.ammo });
        input.useConsumed = true;
      }
    } else if (pistol && trigger && !this.triggerLatch) {
      const shot = this.firearm.fire(pistol, camera, zombies, (z, force) => this.damage.apply(z, force, react));
      if (shot) hits.push(shot);
      input.useConsumed = true;
      this.triggerLatch = true;
    }
    if (!trigger) this.triggerLatch = false;

    const debugReload = input.keys?.has?.('KeyR') && pistol && input.right.grip < 0.4;
    if (debugReload) {
      input.keys.delete('KeyR');
      if (this.firearm.reload()) hits.push({ reload: true, ammo: this.firearm.ammo });
    }
    return hits;
  }
}
