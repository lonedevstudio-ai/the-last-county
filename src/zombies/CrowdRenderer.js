import * as THREE from 'three';
import { BONE_COUNT, MAX_ZOMBIES, TEXELS_PER_BONE } from '../config.js';
import { PARENTS, createBindPose, computeWorldBind } from './ZombieSkeleton.js';
import { APPEARANCES } from './ZombieAppearances.js';

const VERT = `
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec3 color;
attribute float boneRow;
uniform sampler2D boneTexture;
uniform vec2 boneTextureSize;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorldPos;

mat4 readBone(float boneIndex, float row) {
  float x0 = (boneIndex * 4.0 + 0.5) / boneTextureSize.x;
  float x1 = (boneIndex * 4.0 + 1.5) / boneTextureSize.x;
  float x2 = (boneIndex * 4.0 + 2.5) / boneTextureSize.x;
  float x3 = (boneIndex * 4.0 + 3.5) / boneTextureSize.x;
  float y = (row + 0.5) / boneTextureSize.y;
  vec4 c0 = texture2D(boneTexture, vec2(x0, y));
  vec4 c1 = texture2D(boneTexture, vec2(x1, y));
  vec4 c2 = texture2D(boneTexture, vec2(x2, y));
  vec4 c3 = texture2D(boneTexture, vec2(x3, y));
  return mat4(c0, c1, c2, c3);
}

void main() {
  vColor = color;
  mat4 skin =
    skinWeight.x * readBone(skinIndex.x, boneRow) +
    skinWeight.y * readBone(skinIndex.y, boneRow) +
    skinWeight.z * readBone(skinIndex.z, boneRow) +
    skinWeight.w * readBone(skinIndex.w, boneRow);
  vec4 skinned = skin * vec4(position, 1.0);
  vec3 skinnedNormal = mat3(skin) * normal;
  vec4 world = instanceMatrix * skinned;
  vWorldPos = world.xyz;
  vNormal = normalize(mat3(instanceMatrix) * skinnedNormal);
  vec4 mvPosition = modelViewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const FRAG = `
uniform vec3 fogColor;
uniform float fogNear;
uniform float fogFar;
uniform vec3 lightDir;
uniform vec3 ambientColor;
uniform vec3 sunColor;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorldPos;

