import * as THREE from 'three';
import { COURTYARD } from '../config.js';

/** Courtyard ground for the Phase 1–2 test. Full terrain streaming is Phase 5. */
export class Terrain {
  constructor(scene) {
    this.scene = scene;
    this.parent = scene;
    const size = COURTYARD.size;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size, 1, 1),
      new THREE.MeshLambertMaterial({ color: 0x4a4c44 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const markings = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, size * 0.7),
      new THREE.MeshLambertMaterial({ color: 0x8a8674 })
    );
    markings.rotation.x = -Math.PI / 2;
    markings.position.y = 0.01;
    scene.add(markings);

    this.ground = ground;
  }
}
