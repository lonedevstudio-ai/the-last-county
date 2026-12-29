const CATS = [
  'survival', 'construction', 'crafting', 'medical',
  'stamina', 'maintenance', 'combat', 'gathering'
];

/** Persistent skills gained through ordinary play. No superhuman powers. */
export class SkillManager {
  constructor() {
    this.skills = {};
    for (const cat of CATS) this.skills[cat] = { xp: 0, level: 1 };
  }

  add(cat, amount = 1) {
    const skill = this.skills[cat];
    if (!skill) return;
    skill.xp += amount;
    const need = 8 + skill.level * 4;
    while (skill.xp >= need && skill.level < 8) {
      skill.xp -= need;
      skill.level += 1;
    }
  }

  bonus(cat) {
    return Math.min(0.22, ((this.skills[cat]?.level || 1) - 1) * 0.028);
  }

  snapshot() {
    return JSON.parse(JSON.stringify(this.skills));
  }

  restore(data, preserve = true) {
    if (!preserve || !data) return;
    for (const cat of CATS) {
      if (data[cat]) this.skills[cat] = { ...data[cat] };
    }
  }
}