void main() {
  vec3 n = normalize(vNormal);
  float grit = fract(sin(dot(vWorldPos.xz + vWorldPos.y, vec2(12.9898, 78.233))) * 43758.5453);
  n = normalize(n + vec3(grit - 0.5, 0.0, grit - 0.5) * 0.08);
  float ndl = max(dot(n, normalize(lightDir)), 0.0);
  float hemi = 0.5 + 0.5 * n.y;
  float wrap = max(dot(n, normalize(lightDir)) * 0.5 + 0.5, 0.0);
  vec3 lit = vColor * (ambientColor * hemi + sunColor * ndl + vec3(0.1));
  lit *= 0.9 + grit * 0.12;
  lit += vColor * wrap * 0.06;
  lit = pow(max(lit, vec3(0.0)), vec3(0.88));
  float depth = length(vWorldPos - cameraPosition);
  float fog = clamp((depth - fogNear) / max(0.001, fogFar - fogNear), 0.0, 1.0);
  gl_FragColor = vec4(mix(lit, fogColor, fog), 1.0);
}
`;

/**
 * GPU-skinned instanced crowd. One InstancedMesh per appearance × LOD.
 * Bone matrices live in a shared float texture; no per-zombie lights.
 */
export class CrowdRenderer {
  constructor(scene, model) {
    this.scene = scene;
    this.model = model;
    this.texWidth = BONE_COUNT * TEXELS_PER_BONE;
    this.texHeight = MAX_ZOMBIES;
    this.boneData = new Float32Array(this.texWidth * this.texHeight * 4);
    this.boneTexture = new THREE.DataTexture(this.boneData, this.texWidth, this.texHeight, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.magFilter = THREE.NearestFilter;
    this.boneTexture.minFilter = THREE.NearestFilter;
    this.boneTexture.flipY = false;
    this.boneTexture.unpackAlignment = 1;
    this.boneTexture.needsUpdate = true;
    this.boneTexture.colorSpace = THREE.NoColorSpace;
    this.boneTexture.generateMipmaps = false;

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        boneTexture: { value: this.boneTexture },
        boneTextureSize: { value: new THREE.Vector2(this.texWidth, this.texHeight) },
        fogColor: { value: new THREE.Color(0x7a8074) },
        fogNear: { value: 22 },
        fogFar: { value: 78 },
        lightDir: { value: new THREE.Vector3(0.35, 0.82, 0.28) },
        ambientColor: { value: new THREE.Color(0.72, 0.74, 0.68) },
        sunColor: { value: new THREE.Color(0.78, 0.74, 0.64) }
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      lights: false
    });

    this.meshes = [];
    this.bind = [];
    this.localMat = new THREE.Matrix4();
    this.worldMats = Array.from({ length: BONE_COUNT }, () => new THREE.Matrix4());
    this.skinMat = new THREE.Matrix4();
    this.bindPos = new THREE.Vector3();
    this.bindQuat = new THREE.Quaternion();
    this.bindScale = new THREE.Vector3(1, 1, 1);
    this.bindEuler = new THREE.Euler(0, 0, 0, 'XYZ');
    this.instanceMatrix = new THREE.Matrix4();
    this.quat = new THREE.Quaternion();
    this.yawQuat = new THREE.Quaternion();
    this.pitchQuat = new THREE.Quaternion();
    this.pos = new THREE.Vector3();
    this.scl = new THREE.Vector3(1, 1, 1);
    this.pitchAxis = new THREE.Vector3(1, 0, 0);
    this.lodCounts = [0, 0, 0];

    for (let a = 0; a < APPEARANCES.length; a++) {
      const appearance = APPEARANCES[a];
      const locals = createBindPose(appearance);
      const world = computeWorldBind(locals);
      const inverseBind = [];
      for (let i = 0; i < BONE_COUNT; i++) {
        const m = new THREE.Matrix4();
        m.makeTranslation(-world[i].x, -world[i].y, -world[i].z);
        inverseBind.push(m);
      }
      this.bind.push({ locals, world, inverseBind });

      const lodMeshes = [];
      for (let lod = 0; lod < 3; lod++) {
        const built = model.getGeometry(a, appearance, lod);
        const geo = built.geometry.clone();
        const boneRow = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ZOMBIES), 1);
        geo.setAttribute('boneRow', boneRow);
        const mesh = new THREE.InstancedMesh(geo, this.material, MAX_ZOMBIES);
        mesh.frustumCulled = false;
        mesh.count = 0;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        scene.add(mesh);
        lodMeshes.push({ mesh, boneRow, used: 0 });
      }
      this.meshes.push(lodMeshes);
    }
  }

  writeBones(zombie, row) {
    const bind = this.bind[zombie.appearance];
    const pose = zombie.pose;
    for (let i = 0; i < BONE_COUNT; i++) {
      const l = bind.locals[i];
      this.bindEuler.set(pose[i].x, pose[i].y, pose[i].z, 'XYZ');
      this.bindQuat.setFromEuler(this.bindEuler);
      this.bindPos.set(l.x, l.y, l.z);
      this.localMat.compose(this.bindPos, this.bindQuat, this.bindScale);
      const p = PARENTS[i];
      if (p < 0) this.worldMats[i].copy(this.localMat);
      else this.worldMats[i].multiplyMatrices(this.worldMats[p], this.localMat);
      this.skinMat.multiplyMatrices(this.worldMats[i], bind.inverseBind[i]);
      const base = (row * this.texWidth + i * 4) * 4;
      this.boneData.set(this.skinMat.elements, base);
    }
  }

  beginFrame() {
    this.lodCounts[0] = 0;
    this.lodCounts[1] = 0;
    this.lodCounts[2] = 0;
    for (const lods of this.meshes) {
      for (const slot of lods) slot.used = 0;
    }
  }

  submit(zombie, lod, boneRow) {
    const slot = this.meshes[zombie.appearance][lod];
    const i = slot.used;
    if (i >= MAX_ZOMBIES) return;
    this.writeBones(zombie, boneRow);
    this.pos.set(zombie.x, zombie.y, zombie.z);
    this.yawQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, zombie.yaw);
    this.pitchQuat.setFromAxisAngle(this.pitchAxis, zombie.rootPitch || 0);
    this.quat.copy(this.yawQuat).multiply(this.pitchQuat);
    this.instanceMatrix.compose(this.pos, this.quat, this.scl);
    slot.mesh.setMatrixAt(i, this.instanceMatrix);
    slot.boneRow.array[i] = boneRow;
    slot.used += 1;
    this.lodCounts[lod] += 1;
  }

  endFrame() {
    for (const lods of this.meshes) {
      for (const slot of lods) {
        slot.mesh.count = slot.used;
        slot.mesh.instanceMatrix.needsUpdate = true;
        slot.boneRow.needsUpdate = true;
        slot.mesh.visible = slot.used > 0;
      }
    }
    this.boneTexture.needsUpdate = true;
  }

  setFog(color, near, far) {
    this.material.uniforms.fogColor.value.set(color);
    this.material.uniforms.fogNear.value = near;
    this.material.uniforms.fogFar.value = far;
  }
}
