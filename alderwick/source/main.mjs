import { neutral } from './laser.mjs'
import { axes, unit, setupPages } from './readout.mjs'
import * as T from './three.mjs'
import { MapGrab, SurfaceIndex } from './surface.mjs'
import { buildBoard } from './board.mjs'
import { Crowd } from './crowd.mjs'
import { controllers, pointerControls } from './controls.mjs'
import { soundscape, volumes } from './sound.mjs'

const $ = (id) => document.getElementById(id),
  params = new URLSearchParams(location.search)
let noticeTimer
function notice(msg, sticky = false) {
  clearTimeout(noticeTimer)
  $('notice').hidden = false
  $('notice').textContent = msg
  if (!sticky) noticeTimer = setTimeout(() => ($('notice').hidden = true), 4900)
}
const view = $('view'),
  scene = new T.Scene(),
  desktop = new T.OrthographicCamera(),
  head = new T.PerspectiveCamera(65, 1, 0.016, 12)
import { makeRenderer } from './flat.mjs'
const renderer = makeRenderer(params.get('map') === '2d')
view.append(renderer.domElement)
if (renderer.flat) {
  $('enter').textContent = '2D map'
  $('enter').title = 'Canvas mode · WebGL is unavailable or switched off'
} else {
  renderer.xr.enabled = true
  renderer.xr.setReferenceSpaceType('local')
  renderer.xr.setFramebufferScaleFactor(0.92)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.domElement.addEventListener('webglcontextlost', () =>
    notice('Graphics paused. If the map stays blank, reload with ?map=2d.', true),
  )
  renderer.domElement.addEventListener('webglcontextrestored', () => notice('Graphics restored.'))
}
scene.add(head, new T.HemisphereLight(0xf6fbff, 0x879daa, 1.9))
const sun = new T.DirectionalLight(0xffebdc, 2.3)
sun.position.set(-2, 4, 1)
scene.add(sun)
const board = buildBoard()
scene.add(board.root)
const grab = new MapGrab(board.root)
const index = new SurfaceIndex(board.root, board.colliders, 0.026)

const shadow = new T.Mesh(
  new T.PlaneGeometry(0.775, 0.585),
  new T.ShaderMaterial({
    vertexShader:
      'varying vec2 xy; void main(){xy=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 xy;void main(){vec2 d=max(vec2(0.),abs(xy-.5)*vec2(.775,.585)-vec2(.266,.17));gl_FragColor=vec4(.008,.02,.018,.62*exp(-dot(d,d)*710.));}',
    depthWrite: false,
    transparent: true,
  }),
)
shadow.position.set(0.006, 0, -0.027)
board.root.add(shadow)
function embedded(code, name) {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  try {
    return new Worker(url, { name })
  } finally {
    URL.revokeObjectURL(url)
  }
}
function createWorker() {
  return typeof EMBEDDED_AGENT_CODE !== 'undefined'
    ? embedded(EMBEDDED_AGENT_CODE, 'Alderwick AI')
    : new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module', name: 'Alderwick AI' })
}
function createBank() {
  return typeof EMBEDDED_SOUND_CODE !== 'undefined'
    ? embedded(EMBEDDED_SOUND_CODE, 'Village sounds')
    : new Worker(new URL('./synth.mjs', import.meta.url), { type: 'module', name: 'Village sounds' })
}
import {
  levels,
  tech,
  resources,
  neighbours,
  forts,
  names,
  sectors,
  title,
  describe,
  shortage,
  researchFor,
  wallNames,
  clock,
  rations,
} from './economy.mjs'
import { defaults as scenarioDefaults, modifiers } from './chronicle.mjs'
import { management } from './management.mjs'
import { interiors, defencesMesh } from './board.mjs'
import { immersive } from './xr.mjs'
const B = board.buildings,
  near = neighbours(B),
  root = board.root
const interior = interiors(board)
const closeup = new T.OrthographicCamera(),
  focus = new T.Vector3()
let inspect = false
function inspectRoom(flag) {
  if (inspect === flag) return
  inspect = flag
  pointer.clear()
  renderer.domElement.style.pointerEvents = flag ? 'none' : ''
}
function inspectionCamera() {
  const b = B[id],
    dock = $('page').dataset.dock
  closeup.copy(desktop)
  const w = desktop.right - desktop.left,
    h = desktop.top - desktop.bottom,
    extent = Math.hypot(b.w, b.h) * 0.003 * root.scale.x
  const narrow = dock === 'top' || dock === 'bottom'
  closeup.zoom = (narrow ? Math.min(w * 0.69, h * 0.29) : Math.min(w * 0.36, h * 0.53)) / extent
  closeup.position.add(root.localToWorld(focus.set((b.x - 96) * 0.003, (64 - b.y) * 0.003, 0.003)))
  if (narrow) closeup.translateY(((dock === 'top' ? 1 : -1) * 0.205 * h) / closeup.zoom)
  else closeup.translateX(((dock === 'left' ? -1 : 1) * 0.21 * w) / closeup.zoom)
  closeup.updateProjectionMatrix()
  return closeup
}
const mgr = management(
  (reset = true) => {
    if (reset) {
      offset = 0
      $('page').scrollTop = 0
      vr.reset()
    }
    lastMenu = ''
    renderMenu()
  },
  select,
  go,
  (command) => {
    worker.postMessage({ command })
  },
)
let worker,
  crowd,
  s,
  tick = 0,
  gameTime = daytime(0),
  slot = '',
  mode = 'home',
  id = -1,
  paused = false,
  repeat = false,
  axis = 0,
  selectedSlot,
  offset = 0,
  fortMesh,
  fortKey = '',
  rows = [],
  lastMenu = '',
  lastSave = '',
  storageError = false,
  watch
