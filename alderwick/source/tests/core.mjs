import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from '../three.mjs'
import { MapGrab, SurfaceIndex } from '../surface.mjs'
import { VillageSim } from '../sim.mjs'
import { N, SURVIVORS, ZOMBIES, nodes } from '../layout.mjs'
import { makeHand } from '../hands.mjs'
import { Crowd } from '../crowd.mjs'
import { limitedTexture } from '../board.mjs'

const V = (...a) => new T.Vector3(...a),
  M = () => new T.Matrix4()
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, [a, b].join(' vs '))
const same = (a, b) => near(a.distanceTo(b), 0)
const equivalent = (a, b) => a.elements.forEach((x, i) => near(x, b.elements[i]))
const pose = (x, y, z, yaw = 0) => M().makeRotationY(yaw).setPosition(x, y, z)

test('surface index finds off-centre points on either face and a raised child, including transformed parents', () => {
  const parent = new T.Group(),
    root = new T.Group(),
    flat = new T.Mesh(new T.PlaneGeometry(0.6, 0.4)),
    box = new T.Mesh(new T.BoxGeometry(0.05, 0.04, 0.1))
  parent.add(root)
  root.add(flat, box)
  box.position.set(0.15, 0.1, 0.05)
  parent.rotation.set(0.7, 0.3, 0.1)
  parent.scale.setScalar(1.3)
  root.position.set(0.1, 0.4, -0.55)
  root.rotation.set(0.16, 0.3, 0.12)
  const s = new SurfaceIndex(root, [flat, box]),
    out = V()
  for (const [x, y, z, dz] of [
    [0.15, 0.1, 0.1, 0.02],
    [-0.26, 0.176, 0, 0.022],
    [0.07, -0.07, 0, -0.01],
    [0.3, -0.2, 0, 0.004],
  ]) {
    assert.ok(s.nearest(root.localToWorld(V(x, y, z + dz)), 0.04, out))
    same(out, root.localToWorld(V(x, y, z)))
  }
  assert.equal(s.nearest(root.localToWorld(V(0.45, 0.2, 0.1)), 0.04, out), false)
})
test('rigid grab exactly preserves a nonzero wrist-to-hit offset under rotation', () => {
  const p = new T.Group(),
    m = new T.Group()
  p.add(m)
  p.rotation.y = 0.49
  p.scale.setScalar(1.2)
  m.position.set(0.1, 0.2, -0.4)
  m.rotation.set(-0.27, 0.38, 0.29)
  const grab = new MapGrab(m),
    local = V(0.15, 0.09, 0.05),
    hit = m.localToWorld(local.clone())
  const a = pose(hit.x + 0.03, hit.y + 0.04, hit.z, 0.19),
    world = m.matrixWorld.clone()
  grab.begin(1, a, hit)
  grab.move(null, a)
  equivalent(m.matrixWorld, world)
  for (let i = 0; i < 200; i++) {
    const b = pose(i / 100, 0.12, -0.67, i * 0.045)
    grab.move(null, b)
    equivalent(m.matrixWorld, M().copy(b).multiply(a.clone().invert()).multiply(world))
  }
})
test('both contact points, roll, handoff, tracking loss and scale clamp', () => {
  for (const first of [0, 1]) {
    const root = new T.Group(),
      g = new MapGrab(root),
      x = V(-0.09, 0.07, 0),
      y = V(0.11, 0.07, 0)
    const a = pose(x.x, 0.05, 0.01),
      b = pose(y.x, 0.06, 0.01)
    assert(g.begin(0, a, x))
    assert(!g.begin(1, b, x))
    assert(g.begin(1, b, y))
    g.move(a, b)
    equivalent(root.matrixWorld, M())
    const c = pose(0.04, -0.1, 0.03, 0.4),
      d = pose(0.14, 0.21, 0.07, -0.3)
    g.move(c, d)
    assert.equal(g.fullyZoomed, false)
    same(root.localToWorld(x.clone()), x.clone().applyMatrix4(a.clone().invert()).applyMatrix4(c))
    same(root.localToWorld(y.clone()), y.clone().applyMatrix4(b.clone().invert()).applyMatrix4(d))
    g.move(c, pose(2, 0.4, 0.7))
    near(root.scale.x, 2.6)
    assert.equal(g.fullyZoomed, true)
    const before = root.matrixWorld.clone()
    g.release(first)
    g.move(first ? c : null, first ? null : pose(2, 0.4, 0.7))
    equivalent(root.matrixWorld, before)
    assert.equal(g.fullyZoomed, true)
    g.move(null, null)
    assert.equal(g.count, 0)
  }
  const m = new T.Group(),
    g = new MapGrab(m)
  g.begin(0, pose(-0.1, 0, 0), V(-0.1, 0, 0))
  g.begin(1, pose(0.1, 0, 0), V(0.1, 0, 0))
  g.move(M().makeRotationX(0.5).setPosition(-0.1, 0, 0), M().makeRotationX(0.5).setPosition(0.1, 0, 0))
  near(m.rotation.x, 0.5)
  g.move(M(), M())
  near(m.scale.x, 0.42)
  assert(m.matrixWorld.elements.every(Number.isFinite))
  g.move(pose(0.17, 0, 0), pose(-0.17, 0, 0))
  near(m.scale.x, 1.7)
  assert.equal(g.fullyZoomed, false)
  m.scale.setScalar(g.max - 0.0001)
  assert.equal(g.fullyZoomed, false)
})
test('hands keep index and grip independent, preserve positive instance winding', () => {
  for (const side of ['left', 'right']) {
    const h = makeHand(side),
      f = h.fingers
    h.pose(1, 0, 0)
    near(f[0].joints[0].rotation.x, -1.315)
    for (let j = 1; j <= 3; j++) near(f[j].joints[0].rotation.x, -0.055)
    h.pose(0, 0.5, 1, [10, 20, 30, 0, 0, 45])
    near(f[0].joints[0].rotation.x, -0.055)
    for (let j = 1; j <= 3; j++) near(f[j].joints[0].rotation.x, -0.685)
    same(h.root.position, V(0.01, 0.02, 0.03))
    const batch = h.root.children[0],
      m = M()
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, m)
      assert(m.determinant() > 0)
    }
  }
})
test('ten simulated minutes at 300 zombies keep positions finite and on the road graph', () => {
  const sim = new VillageSim(),
    people = new Float32Array(SURVIVORS * 4),
    zombies = new Float32Array(ZOMBIES * 4)
  const seen = new Set()
  for (let t = 0; t < 6000; t++) {
    if (t === 50) sim.bell()
    sim.advance()
    if (t % 10) continue
    sim.snapshot(people, zombies)
    for (let i = 0; i < N; i++) {
      const a = sim.agents[i],
        p = nodes[a.a],
        q = nodes[a.b],
        x = sim.data[9 * i],
        y = sim.data[9 * i + 1]
      const d = Math.hypot(x - p[0] - (q[0] - p[0]) * a.progress, y - p[1] - (q[1] - p[1]) * a.progress)
      assert(d <= 1.21, 'outside street ' + d)
      seen.add(a.mode)
    }
    assert(zombies.every(Number.isFinite) && people.every(Number.isFinite))
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4])
  sim.resize(999)
  assert.equal(sim.count, N)
  sim.resize(24)
  assert.equal(sim.plan().length, (SURVIVORS + 24) * 9)
})
test('no CPU copies on handoff, recycle only the inactive bank', () => {
  const recycled = []
  const worker = {
    postMessage: ({ frame }, list) => {
      recycled.push(frame)
      structuredClone(frame, { transfer: list })
    },
  }
  const crowd = new Crowd(new T.Group(), worker, () => {})
  for (let t = 0; t < 44; t++) {
    const frame = { people: new Float32Array(SURVIVORS * 4), zombies: new Float32Array(300 * 4) }
    worker.onmessage({ data: { frame, count: 300, tick: t } })
    crowd.draw(performance.now())
    const bank = crowd.zombies.buffers
    assert.equal(bank[crowd.slot].array, frame.zombies)
    assert.equal(bank[1 - crowd.slot].array.byteLength, 4800)
    assert.equal(crowd.zombies.geometry.instanceCount, 300)
  }
  assert.equal(recycled.length, 42)
  assert.throws(() => limitedTexture({ width: 2048, height: 768 }, 'ground'))
})
test('simulated Quest inputs grip with both hands, then survive loss of tracking without snapping', async () => {
  const { controllers } = await import('../controls.mjs')
  const fields = {}
  globalThis.document = {
    getElementById: (id) =>
      (fields[id] ??= {
        click() {
          this.onclick?.()
        },
      }),
    createElement: () => ({ getContext: () => ({ fillText() {}, fillRect() {} }) }),
  }
  const board = new T.Group(),
    scene = new T.Scene(),
    head = new T.PerspectiveCamera()
  scene.add(board, head)
  const flat = new T.Mesh(new T.PlaneGeometry(0.58, 0.38))
  board.add(flat)
  const grab = new MapGrab(board),
    index = new SurfaceIndex(board, [flat])
  let bells = 0,
    now = 0
  const ctrl = controllers(
    scene,
    head,
    {
      xr: {
        getReferenceSpace() {
          return {}
        },
      },
    },
    board,
    grab,
    index,
    () => bells++,
    { map: () => true, vibrate: () => true, frame() {} },
  )
  const inputs = ['left', 'right'].map((handedness, i) => ({
    handedness,
    gripSpace: { position: V(i ? 0.12 : -0.12, -0.237, -0.383), orientation: new T.Quaternion() },
    gamepad: { axes: [], buttons: Array.from({ length: 6 }, () => ({ pressed: false, value: 0 })) },
  }))
  const frame = {
    session: { inputSources: inputs },
    getViewerPose: () => ({ transform: { position: V(), orientation: new T.Quaternion() } }),
    getPose: (space) => (space.lost ? null : { transform: space }),
  }
  const step = () => ctrl.xr(frame, (now += 14), 1 / 72)
  ctrl.start()
  for (const input of inputs) input.gripSpace.position.x *= 8
  step()
  for (const input of inputs) input.gamepad.buttons[1].value = 1
  step()
  for (const input of inputs) input.gripSpace.position.x /= 8
  step()
  assert.equal(grab.count, 0)
  for (const input of inputs) input.gamepad.buttons[1].value = 0
  step()
  inputs[0].gamepad.buttons[1].value = 0.7
  inputs[1].gamepad.buttons[1].value = 0.65
  step()
  assert.equal(grab.count, 2)
  inputs[0].gripSpace.position.x -= 0.08
  inputs[1].gripSpace.position.x += 0.08
  step()
  assert(board.scale.x > 1.6)
  inputs[0].gripSpace.lost = true
  const p = board.position.clone()
  step()
  assert.equal(grab.count, 1)
  assert(board.position.distanceTo(p) < 0.001)
  inputs[1].gamepad.buttons[1].value = 0.31
  inputs[1].gamepad.buttons[4].pressed = true
  step()
  step()
  assert.equal(grab.count, 0)
  assert.equal(bells, 1)
  inputs[0].gripSpace.lost = false
  step()
  assert.equal(grab.count, 0)
  delete globalThis.document
})
