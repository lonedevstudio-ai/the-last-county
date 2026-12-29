/** Pooled spatial voices with listener-relative pan and distance attenuation. */
export class SpatialAudio {
  constructor(audio) {
    this.audio = audio;
    this.voices = [];
    this.maxVoices = 8;
  }

  playAt(listener, x, z, freq, dur, gain = 0.04) {
    if (!this.audio?.ctx) this.audio?.resume?.();
    const ctx = this.audio?.ctx;
    if (!ctx) return;
    if (this.voices.length >= this.maxVoices) return;
    const dx = x - listener.x;
    const dz = z - listener.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 56) return;
    const yaw = listener.yaw || 0;
    const rightX = Math.cos(yaw);
    const rightZ = Math.sin(yaw);
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, (dx * rightX + dz * rightZ) / 16));
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = freq < 140 ? 'sawtooth' : 'triangle';
    g.gain.value = Math.max(0.004, gain * (1 - dist / 56));
    osc.connect(g);
    g.connect(pan);
    pan.connect(ctx.destination);
    osc.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.stop(ctx.currentTime + dur);
    const voice = { osc };
    this.voices.push(voice);
    osc.onended = () => {
      this.voices = this.voices.filter((v) => v !== voice);
    };
  }
}
