import * as THREE from 'three';

/** Fictional pistol: physical magazine, chambering, recoil, scarce ammo. */
export class FirearmGameplay {
  constructor() {
    this.ammo = 0;
    this.reserve = 0;
    this.magSize = 6;
    this.cooldown = 0;
    this.condition = 1;
    this.recoil = 0;
    this.chambered = false;
    this.magIn = false;
    this.slideBack = 0;
    this._origin = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._to = new THREE.Vector3();
    this._well = new THREE.Vector3();
    this._slide = new THREE.Vector3();
  }

  giveStarter(rounds = 3) {
    this.ammo = Math.min(this.magSize, rounds);
    this.reserve = 0;
    this.magIn = true;
    this.chambered = this.ammo > 0;
  }

  update(dt, grab) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.slideBack = Math.max(0, this.slideBack - dt * 8);
    if (grab) {
      for (const mesh of grab.held) {
        if (mesh?.userData.item?.type === 'pistol' && this.recoil > 0) {
          mesh.position.z += this.recoil * 0.018;
          mesh.rotation.x -= this.recoil * 0.11;
        }
      }
    }
  }

  magWell(pistolMesh, out = this._well) {
    out.set(0, -0.07, 0.01).applyQuaternion(pistolMesh.quaternion).add(pistolMesh.position);
    return out;
  }

  slidePoint(pistolMesh, out = this._slide) {
    out.set(0, 0.05, -0.04).applyQuaternion(pistolMesh.quaternion).add(pistolMesh.position);
    return out;
  }

  ejectMagazine(magazineItem) {
    if (!this.magIn) return null;
    this.magIn = false;
    const leftover = this.ammo;
    this.ammo = 0;
    this.chambered = false;
    if (magazineItem) magazineItem.ammo = leftover;
    return { ejected: true, ammo: leftover };
  }

  insertMagazine(magazineItem) {
    if (!magazineItem || this.magIn) return false;
    if ((magazineItem.ammo ?? 0) <= 0) return false;
    this.magIn = true;
    this.ammo = Math.min(this.magSize, magazineItem.ammo);
    magazineItem.ammo = 0;
    magazineItem.inserted = true;
    return true;
  }

  tryInsertFromHand(pistolMesh, magMesh) {
    if (!pistolMesh || !magMesh || this.magIn) return false;
    this.magWell(pistolMesh, this._well);
    if (magMesh.position.distanceTo(this._well) > 0.16) return false;
    return this.insertMagazine(magMesh.userData.item);
  }

  tryChamber(pistolMesh, otherHand, otherVel) {
    if (!pistolMesh || this.chambered || !this.magIn || this.ammo <= 0) return false;
    this.slidePoint(pistolMesh, this._slide);
    if (otherHand.distanceTo(this._slide) > 0.18) return false;
    if (otherVel.length() < 0.55) return false;
    this.chambered = true;
    this.slideBack = 1;
    return true;
  }

  reloadFromMagazine(magazineItem) {
    return this.insertMagazine(magazineItem);
  }

  reload() {
    if (this.reserve <= 0 || this.ammo >= this.magSize) return false;
    const need = this.magSize - this.ammo;
    const take = Math.min(need, this.reserve);
    this.ammo += take;
    this.reserve -= take;
    this.magIn = true;
    this.chambered = true;
    return true;
  }

  fire(pistolMesh, camera, zombies, react) {
    if (this.cooldown > 0 || this.condition <= 0) return null;
    if (!this.magIn || !this.chambered || this.ammo <= 0) {
      return { hit: false, dry: true, firearm: true, ammo: this.ammo, chambered: this.chambered, magIn: this.magIn };
    }
    this.ammo -= 1;
    this.chambered = this.ammo > 0;
    this.cooldown = 0.32;
    this.recoil = 1;
    this.slideBack = 1;
    this.condition = Math.max(0, this.condition - 0.012);

    if (pistolMesh) {
      pistolMesh.getWorldPosition(this._origin);
      this._dir.set(0, 0, -1).applyQuaternion(pistolMesh.quaternion).normalize();
    } else {
      camera.getWorldPosition(this._origin);
      camera.getWorldDirection(this._dir);
      this._dir.normalize();
    }

    let best = null;
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      this._to.set(z.x - this._origin.x, (z.y || 0) + 1.2 - this._origin.y, z.z - this._origin.z);
      const dist = this._to.length();
      if (dist > 22 || dist < 0.2) continue;
      this._to.multiplyScalar(1 / dist);
      const align = this._to.dot(this._dir);
      if (align > 0.92) {
        if (!best || dist < best._shotD) {
          best = z;
          best._shotD = dist;
        }
      }
    }
    if (!best) return { hit: false, ammo: this.ammo, firearm: true, chambered: this.chambered };
    const dist = best._shotD;
    const headY = (best.y || 0) + 1.55;
    const zone = Math.abs((this._origin.y + this._dir.y * dist) - headY) < 0.22 ? 'head' : 'body';
    const force = zone === 'head' ? 3 : dist < 10 ? 2 : 1;
    react(best, force, { zone, dirX: this._dir.x, dirZ: this._dir.z, firearm: true });
    return { hit: true, ammo: this.ammo, zombie: best, firearm: true, zone, chambered: this.chambered };
  }
}
