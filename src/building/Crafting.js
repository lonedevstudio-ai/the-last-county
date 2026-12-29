/** Workbench recipes. Place inputs on the bench, then use a tool or trigger. */
export const RECIPES = [
  { id: 'bandage', inputs: ['cloth'], output: 'bandage', tool: null },
  { id: 'dressed-bandage', inputs: ['cloth', 'antiseptic'], output: 'bandage', tool: null },
  { id: 'splint', inputs: ['plank', 'cloth'], output: 'splint', tool: 'saw' },
  { id: 'torch', inputs: ['plank', 'cloth'], output: 'torch', tool: null },
  { id: 'nails', inputs: ['brick'], output: 'nails', tool: 'hammer' },
  { id: 'screws', inputs: ['nails'], output: 'screws', tool: 'drill' },
  { id: 'planks', inputs: ['timber'], output: 'plank', count: 2, tool: 'saw' },
  { id: 'repair', inputs: [], output: 'repair', tool: 'hammer' }
];

export class Crafting {
  match(types, tool) {
    const have = [...types].sort().join(',');
    return RECIPES.find((recipe) => {
      if (recipe.output === 'repair') return false;
      if (recipe.tool && recipe.tool !== tool) return false;
      return [...recipe.inputs].sort().join(',') === have;
    }) || null;
  }

  repairHeld(grab) {
    for (const mesh of grab.held) {
      const item = mesh?.userData.item;
      if (!item) continue;
      item.durability = Math.min(1, (item.durability ?? 1) + 0.4);
      item.broken = false;
      if (mesh.material?.color && item.type !== 'pistol') {
        /* colour restore is handled by caller if needed */
      }
      return item;
    }
    return null;
  }
}
