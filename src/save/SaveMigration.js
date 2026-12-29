import { SAVE_VERSION } from '../config.js';

export function migrateSave(data) {
  if (!data || typeof data !== 'object') return { version: SAVE_VERSION };
  if (!data.version) data.version = SAVE_VERSION;
  return data;
}
