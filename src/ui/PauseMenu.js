/** Y / KeyY pause. Full VR pause layout is expanded with later menus. */
export class PauseMenu {
  constructor() {
    this.open = false;
  }

  toggle() {
    this.open = !this.open;
    return this.open;
  }
}
