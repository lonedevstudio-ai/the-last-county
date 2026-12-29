import * as THREE from 'three';

/** Trigger / KeyR interaction for doors, containers, windows, switches and shelves. */
export class WorldInteract {
  constructor() {
    this._pos = new THREE.Vector3();
    this._latch = false;
  }

  update(input, camera, world, toast, player = null, inventory = null, grab = null) {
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

    for (const win of world.chunks.windows) {
      if (win.boarded) continue;
      const p = win.mesh.getWorldPosition(this._pos.clone());
      if (p.distanceTo(this._pos) < 1.5 && player) {
        const outward = player.rig.position.clone().sub(p).setY(0).normalize();
        player.rig.position.addScaledVector(outward, -1.4);
        toast('Climbed through the window.');
        return;
      }
    }

    let switched = false;
    world.chunks.root.traverse((obj) => {
      if (switched || !obj.userData?.lightSwitch) return;
      if (obj.getWorldPosition(this._pos.clone()).distanceTo(this._pos) < 1.6) {
        const sw = obj.userData.lightSwitch;
        sw.on = !sw.on;
        sw.light.intensity = sw.on ? 0.9 : 0;
        toast(sw.on ? 'Light on.' : 'Light off.');
        switched = true;
      }
    });
    if (switched) return;

    if (inventory && grab) {
      const held = grab.held[0] || grab.held[1];
      if (held?.userData.item) {
        world.chunks.root.traverse((obj) => {
          if (!obj.userData?.shelf) return;
          const p = obj.getWorldPosition(this._pos.clone());
          if (p.distanceTo(held.position) < 0.7) {
            held.position.copy(p);
            held.position.y += 0.08;
            held.userData.heldBy = -1;
            grab.held[0] = grab.held[0] === held ? null : grab.held[0];
            grab.held[1] = grab.held[1] === held ? null : grab.held[1];
            toast('Placed item on the shelf.');
          }
        });
      }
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
