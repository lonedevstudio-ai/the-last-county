// This short-lived worker builds a mono effects bank, never touching the game's RNG.
// The mixer places each sound separately in the stereo field as the map moves.
export const rate = 22050
const tau = Math.PI * 2,
  sin = Math.sin
export function generate(emit, seed = Date.now()) {
  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const between = (lo, hi) => lo + (hi - lo) * rnd()
  const noise = () => rnd() * 2 - 1
  const ramp = (x) => Math.max(0, Math.min(1, x))
  const fade = (t, d, a, b) => ramp(t / a) * ramp((d - t) / b)
  function make(key, d, fn) {
    const buf = new Float32Array(Math.ceil(d * rate))
    let peak = 0.001,
      last = 0,
      dc = 0
    for (let i = 0; i < buf.length; i++) {
      const t = i / rate,
        x = fn(t, i)
      dc = 0.992 * dc + x - last
      last = x
      buf[i] = dc * fade(t, d, 0.002, 0.016)
      peak = Math.max(peak, Math.abs(buf[i]))
    }
    for (let i = 0; i < buf.length; i++) buf[i] /= peak
    emit(key, buf)
  }
  // Lightly damped resonances of a throat, tool, or a wooden panel.
  function resonance(frequency, width) {
    let prev = 0,
      older = 0
    const r = Math.exp((-Math.PI * width) / rate)
    let k = 2 * r * Math.cos((tau * frequency) / rate)
    return (x, f) => {
      if (f !== undefined) k = 2 * r * Math.cos((tau * f) / rate)
      const y = x * (1 - r) + k * prev - r * r * older
      older = prev
      prev = y
      return y
    }
  }
  const vowels = [
    [450, 1040, 2450],
    [550, 1680, 2440],
    [320, 2150, 2890],
    [700, 1230, 2610],
    [330, 850, 2100],
    [460, 1920, 2650],
    [280, 1170, 2070],
  ]
  function vocal(key, index, zombie) {
    const pitch = zombie ? between(59, 94) : [117, 192, 148, 211, 102, 178, 136, 165][index]
    const size = zombie ? 0.77 : 0.91 + pitch * 0.00066
    const formants = [resonance(500, zombie ? 135 : 92), resonance(1400, 151), resonance(2250, 235)]
    const throat = resonance(zombie ? 210 : 330, 110),
      hiss = resonance(3150, 1480)
    const parts = []
    let d = 0
    const n = zombie ? 1 : 3 + Math.floor(rnd() * 5)
    for (let j = 0; j < n; j++) {
      const len = zombie ? between(1.45, 3.2) : between(0.095, 0.24) * (j === n - 1 ? 1.5 : 1)
      parts.push({
        at: d,
        len,
        v: zombie ? [between(355, 480), between(800, 1150), 1910] : vowels[Math.floor(rnd() * vowels.length)],
        end: zombie
          ? [between(520, 830), between(1100, 1620), 2280]
          : vowels[Math.floor(rnd() * vowels.length)],
        f: pitch * between(0.85, 1.14),
        accent: between(0.48, 1),
        breath: rnd(),
      })
      d += len + (zombie ? 0 : between(-0.009, 0.043) + (j === 2 && rnd() < 0.5 ? 0.11 : 0))
    }
    let ph = 0,
      previousPulse = 0,
      jitter = 0,
      cycle = 0,
      part = 0
    make(key, d, (t, i) => {
      if (part + 1 < n && t >= parts[part + 1].at) part++
      const p = parts[part],
        dt = t - p.at,
        u = ramp(dt / p.len)
      const open = zombie ? sin(Math.PI * u) ** 1.2 : 0.15 + 0.7 * ramp((u - 0.16) * 1.5)
      const bend = zombie
        ? 1 + 0.28 * sin((3.8 + index * 0.5) * u) - 0.18 * u + 0.04 * sin(26 * t)
        : 1 + 0.09 * sin(4 * u) - (0.12 * t) / d + (part === n - 1 && index % 2 === 0 ? 0.31 * u : 0)
      ph += (p.f * bend * (1 + jitter)) / rate
      if (ph >= 1) {
        ph -= 1
        cycle++
        jitter = noise() * (zombie ? 0.16 : 0.018)
      }
      // Asymmetric glottal pulse, breath turbulence and unvoiced consonants.
      const pulse =
        ph < 0.38
          ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / 0.38)
          : ph < 0.435
            ? 0.5 + 0.5 * Math.cos((Math.PI * (ph - 0.38)) / 0.055)
            : 0
      const air = noise()
      const rough = zombie ? (0.76 + 0.22 * sin(t * 47) + 0.12 * sin(t * 109)) * (cycle % 2 ? 0.51 : 1) : 1
      // Mouth radiation emphasises changes in airflow. Preserve harmonics on
      // small speakers that cannot reproduce the lowest pitches.
      const src = (pulse - previousPulse) * 9 * rough + air * (zombie ? 0.28 : 0.038)
      previousPulse = pulse
      let tone = 0
      for (let a = 0; a < 3; a++) {
        const f = (p.v[a] + (p.end[a] - p.v[a]) * open) * size
        tone += formants[a](src, i % 16 === 0 ? f : undefined) * (a === 0 ? 1 : a === 1 ? 2.1 : 2.3)
      }
      const vowel = fade(dt, p.len, zombie ? 0.32 : 0.032, zombie ? 0.55 : 0.04)
      const breath = hiss(air) * p.breath * (zombie ? 0.24 : 0.48 * fade(dt, 0.056, 0.01, 0.035))
      const body = throat(src) * (zombie ? 0.17 : 0.085)
      const out = (tone + body) * vowel + breath
      return p.accent * (zombie ? fade(dt, p.len, 0.18, 0.31) * Math.tanh(out * 2.4) : Math.tanh(out * 1.9))
    })
  }
  function impact(key, metal, hit) {
    const f = metal ? [741, 1631, 2490, 3724] : hit ? [84, 164, 420, 773] : [175, 317, 547, 1680]
    const filters = f.map((v, i) => resonance(v, metal ? 7 + i * 4 : 32 + i * 26))
    make(key, metal ? 0.72 : 0.39, (t) => {
      const x = noise() * Math.exp(-t * (hit ? 44 : 132))
      let y = 0
      for (const filter of filters) y += filter(x)
      return y + 0.055 * x + (hit ? 0.35 * sin(tau * (124 - 119 * t) * t) * Math.exp(-t * 15) : 0)
    })
  }
  impact('wood', false, false)
  impact('iron', true, false)
  impact('hit', false, true)
  make(
    'search',
    0.74,
    (t) =>
      noise() *
      (0.28 + 0.72 * sin(t * 19) ** 2) *
      (0.35 + 0.65 * sin(t * 95) ** 2) *
      fade(t, 0.74, 0.1, 0.22),
  )
  // Supply a playable set first, then populate the variation pool.
  vocal('talk0', 0, false)
  vocal('talk1', 1, false)
  vocal('groan0', 0, true)
  for (let n = 0; n < 2; n++) {
    const low = resonance(180 + n * 33, 140),
      leaf = resonance(930, 850)
    const d = 8.8 + n * 1.73
    make('wind' + n, d, (t) => {
      const x = noise()
      return (
        (0.5 + 0.14 * sin(t * 2.3) + 0.25 * sin(t * 1.12 + 0.3)) *
        (low(x) + 0.57 * leaf(x) + 0.073 * x) *
        fade(t, d, 1.6, 1.4)
      )
    })
  }
  for (let n = 0; n < 3; n++) {
    let phase = 0
    make('bird' + n, 1.1, (t) => {
      const u = t % 0.29
      phase += (tau * (1780 + 350 * n + 460 * sin(u * 22) + 140 * sin(t * 52))) / rate
      return sin(phase) * fade(u, 0.185, 0.024, 0.115) * fade(t, 1.1, 0.14, 0.31)
    })
    make('insect' + n, 1.32, (t) => {
      const u = t % 0.43
      return (
        sin(tau * (3860 + n * 245) * t) *
        fade(u, 0.22, 0.033, 0.07) *
        (0.6 + 0.4 * sin(t * 297)) *
        fade(t, 1.32, 0.1, 0.15)
      )
    })
  }
  for (let i = 1; i < 8; i++) {
    vocal('groan' + i, i, true)
    if (i > 1) vocal('talk' + i, i, false)
  }
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  generate((key, buf) => self.postMessage({ key, buf, rate }, [buf.buffer]))
  self.postMessage({ done: true })
  self.close()
}
