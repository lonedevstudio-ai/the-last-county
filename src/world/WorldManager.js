import * as THREE from 'three';
import { Terrain } from './Terrain.js';
import { BuildingManager } from './BuildingManager.js';
import { Weather } from './Weather.js';
import { DayNightCycle } from './DayNightCycle.js';
import { ChunkManager } from './ChunkManager.js';
import { Navigation } from './Navigation.js';
import { ContainerManager } from '../loot/ContainerManager.js';
import { WorldInteract } from './WorldInteract.js';
import { terrainHeight } from './Noise.js';
import { resolveBuildingCollision } from './BuildingFactory.js';

/** Courtyard test plus streamed Harrow End village. */
export class WorldManager {
  constructor(scene) {
    this.scene = scene;
    this.mode = 'courtyard';
    this.containers = new ContainerManager();
    this.chunks = new ChunkManager(scene, this.containers);
    this.navigation = new Navigation();
    this.interact = new WorldInteract();
    this.courtyard = new THREE.Group();
    scene.add(this.courtyard);
    this.terrain = new Terrain(this.courtyard);
    this.buildings = new BuildingManager(this.courtyard);
    this.weather = new Weather(scene);
    this.dayNight = new DayNightCycle(scene);
    scene.background = new THREE.Color(0x7a8074);
    scene.fog = new THREE.Fog(0x7a8074, 22, 78);

    const hemi = new THREE.HemisphereLight(0xc5cbbd, 0x4a463c, 1.05);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xe4dcc8, 0.95);
    sun.position.set(8, 16, 6);
    scene.add(sun);
    this.sun = sun;
    this.chunks.setEnabled(false);
  }

  setMode(mode) {
    this.mode = mode;
    const village = mode === 'village';
    this.courtyard.visible = !village;
    this.chunks.setEnabled(village);
    this.navigation.village = village;
    this.scene.fog.near = village ? 40 : 22;
    this.scene.fog.far = village ? 180 : 78;
  }

  update(dt, player) {
    this.weather.update(dt);
    this.dayNight.update(dt);
    if (this.mode === 'village' && player) {
      this.chunks.update(player.x, player.z);
      for (const door of this.chunks.doors) door.update(dt);
      player.y = terrainHeight(player.x, player.z);
    }
  }

  resolvePlayer(x, z) {
    if (this.mode !== 'village') return { x, z };
    return resolveBuildingCollision(x, z, this.chunks.buildings);
  }
}