const slots = [1, 2, 3, 4, 5].map((n) => 'alderwick-v4-' + n)
function read(k) {
  try {
    return JSON.parse(localStorage.getItem(k))
  } catch {
    return null
  }
}
function write(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v))
    storageError = false
  } catch {
    storageError = true
    notice('Storage unavailable. Progress is temporary.', true)
  }
}
const defaults = () => ({ side: 0, v: [0, 0, 0, 0, 0, 0] })
const prefs = {
  speed: 1,
  vibration: true,
  dwell: true,
  watch: defaults(),
  lasers: [neutral(), neutral()],
  ...read('alderwick-prefs'),
}
prefs.scenario ??= scenarioDefaults()
prefs.audio = { ...volumes, ...prefs.audio }
const audio = soundscape(prefs.audio, B, createBank)
// Unlock in the trusted event itself. Polled XR gamepad presses alone may
// not grant autoplay permission once the immersive session has started.
for (const event of ['pointerdown', 'touchend', 'click', 'keydown'])
  document.addEventListener(event, audio.wake, { capture: true, passive: true })
let running = false
let scenario = structuredClone(prefs.scenario)
watch = structuredClone(prefs.watch)
let lasers = structuredClone(prefs.lasers),
  side = 1,
  fine = true,
  adjustFrom = 'home'
