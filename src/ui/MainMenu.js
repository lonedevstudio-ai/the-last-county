export class MainMenu {
  constructor(root = document) {
    this.boot = root.getElementById('boot');
    this.status = root.getElementById('boot-status');
    this.start = root.getElementById('btn-start');
    this.vr = root.getElementById('btn-vr');
  }

  setStatus(text) {
    this.status.textContent = text;
  }

  ready() {
    this.start.disabled = false;
    for (const id of ['btn-new', 'btn-continue', 'btn-load']) {
      const el = document.getElementById(id);
      if (el) el.disabled = false;
    }
  }

  hide() {
    this.boot.classList.add('hidden');
  }

  show() {
    this.boot.classList.remove('hidden');
  }
}
