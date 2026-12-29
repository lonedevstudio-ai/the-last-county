/**
 * Quest controller rumble through the WebXR Gamepad hapticActuators API.
 * Safe to call when a session or actuator is missing.
 */
export class Haptics {
  constructor() {
    this.session = null;
    this.enabled = true;
    this.last = [];
  }

  bind(session) {
    this.session = session || null;
  }

  pulse(hand, intensity = 0.4, durationMs = 40) {
    if (!this.enabled) return false;
    const value = Math.max(0, Math.min(1, intensity));
    const ms = Math.max(8, durationMs | 0);
    this.last.push({ hand, intensity: value, durationMs: ms, t: performance.now() });
    if (this.last.length > 24) this.last.shift();
    const session = this.session;
    if (!session) return false;
    let fired = false;
    for (const source of session.inputSources) {
      if (hand !== 'both' && source.handedness !== hand) continue;
      const actuators = source.gamepad?.hapticActuators;
      if (!actuators || !actuators.length) continue;
      const actuator = actuators[0];
      try {
        if (typeof actuator.pulse === 'function') {
          actuator.pulse(value, ms);
          fired = true;
        } else if (typeof actuator.playEffect === 'function') {
          actuator.playEffect('dual-rumble', {
            duration: ms,
            strongMagnitude: value,
            weakMagnitude: value * 0.6
          });
          fired = true;
        }
      } catch {
        /* Headset or emulator may reject a pulse; gameplay continues. */
      }
    }
    return fired;
  }
}
