import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CHARACTER_MANIFEST = './assets/characters/manifest.json';

/**
 * GLB/glTF loading path for future character and prop assets.
 * Missing files fail softly so the procedural game still boots.
 */
export class AssetManager {
  constructor() {
    this.gltf = new GLTFLoader();
    this.cache = new Map();
    this.ready = false;
    this.characters = [];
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

  async loadCharacterManifest() {
    try {
      const res = await fetch(CHARACTER_MANIFEST);
      if (!res.ok) return [];
      const data = await res.json();
      const urls = data.characters || [];
      for (const url of urls) {
        try {
          const gltf = await this.loadGltf(url);
          this.characters.push(gltf);
        } catch {
          /* optional future asset */
        }
      }
      return this.characters;
    } catch {
      return [];
    }
  }

  markReady() {
    this.ready = true;
  }
}
