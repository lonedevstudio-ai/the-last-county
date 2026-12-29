import * as THREE from 'three';
import { Terrain } from './Terrain.js';
import { BuildingManager } from './BuildingManager.js';
import { Weather } from './Weather.js';
import { DayNightCycle } from './DayNightCycle.js';
import { ChunkManager } from './ChunkManager.js';
import { Navigation } from './Navigation.js';

/** Courtyard test world. Chunk streaming and the 2 km map arrive in later phases. */
export class WorldManager {
  constructor(scene) {
    this.scene = scene;
    this.chunks = new ChunkManager();
    this.navigation = new Navigation();
    this.terrain = new Terrain(scene);
    this.buildings = new BuildingManager(scene);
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
  }

  update(dt) {
    this.weather.update(dt);
    this.dayNight.update(dt);
  }
}
