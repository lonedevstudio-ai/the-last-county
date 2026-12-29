/** Held construction tools. Trigger or a physical swing uses the tool. */
export class ConstructionTools {
  static TOOLS = ['hammer', 'saw', 'screwdriver', 'drill', 'crowbar', 'axe'];

  toolOf(grab) {
    for (const mesh of grab.held) {
      const type = mesh?.userData.item?.type;
      if (ConstructionTools.TOOLS.includes(type)) return type;
    }
    return null;
  }

  heldOf(grab, type) {
    return grab.held.find((mesh) => mesh?.userData.item?.type === type) || null;
  }

  heldAny(grab, types) {
    return grab.held.find((mesh) => types.includes(mesh?.userData.item?.type)) || null;
  }

  swinging(grab, minSpeed = 1.4) {
    return grab.handVel[0].length() > minSpeed || grab.handVel[1].length() > minSpeed;
  }
}
