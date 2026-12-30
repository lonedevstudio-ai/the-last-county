import * as T from './three.mjs'
import { W, H, U, edges, nodes, river, randomSeed } from './layout.mjs'

export const textures = { ground: [1024, 704], display: [512, 256], menu: [1024, 1024] }
export function limitedTexture(canvas, name) {
  const limit = textures[name]
  if (!limit || canvas.width > limit[0] || canvas.height > limit[1])
    throw Error('Texture exceeds budget for ' + name)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.generateMipmaps = name === 'ground'
  tex.minFilter = tex.generateMipmaps ? T.LinearMipmapLinearFilter : T.LinearFilter
  tex.anisotropy = tex.generateMipmaps ? 2 : 1
  return tex
}
// Build vertex-coloured, pre-shaded miniatures once, independent of scene lights.
class Batch {
  pos = []
  rgb = []
  color = new T.Color()
  tri(a, b, c, color, light = 1) {
    this.color.set(color).multiplyScalar(light)
    for (const p of [a, b, c]) {
      this.pos.push((p[0] - W / 2) * U, (H / 2 - p[1]) * U, p[2] * U)
      this.rgb.push(this.color.r, this.color.g, this.color.b)
    }
  }
  quad(a, b, c, d, col, k = 1) {
    this.tri(a, b, c, col, k)
    this.tri(a, c, d, col, k)
  }
  box(x, y, z, w, d, h, col, ang = 0) {
    const cos = Math.cos(ang),
      sin = Math.sin(ang)
    const at = (a, b, c) => [x + a * cos - b * sin, y + b * cos + a * sin, z + c]
    const ring = (t) => [
      at(-w / 2, -d / 2, t),
      at(w / 2, -d / 2, t),
      at(w / 2, d / 2, t),
      at(-w / 2, d / 2, t),
    ]
    const lo = ring(0),
      hi = ring(h)
    this.quad(...hi, col)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.quad(lo[i], lo[j], hi[j], hi[i], col, 0.64 + 0.24 * Math.cos(ang + (i * Math.PI) / 2 + 0.5))
    }
    return at
  }
  cone(x, y, z, r, h, s, col, offset = 0) {
    const p = (i) => [
      x + Math.cos((i * 2 * Math.PI) / s + offset) * r,
      y + Math.sin((i * 2 * Math.PI) / s + offset) * r,
      z,
    ]
    for (let i = 0; i < s; i++)
      this.tri(
        p(i),
        p(i + 1),
        [x - 0.1, y, z + h],
        col,
        0.76 + 0.27 * Math.cos((i * 2 * Math.PI) / s + offset + 1),
      )
  }
  finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  }
}
const roads = edges.map(([a, b]) => [nodes[a], nodes[b]])
function clearance(x, y) {
  let min = Infinity
  for (const [[ax, ay], [bx, by]] of roads) {
    const u = bx - ax,
      v = by - ay
    const t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v)))
    min = Math.min(min, (x - ax - u * t) ** 2 + (y - ay - v * t) ** 2)
  }
  return Math.sqrt(min)
}
export function buildBoard() {
  const root = new T.Group(),
    batch = new Batch(),
    rand = randomSeed(4401)
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = textures.ground
  const c = canvas.getContext('2d', { alpha: false })
  c.scale(canvas.width / W, canvas.height / H)
  c.lineJoin = c.lineCap = 'round'
  function stroke(path, col, w) {
    c.beginPath()
    for (const [x, y] of path) c.lineTo(x, y)
    c.strokeStyle = col
    c.lineWidth = w
    c.stroke()
  }
  function rect(x, y, w, h, col) {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  function oval(x, y, rx, ry, col, ang = 0) {
    c.fillStyle = col
    c.beginPath()
    c.ellipse(x, y, rx, ry, ang, 0, 2 * Math.PI)
    c.fill()
  }
  rect(0, 0, W, H, '#aeb27b')
  // Patchwork fields, scored furrows, narrow hedges.
  const fields = ['#bcc083', '#b1b779', '#c8bd82', '#ccba76', '#c9ad66', '#9cae74', '#94a873', '#b4b57b']
  for (let row = 0; row < 8; row++)
    for (let column = 0; column < 10; column++) {
      const X = column * 24 - 16,
        Y = row * 19 - 10
      const corner = (x, y) => [x + 5 * Math.sin(y * 0.16 + x * 0.18), y + 3 * Math.cos(x * 0.21 + y * 0.05)]
      const shape = [corner(X, Y), corner(X + 24, Y), corner(X + 24, Y + 19), corner(X, Y + 19)]
      c.save()
      c.beginPath()
      for (const [x, y] of shape) c.lineTo(x, y)
      c.closePath()
      c.fillStyle = fields[Math.floor(rand() * fields.length)]
      c.fill()
      c.lineWidth = 0.64
      c.strokeStyle = '#788653'
      c.stroke()
      c.clip()
      const skew = rand() * 2 - 1
      for (let i = -30; i < 54; i += 1.08)
        stroke(
          [
            [X + i, Y - 5],
            [X + i + skew * 25, Y + 24],
          ],
          'rgba(255,248,193,.18)',
          0.36,
        )
      c.restore()
    }
  for (let j = 0; j < 3300; j++) oval(rand() * W, rand() * H, rand() * 0.5, 0.22, '#44392714')
  // Woodland and a continuous river with two crossings.
  const woods = [
    [14, 23, 15, 13],
    [45, 16, 10, 12],
    [26, 90, 12, 10],
    [72, 75, 14, 9],
    [112, 51, 13, 10],
    [145, 15, 8, 15],
    [168, 92, 12, 12],
    [119, 112, 11, 15],
    [96, 8, 13, 6],
    [48, 116, 15, 7],
    [14, 61, 11, 9],
    [149, 71, 8, 11],
    [184, 44, 9, 10],
  ]
  for (const [x, y, w, h] of woods) {
    oval(x, y, w, h, '#7f975f')
    for (let i = 0; i < 55; i++) {
      const a = rand() * Math.PI * 2,
        r = rand()
      oval(x + w * Math.sin(a) * r, y + h * Math.cos(a) * r, 2, 2, '#536f4544')
    }
  }
  const water = Array.from({ length: H + 4 }, (_, i) => [river(i - 2), i - 2])
  for (const [size, col] of [
    [13, '#637e57'],
    [10.5, '#d0c692'],
    [9.2, '#486f70'],
    [8.1, '#55888d'],
    [5.7, '#699ea0'],
  ])
    stroke(water, col, size)
  for (let i = 0; i < 120; i++) {
    const y = rand() * H,
      x = river(y) + rand() * 6 - 3
    stroke(
      [
        [x, y],
        [x + 0.15, y + rand()],
      ],
      '#abd3bb',
      0.17,
    )
  }
  for (const [w, col] of [
    [5.7, '#74754f'],
    [5, '#bda779'],
    [3.9, '#e5d3a5'],
  ])
    for (const path of roads) stroke(path, col, w)
  for (const path of roads) stroke(path, '#c3ac82', 0.26)
  for (const y of [34, 91]) {
    const x = river(y)
    batch.box(x, y, 0, 15, 5, 0.55, 0xd6bc91)
    for (const dy of [-2.5, 2.5]) batch.box(x, y + dy, 0, 15, 0.55, 1.5, 0x958272)
    for (let i = -6; i < 7; i += 3)
      for (const dy of [-2.5, 2.5]) batch.box(x + i, y + dy, 0.5, 1, 1, 1.4, 0xc2afa0)
  }
  const built = [],
    buildings = []
  function home(x, y, w, d, h, a, roof, wall) {
    const pt = batch.box(x, y, 0, w, d, h, wall, a),
      ridge = h + d * 0.46
    const A = pt(-w * 0.55, -d * 0.56, h),
      B = pt(w * 0.55, -d * 0.56, h),
      C = pt(w * 0.55, d * 0.56, h),
      D = pt(-w * 0.55, d * 0.56, h)
    const E = pt(-w * 0.55, 0, ridge),
      F = pt(w * 0.55, 0, ridge)
    batch.quad(A, B, F, E, roof, 1.15)
    batch.quad(D, C, F, E, roof, 0.75)
    batch.tri(A, D, E, wall, 0.75)
    batch.tri(B, C, F, wall, 0.66)
    for (const dy of [-1, 1]) {
      const yy = dy * (d * 0.5 + 0.015)
      for (const u of [-0.32, 0.32])
        batch.quad(
          pt(u * w - 0.4, yy, h * 0.42),
          pt(u * w + 0.4, yy, h * 0.42),
          pt(u * w + 0.4, yy, h * 0.81),
          pt(u * w - 0.4, yy, h * 0.81),
          0x303d3c,
        )
      batch.quad(pt(-0.51, yy, 0), pt(0.51, yy, 0), pt(0.51, yy, 2.05), pt(-0.51, yy, 2.05), 0x564333)
    }
    const ch = pt(0.29 * w, 0.18 * d, h)
    batch.box(...ch, 0.84, 0.86, d * 0.55, 0x8d5945, a)
    c.save()
    c.translate(x, y)
    c.rotate(a)
    rect(-w * 0.7, -d * 0.82, w * 1.4, d * 1.64, '#c4b991')
    rect(-w * 0.46, -d * 0.35, w * 1.23, d * 1.31, '#49351f66')
    c.restore()
    built.push([x, y, Math.hypot(w, d) * 0.5])
    const id = buildings.length
    buildings.push({
      id,
      x,
      y,
      w,
      h: d,
      angle: a,
      height: id === 0 ? 20.6 : ridge,
      end: batch.pos.length / 3,
    })
  }
  // The hit grid stores the first vertex of each triangle. All ranges use vertices.
  const firstBuilding = batch.pos.length / 3
  // Chapel beside the central junction.
  home(78, 51, 10, 5.6, 5.5, 0, 0x536472, 0xe0cba0)
  batch.box(74, 51, 0, 4.4, 5, 10, 0xc5ab85)
  batch.box(74, 51, 9.8, 5, 5.6, 0.9, 0xe9cca0)
  batch.cone(74, 51, 10.7, 3.6, 8.3, 4, 0x475360, Math.PI / 4)
  batch.box(74, 51, 18, 0.33, 0.33, 2.6, 0xf8d076)
  batch.box(74, 51, 19.5, 1.55, 0.32, 0.34, 0xf8d076)
  batch.box(74, 53.52, 6.8, 1.6, 0.1, 1.9, 0x414448)
  buildings[0].end = batch.pos.length / 3
  home(160, 98, 12, 6.5, 4.6, 0.27, 0xa74933, 0xddaf80)
  home(38, 28, 10, 6, 5.4, -0.24, 0x626676, 0xd7bd93)
  const clear = (x, y, r) => built.every((b) => (x - b[0]) ** 2 + (y - b[1]) ** 2 > (r + b[2]) ** 2)
  const roofs = [0xc36140, 0x91422e, 0x535e60, 0xa8462d, 0x495360, 0xb05336]
  for (const [[x, y], [X, Y]] of roads) {
    const a = Math.atan2(Y - y, X - x),
      len = Math.hypot(X - x, Y - y)
    for (let f = 4; f < len; f += 8 + rand() * 2) {
      for (const dir of [-1, 1]) {
        const x0 = x + ((X - x) * f) / len - dir * Math.sin(a) * 6.9,
          y0 = y + ((Y - y) * f) / len + dir * Math.cos(a) * 6.9
        if (rand() > (x0 > 43 && x0 < 110 && y0 > 28 && y0 < 99 ? 0.91 : 0.37)) continue
        if (
          x0 < 7 ||
          x0 > 185 ||
          y0 < 8 ||
          y0 > 119 ||
          Math.abs(x0 - river(y0)) < 11 ||
          !clear(x0, y0, 4.1) ||
          clearance(x0, y0) < 6.4
        )
          continue
        home(
          x0,
          y0,
          5 + rand() * 2.1,
          3.8 + rand() * 1.4,
          2.6 + rand() * 1.8,
          a,
          roofs[Math.floor(rand() * roofs.length)],
          rand() < 0.45 ? 0xeacc98 : 0xf4e0bb,
        )
      }
    }
  }
  const trees = []
  // Small silhouettes. All buildings, trunks and canopies share one draw call.
  for (let i = 0; i < 870; i++) {
    let x = rand() * W,
      y = rand() * H
    if (i < 600) {
      const [u, v, w, h] = woods[i % woods.length],
        ang = rand() * 6.283,
        r = Math.sqrt(rand())
      x = u + w * r * Math.sin(ang)
      y = v + h * r * Math.cos(ang)
    }
    if (
      x < 4 ||
      y < 4 ||
      x > 188 ||
      y > 124 ||
      Math.abs(x - river(y)) < 5.8 ||
      clearance(x, y) < 3.7 ||
      !clear(x, y, 1.25)
    )
      continue
    if ((x > 168 && y < 25) || (x < 46 && y > 110)) continue
    const r = 0.8 + rand() * 1.26,
      h = 2.5 + r * 2,
      shade = [0x345b42, 0x426b48, 0x597942, 0x3b6445, 0x547440][i % 5]
    oval(x + 0.9, y + 1, r * 1.1, r * 0.88, '#29352355', 0.5)
    trees.push([x, y])
    batch.cone(x, y, 0, 0.44, 2.6, 4, 0x664e36)
    batch.cone(x, y, 0.83, r, h * 0.84, 6, shade, i)
    if (i % 2 === 0) batch.cone(x, y, h * 0.4, r * 0.78, h * 0.7, 5, shade, i + 0.3)
  }
  // Printed compass, scale and a fine inset border.
  c.strokeStyle = '#413e2b'
  c.lineWidth = 0.24
  c.strokeRect(1, 1, W - 2, H - 2)
  c.fillStyle = '#263d38'
  c.font = 'bold 3.4px sans-serif'
  c.textAlign = 'center'
  oval(178, 14, 8.45, 8.45, '#ede1b8')
  oval(178, 14, 8, 8, '#33473a')
  oval(178, 14, 7.7, 7.7, '#ede1b8')
  c.fillStyle = '#233631'
  c.fillText('N', 178, 11.2)
  c.beginPath()
  c.moveTo(178, 11.6)
  c.lineTo(181, 19.4)
  c.lineTo(178, 17.4)
  c.lineTo(175, 19.4)
  c.fill()
  rect(4, 114, 36, 10, '#eee1b2')
  rect(5, 115, 34, 8, '#2e4239')
  c.fillStyle = '#f9edc5'
  c.font = 'bold 3.6px sans-serif'
  c.fillText('ALDERWICK', 22, 120.3)
  const surface = new T.Mesh(
    new T.PlaneGeometry(W * U, H * U),
    new T.MeshBasicMaterial({ map: limitedTexture(canvas, 'ground') }),
  )
  batch.box(W / 2, H / 2, -3, W + 0.8, H + 0.8, 2.9, 0x6d5039)
  batch.quad([-0.4, -0.4, -3], [W + 0.4, -0.4, -3], [W + 0.4, H + 0.4, -3], [-0.4, H + 0.4, -3], 0x614734)
  for (const y of [-0.48, H + 0.48]) batch.box(W / 2, y, -2, W + 2, 1, 2.55, 0xd7ae6a)
  for (const x of [-0.48, W + 0.48]) batch.box(x, H / 2, -2, 1, H, 2.55, 0xd7ae6a)
  const town = batch.finish()
  root.add(surface, town)
  function buildingAt(vertex) {
    if (!(vertex >= firstBuilding)) return
    return buildings.find((b) => b.end > vertex)
  }
  const markers = buildingMarkers(root, town, buildings, firstBuilding)
  return {
    root,
    surface,
    town,
    colliders: [surface, town],
    trees,
    buildings,
    firstBuilding,
    buildingAt,
    ...markers,
  }
}

// A single continuous curtain around each connected cluster.
export function defencesMesh(board, groups, s) {
  const batch = new Batch()
  for (const {
    pos: [x, y],
  } of s.drops) {
    batch.box(x, y, 0, 3, 2.5, 2, 0xfc8c21)
    batch.box(x, y, 2, 3, 0.65, 0.2, 0xffefac)
    batch.box(x, y, 2, 0.65, 2.5, 0.2, 0xffefac)
    batch.cone(x, y, 6, 1.8, -2, 4, 0xffb532)
  }
  for (const ids of groups) {
    for (const i of ids)
      for (const j of ids)
        if (i < j) {
          const a = board.buildings[i],
            b = board.buildings[j],
            dx = b.x - a.x,
            dy = b.y - a.y,
            len = Math.hypot(dx, dy)
          if (len <= 14.5)
            batch.box((a.x + b.x) / 2, (a.y + b.y) / 2, 0.025, len, 1.8, 0.08, 0xb79668, Math.atan2(dy, dx))
        }
    const points = []
    for (const id of ids) {
      const b = board.buildings[id],
        c = Math.cos(b.angle),
        a = Math.sin(b.angle)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const x = i * (b.w / 2 + 1.45),
            y = j * (b.h / 2 + 1.45)
          points.push([b.x + c * x - a * y, b.y + a * x + c * y, id])
        }
    }
    points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    function chain(list) {
      const out = []
      for (const p of list) {
        while (out.length > 1) {
          const a = out.at(-2),
            b = out.at(-1)
          if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break
          out.pop()
        }
        out.push(p)
      }
      out.pop()
      return out
    }
    const hull = chain(points).concat(chain(points.reverse()))
    hull.forEach(([x, y, id], i) => {
      const [u, v, o] = hull[(i + 1) % hull.length],
        angle = Math.atan2(v - y, u - x),
        len = Math.hypot(u - x, v - y),
        n = Math.ceil(len / 0.85)
      const gate = ids.length > 1 || s.sites[id].mods?.Gates || s.sites[id].mods?.PoweredGates
      for (let k = 0; k < n; k++) {
        if (gate && len > 6 && Math.abs(k + 0.5 - n / 2) < 1.65) {
          batch.box(
            x + ((u - x) * (k + 0.5)) / n,
            y + ((v - y) * (k + 0.5)) / n,
            0,
            0.76,
            0.32,
            2.15,
            s.sites[id].mods?.PoweredGates ? 0x67cac9 : 0x745641,
            angle,
          )
          continue
        }
        const f = (k + 0.5) / n,
          t = s.sites[f < 0.5 ? id : o].wall,
          h = 1.65 + t * 0.47
        const cx = x + (u - x) * f,
          cy = y + (v - y) * f
        batch.box(cx, cy, 0, len / n, 0.82, 0.56, 0x78695a, angle)
        batch.box(
          cx,
          cy,
          0.5,
          (len / n) * 0.93,
          0.48,
          h + (k % 3 === 0 ? 0.36 : 0),
          [0, 0xa9632d, 0xb2a79a, 0x596971, 0x334356][t],
          angle,
        )
      }
      batch.box((x + u) / 2, (y + v) / 2, 1.4, len, 0.64, 0.24, 0x523728, angle)
      batch.box(x, y, 0, 1, 1, 2.6 + s.sites[id].wall * 0.5, 0x584533, angle)
    })
  }
  for (const b of board.buildings) {
    const q = s.sites[b.id],
      j = s.jobs.find((j) => j?.id === b.id)
    if (!q.owned && !j) continue
    const z = b.height + 2
    const pos = (x, y, z) => [
      b.x + x * Math.cos(b.angle) - y * Math.sin(b.angle),
      b.y + x * Math.sin(b.angle) + y * Math.cos(b.angle),
      z,
    ]
    if (q.sector >= 0) {
      const col = paints[q.sector]
      batch.box(...pos(0, -b.h * 0.54, 0.2), b.w, 0.36, 0.75, col, b.angle)
      for (let k = 0; k < q.rank; k++)
        batch.box(...pos(-1.6 + k * 0.78, -b.h * 0.62, 0.35), 0.48, 0.5, 1.1, 0xffdf95, b.angle)
      if (q.sector === 2) {
        batch.box(b.x, b.y, z + 1, 0.63, 2, 0.37, col)
        batch.box(b.x, b.y, z + 1, 2, 0.63, 0.37, col)
      }
      if (q.sector === 11 || (q.turbine && q.sector === 8)) {
        batch.box(...pos(0, 0, z), 0.25, 0.25, 3, 0x758789)
        batch.box(...pos(0, 0, z + 2), 3.5, 0.2, 0.3, col, b.angle)
      }
      if (q.sector === 3)
        for (let k = -1; k <= 1; k++)
          batch.box(...pos(k * 1.3, b.h * 0.57, 0.25), 1, 0.68, 0.65, 0x86a93c, b.angle)
      if (q.vehicle && q.sector === 10)
        batch.box(...pos(0, b.h * 0.63, 0.25), 2.8, 1.1, 1.2, 0x3ca697, b.angle)
    }
    if (q.residence || q.nursery || q.school) {
      const shade = q.school ? 0xefa953 : q.nursery ? 0xffb3cc : 0x4fb4ad
      batch.box(...pos(b.w * 0.52, 0, 0.3), 1.6, 2.2, 1.45, 0xe7ce92, b.angle)
      batch.box(...pos(b.w * 0.52, 0, 1.75), 1.9, 2.4, 0.45, shade, b.angle)
    }
    if (q.mods?.Towers || q.mods?.Lights) {
      batch.box(...pos(-b.w * 0.6, b.h * 0.6, 0), 0.6, 0.6, 5, 0x885e3a, b.angle)
      batch.box(
        ...pos(-b.w * 0.6, b.h * 0.6, 5),
        1.8,
        1.8,
        1,
        q.mods.Lights && q.powered ? 0xfff8ab : 0x4b6862,
        b.angle,
      )
    }
    batch.box(b.x, b.y, b.height - 1, 0.3, 0.3, 5, 0x463d31)
    batch.box(
      b.x + 1,
      b.y,
      z,
      2,
      0.45,
      1.7,
      q.wall && !q.integrity ? 0xd74824 : q.sector >= 0 ? paints[q.sector] : j ? 0xffb933 : 0x13f5ce,
    )
  }
  return batch.finish()
}

