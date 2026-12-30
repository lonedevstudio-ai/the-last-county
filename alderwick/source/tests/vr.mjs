import * as T from '../three.mjs'
import { immersive } from '../xr.mjs'
import { controllers } from '../controls.mjs'
import { MapGrab, SurfaceIndex } from '../surface.mjs'
import { buildBoard } from '../board.mjs'
import assert from 'node:assert/strict'
global.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) }
const scene = new T.Scene(),
  board = buildBoard()
scene.add(board.root)
const g = {
  live: true,
  mode: '',
  xr: true,
  id: -1,
  watch: { v: [0, 0, 0, 0, 0, 0], side: 0 },
  time: '12:44',
  summary: '5 free',
}
let opened = 0,
  chosen = 0,
  chosenRow = -1,
  selected = -1
g.lasers = [
  [0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
]
global.performance = { now: () => time }
const vr = immersive(scene, board, () => g, {
  select(id) {
    selected = id
    opened++
    board.highlight(id)
  },
  choose(row) {
    chosen++
    chosenRow = row
  },
})
const grab = new MapGrab(board.root)
const ui = {
  frame: vr.frame,
  map: () => !g.mode,
  adjust() {
    g.mode = 'adjust'
  },
  back() {
    g.mode = g.mode ? '' : 'overview'
  },
  hidePointers: vr.hidePointers,
  vibrate: () => false,
}
let bellHits = 0
const ctrl = controllers(
  scene,
  new T.PerspectiveCamera(),
  { xr: { getReferenceSpace: () => ({}) } },
  board.root,
  grab,
  new SurfaceIndex(board.root, board.colliders),
  () => bellHits++,
  ui,
)
const V = T.Vector3,
  Q = T.Quaternion
const sources = ['left', 'right'].map((handedness, i) => ({
  handedness,
  gamepad: { buttons: Array.from({ length: 6 }, () => ({ value: 0, pressed: false })) },
  gripSpace: { position: new V(i ? 1 : -1, 0, -0.3), orientation: new Q() },
}))
const frame = {
  session: { visibilityState: 'visible', inputSources: sources },
  getViewerPose: () => ({ transform: { position: new V(), orientation: new Q() } }),
  getPose: (transform) => ({ transform }),
}
let time = 0
function step() {
  ctrl.xr(frame, (time += 100), 0.1)
}
ctrl.start()
step()
const steps = (n) => {
  for (let j = 0; j < n; j++) step()
}
const left = sources[0],
  right = sources[1]
const Y = left.gamepad.buttons[5],
  B = right.gamepad.buttons[5]
const press = (b) => {
  b.pressed = true
  step()
  b.pressed = false
  step()
}
const A = right.gamepad.buttons[4]
A.pressed = true
steps(20)
assert.equal(bellHits, 1, 'Holding A must not continuously retrigger the bell')
A.pressed = false
step()
press(A)
assert.equal(bellHits, 2, 'A second press must ring again')
console.log('Right A rings once per squeeze and rearms on release')
press(Y)
assert.equal(g.mode, 'adjust')
g.setup = { watch: g.watch, lasers: g.lasers, axis: 0, side: 1, mode: 'adjust' }
vr.reset()
vr.draw('VR adjustments', 'Test', [{ label: 'Laser', sub: '', style: '' }], '')
step()
assert(scene.getObjectByName('Alignment reference').visible)
delete g.setup
press(B)
assert.equal(g.mode, '')
const mount = ctrl.hands[0].hand.root.children.at(-1)
const normal = new V(0, -1, 0).transformDirection(mount.matrixWorld)
left.gripSpace.orientation.setFromUnitVectors(normal, new V(0, 1, 0))
steps(10)
assert.equal(g.mode, '')
press(B)
assert.equal(g.mode, 'overview')
left.gripSpace.orientation.identity()
steps(10)
assert.equal(g.mode, 'overview')
press(B)
assert.equal(g.mode, '')
console.log('Button menus, reference panel, wrist flip ignored')
const aimAt = (i, dest, dir, dist = 0.2) => {
  const h = ctrl.hands[i],
    pose = sources[i].gripSpace
  const o = new V(),
    q = new Q()
  h.hand.indexFrame(o, q)
  const from = new V(0, 0, -1).applyQuaternion(q)
  const delta = new Q().setFromUnitVectors(from, dir)
  const arm = o.sub(pose.position).applyQuaternion(delta)
  pose.orientation.premultiply(delta)
  pose.position.copy(dest).addScaledVector(dir, -dist).sub(arm)
  step()
}
function toRoof(b) {
  return board.root.localToWorld(new V((b.x - 96) * 0.003, (64 - b.y) * 0.003, 0))
}
const down = new V(0, 0, -1).transformDirection(board.root.matrixWorld)
for (const i of [0, 1]) {
  const hand = ctrl.hands[i].hand,
    buttons = sources[i].gamepad.buttons
  const angles = () => hand.fingers.map((f) => f.joints[0].rotation.x)
  const old = angles()
  const [trigger, grip, , stick] = buttons
  const name = i ? 'Right' : 'Left'
  const laser = scene.getObjectByName(name + ' finger laser')
  const hover = scene.getObjectByName(name + ' hover')
  const h = ctrl.hands[i]
  grip.value = 1
  step()
  assert.equal(angles()[0], old[0])
  assert.equal(angles()[4], old[4])
  for (const j of [1, 2, 3]) assert(angles()[j] < old[j] - 1)
  assert(laser.visible)
  assert(!laser.getObjectByProperty('type', 'Line'))
  const initial = sources[i].gripSpace.position.clone()
  sources[i].gripSpace.position.add(
    toRoof(board.buildings[3]).sub(h.tip.clone().applyMatrix4(hand.root.matrixWorld)),
  )
  step()
  assert.equal(grab.count, 0)
  grip.value = 0
  step()
  grip.value = 1
  step()
  assert.equal(grab.count, 1)
  grip.value = 0
  sources[i].gripSpace.position.copy(initial)
  step()
  stick.touched = true
  step()
  const thumb = angles()[4]
  grip.value = 1
  step()
  assert.equal(angles()[4], thumb)
  assert.equal(grab.count, 0)
  for (const b of board.buildings) {
    aimAt(i, toRoof(b), down)
    assert(laser.visible)
    assert(hover.visible, 'hover' + b.id)
    assert.equal(hover.userData.id, b.id)
  }
  const b = board.buildings[7 + i]
  aimAt(i, toRoof(b), down)
  const tip = hand.indexTip(new V())
  assert(tip.distanceTo(laser.children[0].position) < 1e-8)
  const before = opened
  trigger.value = 1
  steps(4)
  assert.equal(selected, b.id)
  assert.equal(opened, before + 1)
  assert.equal(angles()[0], old[0])
  assert.equal(angles()[4], thumb)
  assert(hand.indexTip(new V()).distanceTo(tip) < 1e-8)
  const mark = scene.getObjectByName('Selected building')
  assert(mark.visible && mark.userData.id === b.id)
  trigger.value = 0
  step()
  g.lasers[i] = [3, 5, -6, 10, 5, 40]
  step()
  const origin = new V(),
    rotation = new Q()
  hand.indexFrame(origin, rotation)
  const expect = origin.clone().add(new V(0.003, 0.005, -0.006).applyQuaternion(rotation))
  assert(expect.distanceTo(laser.children[0].position) < 1e-7)
  const r = Math.PI / 180
  assert(
    rotation
      .clone()
      .multiply(new Q().setFromEuler(new T.Euler(10 * r, 5 * r, 40 * r, 'YXZ')))
      .angleTo(laser.children[0].quaternion) < 1e-6,
  )
  g.lasers[i] = [0, 0, 0, 0, 0, 0]
  g.mode = 'building'
  g.id = b.id
  vr.reset()
  vr.draw('Building', 'Options', [{ label: 'Scavenge', sub: '', style: 'primary' }], '')
  steps(4)
  const panel = scene.children.find((m) => m.geometry?.parameters.width === 0.4)
  assert(panel.visible && mark.visible)
  const dest = panel.localToWorld(
    new V(
      0,
      0.4 * (0.5 - (panel.userData.rects[0][0] + panel.userData.rects[0][1]) / 2 / panel.userData.height),
      0,
    ),
  )
  aimAt(i, dest, new V(0, 0, -1).transformDirection(panel.matrixWorld))
  trigger.value = 1
  steps(6)
  assert.equal(chosen, i + 1)
  assert.equal(chosenRow, 0)
  trigger.value = 0
  step()
  assert(!hover.visible && mark.visible)
  g.mode = ''
  g.id = -1
  vr.reset()
  board.highlight(-1)
  aimAt(i, toRoof(b), down)
  assert(hover.visible)
  frame.session.inputSources = [sources[1 - i]]
  step()
  assert(!laser.visible && !hover.visible)
  grip.value = 0
  stick.touched = false
  frame.session.inputSources = sources
  step()
  const roof = toRoof(b).addScaledVector(down, -b.height * 0.003)
  aimAt(i, roof, down, 0.012)
  assert(hover.visible && hover.userData.id === b.id)
  const n = opened
  aimAt(i, roof, down, 0.003)
  steps(4)
  assert.equal(opened, n + 1)
  assert.equal(selected, b.id)
  board.highlight(-1)
  sources[i].gripSpace.position.copy(initial)
  step()
  console.log(
    name,
    'laser, all roofs, finger hover/touch, near-only grip, tracking loss, row click, trigger, curls and 6-axis calibration passed.',
  )
}
// Native Quest aim with a released grip and no editor or thumb gesture.
for (const i of [0, 1]) {
  const side = i ? 'Right' : 'Left',
    source = sources[i]
  frame.session.inputSources = [source]
  const marker = scene.getObjectByName(side + ' aim dot')
  const trigger = source.gamepad.buttons[0]
  const panel = scene.getObjectByName('Alderwick hologram')
  const height = board.root.position.y
  board.root.position.y = 0.1
  board.root.updateMatrixWorld()
  const dest = toRoof(board.buildings[14 + i])
  const aim = (source.targetRaySpace = {
    position: dest.clone().addScaledVector(down, -0.25),
    orientation: new Q().setFromUnitVectors(new V(0, 0, -1), down),
  })
  const n = opened
  steps(6)
  assert(marker.parent.visible && marker.userData.target === 14 + i)
  assert.equal(opened, n)
  step()
  assert.equal(opened, n + 1)
  assert.equal(selected, 14 + i)
  g.mode = 'building'
  g.id = selected
  vr.reset()
  vr.draw(
    'Building',
    'Unclaimed',
    ['Scavenge', 'Take over', 'Close'].map((label) => ({ label, sub: '' })),
    '',
  )
  step()
  const stage = scene.getObjectByName('Map clearance')
  assert(stage.position.y < 0)
  assert.equal(board.root.position.y, 0.1)
  scene.updateMatrixWorld(true)
  const envelope = new T.Box3().setFromObject(board.town)
  assert(envelope.max.y < panel.position.y - panel.scale.y * 0.2 - 0.039)
  const [a, b] = panel.userData.rects[1]
  const row = panel.localToWorld(new V(0, 0.4 * (0.5 - (a + b) / 2 / panel.userData.height), 0))
  aim.position.copy(row).add(new V(0, 0, 0.26))
  aim.orientation.identity()
  const previous = chosen
  steps(10)
  assert.equal(chosen, previous, 'no dwell on commands')
  assert.equal(marker.userData.target, 1)
  trigger.value = 1
  steps(3)
  assert.equal(chosenRow, 1)
  assert.equal(chosen, previous + 1)
  trigger.value = 0
  g.mode = ''
  g.id = -1
  vr.reset()
  assert.equal(stage.position.y, 0)
  aim.position.copy(dest).addScaledVector(down, -0.25)
  aim.orientation.setFromUnitVectors(new V(0, 0, -1), down)
  steps(10)
  assert.equal(opened, n + 1, 'no automatic reopen')
  aim.position.x += 2
  step()
  aim.position.x -= 2
  g.dwell = false
  steps(10)
  assert.equal(opened, n + 1)
  trigger.value = 1
  step()
  assert.equal(opened, n + 2)
  trigger.value = 0
  g.dwell = true
  board.root.position.y = height
  board.highlight(-1)
  delete source.targetRaySpace
  step()
  console.log(
    side,
    'native dot, dwell latch, panel isolation, raised map clearance and trigger-only mode passed',
  )
}
