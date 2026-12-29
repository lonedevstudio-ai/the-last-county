import * as THREE from 'three';

/** Trigger / KeyR interaction for nearby doors and containers. */
export class WorldInteract {
  constructor() {
    this._pos = new THREE.Vector3();
    this._latch = false;
  }

  update(input, camera, world, toast) {
    if (input.useConsumed) return;
    const pressed = input.left.trigger > 0.7 || input.right.trigger > 0.7 || input.keys?.has?.('KeyR');
    if (!pressed) {
      this._latch = false;
      return;
    }
    if (this._latch) return;
    this._latch = true;
    camera.getWorldPosition(this._pos);

    let bestDoor = null;
    let bestD = 1.8;
    for (const door of world.chunks.doors) {
      const d = door.worldPosition(this._pos.clone()).distanceTo(this._pos);
      if (d < bestD) {
        bestDoor = door;
        bestD = d;
      }
    }
    if (bestDoor) {
      const open = bestDoor.toggle();
      toast(open ? 'Door opened.' : 'Door closed.');
      return;
    }

    let best = null;
    bestD = 1.7;
    for (const c of world.containers.containers) {
      const p = c.mesh.getWorldPosition(this._pos.clone());
      const d = p.distanceTo(this._pos);
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    }
    if (best) {
      const loot = world.containers.search(best);
      if (world.loot && world.inventory) {
        const origin = best.mesh.getWorldPosition(this._pos.clone());
        world.loot.reveal(best, world.inventory, origin);
        if (world.containers.saved[best.id]) {
          world.containers.saved[best.id].spawned = true;
          world.containers.persist();
        }
      }
      toast(best.searched ? `Searched: ${loot}` : 'Empty.');
    }
  }
}
