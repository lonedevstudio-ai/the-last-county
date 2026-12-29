/** Y / KeyY pause overlay with save, load and settings. */
export class PauseMenu {
  constructor(root = document) {
    this.root = root;
    this.open = false;
    this.panel = root.getElementById('pause');
  }

  toggle() {
    this.open = !this.open;
    this.panel?.classList.toggle('hidden', !this.open);
    return this.open;
  }

  setOpen(on) {
    this.open = !!on;
    this.panel?.classList.toggle('hidden', !this.open);
  }
}