function adjustments() {
  if (setupPages.includes(mode)) return go(adjustFrom)
  adjustFrom = ['options', 'pause', 'home', 'overview'].includes(mode) ? mode : s ? '' : 'home'
  go('adjust')
}
function showSetup() {
  if (!setupPages.includes(mode)) return null
  const changed = JSON.stringify([lasers, watch]) !== JSON.stringify([prefs.lasers, prefs.watch])
  return { mode, lasers, watch, axis, side, changed, failed: storageError }
}
function start(level, key, save) {
  if (!key) return go('load')
  audio.wake()
  $('notice').hidden = true
  repeat = false
  worker = createWorker()
  slot = key
  paused = false
  id = -1
  fortKey = ''
  lastSave = ''
  worker.onerror = () => notice('Unable to run the village simulation.', true)
  crowd = new Crowd(root, worker, report)
  scenario = structuredClone(save?.s.settings || prefs.scenario)
  worker.postMessage({ start: true, level, trees: board.trees, buildings: B, save, settings: scenario })
  pointer.home()
  hands.start()
  document.body.classList.remove('opening')
  resize()
  go('')
}
function report(d) {
  s = d.s
  tick = d.tick
  gameTime = daytime(tick, s.clockOffset)
  if (d.save) {
    write(slot, { ...d.save, time: Date.now() })
    lastSave = storageError ? 'Save failed' : 'Saved on this device'
  }
  if (d.exiting && !storageError) return quit()
  audio.update(d, gameTime.night)
  if (d.frame) bars(d.frame.people)
  if (!s.hp.some(Boolean) && !paused) {
    paused = true
    active()
    notice('Settlement lost. Open Menu to return to the title.', true)
  }
  updateIndicators(d.frame?.people)
  const key = JSON.stringify([
    s.drops.map((v) => v.key),
    s.sites.map((q) => [
      q.owned,
      q.wall,
      q.integrity > 0,
      q.sector,
      q.rank,
      q.mods,
      q.turbine,
      q.vehicle,
      q.residence,
      q.nursery,
      q.school,
      q.bench.join(''),
      q.powered,
    ]),
    s.jobs.map((j) => j?.id),
  ])
  if (key !== fortKey) {
    fortKey = key
    if (fortMesh) {
      root.remove(fortMesh)
      fortMesh.geometry.dispose()
      fortMesh.material.dispose()
    }
    fortMesh = defencesMesh(board, forts(s.sites, near), s)
    fortMesh.material.color.copy(light)
    root.add(fortMesh)
  }
  $('info').textContent =
    gameTime.label +
    (gameTime.night ? ' · NIGHT ×2 DAMAGE' : ' · ' + s.level) +
    '   ' +
    (paused ? 'PAUSED' : s.sleeping ? 'SLEEP · ' + 30 * prefs.speed + '×' : prefs.speed + '×') +
    '\n' +
    s.stock.Wood +
    ' wood   ' +
    s.stock.Stone +
    ' stone   ' +
    s.stock.Metal +
    ' metal   ' +
    s.stock.Food +
    ' food · ' +
    s.stock.Water +
    ' water'
  $('count').textContent =
    s.hp.filter(Boolean).length +
    ' survivors' +
    (s.young.length ? ' + ' + s.young.length + ' young' : '') +
    ' · ' +
    s.alive +
    ' / ' +
    s.limit +
    ' zombies\n' +
    s.jobs.filter((j, i) => !j && !s.care[i]?.route && s.hp[i]).length +
    ' free · ' +
    s.sites.filter((q) => q.owned).length +
    ' claimed'
  $('hint').textContent =
    s.stock.Food || s.stock.Rations ? s.log[0] : 'Out of food · Hungry workers slow down'
  $('ring').textContent = d.bell ? 'Bell ' + Math.ceil(d.bell / 10) + 's' : 'Ring bell'
  renderMenu()
}
function active() {
  const hidden = renderer.xr.isPresenting
    ? renderer.xr.getSession()?.visibilityState !== 'visible'
    : document.hidden
  if (crowd) crowd.speed = prefs.speed
  running =
    !!worker &&
    !paused &&
    !hidden &&
    !setupPages.includes(mode) &&
    !['pause', 'options', 'guide', 'difficulty', 'population', 'sound'].includes(mode)
  worker?.postMessage({ active: running, speed: prefs.speed })
  audio.enable(running, hidden, mode === 'sound')
  $('toggle').textContent = paused ? 'Resume' : 'Pause'
}
function toggle() {
  paused = !paused
  active()
  renderMenu()
}
function bell() {
  if (mode === 'sound') return audio.bell(true)
  if (!running) return
  worker.postMessage({ bell: true })
  audio.bell()
}
$('ring').onclick = bell
$('toggle').onclick = toggle
document.addEventListener('visibilitychange', active)
function go(m) {
  if (setupPages.includes(mode) || setupPages.includes(m)) {
    if (m === 'watch' || m === 'laser') axis = 0
    // Live edits are a preview until explicitly saved.
    lasers = structuredClone(prefs.lasers)
    watch = structuredClone(prefs.watch)
  }
  mgr.reset()
  inspectRoom(false)
  interior.close()
  mode = m
  offset = 0
  lastMenu = ''
  pointer.clear()
  vr.reset()
  if (!['building', 'convert', 'craft', 'research'].includes(mode)) {
    id = -1
  }
  board.highlight(id)
  positionBuildingMenu()
  active()
  renderMenu()
}
function back() {
  if (mode === 'home') return
  if (mode === 'delete') return go('slot')
  if (mode === 'slot') return go('load')
  if ((mode === 'overview' || mode === 'building') && mgr.back()) return
  if (mode === 'difficulty' || mode === 'population' || mode === 'sound') return go('options')
  if (['options', 'guide'].includes(mode)) return go(worker ? 'pause' : 'home')
  if (mode === 'watch' || mode === 'laser') return go('adjust')
  if (mode === 'adjust') return go(adjustFrom)
  if (!mode) return go(s ? 'overview' : 'home')
  go(worker ? '' : 'home')
}
function quit() {
  audio.reset()
  worker.onmessage = null
  crowd.dispose()
  worker = crowd = s = null
  root.remove(fortMesh)
  fortMesh.geometry.dispose()
  fortMesh.material.dispose()
  fortMesh = null
  home()
}
function home() {
  scenario = structuredClone(prefs.scenario)
  hpBars.visible = indicators.visible = false
  tick = 0
  gameTime = daytime(0)
  document.body.classList.add('opening')
  pointer.home()
  hands.start()
  resize()
  go('home')
}
function select(i) {
  if (!s) return
  id = i
  go('building')
}
const hitPoint = new T.Vector3()
function positionBuildingMenu() {
  const panel = $('page')
  const b = B[id]
  if (!b || renderer.xr.isPresenting) {
    delete panel.dataset.dock
    return
  }
  const pos = root
    .localToWorld(hitPoint.set((b.x - 96) * 0.003, (64 - b.y) * 0.003, b.height * 0.0015))
    .project(desktop)
  panel.dataset.dock = innerWidth <= 720 ? (pos.y > 0 ? 'bottom' : 'top') : pos.x > 0 ? 'left' : 'right'
}
function target(ray) {
  const hit = index.trace(ray.ray, hitPoint)
  if (hit?.mesh === board.town) return board.buildingAt(hit.vertex)
}
function hover(ray) {
  if (ray && s && (!mode || mode === 'building') && !renderer.xr.isPresenting) board.hover(0, target(ray)?.id)
  else board.clearHover()
}
function pick(ray) {
  if (!s) return
  const b = target(ray)
  if (b) select(b.id)
  else if (mode === 'building') go('')
}
function health(i) {
  if (!s.hp[i]) return 'Deceased'
  const a = s.care[i]
  if (!a) return 'Clear'
  if (!a.route) return 'Injured · no known base'
  if (!a.arrived) return 'Returning to base'
  return (
    (a.treating ? (a.treated ? 'In treatment' : 'Infected') : 'Quarantine') +
    ' · ' +
    Math.ceil((a.until - tick) / 10) +
    's'
  )
}
function renderMenu() {
  $('page').hidden = !mode
  if (!mode) return
  let h = 'Alderwick',
    desc = '',
    foot = '',
    list = []
  const add = (label, fn, sub = '', style = '') => list.push({ label, fn, sub, style })
  const link = (l, m, sub = '', style = '') => add(l, () => go(m), sub, style)
  let deep = false
  const savePrefs = () => {
    write('alderwick-prefs', prefs)
    active()
    renderMenu()
  }
  switch (mode) {
    case 'home':
      desc = 'Village survival   /   West Country'
      link('New game', 'new', '', 'primary')
      link('Load game', 'load')
      link('Options', 'options')
      break
    case 'new':
      h = 'New game'
      desc = 'Choose your difficulty'
      if (slots.every((k) => read(k))) {
        desc = 'All five slots are full.'
        link('Manage saves', 'load')
      } else
        for (const [l, v] of Object.entries(levels))
          add(
            l,
            () =>
              start(
                l,
                slots.find((k) => !read(k)),
              ),
            v.people + ' survivors   ·   ' + v.zombies + ' zombies · ' + v.speed + '× speed & damage',
          )
      break
    case 'load':
      h = 'Load game'
      slots.forEach((k, i) => {
        const v = read(k)
        if (v?.s)
          add(
            'Slot ' + (i + 1) + '   /   ' + v.s.level,
            () => {
              selectedSlot = k
              go('slot')
            },
            clock(v.tick) + '  ·  ' + new Date(v.time).toLocaleString('en-GB'),
          )
      })
      desc = list.length ? 'Select a saved settlement.' : 'No games saved on this device.'
      break
    case 'slot':
    case 'delete': {
      const v = read(selectedSlot)
      if (!v) return go('load')
      h = mode === 'slot' ? 'Slot ' + (slots.indexOf(selectedSlot) + 1) : 'Delete this game?'
      desc = v.s.level + ' · ' + clock(v.tick) + ' · ' + v.s.sites.filter((a) => a.owned).length + ' claimed'
      if (mode === 'slot') {
        add('Load game', () => start(v.s.level, selectedSlot, v), '', 'primary')
        link('Delete game', 'delete', '', 'danger')
      } else
        add(
          'Confirm deletion',
          () => {
            try {
              localStorage.removeItem(selectedSlot)
              go('load')
            } catch {
              notice('Delete failed')
            }
          },
          'This cannot be undone.',
          'danger',
        )
      break
    }
    case 'pause':
      h = 'Game paused'
      desc = s.level + ' · ' + clock(tick) + ' · ' + lastSave
      add(
        'Resume',
        () => {
          paused = false
          go('')
        },
        '',
        'primary',
      )
      link('Settlement', 'overview')
      if (s.sleeping || gameTime.night)
        add(
          s.sleeping ? 'Wake now' : 'Sleep until dawn',
          () => {
            worker.postMessage({ command: { op: 'sleep' } })
            paused = false
            go('')
          },
          '30× simulation · combat and jobs continue',
        )
      link('Options', 'options')
      add('Save game', () => {
        worker.postMessage({ save: true })
        lastSave = 'Saving…'
        renderMenu()
      })
      add('Save & return to title', () => {
        if (!storageError) worker.postMessage({ exiting: true })
        else notice('Save failed. Free storage first.')
      })
      break
    case 'options':
      h = 'Options'
      desc =
        'At 1× speed · 10 minutes of daylight, 7 minutes of night. The zombie limit rises by 5 at dawn, up to 300.'
      add('Game speed   ·   ' + prefs.speed + '×', () => {
        prefs.speed = prefs.speed === 1 ? 2 : prefs.speed === 2 ? 0.5 : 1
        savePrefs()
      })
      add('Grip vibration   ·   ' + (prefs.vibration ? 'On' : 'Off'), () => {
        prefs.vibration = !prefs.vibration
        savePrefs()
      })
      link('Zombie Difficulty', 'difficulty', 'Daily increases and maximums')
      link('Population growth', 'population', 'Housing, care, reproduction and ageing')
      link('Sound', 'sound', 'Volume controls and test bell')
      add('VR adjustments', adjustments, 'Aim dot and wristwatch · Y in VR')
      add(
        'VR building dwell   ·   ' + (prefs.dwell ? '0.6 seconds' : 'Off'),
        () => {
          prefs.dwell = !prefs.dwell
          savePrefs()
        },
        'Trigger and direct touch are always available',
      )
      link('How to play', 'guide')
      break
    case 'sound': {
      h = 'Sound'
      desc = 'Tap a level to change it. 100% cycles to mute.\nVoices play at full map zoom.'
      const controls = {
        master: 'Master volume',
        effects: 'Bell and actions',
        people: 'Survivor chatter',
        zombies: 'Zombie sounds',
        ambience: 'Village ambience',
      }
      for (const [k, label] of Object.entries(controls))
        add(label + ' · ' + (prefs.audio[k] ? prefs.audio[k] + '%' : 'Muted'), () => {
          prefs.audio[k] = (prefs.audio[k] + 25) % 125
          audio.previewSound(k)
          savePrefs()
        })
      add(
        'Test bell',
        () => {
          audio.bell(true)
          renderMenu()
        },
        'Preview only · no zombie lure',
        'primary',
      )
      foot = !prefs.audio.effects && prefs.audio.master ? 'Bell and actions muted' : audio.status()
      break
    }
    case 'population':
    case 'difficulty': {
      const change = (obj, k, v) => {
        obj[k] = v
        prefs.scenario = structuredClone(scenario)
        worker?.postMessage({ settings: scenario })
        savePrefs()
      }
      function setting(label, obj, k, options, unit = '') {
        const v = obj[k]
        add(label + ' · ' + (typeof v === 'boolean' ? (v ? 'On' : 'Off') : v + unit), () =>
          change(obj, k, options[(options.indexOf(v) + 1) % options.length]),
        )
      }
      if (mode === 'difficulty') {
        const e = scenario.evolution,
          m = modifiers(e, s?.evolution?.days || 0)
        h = 'Zombie Difficulty'
        desc =
          'Day ' +
          (m.days + 1) +
          ' · additive bonuses at dawn\nSpeed ×' +
          m.speed.toFixed(2) +
          ' · HP ×' +
          m.health.toFixed(2) +
          ' · Damage ×' +
          m.damage.toFixed(2)
        setting('Evolution', e, 'enabled', [true, false])
        for (const [k, label] of [
          ['speed', 'Speed'],
          ['health', 'Health'],
          ['damage', 'Damage'],
        ]) {
          setting(label + ' per day', e[k], 0, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25], '%')
          setting(label + ' cap', e[k], 1, [0, 25, 50, 75, 100, 125, 150, 175, 200], '%')
        }
      } else {
        const z = scenario.family
        h = 'Population growth'
        desc =
          'Adult choice only · pregnancy 24–48 game hours.\nAges at 1× · newborn 24h, child 48h, teenager 48h.'
        setting('New pregnancies', z, 'growth', [true, false])
        setting('Chance per eligible household', z, 'chance', [0, 10, 20, 30, 40, 50, 60, 75, 90, 100], '%')
        setting('Maturation speed', z, 'maturation', [0.5, 1, 1.5, 2, 3], '×')
        setting('Population limit', z, 'capacity', [5, 8, 12, 16, 20, 24, 28, 32, 36])
        setting('Spare beds required', z, 'comfort', [1, 2, 3, 4])
        setting('Minimum clinic bed rank', z, 'medical', [1, 2, 3, 4, 5])
        setting('Minimum happiness', z, 'happiness', [50, 55, 60, 65, 70, 75, 80, 85, 90], '%')
      }
      foot = 'Tap to change. Saved to this game and as new-game defaults.'
      break
    }
    case 'guide':
      h = 'Field guide'
      desc =
        'Aim for a turquoise glow. Selected buildings turn gold.\nTap to scavenge or claim a building. Build a barricade to convert it.\nNearby walls join. Starter cache at Chapel 01. Begin with Construction, then Agriculture.\n\nVR   /   Point either dot at a building. Hold still to open it.\nPress trigger or touch to select. B goes back.\nLeave the stick untouched and grip near the map to lift it.\nUse two grips to resize. Press B for supplies.\n\nA   Bell     B   Menu / back\nX   Recenter     Y   VR adjustments'
      break
    case 'adjust':
      h = 'VR adjustments'
      desc = 'Choose what to adjust. The reference panel shows both hands and the watch.'
      link('Finger laser', 'laser', 'Aim dot · fingertip position, angles and roll', 'primary')
      link('Wristwatch', 'watch', 'Wrist, position and angles')
      foot = 'B goes back. Y closes adjustments.'
      break
    case 'laser':
    case 'watch': {
      const beam = mode === 'laser'
      const values = beam ? lasers[side] : watch.v
      const step = beam ? (fine ? 1 : 5) : axis < 3 ? 2 : 5
      h = beam ? 'Finger laser' : 'Wristwatch'
      desc = beam ? 'Adjust the preview dot with your other hand.' : 'Preview on your wrist in VR'
      add((beam ? 'Hand' : 'Wrist') + '   ·   ' + ((beam ? side : watch.side) ? 'Right' : 'Left'), () => {
        if (beam) side = 1 - side
        else watch.side = 1 - watch.side
        renderMenu()
      })
      add(
        axes[axis] + '   ' + values[axis] + unit(axis),
        () => {
          axis = (axis + 1) % 6
          renderMenu()
        },
        'Tap to change axis',
      )
      if (beam)
        add('Step   ·   ' + step + unit(axis), () => {
          fine = !fine
          renderMenu()
        })
      for (const n of [-1, 1])
        add((n > 0 ? 'Increase +' : 'Decrease −') + step + unit(axis), () => {
          const cap = axis < 3 ? 90 : 180
          values[axis] = T.MathUtils.clamp(values[axis] + n * step, -cap, cap)
          renderMenu()
        })
      add(beam ? 'Reset this hand' : 'Reset position', () => {
        if (beam) lasers[side] = neutral()
        else watch = defaults()
        renderMenu()
      })
      add(
        'Save settings',
        () => {
          const next = { ...prefs, watch: structuredClone(watch), lasers: structuredClone(lasers) }
          write('alderwick-prefs', next)
          if (storageError) {
            renderMenu()
            return
          }
          Object.assign(prefs, next)
          go('adjust')
        },
        '',
        'primary',
      )
      break
    }
    case 'overview':
    case 'building': {
      if (!s) return
      const screen = mgr.render({
        s,
        id,
        mode,
        tick,
        near,
        health,
        xr: renderer.xr.isPresenting,
        toggle,
        paused,
      })
      h = screen.h
      desc = screen.desc
      foot = screen.foot
      list = screen.rows
      deep = screen.deep
      inspectRoom(screen.inside && ['benches', 'station'].includes(screen.page))
      if (screen.inside) interior.show(id, s.sites[id])
      else interior.close()
      if (renderer.xr.isPresenting) {
        const size = 6
        if (offset >= list.length) offset = 0
        if (list.length > size) {
          const total = list.length
          list = list.slice(offset, offset + size)
          add('Next page  ·  ' + (1 + offset / size) + ' / ' + Math.ceil(total / size), () => {
            offset = offset + size >= total ? 0 : offset + size
            lastMenu = ''
            renderMenu()
          })
        }
      }
      break
    }
  }
  if (mode !== 'home')
    add(!deep && ['building', 'overview', 'pause'].includes(mode) ? 'Close' : 'Back', back, '', 'back')
  if (storageError) foot = 'Storage unavailable · Changes are temporary'
  rows = list
  const key = JSON.stringify([mode, h, desc, list, foot, showSetup()])
  if (key === lastMenu) return
  lastMenu = key
  if ($('page').className !== mode) $('page').scrollTop = 0
  $('page').className = mode
  $('heading').textContent = h
  $('details').textContent = desc
  $('foot').textContent = foot
  $('manual').hidden = mode !== 'guide'
  const target = $('rows')
  list.forEach(({ label, sub, style }, i) => {
    const b = target.children[i] || target.appendChild(document.createElement('button'))
    b.className = style
    b.style.background = style.startsWith('hp')
      ? 'linear-gradient(to right,#206353 ' + style.slice(2) + '%,#663535 ' + style.slice(2) + '%)'
      : ''
    b.onclick = () => rows[i]?.fn()
    if (b.dataset.key !== label + sub) {
      b.dataset.key = label + sub
      const span = document.createElement('span')
      span.textContent = label
      if (sub) {
        const small = document.createElement('small')
        small.textContent = sub
        span.append(small)
      }
      b.replaceChildren(span)
    }
  })
  while (target.children.length > list.length) target.lastChild.remove()
  vr.draw(h, desc, list, foot)
}
import { daytime } from './economy.mjs'
const pointer = pointerControls(renderer.domElement, desktop, root, grab, pick, hover)
const vr = immersive(
  scene,
  board,
  () => ({
    mode,
    id,
    watch,
    setup: showSetup(),
    lasers: prefs.lasers,
    dwell: prefs.dwell,
    live: !!s,
    xr: renderer.xr.isPresenting,
    time: gameTime.label,
    summary: s
      ? gameTime.night
        ? 'NIGHT · ×2 DMG'
        : s.jobs.filter((j, i) => !j && !s.care[i]?.route && s.hp[i]).length +
          ' FREE · ' +
          s.stock.Food +
          ' FOOD'
      : 'FIELD MAP',
  }),
  { choose: (i) => rows[i]?.fn(), select },
)
const hands = controllers(scene, head, renderer, root, grab, index, bell, {
  map: () => !!s && !mode,
  vibrate: () => prefs.vibration,
  recenter: () => vr.reset(true),
  adjust: adjustments,
  back,
  frame: vr.frame,
  hidePointers: vr.hidePointers,
})
$('base').onclick = () => go('overview')
$('settings').onclick = () => go('pause')
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') back()
})
function resize() {
  if (renderer.xr.isPresenting) return
  const w = view.clientWidth || 1,
    h = view.clientHeight || 1
  renderer.setSize(w, h)
  const span = worker
    ? Math.max((0.58 * h) / w / 0.92, 0.36 / Math.max(0.48, 1 - 200 / h))
    : w < 720
      ? 0.56
      : 0.51
  desktop.left = (-span * w) / h / 2
  desktop.right = -desktop.left
  desktop.top = span / 2
  desktop.bottom = -desktop.top
  desktop.near = 0.01
  desktop.far = 5
  desktop.position.set(0, renderer.flat ? 0 : -0.58, 1.12)
  desktop.up.set(0, renderer.flat ? 1 : 0, renderer.flat ? 0 : 1)
  desktop.lookAt(0, 0, 0)
  desktop.updateProjectionMatrix()
  desktop.updateMatrixWorld()
  positionBuildingMenu()
  if (!worker) {
    root.position.set(w < 720 ? 0 : (0.21 * span * w) / h, w < 720 ? 0.165 : 0, 0)
    root.rotation.z = -0.32
    root.scale.setScalar(w < 720 ? 0.86 : 1.26)
  }
}
new ResizeObserver(resize).observe(view)
$('enter').onclick = async () => {
  if (renderer.flat)
    return notice('2D map active. For VR, open the standard link in a WebGL-capable headset browser.')
  if (!navigator.xr || !isSecureContext)
    return notice('Open this page over HTTPS in Quest Browser to enter VR.')
  let session
  try {
    session = await navigator.xr.requestSession('immersive-vr')
    await renderer.xr.setSession(session)
    if (session.supportedFrameRates?.includes(72) && session.updateTargetFrameRate) {
      try {
        await session.updateTargetFrameRate(72)
      } catch {
        console.warn('Using headset refresh rate')
      }
    }
  } catch (e) {
    if (session) await session.end().catch(() => {})
    notice('VR could not start. Check headset permissions and HTTPS.')
    console.warn(e)
  }
}
renderer.xr.addEventListener('sessionstart', () => {
  pointer.clear()
  hands.start()
  shadow.visible = false
  renderer.xr.setFoveation(0.42)
  renderer.xr.getSession().addEventListener('visibilitychange', active)
  renderer.xr.getSession().addEventListener('selectstart', audio.wake)
  renderer.xr.getSession().addEventListener('squeezestart', audio.wake)
  active()
  board.root.visible = true
  scene.background = sky.clone()
  vr.clear()
  lastMenu = ''
  renderMenu()
})
renderer.xr.addEventListener('sessionend', () => {
  scene.background = null
  shadow.visible = true
  hands.clear()
  pointer.home()
  resize()
  vr.clear()
  lastMenu = ''
  renderMenu()
  active()
})
const lamps = new T.InstancedMesh(
  new T.BoxGeometry(0.003, 0.001, 0.003),
  new T.MeshBasicMaterial({ color: 0xffcf74 }),
  B.length * 4,
)
let n = 0
for (const b of B)
  for (const side of [-1, 1])
    for (const x of [-0.32, 0.32]) {
      const a = b.angle,
        dx = x * b.w,
        dy = (b.h / 2 + 0.05) * side
      lamps.setMatrixAt(
        n++,
        new T.Matrix4()
          .makeRotationZ(-a)
          .setPosition(
            (b.x + dx * Math.cos(a) - dy * Math.sin(a) - 96) * 0.003,
            (64 - b.y - dx * Math.sin(a) - dy * Math.cos(a)) * 0.003,
            0.005,
          ),
      )
    }
