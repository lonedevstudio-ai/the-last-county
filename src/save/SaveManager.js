import { SAVE_DB, SAVE_STORE, SAVE_VERSION, SETTINGS_KEY } from '../config.js';
import { migrateSave } from './SaveMigration.js';

/** Settings persistence now; full world saves are Phase 10. */
export class SaveManager {
  constructor() {
    this.db = null;
  }

  async open() {
    if (!('indexedDB' in window)) return null;
    this.db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(SAVE_DB, SAVE_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SAVE_STORE)) db.createObjectStore(SAVE_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.db;
  }

  saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  loadSettings() {
    try {
      return migrateSave(JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));
    } catch {
      return { version: SAVE_VERSION };
    }
  }
}
