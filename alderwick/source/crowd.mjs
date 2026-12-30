import * as T from './three.mjs'
import { SURVIVORS, ZOMBIES, TICK, U, W, H } from './layout.mjs'

// Each body, base, head and moving limb is part of one indexed-free low-poly mesh.
// Duplicate the tiny template once for a packed two-eye draw, never the agent data.
function template(friendly) {
  const pos = [],
    rgb = [],
    bones = [],
    eye = [],
    tint = new T.Color()
  function tri(a, b, c, color, shade = 1, bone = 0) {
    tint.set(color).multiplyScalar(shade)
    for (const p of [a, b, c]) {
      pos.push(...p)
      rgb.push(tint.r, tint.g, tint.b)
      bones.push(bone)
    }
  }
  function box(x, y, z, w, d, h, col, bone = 0) {
    const ring = (zz) => [
      [x - w, y - d, zz],
      [x + w, y - d, zz],
      [x + w, y + d, zz],
      [x - w, y + d, zz],
    ]
    const a = ring(z),
      b = ring(z + h)
    tri(b[0], b[1], b[2], col, 1.12, bone)
    tri(b[0], b[2], b[3], col, 1.12, bone)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        light = [0.77, 0.64, 0.88, 0.5][i]
      tri(a[i], a[j], b[j], col, light, bone)
      tri(a[i], b[j], b[i], col, light, bone)
    }
  }
  const cloth = friendly ? 0x126266 : 0x9b3628,
    skin = friendly ? 0xf7d9a5 : 0xd4d399
  const sides = friendly ? 4 : 9
  for (let layer = 0; layer < 2; layer++) {
    const r = (friendly ? 1.86 : 1.03) * (layer ? 0.79 : 1),
      col = layer ? (friendly ? 0x0fffdc : 0xfa422c) : 0x3d2724
    const p = (i) => [
      r * Math.cos((i * 6.283185) / sides),
      r * Math.sin((i * 6.283185) / sides),
      0.03 + layer * 0.055,
    ]
    for (let i = 0; i < sides; i++) tri([0, 0, 0.03 + layer * 0.055], p(i), p(i + 1), col)
  }
  const tall = friendly ? 1.28 : 1
  for (const side of [-1, 1]) {
    box(0, side * 0.18, 0.1, 0.16, 0.13, 0.75, 0x35393b, side)
    box(friendly ? 0.15 : 0.42, side * 0.42, 1.29, friendly ? 0.17 : 0.43, 0.11, 0.24, cloth, -2 * side)
  }
  box(0.03, 0, 0.76, 0.24, 0.34, 0.87, cloth)
  box(friendly ? 0.03 : 0.2, 0, 1.61, 0.23, 0.245, 0.47, skin)
  if (friendly) box(0.06, 0, 2, 0.33, 0.33, 0.22, 0x28ffe1)
  const count = bones.length
  for (let i = 0; i < count; i++) pos[i * 3 + 2] *= tall
  for (let e = 0; e < 2; e++) for (let i = 0; i < count; i++) eye.push(e)
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos.concat(pos), 3))
  g.setAttribute('tint', new T.Float32BufferAttribute(rgb.concat(rgb), 3))
  g.setAttribute('limb', new T.Float32BufferAttribute(bones.concat(bones), 1))
  g.setAttribute('eye', new T.Float32BufferAttribute(eye, 1))
  g.setDrawRange(0, count)
  return g
}
const vertexShader = `
attribute vec4 poseA,poseB;
attribute vec3 tint;
attribute float limb,eye,pace;
uniform float mixB,clock;
uniform bool packedEyes;
uniform mat4 vp[2];
uniform vec4 rect[2];
varying vec3 colour;
varying vec3 clipPos;
void main(){
  vec2 xy=mix(poseA.xy,poseB.xy,mixB);
  float da=poseB.z-poseA.z;
  float angle=poseA.z+mixB*atan(sin(da),cos(da));
  float c=cos(angle),s=sin(angle);
  float mode=mix(poseA.w,poseB.w,mixB);
  // No interpolation across the map when reusing a slot.
  if(poseA.w<0.||poseB.w<0.||((poseA.w>=6.)!=(poseB.w>=6.))){
    vec4 current=mixB<.5?poseA:poseB;
    mode=current.w;xy=current.xy;
  }
  if(mode<-.4){gl_Position=vec4(2.,2.,2.,1.);clipPos=vec3(0.);colour=vec3(0.);return;}
  float stride=sin(float(gl_InstanceID)*3.79+clock*pace*(mode>2.5?8.0:5.1));
  vec3 body=position;
  if(abs(limb)>0.0)body.x+=sign(limb)*stride*(abs(limb)>1.5?.12:.19);
  if(position.z>.7)body.y+=.053*stride;
  float rise=clamp(mode-6.,0.,1.);
  if(mode>=6.){
    float pull=smoothstep(.12,.86,rise);
    if(position.z<.095){
      body.xy*=1.+.62*sin(3.14159*rise);
    }else{
      float reach=1.-smoothstep(.45,1.,rise);
      body.z-=2.27*(1.-pull);
      body.x+=.4*reach*position.z;
      if(abs(limb)>1.5){
        body.z+=reach*(.7+position.x+.17*sign(limb)*sin(16.*rise));
        body.x-=.5*position.x*reach;
      }
    }
  }
  // Both bridges are raised, so lift the feet as they enter the deck.
  float river=131.+3.9*sin(xy.y*.088)+2.6*sin(xy.y*.169+.4);
  float lift=(1.-smoothstep(7.,8.,abs(xy.x-river)))*
    (1.-smoothstep(2.,3.,min(abs(xy.y-34.),abs(xy.y-91.))))*.57;
  vec3 p=vec3(xy.x-${W / 2}.0,${H / 2}.0-xy.y,lift+.04)+vec3(mat2(c,s,-s,c)*body.xy,body.z);
  p*=${U};
  colour=mode>=6. && position.z<.095 ? mix(vec3(.16,.06,.018),tint,smoothstep(.45,1.,rise)):tint;
  if(packedEyes){
    int i=int(eye);
    vec4 v=vp[i]*modelMatrix*vec4(p,1.);
    clipPos=v.xyw;
    v.xy=v.xy*rect[i].xy+v.w*rect[i].zw;
    gl_Position=v;
  }else{
    clipPos=vec3(0.,0.,1.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
}`
const fragmentShader = `
varying vec3 colour,clipPos;
void main(){
  if(any(greaterThan(abs(clipPos.xy),vec2(clipPos.z))))discard;
  gl_FragColor=vec4(colour,1.);
  #include <colorspace_fragment>
}`

