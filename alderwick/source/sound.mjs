import { Vector3 } from './three.mjs'
import { W, H, U } from './layout.mjs'

export const volumes = { master: 75, effects: 100, people: 75, zombies: 75, ambience: 75 }
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const range = (a, b) => a + (b - a) * Math.random()
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const at = (kind, i) => ({ kind, i })
const site = (b) => ({ x: b.x, y: b.y })
const point = (frame, loc) => {
  if (!loc.kind) return loc
  const buf = frame?.[loc.kind],
    k = 4 * loc.i
  if (!buf || k + 3 >= buf.length || buf[k + 3] < 0) return null
  return { x: buf[k], y: buf[k + 1] }
}

// Physical bell modes, including the low hum, minor third, upper partials and
// split resonances. The first strike can play before the sample worker is ready.
function toll(ctx, bus, when, register) {
  const modes = [
    [165, 0.094, 4.8],
    [166.1, 0.052, 4.6],
    [330, 0.17, 4.3],
    [331.4, 0.087, 4],
    [396, 0.095, 3.2],
    [494, 0.051, 2.6],
    [659, 0.109, 2.65],
    [668, 0.028, 2.3],
    [883, 0.054, 1.6],
    [1117, 0.044, 1.23],
    [1490, 0.042, 0.8],
    [1931, 0.033, 0.5],
    [2620, 0.036, 0.21],
    [3761, 0.035, 0.11],
    [5041, 0.022, 0.055],
  ]
  for (const [freq, gain, duration] of modes) {
    const osc = ctx.createOscillator(),
      env = ctx.createGain()
    osc.frequency.value = freq
    env.gain.setValueAtTime(0, when)
    env.gain.linearRampToValueAtTime(gain, when + 0.003)
    env.gain.exponentialRampToValueAtTime(gain * 0.001, when + duration)
    osc.connect(env).connect(bus)
    register(osc)
    osc.start(when)
    osc.stop(when + duration + 0.005)
  }
}
export function soundscape(settings, buildings, createBank) {
  let ctx,
    master,
    compressor,
    worker,
    active = false,
    fullZoom = false,
    hidden = false,
    preview = false,
    failed = false
  let frame,
    state,
    night = false,
    lastTick = -1,
    lastPan = -1,
    lastBell = -1,
    next = {},
    reply = null
  const bank = new Map(),
    buses = {},
    playing = new Set()
  const pos = new Vector3()
  const level = (k) => clamp(Number(settings[k]) / 100, 0, 1)
  const ready = () => ctx && ctx.state !== 'closed'
  const available = (k) => ready() && level('master') && level(k) && !hidden
  function mix() {
    if (!ready()) return
    for (const [key, node] of Object.entries(buses))
      node.gain.setTargetAtTime(hidden ? 0 : level(key), ctx.currentTime, 0.018)
  }
  function wake() {
    if (hidden || !level('master') || failed) return
    try {
      if (!ready()) {
        const Context = window.AudioContext || window.webkitAudioContext
        ctx = new Context({ latencyHint: 'interactive' })
        master = buses.master = ctx.createGain()
        compressor = ctx.createDynamicsCompressor()
        compressor.threshold.value = -10
        compressor.knee.value = 8
        compressor.ratio.value = 6
        compressor.attack.value = 0.004
        compressor.release.value = 0.27
        master.connect(compressor).connect(ctx.destination)
        for (const k of Object.keys(volumes))
          if (k !== 'master') {
            buses[k] = ctx.createGain()
            buses[k].connect(master)
          }
        // Two quiet, filtered reflections from opposite sides of the street.
        // A single pair of delays is shared by every source, even at the horde cap.
        if (ctx.createDelay && ctx.createStereoPanner) {
          const walls = ctx.createBiquadFilter()
          walls.type = 'lowpass'
          walls.frequency.value = 2400
          for (const key of ['effects', 'people', 'zombies']) buses[key].connect(walls)
          for (const [lag, pan, amount] of [
            [0.057, -0.65, 0.115],
            [0.114, 0.7, 0.078],
          ]) {
            const delay = ctx.createDelay(0.2),
              bounce = ctx.createStereoPanner(),
              volume = ctx.createGain()
            delay.delayTime.value = lag
            bounce.pan.value = pan
            volume.gain.value = amount
            walls.connect(delay).connect(bounce).connect(volume).connect(master)
          }
        }
        mix()
        try {
          worker = createBank()
          worker.onmessage = ({ data }) => {
            if (data.done) {
              worker = null
              return
            }
            const b = ctx.createBuffer(1, data.buf.length, data.rate)
            b.copyToChannel(data.buf, 0)
            bank.set(data.key, b)
            if (data.key.startsWith('wind')) wind()
          }
          worker.onerror = () => {
            worker = null
          }
        } catch {
          worker = null
        }
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
    } catch (err) {
      failed = true
      console.warn('Sound unavailable', err)
    }
  }
  function stop(v) {
    if (v.ended) return
    v.ended = true
    const now = ctx.currentTime
    v.g.gain.cancelScheduledValues(now)
    v.g.gain.setTargetAtTime(0, now, 0.013)
    for (const s of v.sources) s.stop(now + 0.07)
  }
  function stopAll() {
    for (const v of playing) stop(v)
    reply = null
  }
  function setFullZoom(on) {
    if (on === fullZoom) return
    fullZoom = on
    if (on) return
    // Cancel the conversation, including any pending reply. Sound-menu
    // previews have no map location and remain available at any zoom.
    reply = null
    delete next.chat
    delete next.moan
    for (const v of playing)
      if (v.loc && (v.group === 'people' || v.group === 'zombies')) stop(v)
  }
  function channel(key, group, gain, loc, pan = 0) {
    const g = ctx.createGain(),
      p = ctx.createStereoPanner?.() || ctx.createGain()
    g.gain.value = gain
    if (p.pan) p.pan.value = pan
    g.connect(p).connect(buses[group])
    const v = { key, group, g, p, loc, gain, sources: new Set(), ended: false }
    v.add = (source) => {
      v.sources.add(source)
      source.onended = () => {
        v.sources.delete(source)
        if (!v.sources.size) {
          g.disconnect()
          p.disconnect()
          playing.delete(v)
        }
      }
    }
    playing.add(v)
    return v
  }
  const count = (key) => {
    let n = 0
    for (const v of playing) if (!v.ended && v.key === key) n++
    return n
  }
  function play(key, group, gain, loc, rate = 1, pan = 0, loop = false, delay = 0) {
    if (!available(group) || !bank.has(key) || playing.size >= 16) return
    const source = ctx.createBufferSource(),
      v = channel(key, group, gain, loc, pan)
    v.add(source)
    source.buffer = bank.get(key)
    source.loop = loop
    source.playbackRate.value = rate
    source.connect(v.g)
    source.start(ctx.currentTime + delay, loop ? range(1, 5) : 0)
    return source.buffer.duration / rate
  }
  function bell(test = false) {
    wake()
    if (!available('effects') || (!active && !test)) return false
    const now = ctx.currentTime
    if (now - lastBell < 0.18) return false
    lastBell = now
    if (count('bell') >= 2) stop([...playing].find((v) => !v.ended && v.key === 'bell'))
    const v = channel('bell', 'effects', 1, test ? null : site(buildings[0]))
    toll(ctx, v.g, now + 0.004, v.add)
    return true
  }
  function wind() {
    if (!active || !available('ambience')) return
    for (let i = 0; i < 2; i++) {
      const key = 'wind' + i
      if (!count(key)) play(key, 'ambience', 0.086, null, 1, i ? 0.73 : -0.73, true)
    }
  }
  function enable(on, obscured, inPreview = false) {
    const changed = active !== on || hidden !== obscured || preview !== inPreview
    hidden = obscured
    preview = inPreview
    active = on
    if (changed) {
      stopAll()
      lastBell = -1
      next = {}
    }
    if (!hidden && ready() && (on || inPreview)) wake()
    mix()
    wind()
  }
  function reset() {
    state = frame = null
    lastTick = -1
    stopAll()
    next = {}
  }
  function previewSound(key) {
    wake()
    mix()
    for (const v of playing) if (v.group === key || key === 'master') stop(v)
    if (key === 'master' || key === 'effects') return bell(true)
    if (key === 'zombies') return play('groan0', key, 0.25)
    if (key === 'people') return play('talk1', key, 0.18)
    if (key === 'ambience') return play('bird0', key, 0.083)
  }
  const variation = (prefix, i) => {
    const key = prefix + i
    return bank.has(key) ? key : prefix + 0
  }
  function canSpeak(i) {
    return state.hp[i] > 0 && !state.care[i] && frame.people[i * 4 + 3] >= 0 && state.jobs[i]?.op !== 'hide'
  }
  function talk(i, answer) {
    const n = (i % 2) + 2 * Math.floor(Math.random() * 4)
    const hurry = frame.people[i * 4 + 3] === 1
    return play(
      variation('talk', n),
      'people',
      hurry ? 0.24 : 0.17,
      at('people', i),
      (0.94 + (i % 5) * 0.026) * (hurry ? 1.22 : 1) * range(0.97, 1.03) * (answer ? 0.96 : 1),
    )
  }
  function conversation(t) {
    if (!available('people') || !bank.has('talk1')) return
    if (reply && t >= reply.time) {
      if (canSpeak(reply.i) && canSpeak(reply.from)) talk(reply.i, true)
      reply = null
    }
    if (t < next.chat) return
    next.chat = t + range(6, 10)
    const speakers = []
    for (let i = 0; i < state.hp.length; i++) if (canSpeak(i)) speakers.push(i)
    if (!speakers.length) return
    const i = pick(speakers),
      p = frame.people
    const duration = talk(i, false)
    if (!duration || speakers.length < 2) return
    let dist = Infinity,
      other
    for (const k of speakers)
      if (k !== i) {
        const d = (p[4 * i] - p[4 * k]) ** 2 + (p[4 * i + 1] - p[4 * k + 1]) ** 2
        if (d < dist) {
          dist = d
          other = k
        }
      }
    reply = { time: t + duration + range(0.14, 0.56), i: other, from: i }
  }
  function moan(t, total) {
    if (t < next.moan || !available('zombies') || !bank.has('groan0')) return
    // Reservoir sample a live source, favouring pursuing zombies. A full
    // horde uses the same number of sound nodes as a small opening wave.
    let weight = 0,
      who = -1
    const z = frame.zombies
    for (let i = 0; i < total; i++) {
      const mode = z[i * 4 + 3]
      if (mode < 0) continue
      const w = mode === 3 ? 5 : mode >= 6 ? 3 : 1
      weight += w
      if (Math.random() * weight < w) who = i
    }
    if (who < 0) return
    const hunt = z[4 * who + 3] === 3
    play(
      variation('groan', Math.floor(Math.random() * 8)),
      'zombies',
      hunt ? 0.29 : 0.21,
      at('zombies', who),
      range(0.86, 1.12) * (hunt ? 1.11 : 1),
    )
    next.moan = t + range(3.5, 6.8) * (night ? 0.71 : 1) * (total > 50 ? 0.79 : 1)
  }
  function work(t) {
    if (t < next.work || !available('effects')) return
    next.work = t + 0.7
    const options = []
    for (let i = 0; i < state.jobs.length; i++) {
      const j = state.jobs[i]
      if (!j?.arrived || !j.total || j.stalled || !state.hp[i] || state.care[i]) continue
      const key = /^(wall|repair|bench|upgrade|sector|school|nursery|residence)/.test(j.op)
        ? 'wood'
        : j.op === 'scavenge'
          ? 'search'
          : j.role === 'Blacksmith'
            ? 'iron'
            : j.role === 'Carpenter'
              ? 'wood'
              : null
      if (key) options.push({ key, i })
    }
    if (options.length) {
      const { key, i } = pick(options)
      next.work = t + range(1.6, 2.8)
      const amp = key === 'search' ? 0.095 : 0.46
      play(key, 'effects', amp, at('people', i), range(0.87, 1.08))
      if (key !== 'search')
        play(key, 'effects', amp * 0.72, at('people', i), range(0.93, 1.19), 0, false, range(0.25, 0.46))
    }
  }
  function update(d, isNight) {
    if (!d.frame) return
    const prev = state
    frame = d.frame
    state = d.s
    const advancing = d.tick > lastTick
    lastTick = d.tick
    if (!active || !advancing || hidden || !ready() || ctx.state !== 'running' || !level('master')) return
    const t = ctx.currentTime
    if (next.field === undefined) next = { field: t + 1.35, work: 0, hit: 0 }
    if (night !== isNight) next.field = t + 0.36
    night = isNight
    if (prev && t >= next.hit) {
      const i = state.hp.findIndex((hp, i) => hp < prev.hp[i])
      const b = state.sites.findIndex((q, i) => q.integrity < prev.sites[i]?.integrity)
      if (i >= 0 || b >= 0) {
        const loc = i >= 0 ? at('people', i) : site(buildings[b])
        play(i >= 0 ? 'hit' : 'wood', 'effects', 0.58, loc, range(0.72, 0.92))
        next.hit = t + 0.66
      }
    }
    if (t >= next.field && available('ambience')) {
      const key = (night ? 'insect' : 'bird') + Math.floor(Math.random() * 3)
      if (play(key, 'ambience', night ? 0.04 : 0.058, null, range(0.85, 1.1), range(-0.9, 0.9)))
        next.field = t + range(5, 12)
    }
    if (fullZoom) {
      next.chat ??= t + 0.68
      next.moan ??= t + 2.63
      conversation(t)
      moan(t, d.count)
    }
    work(t)
  }
  function orient(root, camera, vr, now) {
    if (!active || !playing.size || now - lastPan < 45) return
    lastPan = now
    root.updateWorldMatrix(true, false)
    for (const v of playing) {
      if (!v.loc || v.ended) continue
      const loc = point(frame, v.loc)
      if (!loc) {
        stop(v)
        continue
      }
      pos.set((loc.x - W / 2) * U, (H / 2 - loc.y) * U, 0.01).applyMatrix4(root.matrixWorld)
      let pan, gain
      if (vr) {
        pos.applyMatrix4(camera.matrixWorldInverse)
        pan = pos.x / Math.max(0.19, Math.hypot(pos.x, pos.z) * 0.74)
        gain = clamp(0.62 / Math.max(0.1, pos.length()), 0.38, 1.25)
      } else {
        pos.project(camera)
        pan = pos.x
        gain = clamp(1.1 - 0.16 * Math.hypot(pos.x, pos.y), 0.35, 1)
      }
      if (v.key === 'bell') gain = Math.max(0.86, gain)
      v.p.pan?.setTargetAtTime(clamp(pan, -0.87, 0.87), ctx.currentTime, 0.04)
      v.g.gain.setTargetAtTime(v.gain * gain, ctx.currentTime, 0.05)
    }
  }
  function status() {
    if (!level('master')) return 'Master muted'
    if (failed) return 'Audio unavailable in this browser'
    if (ctx?.state !== 'running') return 'Select Test bell to start sound'
    return !bank.size && !worker
      ? 'Bell only · reopen the game for ambience'
      : 'Stereo · levels saved on this device'
  }
  return { wake, enable, reset, setFullZoom, update, orient, previewSound, bell, status }
}
