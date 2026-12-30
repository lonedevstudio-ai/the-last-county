// World-space controller poses, map-local contacts. One unit in the scene = 1 metre.
import { Vector3 as V, Quaternion as Q, Matrix4 as M, Triangle, Box3, Ray } from './three.mjs'

const v = () => new V(),
  q = () => new Q()
function slot() {
  return { held: false, pose: new M(), local: v(), offset: v(), target: v(), last: q(), rotation: q() }
}

/** A rigid map under a rigid or uniformly scaled parent. Feed rigid grip matrices. */
export class MapGrab {
  constructor(root, { min = 0.42, max = 2.6, minSpan = 0.045 } = {}) {
    this.root = root
    this.min = min
    this.max = max
    this.minSpan = minSpan
    this.slots = [slot(), slot()]
    this.pos = v()
    this.rot = q()
    this.scale = v()
    this.inverse = new M()
    this.world = new M()
    this.rel = q()
    this.axis = v()
    this.prevAxis = v()
    this.mid = v()
    this.anchor = v()
    this.swing = q()
    this.twist = q()
    this.delta = q()
    this.invQ = q()
    this.collapsed = false
  }
  get count() {
    return +this.slots[0].held + +this.slots[1].held
  }
  get fullyZoomed() {
    // A rotated two-hand grab can lose a few bits when decomposing the matrix.
    return this.root.scale.x >= this.max - 1e-6
  }
  read() {
    this.root.updateWorldMatrix(true, false)
    this.world.copy(this.root.matrixWorld).decompose(this.pos, this.rot, this.scale)
  }
  write() {
    const m = this.root,
      p = m.parent
    this.world.compose(this.pos, this.rot, this.scale)
    if (p) this.world.premultiply(this.inverse.copy(p.matrixWorld).invert())
    this.world.decompose(m.position, m.quaternion, m.scale)
    m.updateMatrix()
    m.updateWorldMatrix(false, false)
  }
  // Recompute relationships only at grab transitions, never from a noisy per-frame hit.
  rebase() {
    this.read()
    for (const h of this.slots)
      if (h.held) {
        h.target.copy(h.local).applyMatrix4(this.world)
        h.offset.copy(h.target).applyMatrix4(this.inverse.copy(h.pose).invert())
        h.last.setFromRotationMatrix(h.pose)
        this.rel.copy(h.last).invert().multiply(this.rot)
      }
    if (this.count === 2) {
      const [a, b] = this.slots
      this.prevAxis.subVectors(b.target, a.target).normalize()
      this.localSpan = a.local.distanceTo(b.local)
      this.anchor.addVectors(a.local, b.local).multiplyScalar(0.5)
      this.collapsed = false
    }
  }
  begin(index, pose, hit) {
    const h = this.slots[index],
      other = this.slots[1 - index]
    if (h.held) return false
    this.read()
    if (other.held && this.mid.copy(other.local).applyMatrix4(this.world).distanceTo(hit) < this.minSpan)
      return false
    h.pose.copy(pose)
    h.local.copy(hit).applyMatrix4(this.inverse.copy(this.world).invert())
    h.held = true
    this.rebase()
    return true
  }
  release(index) {
    if (!this.slots[index].held) return
    this.slots[index].held = false
    // Especially important at the scale limits, where two contacts cannot both be exact.
    if (this.count) this.rebase()
  }
  clear() {
    this.slots[0].held = this.slots[1].held = false
  }
  move(left, right) {
    if (!this.count) return
    if (!left) this.release(0)
    if (!right) this.release(1)
    if (!this.count) return
    const [a, b] = this.slots
    for (let i = 0; i < 2; i++) {
      const h = this.slots[i]
      if (!h.held) continue
      h.pose.copy(i ? right : left)
      h.target.copy(h.offset).applyMatrix4(h.pose)
      h.rotation.setFromRotationMatrix(h.pose)
    }
    this.read()
    if (this.count === 1) {
      const h = a.held ? a : b
      this.rot.copy(h.rotation).multiply(this.rel).normalize()
      this.pos.copy(h.local).multiply(this.scale).applyQuaternion(this.rot).negate().add(h.target)
    } else {
      const d = this.axis.subVectors(b.target, a.target).length()
      const parentScale = this.scale.x / this.root.scale.x
      const scale = Math.min(this.max * parentScale, Math.max(this.min * parentScale, d / this.localSpan))
      this.scale.setScalar(scale)
      // Parallel transport handles changing hand separation. Average wrist roll around
      // the new hand axis resolves the one degree of freedom that two points leave open.
      if (d > (this.collapsed ? 0.037 : 0.022)) {
        this.axis.multiplyScalar(1 / d)
        this.swing.setFromUnitVectors(this.prevAxis, this.axis)
        this.rot.premultiply(this.swing)
        let roll = 0
        if (!this.collapsed) {
          for (const h of this.slots) {
            this.delta.copy(h.rotation).multiply(this.invQ.copy(h.last).invert())
            this.delta.multiply(this.invQ.copy(this.swing).invert())
            const t = this.delta.x * this.axis.x + this.delta.y * this.axis.y + this.delta.z * this.axis.z
            const w = this.delta.w
            if (t * t + w * w > 1e-7) roll += Math.atan2(w < 0 ? -t : t, Math.abs(w))
          }
        }
        this.rot.premultiply(this.twist.setFromAxisAngle(this.axis, roll)).normalize()
        this.prevAxis.copy(this.axis)
        this.collapsed = false
      } else this.collapsed = true
      a.last.copy(a.rotation)
      b.last.copy(b.rotation)
      this.mid.addVectors(a.target, b.target).multiplyScalar(0.5)
      this.pos.copy(this.anchor).multiplyScalar(scale).applyQuaternion(this.rot).negate().add(this.mid)
    }
    this.write()
  }
}

