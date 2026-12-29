import { SAVE_DB, SAVE_STORE, SAVE_VERSION, SETTINGS_KEY } from '../config.js';
import { defaultDeath, migrateSave } from './SaveMigration.js';

const SLOT = 'world';
const BACKUP = 'world-backup';

/** IndexedDB world saves with autosave, export/import and interrupted-save recovery. */
export class SaveManager {
  constructor() {
    this.db = null;
    this.autosaveTimer = 0;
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

  async write(slot, data) {
    const payload = migrateSave({ ...data, version: SAVE_VERSION, savedAt: Date.now() });
    if (this.db) {
      await idbPut(this.db, slot, payload);
    }
    localStorage.setItem(`tlc-${slot}`, JSON.stringify(payload));
    return payload;
  }

  async read(slot) {
    try {
      if (this.db) {
        const fromDb = await idbGet(this.db, slot);
        if (fromDb) return migrateSave(fromDb);
      }
    } catch {
      /* fall through to local backup */
    }
    try {
      return migrateSave(JSON.parse(localStorage.getItem(`tlc-${slot}`) || 'null'));
    } catch {
      return null;
    }
  }

  async saveWorld(data) {
    const previous = await this.read(SLOT);
    if (previous) await this.write(BACKUP, previous);
    return this.write(SLOT, data);
  }

  async loadWorld() {
    const current = await this.read(SLOT);
    if (current && current.player) return current;
    return this.read(BACKUP);
  }

  exportSave(data) {
    return JSON.stringify(migrateSave(data), null, 2);
  }

  importSave(text) {
    return migrateSave(JSON.parse(text));
  }
}

function idbPut(db, key, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SAVE_STORE, 'readwrite');
    tx.objectStore(SAVE_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function idbGet(db, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SAVE_STORE, 'readonly');
    const req = tx.objectStore(SAVE_STORE).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export { defaultDeath };