root.add(lamps)
const pools = new T.InstancedMesh(
  new T.PlaneGeometry(0.047, 0.047),
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { intensity: { value: 0 } },
    vertexShader:
      'varying vec2 tc;void main(){tc=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 tc;uniform float intensity;void main(){gl_FragColor=vec4(1.,.56,.18,intensity*exp(-dot(tc,tc)*25.));}',
  }),
  B.length,
)
for (const b of B)
  pools.setMatrixAt(b.id, new T.Matrix4().makeTranslation((b.x - 96) * 0.003, (64 - b.y) * 0.003, 0.00055))
root.add(pools)
const day = new T.Color(0xffffff),
  night = new T.Color(0x5876ac),
  gold = new T.Color(0xffaa63),
  light = new T.Color(),
  sky = new T.Color()
let prev = -1
function lighting() {
  const hour = s ? gameTime.hour : 12
  if (hour === prev) return
  prev = hour
  const elevation = Math.cos(((hour - 13) * Math.PI) / 12),
    bright = T.MathUtils.smoothstep(elevation, -0.32, 0.28)
  light
    .copy(night)
    .lerp(day, bright)
    .lerp(gold, Math.max(0, 1 - Math.abs(elevation + 0.12) * 3) * 0.8)
  for (const m of [board.surface, board.town, fortMesh]) if (m) m.material.color.copy(light)
  lamps.visible = pools.visible = bright < 0.55
  pools.material.uniforms.intensity.value = (0.55 - bright) * 0.52
  sky
    .setHex(0x040d22)
    .lerp(new T.Color(0x233c3c), bright)
    .lerp(new T.Color(0x944d36), Math.max(0, 1 - Math.abs(elevation + 0.12) * 4) * 0.6)
  view.style.background =
    'radial-gradient(ellipse at 55% 45%,#' +
    sky.clone().multiplyScalar(1.7).getHexString() +
    ',#' +
    sky.getHexString() +
    ',#081218)'
  if (scene.background) scene.background.copy(sky)
}
const hpBars = new T.InstancedMesh(
  new T.PlaneGeometry(1, 1),
  new T.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide }),
  72,
)
hpBars.frustumCulled = false
hpBars.renderOrder = 85
hpBars.visible = false
root.add(hpBars)
const matrix = new T.Matrix4(),
  tint = new T.Color()
