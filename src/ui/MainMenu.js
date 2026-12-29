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
  }

  hide() {
    this.boot.classList.add('hidden');
  }
}
