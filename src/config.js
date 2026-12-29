/** Tunable constants for THE LAST COUNTY. Later phases should extend this file rather than scatter magic numbers. */

export const GAME_TITLE = 'THE LAST COUNTY';
export const SAVE_VERSION = 2;
export const SAVE_DB = 'the-last-county';
export const SAVE_STORE = 'saves';

export const QUEST_TARGET_FPS = 72;
export const MAX_ZOMBIES = 60;
export const CROWD_COUNTS = [10, 20, 40, 60];

export const BONE_COUNT = 22;
export const TEXELS_PER_BONE = 4;

export const LOD_DISTANCES = {
  close: 12,
  mid: 28,
  far: 70,
  hysteresis: 2.5
};

export const CROWD_BUDGET = {
  maxLod0: 8,
  maxTriangles: 140000,
  lod0Screen: 0.085,
  lod1Screen: 0.028
};

export const ANIM_LOD = {
  closeHz: 72,
  midStride: 2,
  farStride: 4
};

export const PLAYER = {
  defaultHeight: 1.7,
  minHeight: 1.2,
  maxHeight: 2.1,
  crouchHeight: 1.12,
  walkSpeed: 1.35,
  sprintSpeed: 2.55,
  crouchSpeed: 0.72,
  snapTurnDeg: 30,
  smoothTurnSpeed: 1.7,
  grabRadius: 0.28,
  armUpper: 0.28,
  armLower: 0.26
};

export const STAMINA = {
  max: 1,
  sprintDrain: 0.18,
  recover: 0.12,
  minToSprint: 0.08
};

export const COMBAT = {
  gunshotRadius: 92,
  meleeRadius: 9,
  stabSpeed: 1.55,
  grappleBite: 2.15
};

export const COURTYARD = {
  size: 42,
  wallHeight: 3.4
};

export const WORLD = {
  size: 2000,
  chunkSize: 100,
  loadRadius: 2,
  unloadRadius: 3,
  villageName: 'Harrow End',
  expand(extra = 500) {
    this.size += extra;
    return this.size;
  }
};

export const CONTAINER_SAVE_KEY = 'tlc-containers-v1';
export const SETTINGS_KEY = 'tlc-settings-v1';
