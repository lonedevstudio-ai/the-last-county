/** Immersive VR session entry for Quest Browser. */
export class XRManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.supported = false;
    this.session = null;
  }

  async checkSupport() {
    if (!navigator.xr || !navigator.xr.isSessionSupported) {
      this.supported = false;
      return false;
    }
    try {
      this.supported = await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      this.supported = false;
    }
    return this.supported;
  }

  async enter() {
    if (!navigator.xr) throw new Error('WebXR is not available in this browser.');
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-vr', {
        requiredFeatures: ['local-floor'],
        optionalFeatures: ['bounded-floor']
      });
    } catch {
      session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor']
      });
    }
    await this.renderer.xr.setSession(session);
    this.session = session;
    session.addEventListener('end', () => {
      this.session = null;
    });
    return session;
  }

  get presenting() {
    return this.renderer.xr.isPresenting;
  }
}
