/** Desktop overlay plus a world-space VR panel for the same diagnostics. */
export class PerformanceHUD {
  constructor(root = document) {
    this.el = root.getElementById('diag');
    this.fps = root.getElementById('diag-fps');
    this.frame = root.getElementById('diag-frame');
    this.draws = root.getElementById('diag-draws');
    this.tris = root.getElementById('diag-tris');
    this.zombies = root.getElementById('diag-zombies');
    this.lod = root.getElementById('diag-lod');
    this.vrCanvas = null;
    this.vrTexture = null;
    this.vrMesh = null;
  }

  show() {
    this.el.classList.remove('hidden');
  }

  update(stats) {
    this.fps.textContent = stats.fps ? stats.fps.toFixed(0) : '—';
    this.frame.textContent = stats.frameMs ? stats.frameMs.toFixed(1) : '—';
    this.draws.textContent = String(stats.draws ?? '—');
    this.tris.textContent = stats.triangles != null ? stats.triangles.toLocaleString('en-GB') : '—';
    this.zombies.textContent = String(stats.zombies ?? '—');
    this.lod.textContent = stats.lod || '—';
    if (this.vrCanvas) this.paintVr(stats);
  }

  attachVrPanel(THREE, parent) {
    this.vrCanvas = document.createElement('canvas');
    this.vrCanvas.width = 512;
    this.vrCanvas.height = 320;
    this.vrTexture = new THREE.CanvasTexture(this.vrCanvas);
    const mat = new THREE.MeshBasicMaterial({ map: this.vrTexture, transparent: false });
    this.vrMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.175), mat);
    this.vrMesh.position.set(0.0, 0.08, -0.42);
    this.vrMesh.visible = false;
    parent.add(this.vrMesh);
    return this.vrMesh;
  }

  setVrVisible(visible) {
    if (this.vrMesh) this.vrMesh.visible = !!visible && !!window.__LAST_COUNTY_DEBUG__;
  }

  paintVr(stats) {
    const ctx = this.vrCanvas.getContext('2d');
    ctx.fillStyle = '#10120e';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#c4b48a';
    ctx.font = '28px sans-serif';
    ctx.fillText('DIAGNOSTICS', 24, 42);
    ctx.fillStyle = '#e6e1d4';
    ctx.font = '26px monospace';
    const lines = [
      `FPS     ${stats.fps ? stats.fps.toFixed(0) : '—'}`,
      `Frame   ${stats.frameMs ? stats.frameMs.toFixed(1) : '—'} ms`,
      `Draws   ${stats.draws ?? '—'}`,
      `Tris    ${stats.triangles ?? '—'}`,
      `Zombies ${stats.zombies ?? '—'}`,
      `LOD     ${stats.lod || '—'}`
    ];
    lines.forEach((line, i) => ctx.fillText(line, 24, 90 + i * 36));
    this.vrTexture.needsUpdate = true;
  }
}
