# Vendored Three.js

Three.js r188 (`three@0.188.0`) is vendored here so the game runs from static files with no CDN and no build step.

- `three.module.js` and `three.core.js` — WebGL renderer and core
- `addons/loaders/GLTFLoader.js` — glTF/GLB loading for later asset phases
- `addons/utils/BufferGeometryUtils.js` and `SkeletonUtils.js` — GLTFLoader dependencies
- `LICENSE` — MIT licence, copyright Three.js authors

Import map in `index.html`:

```json
{
  "three": "./vendor/three/three.module.js",
  "three/addons/": "./vendor/three/addons/"
}
```
