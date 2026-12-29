import * as THREE from 'three';

const STAB_TYPES = new Set(['knife', 'crowbar', 'screwdriver', 'axe']);

/**
 * Saints & Sinners style stab: a fast thrust into the head embeds the weapon.
 * The blade stays in until the player pulls it back out along the shaft.
 */
export class Stabbing {
  constructor() {
    this.embed = null;
    this._tip = new THREE.Vector3();
    this._axis = new THREE.Vector3();
    this._head = new THREE.Vector3();
    this._pull = new THREE.Vector3();
  }

  canStab(item) {
    return !!(item && STAB_TYPES.has(item.type) && !item.broken);
  }

  headPosition(zombie, out = this._head) {
    return out.set(zombie.x, (zombie.y || 0) + 1.58, zombie.z);
  }

  chestPosition(zombie, out = this._head) {
    return out.set(zombie.x, (zombie.y || 0) + 1.18, zombie.z);
  }

  tryEmbed(heldMesh, handVel, zombies, handIndex) {
    if (this.embed || !heldMesh) return null;
    const item = heldMesh.userData.item;
    if (!this.canStab(item)) return null;
    const speed = handVel.length();
    if (speed < 1.05) return null;
    this.weaponAxis(heldMesh, this._axis);
    const along = Math.max(handVel.dot(this._axis), handVel.dot(this._axis.clone().negate()));
    this.tipPosition(heldMesh, this._tip);
    let best = null;
    let bestD = 0.46;
    for (const z of zombies) {
      if (z.state === 'dead') continue;
      this.headPosition(z, this._head);
      const headD = Math.min(this._tip.distanceTo(this._head), heldMesh.position.distanceTo(this._head));
      this.chestPosition(z, this._pull);
      const chestD = Math.min(this._tip.distanceTo(this._pull), heldMesh.position.distanceTo(this._pull));
      const d = Math.min(headD, chestD + 0.08);
      if (d < bestD) {
        best = z;
        bestD = d;
      }
    }
    if (!best) return null;
    this.headPosition(best, this._head);
    const toward = this._head.clone().sub(heldMesh.position).normalize();
    if (along < 0.55 && handVel.dot(toward) < 0.75) return null;
    this.embed = {
      mesh: heldMesh,
      zombie: best,
      hand: handIndex,
      depth: 0.08,
      maxDepth: item.type === 'knife' || item.type === 'screwdriver' ? 0.16 : 0.2,
      startHealth: best.health
    };
    heldMesh.userData.embedded = true;
    return { stab: true, embedded: true, zombie: best, depth: this.embed.depth };
  }

  update(dt, grab, player, presenting, react) {
    if (!this.embed) return null;
    const { mesh, zombie, hand } = this.embed;
    if (!mesh || zombie.state === 'dead' || grab.held[hand] !== mesh) {
      this.releaseMesh();
      return { stab: true, slipped: true };
    }
    player.handWorldPosition(hand, presenting, this._pull);
    this.headPosition(zombie, this._head);
    this.weaponAxis(mesh, this._axis);
    const along = this._pull.clone().sub(this._head).dot(this._axis);
    const pushing = along < -0.02;
    if (pushing) this.embed.depth = Math.min(this.embed.maxDepth, this.embed.depth + dt * 0.35);
    mesh.position.copy(this._head).addScaledVector(this._axis, -this.embed.depth);
    mesh.userData.velocity.set(0, 0, 0);

    const pullSpeed = grab.handVel[hand].dot(this._axis.clone().negate());
    const pulled = this._pull.distanceTo(this._head) > 0.34 && pullSpeed > 0.85;
    if (this.embed.depth >= this.embed.maxDepth * 0.92) {
      react(zombie, 4, { zone: 'head', lethalHead: true, dirX: this._axis.x, dirZ: this._axis.z });
      const killed = zombie.health <= 0 || zombie.state === 'dead';
      if (killed) {
        this.releaseMesh();
        return { stab: true, killed: true, zombie, pulled: false };
      }
    }
    if (pulled) {
      const depth = this.embed.depth;
      this.releaseMesh();
      return { stab: true, pulled: true, zombie, depth };
    }
    return { stab: true, holding: true, zombie, depth: this.embed.depth };
  }

  releaseMesh() {
    if (this.embed?.mesh) this.embed.mesh.userData.embedded = false;
    this.embed = null;
  }

  tipPosition(mesh, out) {
    const item = mesh.userData.item;
    const reach = item?.type === 'axe' ? 0.38 : item?.type === 'crowbar' ? 0.34 : 0.16;
    this.weaponAxis(mesh, this._axis);
    return out.copy(mesh.position).addScaledVector(this._axis, reach);
  }

  weaponAxis(mesh, out) {
    out.set(0, 0, -1).applyQuaternion(mesh.quaternion).normalize();
    return out;
  }
}
