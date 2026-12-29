import * as THREE from 'three';

/** Fictional held firearm: magazine, physical reload, recoil, condition, scarce ammo. */
export class FirearmGameplay {
  constructor() {
    this.ammo = 0;
    this.reserve = 0;
    this.magSize = 6;
    this.cooldown = 0;
    this.condition = 1;
    this.recoil = 0;
    this._origin = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._to = new THREE.Vector3();
  }

  giveStarter() {
    this.ammo = this.magSize;
    this.reserve = 6;
  }

  update(dt, grab) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoil = Math.max(0, this.recoil - dt * 5);
    if (grab) {
      for (const mesh of grab.held) {
        if (mesh?.userData.item?.type === 'pistol' && this.recoil > 0) {
          mesh.position.z += this.recoil * 0.012;
          mesh.rotation.x -= this.recoil * 0.08;
        }
      }
    }
  }

  reloadFromMagazine(magazineItem) {
    if (!magazineItem || magazineItem.ammo <= 0) return false;
    if (this.ammo >= this.magSize) return false;
    const need = this.magSize - this.ammo;
    const take = Math.min(need, magazineItem.ammo);
    this.ammo += take;
    magazineItem.ammo -= take;
    if (magazineItem.ammo <= 0) {
      magazineItem.stored = true;
      magazineItem.slot = 'consumed';
      magazineItem.mesh.visible = false;
    }
    return true;
  }

  reload() {
    if (this.reserve <= 0 || this.ammo >= this.magSize) return false;
    const need = this.magSize - this.ammo;
    const take = Math.min(need, this.reserve);
    this.ammo += take;
    this.reserve -= take;
    return true;
  }

  fire(pistolMesh, camera, zombies, react) {
    if (this.cooldown > 0 || this.ammo <= 0 || this.condition <= 0) return null;
    this.ammo -= 1;
    this.cooldown = 0.38;
    this.recoil = 1;
    this.condition = Math.max(0, this.condition - 0.012);

    if (pistolMesh) pistolMesh.getWorldPosition(this._origin);
    else camera.getWorldPosition(this._origin);
    camera.getWorldDirection(this._dir);
    this._dir.normalize();

    let best = null;
    let bestScore = 0.22;
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      this._to.set(z.x - this._origin.x, (z.y || 0) + 1.2 - this._origin.y, z.z - this._origin.z);
      const dist = this._to.length();
      if (dist > 22 || dist < 0.2) continue;
      this._to.multiplyScalar(1 / dist);
      const align = this._to.dot(this._dir);
      const score = (1 - align) + dist * 0.004;
      if (align > 0.92 && score < bestScore + 1) {
        if (!best || dist < best._shotD) {
          best = z;
          best._shotD = dist;
        }
      }
    }
    if (!best) return { hit: false, ammo: this.ammo, firearm: true };
    const dist = best._shotD;
    react(best, dist < 10 ? 2 : 1);
    return { hit: true, ammo: this.ammo, zombie: best, firearm: true };
  }
}
