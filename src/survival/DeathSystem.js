import { defaultDeath } from '../save/SaveMigration.js';

const PRESETS = {
  casual: { hunger: 0.5, thirst: 0.5, infection: 'treatable', zombieDamage: 0.6 },
  survivor: { hunger: 1, thirst: 1, infection: 'treatable', zombieDamage: 1 },
  hardcore: { hunger: 1.4, thirst: 1.4, infection: 'fatal', zombieDamage: 1.35 },
  custom: { hunger: 1, thirst: 1, infection: 'treatable', zombieDamage: 1 }
};

/** Configurable death, equipment drop and difficulty presets. */
export class DeathSystem {
  constructor() {
    this.settings = defaultDeath();
    this.difficulty = 'survivor';
    this.dead = false;
    this.drop = null;
  }

  preset() {
    return PRESETS[this.difficulty] || PRESETS.survivor;
  }

  setDifficulty(name) {
    if (PRESETS[name]) this.difficulty = name;
    if (name !== 'custom') this.settings.infection = this.preset().infection;
  }

  kill(playerPos, inventory) {
    this.dead = true;
    this.drop = {
      x: playerPos.x,
      y: 0.2,
      z: playerPos.z,
      items: inventory.records.filter((item) => item.stored).map((item) => item.type)
    };
    if (this.settings.equipment === 'drop' || this.settings.equipment === 'lose') {
      for (const item of inventory.records) {
        if (!item.stored) continue;
        item.stored = false;
        item.slot = null;
        item.mesh.visible = this.settings.equipment === 'drop';
        item.mesh.position.set(playerPos.x + Math.random() * 0.6, 0.2, playerPos.z + Math.random() * 0.6);
      }
    }
    return this.drop;
  }

  respawn(game) {
    this.dead = false;
    game.survival.health = 1;
    game.survival.hunger = 0.8;
    game.survival.thirst = 0.8;
    game.infection.level = 0;
    game.infection.refresh();
    if (this.settings.mode === 'checkpoint') {
      game.player.rig.position.set(0, 0, 8);
    } else {
      game.player.rig.position.set(2, 0, 10);
    }
    if (!this.settings.preserveSkills) game.skills.restore({}, false);
    game.skills = game.skills;
  }
}