// Two-sided, exact closest-point collision for the static triangles of a model.
// Build once in root space. XY buckets only prune candidates; Z is tested in 3D.
export class SurfaceIndex {
  constructor(root, meshes, cell = 0.04) {
    this.root = root
    this.cell = cell
    this.grid = new Map()
    this.ray = new Ray()
    this.start = v()
    this.end = v()
    this.castId = 0
    this.bounds = new Box3()
    this.local = v()
    this.tmp = v()
    this.inverse = new M()
    root.updateWorldMatrix(true, true)
    const inv = new M().copy(root.matrixWorld).invert(),
      mat = new M()
    for (const mesh of meshes) {
      mat.multiplyMatrices(inv, mesh.matrixWorld)
      const g = mesh.geometry,
        p = g.attributes.position,
        id = g.index
      const point = (i) =>
        v()
          .fromBufferAttribute(p, id ? id.getX(i) : i)
          .applyMatrix4(mat)
      for (let i = 0; i < (id ? id.count : p.count); i += 3) {
        const t = new Triangle(point(i), point(i + 1), point(i + 2))
        if (t.getArea() < 1e-14) continue
        t.mesh = mesh
        t.vertex = i
        t.castId = 0
        const { a, b, c } = t
        this.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c)
        t.minZ = Math.min(a.z, b.z, c.z)
        t.maxZ = Math.max(a.z, b.z, c.z)
        const x0 = Math.floor(Math.min(a.x, b.x, c.x) / cell),
          x1 = Math.floor(Math.max(a.x, b.x, c.x) / cell)
        const y0 = Math.floor(Math.min(a.y, b.y, c.y) / cell),
          y1 = Math.floor(Math.max(a.y, b.y, c.y) / cell)
        for (let x = x0; x <= x1; x++)
          for (let y = y0; y <= y1; y++) {
            const k = x * 65536 + y
            if (!this.grid.has(k)) this.grid.set(k, [])
            this.grid.get(k).push(t)
          }
      }
    }
  }
  // Reuse the grab grid. Test the actual roof and wall triangles, including
  // foreground occlusion, without raycasting the whole village every XR frame.
  trace(worldRay, out) {
    this.root.updateWorldMatrix(true, false)
    const m = this.root.matrixWorld,
      c = this.cell
    const ray = this.ray.copy(worldRay).applyMatrix4(this.inverse.copy(m).invert())
    const { start, end, bounds } = this
    if (bounds.containsPoint(ray.origin)) start.copy(ray.origin)
    else if (!ray.intersectBox(bounds, start)) return null
    // Cast back from beyond the box for the other end of the grid interval.
    end.copy(start).addScaledVector(ray.direction, bounds.min.distanceTo(bounds.max) + c)
    const original = this.local.copy(ray.origin)
    ray.origin.copy(end)
    ray.direction.negate()
    if (!ray.intersectBox(bounds, end)) return null
    ray.origin.copy(original)
    ray.direction.negate()
    let nearest = null,
      best = Infinity
    const stamp = ++this.castId
    const maxX = Math.floor(Math.max(start.x, end.x) / c),
      maxY = Math.floor(Math.max(start.y, end.y) / c)
    for (let x = Math.floor(Math.min(start.x, end.x) / c); x <= maxX; x++) {
      for (let y = Math.floor(Math.min(start.y, end.y) / c); y <= maxY; y++) {
        const bucket = this.grid.get(x * 65536 + y)
        if (!bucket) continue
        for (const t of bucket) {
          if (t.castId === stamp) continue
          t.castId = stamp
          if (!ray.intersectTriangle(t.a, t.b, t.c, false, this.tmp)) continue
          const dist = this.tmp.distanceToSquared(ray.origin)
          if (dist < best) {
            best = dist
            nearest = t
            out.copy(this.tmp)
          }
        }
      }
    }
    if (nearest) out.applyMatrix4(m)
    return nearest
  }
  nearest(center, radius, out) {
    return !!this.closest(center, radius, out)
  }
  closest(center, radius, out, allow) {
    this.root.updateWorldMatrix(true, false)
    const m = this.root.matrixWorld,
      r = radius / m.getMaxScaleOnAxis(),
      c = this.cell
    const p = this.local.copy(center).applyMatrix4(this.inverse.copy(m).invert())
    if (this.bounds.distanceToPoint(p) > r) return false
    let best = r * r,
      found = false
    for (let x = Math.floor((p.x - r) / c); x <= Math.floor((p.x + r) / c); x++) {
      for (let y = Math.floor((p.y - r) / c); y <= Math.floor((p.y + r) / c); y++) {
        const dx = Math.max(0, x * c - p.x, p.x - (x + 1) * c),
          dy = Math.max(0, y * c - p.y, p.y - (y + 1) * c)
        if (dx * dx + dy * dy > best) continue
        const bucket = this.grid.get(x * 65536 + y)
        if (!bucket) continue
        for (let i = 0; i < bucket.length; i++) {
          const t = bucket[i]
          const dz = Math.max(0, t.minZ - p.z, p.z - t.maxZ)
          if (dz * dz > best || (allow && !allow(t))) continue
          t.closestPointToPoint(p, this.tmp)
          const d = this.tmp.distanceToSquared(p)
          if (d <= best) {
            best = d
            out.copy(this.tmp)
            found = t
          }
        }
      }
    }
    if (found) out.applyMatrix4(m)
    return found
  }
}

// Filter the rendered hand and contact together. Response becomes immediate on large moves.
export function followGrip(mount, pose, dt, reset = false) {
  const p = pose.position,
    o = pose.orientation
  const speed = mount.position.distanceTo(p) / Math.max(0.001, dt)
  const rate = reset ? Infinity : 55 + Math.min(450, 450 * speed)
  const t = reset ? 1 : 1 - Math.exp(-dt * rate)
  mount.position.lerp(p, t)
  // XRRigidTransform.orientation is a DOMPoint, not a THREE.Quaternion.
  targetRotation.set(o.x, o.y, o.z, o.w)
  mount.quaternion.slerp(targetRotation, t)
}
const targetRotation = q()
