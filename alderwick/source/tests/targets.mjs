import * as T from '../three.mjs'
import assert from 'node:assert/strict'
import { buildBoard } from '../board.mjs'
import { SurfaceIndex } from '../surface.mjs'
global.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }
const board = buildBoard(),
  root = board.root,
  V = T.Vector3
const index = new SurfaceIndex(root, board.colliders, 0.026)
const selected = root.getObjectByName('Selected building'),
  hover = root.getObjectByName('Left hover')
function check(b, ax, ay, az, dx, dy, dz) {
  const origin = root.localToWorld(new V((ax - 96) * 0.003, (64 - ay) * 0.003, az * 0.003))
  const dir = new V(dx, -dy, dz).transformDirection(root.matrixWorld)
  const end = new V()
  const hit = index.trace(new T.Ray(origin, dir), end)
  assert(hit)
  const m = board.buildingAt(hit.vertex)
  assert.equal(m?.id, b.id, 'Building ' + b.id + ' angle ' + [dx, dy, dz] + ' vertex ' + hit?.vertex)
  assert.equal(hit.mesh, board.town)
  board.hover(0, m.id)
  assert(hover.visible)
  assert.equal(hover.userData.id, b.id)
  assert.equal(
    hover.children[0].geometry.attributes.position.count,
    b.end - (b.id === 0 ? board.firstBuilding : board.buildings[b.id - 1].end),
  )
  board.hover(1, m.id)
  assert(!root.getObjectByName('Right hover').visible)
  board.highlight(b.id)
  assert(!hover.visible && selected.visible)
  assert.equal(selected.children[0].geometry, hover.children[0].geometry)
  assert.equal(selected.userData.id, b.id)
  board.highlight(-1)
  assert(!selected.visible)
}
for (const scale of [0.42, 1, 2.6]) {
  root.scale.setScalar(scale)
  root.position.set(-0.13, 1.1, -0.46)
  root.rotation.set(-0.74, 0.23, 0.7 * scale)
  root.updateWorldMatrix(true, true)
  for (const b of board.buildings) {
    const s = Math.sin(b.angle),
      c = Math.cos(b.angle)
    for (const offset of [0, -0.25, 0.25])
      check(b, b.x - s * b.h * offset, b.y + c * b.h * offset, 50, 0, 0, -1)
    for (const i of [-1, 1])
      check(b, b.x - s * (b.h * 0.5 + 0.4) * i, b.y + c * (b.h * 0.5 + 0.4) * i, 1.64, s * i, -c * i, 0)
  }
  check(board.buildings[0], 74, 51, 50, 0, 0, -1)
}
assert(!board.buildingAt(board.firstBuilding - 1))
assert(!board.buildingAt(board.buildings.at(-1).end))
console.log(
  board.buildings.length,
  'buildings · roof centre, both slopes, both walls, chapel tower · zoom .42×, 1× and 2.6× · highlights OK',
)
