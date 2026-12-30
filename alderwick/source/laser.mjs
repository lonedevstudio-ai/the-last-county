import * as T from './three.mjs'

export const neutral = () => [0, 0, 0, 0, 0, 0]
const zero = neutral(),
  degree = Math.PI / 180
const v = () => new T.Vector3()

// One intersection drives the cursor, highlight, trigger and dwell. There is
// no second ray on click and no visible segment from the controller.
export function fingerLaser(scene, board, panel, side) {
  const ray = new T.Ray(),
    tipRotation = new T.Quaternion(),
    turn = new T.Euler(0, 0, 0, 'YXZ')
  const group = new T.Group(),
    axis = new T.Object3D(),
    marker = new T.Group()
  group.name = side + ' finger laser'
  axis.name = 'Aim origin'
  marker.name = side + ' aim dot'
  group.add(axis, marker)
  scene.add(group)
  function light(parent, geometry, color, opacity, order) {
    const m = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
        side: T.DoubleSide,
        forceSinglePass: true,
      }),
    )
    parent.add(m)
    m.renderOrder = order
    return m
  }
  const halo = light(marker, new T.CircleGeometry(0.0046, 32), 0x30fff2, 0.19, 121)
  const disc = light(marker, new T.CircleGeometry(0.00265, 32), 0x051a25, 0.95, 122)
  const core = light(marker, new T.CircleGeometry(0.00185, 32), 0x52fff2, 1, 123)
  const arc = light(marker, new T.RingGeometry(0.00315, 0.0041, 48, 1, Math.PI * 0.5), 0xffdd88, 1, 124)
  const notch = light(marker, new T.PlaneGeometry(0.001, 0.002), 0xffd487, 1, 125)
  notch.position.y = 0.005
  const row = light(panel, new T.PlaneGeometry(1, 1), 0x59ffec, 0.19, 115)
  row.name = side + ' row hover'
  const end = v(),
    local = v(),
    tip = v(),
    nearest = v(),
    nearTip = v(),
    far = v(),
    normal = v()
  const last = board.buildings.at(-1).end
  const buildingFace = (t) => t.mesh === board.town && t.vertex >= board.firstBuilding && t.vertex < last
  const result = { target: -1, touch: false, near: false, hit: false }
  function hide() {
    group.visible = row.visible = false
  }
  function progress(ratio) {
    arc.visible = ratio > 0
    arc.geometry.setDrawRange(0, Math.min(48, Math.ceil(ratio * 48)) * 6)
  }
  function point(hand, values = zero, pose, index, rects, preview, eye, allowTouch) {
    row.visible = false
    progress(0)
    hand.indexFrame(tip, tipRotation)
    // Use the same native Quest aim as the original menu dot. Calibrated
    // fingers (and sources with no targetRaySpace) use the saved tip frame.
    if (pose && !preview && !values.some(Boolean)) {
      ray.origin.copy(pose.position)
      const q = pose.orientation
      axis.quaternion.set(q.x, q.y, q.z, q.w).normalize()
    } else {
      ray.origin.copy(tip).add(local.fromArray(values).multiplyScalar(0.001).applyQuaternion(tipRotation))
      turn.set(values[3] * degree, values[4] * degree, values[5] * degree, 'YXZ')
      axis.quaternion.setFromEuler(turn).premultiply(tipRotation)
    }
    axis.position.copy(ray.origin)
    ray.direction.set(0, 0, -1).applyQuaternion(axis.quaternion).normalize()
    let target = -1,
      hit = false,
      touch = false,
      near = false
    if (panel.visible) {
      // Project both direct contact and remote pointing into the same
      // texture coordinates, including the cropped height of short menus.
      panel.worldToLocal(local.copy(tip))
      if (allowTouch && Math.abs(local.x) < 0.2 && Math.abs(local.y) < 0.2 && Math.abs(local.z) < 0.021) {
        touch = Math.abs(local.z) < 0.011
        near = hit = true
        local.z = 0
        panel.localToWorld(end.copy(local))
      } else {
        local.copy(ray.origin)
        panel.worldToLocal(local)
        panel.worldToLocal(ray.at(1, far)).sub(local)
        if (local.z >= 0 && far.z < -0.00001) {
          const dist = -local.z / far.z
          local.addScaledVector(far, dist)
          if (Math.abs(local.x) <= 0.2 && Math.abs(local.y) <= 0.2) {
            ray.at(dist, end)
            hit = true
          }
        }
      }
      if (hit) {
        const height = panel.userData.height
        const y = (0.5 - local.y / 0.4) * height,
          x = (0.5 + local.x / 0.4) * 1024
        target = rects.findIndex(([a, b, left, right]) => y >= a && y <= b && x >= left && x <= right)
        if (target >= 0) {
          const [a, b, l, r] = rects[target]
          row.position.set(0.4 * ((l + r) / 2048 - 0.5), 0.4 * (0.5 - (a + b) / (2 * height)), 0.0006)
          row.scale.set((0.4 * (r - l)) / 1024, (0.4 * (b - a)) / height, 1)
          row.visible = true
        }
      }
    } else {
      const scale = board.root.scale.x
      const close = allowTouch && index.closest(tip, Math.min(0.019, 0.016 * scale), nearTip, buildingFace)
      const contact = close && nearTip.distanceTo(tip) < Math.min(0.007, 0.006 * scale)
      if (contact) {
        target = board.buildingAt(close.vertex).id
        end.copy(nearTip)
        near = hit = touch = true
      } else {
        let face = index.trace(ray, end)
        hit = !!face
        if (face && buildingFace(face)) target = board.buildingAt(face.vertex).id
        // A few millimetres of tolerance around a footprint. Snap the dot
        // itself to the actual wall, never select through trees or the board.
        else if (face?.mesh === board.surface) {
          const edge = index.closest(end, Math.min(0.005, 0.0035 * scale), nearest, buildingFace)
          if (edge) {
            target = board.buildingAt(edge.vertex).id
            end.copy(nearest)
          }
        }
        if (close && target < 0) {
          target = board.buildingAt(close.vertex).id
          end.copy(nearTip)
          hit = true
        }
        near = !!close
      }
    }
    if (!hit) ray.at(preview ? 0.29 : 0.5, end)
    const tint = target >= 0 ? 0xffd674 : 0x4dfff1
    halo.material.color.setHex(tint)
    halo.material.opacity = hit ? 0.26 : 0.09
    core.material.color.setHex(tint)
    core.material.opacity = hit || preview ? 1 : 0.5
    disc.material.opacity = hit ? 0.9 : 0.32
    group.visible = true
    marker.position.copy(end)
    normal.subVectors(eye, end)
    marker.scale.setScalar(T.MathUtils.clamp(normal.length() * 1.85, 0.58, 2.2) * (hit || preview ? 1 : 0.66))
    marker.quaternion.setFromUnitVectors(forward, normal.normalize())
    notch.visible = preview
    if (preview) marker.rotateZ(values[5] * degree)
    marker.userData.target = target
    result.target = target
    result.touch = touch
    result.near = near
    result.hit = hit
    return result
  }
  const forward = v().set(0, 0, 1)
  hide()
  return { point, hide, progress }
}