class Batch {
  constructor(root, friendly) {
    const g = (this.geometry = template(friendly))
    this.vertices = g.drawRange.count
    this.capacity = friendly ? SURVIVORS : ZOMBIES
    this.pace = new T.InstancedBufferAttribute(new Float32Array(this.capacity).fill(1), 1)
    g.setAttribute('pace', this.pace)
    this.buffers = ['poseA', 'poseB'].map((name) => {
      const attr = new T.InstancedBufferAttribute(new Float32Array(this.capacity * 4), 4)
      attr.setUsage(T.StreamDrawUsage)
      g.setAttribute(name, attr)
      return attr
    })
    this.uniforms = {
      mixB: { value: 0 },
      clock: { value: 0 },
      packedEyes: { value: false },
      vp: { value: [new T.Matrix4(), new T.Matrix4()] },
      rect: { value: [new T.Vector4(), new T.Vector4()] },
    }
    const mat = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      side: T.DoubleSide,
    })
    const mesh = (this.mesh = new T.Mesh(g, mat))
    mesh.name = friendly ? 'Survivors' : 'Zombies'
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.renderOrder = friendly ? 21 : 20
    root.add(mesh)
    this.viewport = new T.Vector4()
    mesh.onBeforeRender = (renderer) => {
      if (this.uniforms.packedEyes.value) renderer.state.viewport(this.viewport)
    }
    mesh.onAfterRender = (renderer, scene, camera) => {
      if (this.uniforms.packedEyes.value) renderer.state.viewport(camera.viewport)
    }
  }
  attach(slot, array, count) {
    const attr = this.buffers[slot]
    if (array.length !== this.capacity * 4 || count > this.capacity) throw Error('Invalid crowd buffer')
    // Replace the CPU view, not the attribute or VBO. Three issues one bufferSubData
    // on version change. No array.set, object transforms or per-frame CPU loop.
    attr.array = array
    attr.needsUpdate = true
    this.geometry.instanceCount = count
    this.mesh.visible = true
  }
  views(camera) {
    const eyes = camera.isArrayCamera ? camera.cameras : null
    const a = eyes?.[0]?.viewport,
      b = eyes?.[1]?.viewport
    const packed = !!(
      eyes?.length === 2 &&
      a &&
      b &&
      a.z > 0 &&
      b.z > 0 &&
      a.x + a.z <= b.x &&
      camera.layers.mask & 4 &&
      !(eyes[0].layers.mask & 4) &&
      eyes[1].layers.mask & 4
    )
    this.uniforms.packedEyes.value = packed
    this.geometry.setDrawRange(0, this.vertices * (packed ? 2 : 1))
    // Three r169 submits layer 2 in the right-eye pass only. Extend that draw across
    // both non-overlapping viewports, then restore the renderer's viewport.
    this.mesh.layers.set(packed ? 2 : 0)
    if (!packed) return
    const w = Math.max(a.x + a.z, b.x + b.z),
      h = Math.max(a.y + a.w, b.y + b.w)
    this.viewport.set(0, 0, w, h)
    for (let i = 0; i < 2; i++) {
      const eye = eyes[i],
        r = eye.viewport
      this.uniforms.vp.value[i].multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
      this.uniforms.rect.value[i].set(r.z / w, r.w / h, (2 * r.x + r.z) / w - 1, (2 * r.y + r.w) / h - 1)
    }
  }
}
export class Crowd {
  constructor(root, worker, report) {
    this.zombies = new Batch(root, false)
    this.people = new Batch(root, true)
    this.worker = worker
    this.frames = [null, null]
    this.slot = 1
    this.received = 0
    this.count = 0
    this.tick = -1
    worker.onmessage = ({ data }) => {
      if (!data.frame) {
        report(data)
        return
      }
      const { frame, count, tick } = data
      this.slot = 1 - this.slot
      const old = this.frames[this.slot]
      this.frames[this.slot] = frame
      if (data.pace) {
        this.zombies.pace.array = data.pace
        this.zombies.pace.needsUpdate = true
      }
      this.zombies.attach(this.slot, frame.zombies, count)
      this.people.attach(this.slot, frame.people, data.people ?? SURVIVORS)
      this.snap = this.count !== count || tick !== this.tick + 1
      this.tick = tick
      this.count = count
      this.received = performance.now()
      if (old) worker.postMessage({ frame: old }, [old.people.buffer, old.zombies.buffer])
      report(data)
    }
  }
  views(camera) {
    this.zombies.views(camera)
    this.people.views(camera)
  }
  dispose() {
    this.worker.terminate()
    for (const b of [this.zombies, this.people]) {
      b.mesh.removeFromParent()
      b.geometry.dispose()
      b.mesh.material.dispose()
    }
  }
  draw(now) {
    const t = this.snap ? 1 : Math.min(1, Math.max(0, (now - this.received) / (TICK / (this.speed || 1))))
    const mix = this.slot ? t : 1 - t
    const phase = (this.tick - 1 + t) * 0.1
    this.zombies.uniforms.mixB.value = this.people.uniforms.mixB.value = mix
    this.zombies.uniforms.clock.value = this.people.uniforms.clock.value = phase
  }
}