const indicators = new T.InstancedMesh(
  new T.BoxGeometry(1, 1, 1),
  new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }),
  164,
)
indicators.frustumCulled = false
indicators.visible = false
indicators.renderOrder = 88
root.add(indicators)
let previousPeople
function updateIndicators(frame) {
  if (frame) previousPeople = frame
  indicators.visible = true
  indicators.count = 0
  function block(x, y, z, w, h, d, color) {
    const i = indicators.count++
    indicators.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
    indicators.setColorAt(i, tint.setHex(color))
  }
  for (const [i, j] of s.jobs.entries()) {
    if (!j) continue
    if (j.op === 'trade' && previousPeople?.length && (j.cargo || j.vehicle)) {
      const x = (previousPeople[i * 4] - 96) * 0.003,
        y = (64 - previousPeople[i * 4 + 1]) * 0.003
      if (j.vehicle) block(x, y, 0.002, 0.011, 0.006, 0.004, 0x2b7184)
      block(x, y, 0.006, 0.004, 0.004, 0.004, j.cargo ? 0xffb22b : 0xcde9e8)
    } else if (j.total && (j.arrived || j.evacuated)) {
      const b = B[j.id],
        x = (b.x - 96) * 0.003,
        y = (64 - b.y) * 0.003,
        z = 0.003 * (b.height + 4),
        t = Math.max(0.02, j.done / j.total)
      block(x, y, z, 0.021, 0.0026, 0.0001, 0x142932)
      block(
        x - 0.01 * (1 - t),
        y,
        z + 0.0002,
        0.02 * t,
        0.0019,
        0.0001,
        j.evacuated || j.stalled ? 0xff6644 : 0xffd269,
      )
    }
  }
  if (indicators.count) {
    indicators.instanceMatrix.needsUpdate = true
    indicators.instanceColor.needsUpdate = true
  }
}
function bars(data) {
  hpBars.count = s.hp.length * 2
  hpBars.visible = true
  s.hp.forEach((hp, i) => {
    const x = (data[i * 4] - 96) * 0.003,
      y = (64 - data[i * 4 + 1]) * 0.003,
      z = 0.014
    hpBars.setMatrixAt(i, matrix.makeScale(hp ? 0.014 : 0, 0.0036, 1).setPosition(x, y, z))
    hpBars.setColorAt(i, tint.setHex(0x301e21))
    hpBars.setMatrixAt(
      i + s.hp.length,
      matrix.makeScale((0.013 * hp) / 100, 0.0024, 1).setPosition(x - 0.0065 * (1 - hp / 100), y, z + 0.0001),
    )
    hpBars.setColorAt(
      i + s.hp.length,
      tint.setHex(s.care[i]?.arrived ? 0x7abcff : hp > 70 ? 0x48ffc0 : hp > 35 ? 0xffad3b : 0xff5043),
    )
  })
  hpBars.instanceMatrix.needsUpdate = true
  hpBars.instanceColor.needsUpdate = true
}
home()
let last = 0
renderer.setAnimationLoop((now, frame) => {
  const xr = !!frame && renderer.xr.isPresenting
  if (xr) hands.xr(frame, now, (now - last) / 1000)
  audio.setFullZoom(grab.fullyZoomed)
  root.visible = !(xr && setupPages.includes(mode))
  last = now
  lighting()
  crowd?.draw(performance.now())
  const detailed = inspect && !xr
  hpBars.visible = !!s && !detailed
  indicators.visible = !!s && !detailed
  if (fortMesh) fortMesh.visible = !detailed
  const camera = xr ? head : detailed ? inspectionCamera() : desktop
  if (renderer.flat) renderer.draw(camera, board, s, crowd, fortMesh, light)
  else renderer.render(scene, camera)
  audio.orient(root, camera, xr, now)
})
