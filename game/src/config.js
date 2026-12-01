// NEON VOID — tuning numbers, palette and sizes in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 52,
  height: 40,
  speed: 560,
  /** Seconds of blinking safety after a hit. */
  invulnerable: 2,
  /** Seconds of shield granted by a shield power-up. */
  shieldTime: 8,
  fireInterval: 0.16,
  rapidInterval: 0.08,
  bulletSpeed: 860,
};

export const LIVES = 3;

/** Enemy kinds. Each has a score value, hit points and a base speed. */
export const ENEMY = {
  drifter: { score: 50, hp: 1, speed: 120, size: 40 },
  weaver: { score: 100, hp: 2, speed: 170, size: 44 },
  shooter: { score: 150, hp: 2, speed: 95, size: 48 },
  asteroid: { score: 30, hp: 3, speed: 150, size: 52 },
};

export const ENEMY_BULLET_SPEED = 300;

/** How a wave is built: enemies per wave, spawn pacing and which kinds may appear. */
export const WAVE = {
  baseCount: 8,
  perWave: 3,
  spawnInterval: 0.62,
  minInterval: 0.24,
  /** Wave at which each kind first appears. */
  unlock: { drifter: 1, weaver: 2, shooter: 3, asteroid: 2 },
  clearBonus: 250,
};

export const POWERUP = {
  /** Chance a destroyed enemy drops a power-up. */
  dropChance: 0.14,
  fallSpeed: 130,
  size: 30,
};

export const COMBO = {
  /** Seconds a combo survives without a kill. */
  window: 3,
  /** Kills per multiplier step, capped at maxMultiplier. */
  perStep: 8,
  maxMultiplier: 5,
};

/** Pool sizes; every moving thing is pre-allocated once, at boot. */
export const POOLS = { bullets: 96, enemyBullets: 96, enemies: 48, particles: 320, powerups: 12, stars: 110 };

export const PALETTE = {
  backdrop: '#04040f',
  skyTop: '#0a0624',
  skyBottom: '#020208',
  nebulaA: '#2b1055',
  nebulaB: '#0b3d5c',
  player: '#39d5ff',
  playerBullet: '#7df9ff',
  enemyBullet: '#ff4d6d',
  drifter: '#ff5d8f',
  weaver: '#c77dff',
  shooter: '#ff9f1c',
  asteroid: '#9c9cbf',
  powerup: '#3dff8e',
  text: '#eaf6ff',
  muted: '#8fa3c8',
  gold: '#ffd166',
  panel: '#0b1030',
  panelEdge: '#2de2ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-void.best';
