import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Asynchronous asset loading. Phase 1–2 geometry is procedural, so this
 * manager mainly records readiness and provides GLTF loading for later phases.
 */
export class AssetManager {
  constructor() {
    this.gltf = new GLTFLoader();
    this.cache = new Map();
    this.ready = false;
  }

  async loadGltf(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    const gltf = await this.gltf.loadAsync(url);
    this.cache.set(url, gltf);
    return gltf;
  }

  async preload(urls = []) {
    for (const url of urls) {
      await this.loadGltf(url);
    }
    this.ready = true;
  }

  markReady() {
    this.ready = true;
  }
}
