/** Simple fictional recipes using carried materials. */
export class Crafting {
  craftBarricade(inventory) {
    const plank = inventory.records.find((item) => item.type === 'plank' && !item.stored);
    if (!plank) return null;
    plank.mesh.visible = false;
    plank.stored = true;
    plank.slot = 'consumed';
    return 'barricade';
  }
}
