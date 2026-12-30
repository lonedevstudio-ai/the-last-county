import * as T from './three.mjs'

export const neutral = () => [0, 0, 0, 0, 0, 0]
const degree = Math.PI / 180
const zero = neutral()

// The transform stays in fingertip space so a controller or map rotation never
// changes the saved calibration. Local -Z points out through the fingertip.
export function fingerLaser(scene, board, panel, side) {
  const ray = new T.Raycaster(),
    tipRotation = new T.Quaternion(),
    aim = new T.Quaternion()
  const turn = new T.Euler(0, 0, 0, 'YXZ'),
    position = new T.Vector3()
  const end = new T.Vector3(),
    local = new T.Vector3(),
    panelHits = []
  const group = new T.Group()
  group.name = side + ' finger laser'
  scene.add(group)
  function light(parent, geometry, opacity, order) {
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        transparent: true,
        opacity,
        depthWrite: false,
        side: T.DoubleSide,
        toneMapped: false,
      }),
    )
    parent.add(mesh)
    mesh.renderOrder = order
    return mesh
  }
  const line = new T.Group()
  group.add(line)
  function tube(radius, opacity, order) {
    const geo = new T.CylinderGeometry(radius, radius, 1, 8, 1, true)
    geo.rotateX(-Math.PI / 2)
    geo.translate(0, 0, -0.5)
    return light(line, geo, opacity, order)
  }
  const glow = tube(0.00165, 0.13, 112),
    core = tube(0.00072, 0.94, 113)
  const emitter = light(group, new T.SphereGeometry(0.003, 10, 8), 1, 114)
  const marker = new T.Group()
  group.add(marker)
  const dot = light(marker, new T.SphereGeometry(0.0016, 10, 8), 1, 115)
  dot.material.color.setHex(0xffffff)
  const ring = light(marker, new T.RingGeometry(0.0034, 0.0046, 24), 1, 115)
  const tick = light(marker, new T.PlaneGeometry(0.0017, 0.0045), 1, 116)
  tick.position.y = 0.0056
  const row = light(panel, new T.PlaneGeometry(1, 1), 0.19, 111)
  row.material.color.setHex(0x65ffdf)
  function hide() {
    group.visible = row.visible = false
  }
  function point(hand, values = zero, index, rects, preview) {
    const r = ray.ray
    hand.indexFrame(r.origin, tipRotation)
    r.origin.add(position.fromArray(values).multiplyScalar(0.001).applyQuaternion(tipRotation))
    turn.set(values[3] * degree, values[4] * degree, values[5] * degree, 'YXZ')
    aim.setFromEuler(turn).premultiply(tipRotation)
    r.direction.set(0, 0, -1).applyQuaternion(aim).normalize()
    let target = -1,
      hit = false
    if (panel.visible) {
      panelHits.length = 0
      ray.intersectObject(panel, false, panelHits)
      if (panelHits.length) {
        hit = true
        end.copy(panelHits[0].point)
        panel.worldToLocal(local.copy(end))
        const y = (0.5 - local.y / 0.4) * 1024
        if (Math.abs(local.x) <= (0.4 * 479) / 1024) target = rects.findIndex(([a, b]) => y >= a && y <= b)
        if (target >= 0) {
          const [a, b] = rects[target]
          row.scale.set((0.4 * 958) / 1024, (0.4 * (b - a)) / 1024, 1)
          row.position.set(0, 0.4 * (0.5 - (a + b) / 2048), 0.0004)
          row.visible = true
        }
      }
    } else {
      const triangle = index.trace(r, end)
      hit = !!triangle
      if (triangle?.mesh === board.town) {
        const building = board.buildingAt(triangle.vertex)
        if (building) {
          target = building.id
        }
      }
    }
    if (!hit) r.at(preview ? 0.28 : 1.1, end)
    const color = target >= 0 ? 0xffbe55 : 0x43ffec
    for (const m of [core, glow, ring, tick, emitter]) m.material.color.setHex(color)
    group.visible = true
    emitter.position.copy(r.origin)
    emitter.visible = preview
    emitter.material.depthTest = !preview
    line.position.copy(r.origin)
    line.quaternion.copy(aim)
    const length = end.distanceTo(r.origin)
    line.scale.z = length
    marker.visible = hit || preview
    marker.position.copy(end).addScaledVector(r.direction, -0.0016)
    marker.quaternion.copy(aim)
    marker.scale.setScalar(T.MathUtils.clamp(length * 2, 0.64, 1.7))
    return target
  }
  hide()
  return { point, hide }
}