// Keep the static town batched. Reuse the actual triangles for a lit overlay
// so the chimney, walls, roof and chapel tower follow every map transform.
function buildingMarkers(root, town, buildings, first) {
  const geo = town.geometry.attributes
  const shapes = buildings.map((b, i) => {
    const start = i ? buildings[i - 1].end : first
    const model = new T.BufferGeometry()
    const positions = geo.position.array.subarray(start * 3, b.end * 3)
    model.setAttribute('position', new T.BufferAttribute(positions, 3))
    // Preserve the pre-shaded faces and dark windows, even at night.
    const shade = new T.BufferAttribute(new Float32Array(positions.length), 3)
    for (let j = start; j < b.end; j++) {
      const intensity = (geo.color.getX(j) + geo.color.getY(j) + geo.color.getZ(j)) / 3
      const l = Math.min(1.35, 0.12 + Math.sqrt(intensity) * 1.55 + geo.position.getZ(j) * 7)
      shade.setXYZ(j - start, l, l, l)
    }
    model.setAttribute('color', shade)
    return model
  })
  const rim = new T.PlaneGeometry(1, 1)
  function marker(name, color) {
    const group = new T.Group()
    group.visible = false
    group.name = name
    const lit = new T.Mesh(
      shapes[0],
      new T.MeshBasicMaterial({
        color,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        opacity: 0.84,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        toneMapped: false,
        forceSinglePass: true,
      }),
    )
    lit.renderOrder = 6
    const floor = new T.Group()
    const border = new T.MeshBasicMaterial({ color, side: T.DoubleSide, toneMapped: false })
    for (let i = 0; i < 4; i++) {
      const edge = new T.Mesh(rim, border)
      edge.position.set(i < 2 ? 0 : i === 2 ? 0.5 : -0.5, i >= 2 ? 0 : i === 0 ? 0.5 : -0.5, 0)
      edge.scale.set(i < 2 ? 1.04 : 0.052, i < 2 ? 0.07 : 1, 1)
      floor.add(edge)
    }
    group.add(lit, floor)
    root.add(group)
    return {
      group,
      show(id) {
        const b = buildings[id]
        group.visible = !!b
        if (!b || group.userData.id === id) return
        group.userData.id = id
        lit.geometry = shapes[id]
        const chapel = id === 0
        floor.position.set((b.x - W / 2 - (chapel ? 0.58 : 0)) * U, (H / 2 - b.y) * U, 0.0018)
        floor.rotation.z = -b.angle
        floor.scale.set((b.w + (chapel ? 3.4 : 1.7)) * U, (b.h + 1.7) * U, 1)
      },
    }
  }
  const selected = marker('Selected building', 0xffbd35)
  const aim = [marker('Left hover', 0x28fff2), marker('Right hover', 0x28fff2)]
  function clearHover() {
    aim[0].group.visible = aim[1].group.visible = false
  }
  return {
    clearHover,
    highlight(id) {
      clearHover()
      selected.show(id)
    },
    hover(side, id) {
      const other = aim[1 - side].group
      aim[side].show(
        (other.visible && other.userData.id === id) ||
          (selected.group.visible && selected.group.userData.id === id)
          ? -1
          : id,
      )
    },
  }
}

