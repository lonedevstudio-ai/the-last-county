import test from 'node:test'
import assert from 'node:assert/strict'
import { generate, rate } from '../synth.mjs'
import { soundscape, volumes } from '../sound.mjs'
import { Group, PerspectiveCamera } from '../three.mjs'

test('Audio bank has distinct bounded samples with faded endpoints', () => {
  const names = new Set()
  let bytes = 0
  generate((key, a) => {
    assert(!names.has(key))
    assert.equal(Math.abs(a[0]), 0)
    assert(Math.abs(a.at(-1)) < 0.01)
    let energy = 0
    for (const v of a) {
      assert(Math.abs(v) <= 1)
      energy += v * v
    }
    assert(energy / a.length > 0.0003)
    bytes += a.byteLength
    names.add(key)
  }, 83)
  for (const k of ['groan', 'talk']) for (let i = 0; i < 8; i++) assert(names.has(k + i))
  assert.equal(names.size, 28)
  assert(bytes < 7 * 1024 * 1024)
})

test('Night sounds, work, tracking, combat, silence and a bounded 300-zombie mix', () => {
  const events = [],
    sources = [],
    pans = []
  let now = 0
  const param = () => ({
    value: 0,
    setTargetAtTime(t) {
      this.value = t
    },
    setValueAtTime() {},
    cancelScheduledValues() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  })
  const node = () => ({
    connect(n) {
      return n
    },
    disconnect() {},
    gain: param(),
    frequency: param(),
    playbackRate: param(),
    start() {
      sources.push(this)
      events.push(this.buffer?.key || 'tone')
    },
    stop() {
      this.stopped = true
    },
  })
  class Context {
    state = 'running'
    get currentTime() {
      return now
    }
    createGain = node
    createStereoPanner() {
      const pan = param()
      pans.push(pan)
      return { ...node(), pan }
    }
    createBuffer() {
      return {
        copyToChannel(buf) {
          this.key = buf.key
        },
        duration: 1,
      }
    }
    createBufferSource = node
    createDynamicsCompressor() {
      return {
        ...node(),
        threshold: param(),
        knee: param(),
        ratio: param(),
        attack: param(),
        release: param(),
      }
    }
    createOscillator = node
  }
  global.window = { AudioContext: Context }
  const settings = { ...volumes },
    worker = {},
    buildings = [{ x: 18, y: 61 }]
  const audio = soundscape(settings, buildings, () => worker)
  audio.wake()
  for (const key of [
    'wind0',
    'wind1',
    'groan0',
    'talk0',
    'talk1',
    'insect0',
    'insect1',
    'insect2',
    'wood',
    'hit',
    'iron',
    'search',
  ])
    worker.onmessage({ data: { key, buf: { key, length: 4 }, rate } })
  audio.enable(true, false)
  const people = new Float32Array([36, 60, 0, 0, 40, 60, 0, 0]),
    zombies = new Float32Array(4 * 300)
  for (let i = 0; i < 300; i++) zombies.set([164, 69, 0, 3], i * 4)
  const sim = (t, hp = 100, job = 'wall') => {
    now = t
    audio.update(
      {
        tick: t * 10,
        count: 300,
        frame: { people, zombies },
        s: {
          sites: [{ integrity: 120 }],
          jobs: [{ op: job, total: 12, arrived: true }, null],
          hp: [hp, 100],
          care: [null, null],
        },
      },
      true,
    )
  }
  audio.setFullZoom(true)
  sim(0)
  sim(1)
  sim(3.8, 95, 'scavenge')
  assert(events.includes('hit') && events.includes('wood') && events.includes('search'))
  assert(events.some((e) => e.startsWith('insect')))
  assert.equal(events.filter((e) => e.startsWith('groan')).length, 1)
  assert.equal(events.filter((e) => e.startsWith('talk')).length, 2)
  const board = new Group(),
    cam = new PerspectiveCamera()
  board.position.z = -0.4
  cam.updateMatrixWorld()
  audio.orient(board, cam, true, 1000)
  assert(pans[events.indexOf('groan0')].value > 0)
  assert(pans[events.indexOf('talk0')].value < 0)
  board.rotation.z = Math.PI
  audio.orient(board, cam, true, 1100)
  assert(pans[events.indexOf('groan0')].value < 0)
  const voice = (e) => /^(talk|groan)/.test(e)
  const voices = () => events.filter(voice).length
  audio.setFullZoom(false)
  assert(sources.filter((s) => voice(s.buffer?.key)).every((s) => s.stopped))
  assert(sources.filter((s) => !voice(s.buffer?.key)).every((s) => !s.stopped))
  sim(15)
  assert.equal(voices(), 3)
  audio.setFullZoom(true)
  sim(16)
  sim(17)
  assert.equal(voices(), 4)
  audio.setFullZoom(false)
  audio.setFullZoom(true)
  sim(19)
  assert.equal(voices(), 4, 'a queued reply cannot survive zooming out')
  audio.setFullZoom(false)
  const before = events.length
  audio.enable(false, true)
  sim(30)
  assert(!audio.bell())
  assert(sources.every((s) => s.stopped))
  assert.equal(events.length, before)
  audio.enable(true, false)
  settings.effects = 0
  assert(!audio.bell())
  settings.effects = 100
  assert(audio.bell())
  assert(!audio.bell())
  assert.equal(events.filter((e) => e === 'tone').length, 15)
  audio.reset()
  delete global.window
})
