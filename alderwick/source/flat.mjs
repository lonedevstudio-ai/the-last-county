// Orthographic canvas renderer for mobile browsers that cannot allocate WebGL2.
// Share the village mesh, collision grid, camera, simulation and menus with VR.
import * as T from './three.mjs'
import { W, H, U } from './layout.mjs'

export function makeRenderer(useMap) {
  if (!useMap) {
    try {
      const canvas = document.createElement('canvas')
      const opts = { alpha: true, antialias: true, powerPreference: 'high-performance' }
      const context = canvas.getContext('webgl2', opts)
      if (context) return new T.WebGLRenderer({ ...opts, canvas, context })
    } catch (error) {
      console.warn('Using the 2D map', error)
    }
  }
  const domElement = document.createElement('canvas'),
    c = domElement.getContext('2d')
  const xr = Object.assign(new T.EventDispatcher(), { isPresenting: false })
  let last = -Infinity
  return {
    domElement,
    xr,
    flat: true,
    setSize(w, h) {
      const ratio = Math.min(devicePixelRatio, 2)
      domElement.width = Math.round(w * ratio)
      domElement.height = Math.round(h * ratio)
      domElement.style.width = w + 'px'
      domElement.style.height = h + 'px'
    },
    setAnimationLoop(callback) {
      function paint(now) {
        requestAnimationFrame(paint)
        if (!document.hidden && now - last >= 32) {
          last = now
          callback(now)
        }
      }
      requestAnimationFrame(paint)
    },
    draw: (...args) => paintMap(c, ...args),
  }
}
// Project the original pre-shaded triangles once per changed mesh. Skipping
// vertical faces and drawing the lowest surfaces first gives a top-down atlas.
const cache = new WeakMap()
function atlas(geometry, base) {
  const old = cache.get(geometry)
  if (old) return old
  const canvas = document.createElement('canvas')
  canvas.width = W * 8
  canvas.height = H * 8
  const ctx = canvas.getContext('2d')
  const { position: p, color } = geometry.attributes
  const rows = [],
    tint = new T.Color()
  if (base) ctx.drawImage(base, 0, 0, canvas.width, canvas.height)
  for (let i = 0; i < p.count; i += 3) {
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3
    if (z <= 0) continue
    const xy = []
    for (let j = i; j < i + 3; j++) xy.push(8 * (p.getX(j) / U + W / 2), 8 * (H / 2 - p.getY(j) / U))
    const [x, y, u, v, m, n] = xy
    if (Math.abs((x - u) * (y - n) - (x - m) * (y - v)) < 0.02) continue
    rows.push([z, xy, '#' + tint.fromBufferAttribute(color, i).getHexString()])
  }
  rows.sort((a, b) => a[0] - b[0])
  ctx.lineWidth = 0.62
  for (const [, [x, y, u, v, m, n], col] of rows) {
    ctx.fillStyle = ctx.strokeStyle = col
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.lineTo(m, n)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  cache.set(geometry, canvas)
  return canvas
}
function paintMap(c, camera, board, s, crowd, fort, light) {
  const { width: w, height: h } = c.canvas,
    { root, town, surface, buildings } = board
  const unit = (w * camera.zoom) / (camera.right - camera.left)
  const scale = root.scale.x * unit * U
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, w, h)
  c.save()
  c.translate(
    w / 2 + (root.position.x - camera.position.x) * unit,
    h / 2 + (camera.position.y - root.position.y) * unit,
  )
  c.rotate(-root.rotation.z)
  c.scale(scale, scale)
  c.translate(-W / 2, -H / 2)
  function rect(col, x, y, w, h) {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  function disc(col, x, y, r) {
    c.fillStyle = col
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  rect('#996e44', -1, -1, W + 2, H + 2)
  rect('#ffda96', -0.55, -0.55, W + 1.1, H + 1.1)
  c.drawImage(atlas(town.geometry, surface.material.map.image), 0, 0, W, H)
  if (fort?.visible) c.drawImage(atlas(fort.geometry), 0, 0, W, H)
  c.fillStyle = 'rgba(14,28,68,' + Math.max(0, (1 - light.r) * 0.74) + ')'
  c.fillRect(0, 0, W, H)
  if (light.b < 0.7 && light.r > 0.45) rect('rgba(255,138,54,.12)', 0, 0, W, H)
  const room = root.getObjectByName('Facility interior')
  for (const b of buildings) {
    const q = s?.sites[b.id]
    c.save()
    c.translate(b.x, b.y)
    c.rotate(b.angle)
    if (light.r < 0.42) for (const x of [-0.32, 0.32]) rect('#ffcd76', b.w * x - 0.35, b.h * 0.52, 0.7, 0.45)
    if (q?.owned) {
      rect('#1a433d', -b.w * 0.48, -b.h * 0.64, b.w * 0.96, 0.72)
      rect(q.wall && !q.integrity ? '#ff493a' : '#46ffe3', -b.w * 0.46, -b.h * 0.61, b.w * 0.92, 0.46)
    }
    if (q?.threat) disc('#d54134', b.w * 0.45, -b.h * 0.42, 0.71)
    if (q?.rank) for (let i = 0; i < q.rank; i++) rect('#ffe683', -1.5 + 0.65 * i, -0.24, 0.45, 0.48)
    c.restore()
  }
  for (const [name, color] of [
    ['Left hover', '#26fff1'],
    ['Selected building', '#ffbc35'],
  ]) {
    const marker = root.getObjectByName(name)
    if (!marker.visible) continue
    const b = buildings[marker.userData.id]
    c.save()
    c.translate(b.x, b.y)
    c.rotate(b.angle)
    if (room && name === 'Selected building')
      rect('#253535', -b.w * 0.64, -b.h * 0.62, b.w * 1.28, b.h * 1.24)
    else rect(color + 'ba', -b.w * 0.56, -b.h * 0.56, b.w * 1.12, b.h * 1.12)
    c.lineWidth = 0.55
    c.strokeStyle = color
    c.strokeRect(-b.w * 0.56 - 0.7, -b.h * 0.56 - 0.7, b.w * 1.12 + 1.4, b.h * 1.12 + 1.4)
    c.restore()
  }
  if (room) c.drawImage(atlas(room.geometry), 0, 0, W, H)
  if (s && crowd?.frames[crowd.slot]) {
    for (const j of s.jobs)
      if ((j?.arrived || j?.evacuated) && j.total) {
        const b = buildings[j.id]
        rect('#172429', b.x - 3.5, b.y - b.h * 0.55 - 1.8, 7, 0.75)
        rect(
          j.evacuated ? '#ff6644' : '#ffc05a',
          b.x - 3.5,
          b.y - b.h * 0.55 - 1.8,
          (7 * j.done) / j.total,
          0.75,
        )
      }
    for (const batch of [crowd.zombies, crowd.people]) {
      if (!batch.mesh.visible) continue
      const people = batch === crowd.people
      const [a, b] = batch.buffers.map((buf) => buf.array),
        t = batch.uniforms.mixB.value,
        total = Math.min(batch.capacity, batch.geometry.instanceCount)
      for (let i = 0; i < total; i++) {
        const k = i * 4,
          mode = (t < 0.5 ? a : b)[k + 3]
        if (mode < 0) continue
        const x = a[k] * (1 - t) + b[k] * t,
          y = a[k + 1] * (1 - t) + b[k + 1] * t
        const r = Math.max(0.35, mode >= 6 ? mode - 6 : 1)
        const col = people ? (s.care[i] ? '#76c5ff' : '#40ffde') : '#ff5742'
        disc('#1e2629', x, y, r * 0.96)
        disc(col, x, y, r * 0.66)
        if (people) {
          const j = s.jobs[i]
          if (j?.cargo) rect('#ffc650', x + 0.5, y - 0.5, j.vehicle ? 2 : 1, 1)
          if (!room) {
            rect('#4b272b', x - 1.8, y - 1.9, 3.6, 0.55)
            rect(col, x - 1.8, y - 1.9, (3.6 * s.hp[i]) / 100, 0.55)
          }
        }
      }
    }
  }
  c.restore()
}
