import { SAVE_VERSION } from '../config.js';

export function migrateSave(data) {
  if (!data || typeof data !== 'object') return { version: SAVE_VERSION };
  const next = { ...data };
  if (!next.version) next.version = 1;
  if (next.version < 2) {
    next.difficulty = next.difficulty || 'survivor';
    next.death = next.death || defaultDeath();
    next.skills = next.skills || {};
    next.version = 2;
  }
  next.version = SAVE_VERSION;
  return next;
}

export function defaultDeath() {
  return {
    mode: 'persistent',
    equipment: 'drop',
    preserveBase: true,
    preserveSkills: true,
    infection: 'treatable'
  };
}
