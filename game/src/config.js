// LETTERFALL — game configuration and layout constants

export const GAME_TITLE = 'LETTERFALL';
export const GAME_SUBTITLE = 'Catch Letters, Chain Words';

export const CANVAS_W = 960;
export const CANVAS_H = 640;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;

// Logical play regions inside the 960x640 canvas
export const HUD_H = 68;

export const PLAY = {
  x: 20,
  y: 78,
  w: 676,
  h: 542,
  columns: 10,
};

export const SIDE = {
  x: 712,
  y: 78,
  w: 228,
  h: 542,
};

// Gameplay rules
export const ROUND_SECONDS = 120;
export const TARGET_SCORE = 400;
export const MAX_LIVES = 3;
export const MAX_TRAY = 8;
export const MIN_WORD_LEN = 3;
export const BASE_POINTS_PER_LEN_SQ = 10;
export const GOLD_MULTIPLIER = 2;
export const VOWEL_RATE = 0.40;

// Grades at round end
export const GRADES = [
  { grade: 'S', minScore: 700, label: 'Wordsmith Legend', color: '#ffd166' },
  { grade: 'A', minScore: 550, label: 'Sky Catcher', color: '#7ee081' },
  { grade: 'B', minScore: 400, label: 'Target Smashed', color: '#6ec6ff' },
  { grade: 'C', minScore: 0, label: 'Warming Up', color: '#f4a261' },
];

// Difficulty ramp every 30 seconds (levels 1 to 4)
export const LEVEL_STEP_SECONDS = 30;
export const LEVELS = [
  { level: 1, fallSpeed: 112, spawnInterval: 0.62, slagChance: 0.10, goldChance: 0.11 },
  { level: 2, fallSpeed: 138, spawnInterval: 0.55, slagChance: 0.13, goldChance: 0.12 },
  { level: 3, fallSpeed: 166, spawnInterval: 0.48, slagChance: 0.16, goldChance: 0.13 },
  { level: 4, fallSpeed: 194, spawnInterval: 0.42, slagChance: 0.20, goldChance: 0.14 },
];

// Entities
export const TILE = {
  size: 50,
  radius: 9,
  spawnY: PLAY.y + 4,
};

export const CATCHER = {
  w: 126,
  h: 24,
  y: PLAY.y + PLAY.h - 38,
  speed: 470,
  catchPadX: 10,
  catchPadY: 12,
};

export const TRAY_TILE = {
  size: 40,
  gap: 5,
  yOffsetAboveCatcher: 52,
};

// Feedback timers (seconds)
export const SHAKE_DURATION = 0.36;
export const SLAG_FLASH_DURATION = 0.42;
export const TOAST_DURATION = 1.65;
export const PARTICLE_MAX = 64;
export const RECENT_WORDS_MAX = 6;

// Local storage key
export const STORAGE_BEST_KEY = 'letterfall_best_score_v1';

// Dusk-sky visual palette
export const COLORS = {
  skyTop: '#161b33',
  skyMid: '#3a2d5c',
  skyHorizon: '#9b4d68',
  skyGlow: '#e88d67',
  hillFar: '#272343',
  hillMid: '#1f1d36',
  hillNear: '#17152a',
  panelBg: 'rgba(18, 20, 38, 0.88)',
  panelBorder: 'rgba(255, 222, 173, 0.22)',
  hudBg: '#121528',
  hudBorder: 'rgba(255, 224, 178, 0.20)',
  textLight: '#fdf6ec',
  textMuted: '#b8b2cc',
  accentAmber: '#f6bd60',
  accentGold: '#ffd166',
  accentGreen: '#6ede8a',
  accentCoral: '#ef6f6c',
  accentFlame: '#ff7b3a',
  woodFace: '#f3d5a5',
  woodEdge: '#b88346',
  woodShadow: '#6d4721',
  woodText: '#2c1b0e',
  goldFace: '#ffe07d',
  goldEdge: '#d48c14',
  goldGlow: 'rgba(255, 209, 102, 0.55)',
  slagFace: '#2b2833',
  slagEdge: '#594f63',
  slagMark: '#ff5c5c',
  basketTop: '#d68c45',
  basketBody: '#9c5a28',
  basketTrim: '#f4c078',
};

export function getLevelConfig(elapsedSeconds) {
  const idx = Math.min(
    LEVELS.length - 1,
    Math.max(0, Math.floor(elapsedSeconds / LEVEL_STEP_SECONDS))
  );
  return LEVELS[idx];
}

export function getGradeInfo(score) {
  for (const entry of GRADES) {
    if (score >= entry.minScore) return entry;
  }
  return GRADES[GRADES.length - 1];
}