import { facilities } from './catalog.mjs'
import { workPoint } from './town.mjs'
const paints = [
  0xe6ae5e, 0xc64b31, 0xc3ffec, 0x76b942, 0x56688a, 0x9d96e6, 0x44605a, 0x9f7246, 0xffd659, 0x32b4d8,
  0x4d778d, 0xf49275, 0x12bb99,
]
// Swap only the selected building's drawing indices. Its hit surfaces stay
// in the collision grid and its original roof is restored on leaving the room.
export function interiors(board) {
  const { root, town, buildings, firstBuilding } = board,
    geom = town.geometry
  const indices = new T.Uint32BufferAttribute(
    Uint32Array.from({ length: geom.attributes.position.count }, (_, i) => i),
    1,
  )
  const highlight = root.getObjectByName('Selected building').children[0]
  let current = -1,
    model,
    key = ''
  function drawRange(id, hide) {
    const start = id ? buildings[id - 1].end : firstBuilding,
      end = buildings[id].end
    for (let i = start; i < end; i++) indices.array[i] = hide ? start : i
    indices.addUpdateRange(start, end - start)
    indices.needsUpdate = true
    geom.setIndex(indices)
  }
  function close() {
    if (current === -1) return
    drawRange(current, false)
    highlight.visible = true
    root.remove(model)
    model.geometry.dispose()
    model.material.dispose()
    current = -1
    key = ''
  }
  function show(id, q) {
    const next = [id, q.sector, q.bench.join(), q.rank, q.powered].join('/')
    if (key === next) return
    close()
    current = id
    key = next
    drawRange(id, true)
    highlight.visible = false
    const b = buildings[id],
      batch = new Batch(),
      col = paints[q.sector],
      a = b.angle
    const pos = batch.box(b.x, b.y, 0.1, b.w, b.h, 0.25, 0x37484e, a)
    for (const i of [-1, 1]) {
      batch.box(...pos(i * b.w * 0.49, 0, 0.25), 0.14, b.h, 0.62, col, a)
      batch.box(...pos(0, i * b.h * 0.49, 0.25), b.w, 0.15, 0.5, col, a)
    }
    q.bench.forEach((rank, n) => {
      const [x, y] = workPoint(b, n),
        t = facilities[q.sector].stations[n]
      const top = batch.box(x, y, 0.4, b.w * 0.31, b.h * 0.29, 0.42 + rank * 0.06, 0x936b47, a)
      const h = 0.42 + rank * 0.06
      const part = (u, v, z, w, d, k, c) => batch.box(...top(u, v, z + h), w, d, k, c, a)
      if (/Furnace|Generator|purifier|collector|tank/i.test(t)) {
        batch.cone(x, y, 0.4 + h, 0.62, 0.95, 8, /tank|purifier|collector/i.test(t) ? 0x65ced6 : 0x747b7c)
        part(0, 0.32, 0.12, 0.54, 0.2, 0.25, q.powered ? 0xff983e : 0x444444)
      } else if (/bed|bunks/i.test(t)) {
        part(0, 0, 0, 1.45, 0.75, 0.15, 0xb6e9dd)
        part(-0.48, 0, 0.15, 0.4, 0.71, 0.14, 0xffffff)
      } else if (/Farm/.test(t)) {
        for (let k = -1; k <= 1; k++) part(k * 0.46, 0, 0.02, 0.25, 0.83, 0.26, 0x77c83b)
      } else if (/Anvil/.test(t)) {
        part(0, 0, 0, 0.42, 0.42, 0.48, 0x444852)
        part(0, 0, 0.48, 1.1, 0.52, 0.21, 0x83929b)
      } else if (/racks|storage|bay|lift/i.test(t)) {
        for (let k = -1; k <= 1; k++) part(0.42 * k, 0, 0, 0.37, 0.69, 0.32 + (k + 1) * 0.17, col)
      } else if (/desk|diagnostic|console|table|instruments|switchboard/i.test(t)) {
        part(0, -0.3, 0, 1, 0.12, 0.75, 0x242c35)
        part(0, -0.22, 0.2, 0.83, 0.05, 0.45, q.powered ? 0x66fff1 : 0x666666)
        part(0, 0.09, 0, 0.72, 0.27, 0.09, 0xdbe6da)
      } else {
        part(-0.37, -0.16, 0, 0.35, 0.45, 0.35, col)
        part(0.32, 0, 0, 0.55, 0.17, 0.14, 0xe6d0ac)
        part(0.53, 0, 0.1, 0.21, 0.45, 0.22, 0x757a7f)
      }
      for (let k = 0; k < rank; k++) part(-0.48 + k * 0.24, 0.47, 0, 0.15, 0.12, 0.12, 0xffd063)
    })
    model = batch.finish()
    model.name = 'Facility interior'
    root.add(model)
  }
  return { show, close }
}
