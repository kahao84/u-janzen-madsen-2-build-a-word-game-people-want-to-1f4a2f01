// LETTERFALL — game state, deterministic simulation step, and actions

import {
  BASE_POINTS_PER_LEN_SQ,
  CATCHER,
  COLORS,
  GOLD_MULTIPLIER,
  LEVELS,
  MAX_LIVES,
  MAX_TRAY,
  MIN_WORD_LEN,
  PARTICLE_MAX,
  PLAY,
  ROUND_SECONDS,
  SHAKE_DURATION,
  SLAG_FLASH_DURATION,
  STORAGE_BEST_KEY,
  TARGET_SCORE,
  TILE,
  TOAST_DURATION,
  VOWEL_RATE,
  getGradeInfo,
  getLevelConfig,
} from './config.js';
import { createRng, normalizeSeed } from './random.js';
import { isPrefixOfAny, isWord, sampleLetter } from './words.js';

function loadBestScore(disableStorage) {
  if (disableStorage) return 0;
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(STORAGE_BEST_KEY);
    const val = Number(raw);
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score, disableStorage) {
  if (disableStorage) return;
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_BEST_KEY, String(Math.floor(score)));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function createSkyStars(seed) {
  const starRng = createRng((seed ^ 0x9e3779b9) >>> 0);
  const stars = [];
  for (let i = 0; i < 42; i += 1) {
    stars.push({
      x: starRng.range(PLAY.x + 12, PLAY.x + PLAY.w - 12),
      y: starRng.range(PLAY.y + 10, PLAY.y + PLAY.h * 0.48),
      r: starRng.range(0.9, 2.2),
      phase: starRng.range(0, Math.PI * 2),
      speed: starRng.range(0.8, 2.2),
    });
  }
  return stars;
}

export function columnCenterX(col) {
  const colW = PLAY.w / PLAY.columns;
  return PLAY.x + (col + 0.5) * colW;
}

export function getTrayWord(state) {
  let out = '';
  for (let i = 0; i < state.tray.length; i += 1) {
    out += state.tray[i].letter;
  }
  return out;
}

export function hasGoldInTray(state) {
  for (let i = 0; i < state.tray.length; i += 1) {
    if (state.tray[i].gold) return true;
  }
  return false;
}

export function previewTrayPoints(state) {
  const word = getTrayWord(state);
  if (!isWord(word)) return 0;
  const base = word.length * word.length * BASE_POINTS_PER_LEN_SQ;
  const goldMult = hasGoldInTray(state) ? GOLD_MULTIPLIER : 1;
  return base * state.chain * goldMult;
}

export function getTrayStatus(state) {
  const word = getTrayWord(state);
  const valid = isWord(word);
  const prefix = isPrefixOfAny(word);
  return {
    word,
    length: word.length,
    valid,
    prefix,
    gold: hasGoldInTray(state),
    previewPoints: valid ? previewTrayPoints(state) : 0,
  };
}

export function createWorld(seed = 7, options = {}) {
  const cleanSeed = normalizeSeed(seed);
  const disableStorage = Boolean(options.disableStorage);
  const rng = createRng(cleanSeed);
  const initialBest = loadBestScore(disableStorage);

  const state = {
    seed: cleanSeed,
    disableStorage,
    rng,
    screen: 'start', // 'start' | 'play' | 'paused' | 'over'
    clock: 0,
    elapsed: 0,
    timeLeft: ROUND_SECONDS,
    level: 1,
    score: 0,
    targetScore: TARGET_SCORE,
    bestScore: initialBest,
    lives: MAX_LIVES,
    maxLives: MAX_LIVES,
    chain: 1,
    bestChain: 0,
    wordsFound: [],
    longestWord: '',
    won: false,
    endReason: null, // 'time' | 'lives' | null
    grade: getGradeInfo(0),
    nextTileId: 1,
    spawnTimer: 0.25,
    tiles: [],
    ambientTiles: [],
    tray: [],
    catcher: {
      x: PLAY.x + (PLAY.w - CATCHER.w) / 2,
      y: CATCHER.y,
      w: CATCHER.w,
      h: CATCHER.h,
      vx: 0,
    },
    shakeTimer: 0,
    slagFlashTimer: 0,
    trayPopTimer: 0,
    toast: { text: '', color: COLORS.textLight, timer: 0 },
    particles: [],
    popups: [],
    stars: createSkyStars(cleanSeed),
    events: [],
  };

  seedAmbientTiles(state);
  return state;
}

function seedAmbientTiles(state) {
  const ambRng = createRng((state.seed ^ 0x517cc1b7) >>> 0);
  const showcase = 'LETTERFALLWORDCHAIN';
  state.ambientTiles = [];
  for (let i = 0; i < 12; i += 1) {
    const col = i % PLAY.columns;
    state.ambientTiles.push({
      letter: showcase[i % showcase.length],
      gold: i % 5 === 1,
      x: columnCenterX(col) + ambRng.range(-12, 12),
      y: PLAY.y + ambRng.range(10, PLAY.h - 40),
      vy: ambRng.range(26, 48),
      rot: ambRng.range(-0.14, 0.14),
    });
  }
}

export function resetRound(state, nextSeed = state.seed) {
  const cleanSeed = normalizeSeed(nextSeed);
  state.seed = cleanSeed;
  state.rng = createRng(cleanSeed);
  state.screen = 'play';
  state.elapsed = 0;
  state.timeLeft = ROUND_SECONDS;
  state.level = 1;
  state.score = 0;
  state.lives = MAX_LIVES;
  state.chain = 1;
  state.bestChain = 0;
  state.wordsFound = [];
  state.longestWord = '';
  state.won = false;
  state.endReason = null;
  state.grade = getGradeInfo(0);
  state.nextTileId = 1;
  state.spawnTimer = 0.22;
  state.tiles = [];
  state.tray = [];
  state.catcher.x = PLAY.x + (PLAY.w - CATCHER.w) / 2;
  state.catcher.vx = 0;
  state.shakeTimer = 0;
  state.slagFlashTimer = 0;
  state.trayPopTimer = 0;
  state.toast = { text: 'Catch letters & press Enter to bank!', color: COLORS.accentAmber, timer: 2.2 };
  state.particles = [];
  state.popups = [];
  state.events = [];
  return state;
}

export function togglePause(state) {
  if (state.screen === 'play') {
    state.screen = 'paused';
  } else if (state.screen === 'paused') {
    state.screen = 'play';
  }
  return state.screen;
}

function pushEvent(state, evt) {
  state.events.push(evt);
}

function setToast(state, text, color = COLORS.textLight, duration = TOAST_DURATION) {
  state.toast.text = text;
  state.toast.color = color;
  state.toast.timer = duration;
}

function spawnParticles(state, x, y, color, count = 12) {
  for (let i = 0; i < count; i += 1) {
    if (state.particles.length >= PARTICLE_MAX) {
      state.particles.shift();
    }
    const angle = state.rng.range(-Math.PI, 0) + state.rng.range(-0.45, 0.45);
    const speed = state.rng.range(60, 210);
    const maxLife = state.rng.range(0.32, 0.72);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      life: maxLife,
      maxLife,
      color,
      size: state.rng.range(3, 6),
    });
  }
}

function spawnPopup(state, x, y, text, color) {
  state.popups.push({
    x,
    y,
    vy: -54,
    text,
    color,
    life: 1.6,
    maxLife: 1.6,
  });
}

function spawnFallingTile(state, levelCfg) {
  // Prefer columns without a newly spawned tile near the top
  const openCols = [];
  for (let c = 0; c < PLAY.columns; c += 1) {
    let blocked = false;
    for (let i = 0; i < state.tiles.length; i += 1) {
      const t = state.tiles[i];
      if (t.col === c && t.y < PLAY.y + TILE.size * 1.8) {
        blocked = true;
        break;
      }
    }
    if (!blocked) openCols.push(c);
  }
  const col = openCols.length > 0
    ? state.rng.pick(openCols)
    : state.rng.int(0, PLAY.columns - 1);

  const isSlag = state.rng.chance(levelCfg.slagChance);
  let kind = 'letter';
  let letter = '✕';

  if (isSlag) {
    kind = 'slag';
  } else {
    letter = sampleLetter(state.rng, VOWEL_RATE);
    if (state.rng.chance(levelCfg.goldChance)) {
      kind = 'gold';
    }
  }

  const speedJitter = state.rng.range(0.93, 1.07);
  state.tiles.push({
    id: state.nextTileId++,
    col,
    x: columnCenterX(col),
    y: TILE.spawnY,
    vy: levelCfg.fallSpeed * speedJitter,
    kind,
    letter,
    rot: state.rng.range(-0.07, 0.07),
    pulse: state.rng.range(0, Math.PI * 2),
  });
}

function finishRound(state, reason) {
  if (state.screen === 'over') return;
  state.screen = 'over';
  state.endReason = reason;
  state.won = state.score >= state.targetScore;
  state.grade = getGradeInfo(state.score);
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    saveBestScore(state.bestScore, state.disableStorage);
  }
  pushEvent(state, {
    type: 'GAME_OVER',
    won: state.won,
    score: state.score,
    reason,
    grade: state.grade.grade,
  });
}

export function dropLastLetter(state) {
  if (state.screen !== 'play' || state.tray.length === 0) return false;
  const popped = state.tray.pop();
  state.trayPopTimer = 0.14;
  pushEvent(state, { type: 'DROP_LETTER', letter: popped.letter });
  return true;
}

export function clearTray(state) {
  if (state.screen !== 'play' || state.tray.length === 0) return false;
  state.tray = [];
  state.trayPopTimer = 0.14;
  setToast(state, 'Tray cleared', COLORS.textMuted, 0.9);
  pushEvent(state, { type: 'CLEAR_TRAY' });
  return true;
}

export function submitWord(state) {
  if (state.screen !== 'play') return { ok: false, reason: 'not_playing' };
  const word = getTrayWord(state);
  if (word.length === 0) {
    setToast(state, 'Catch letters first!', COLORS.textMuted, 1.0);
    return { ok: false, reason: 'empty' };
  }

  if (word.length < MIN_WORD_LEN || !isWord(word)) {
    const reason = word.length < MIN_WORD_LEN ? 'too_short' : 'not_a_word';
    state.shakeTimer = SHAKE_DURATION;
    state.chain = 1;
    setToast(
      state,
      reason === 'too_short'
        ? `"${word}" needs ${MIN_WORD_LEN}+ letters — chain reset`
        : `"${word}" not in dictionary — chain reset`,
      COLORS.accentCoral,
      1.5
    );
    pushEvent(state, { type: 'INVALID', word, reason });
    return { ok: false, reason, word };
  }

  const appliedChain = state.chain;
  const hasGold = hasGoldInTray(state);
  const base = word.length * word.length * BASE_POINTS_PER_LEN_SQ;
  const points = base * appliedChain * (hasGold ? GOLD_MULTIPLIER : 1);

  state.score += points;
  state.chain += 1;
  if (appliedChain > state.bestChain) {
    state.bestChain = appliedChain;
  }
  if (word.length > state.longestWord.length) {
    state.longestWord = word;
  }

  state.wordsFound.push({
    word,
    points,
    chain: appliedChain,
    gold: hasGold,
    length: word.length,
  });

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    saveBestScore(state.bestScore, state.disableStorage);
  }

  state.tray = [];
  state.trayPopTimer = 0.22;

  const cx = state.catcher.x + state.catcher.w / 2;
  const cy = state.catcher.y - 44;
  const popupLabel = hasGold
    ? `+${points} ${word} (GOLD ×2!)`
    : appliedChain >= 2
      ? `+${points} ${word} (×${appliedChain})`
      : `+${points} ${word}!`;
  spawnPopup(state, cx, cy, popupLabel, hasGold ? COLORS.accentGold : COLORS.accentGreen);
  spawnParticles(state, cx, cy, hasGold ? COLORS.accentGold : COLORS.accentGreen, hasGold ? 20 : 14);
  setToast(
    state,
    `Banked ${word} for +${points}! Next chain ×${state.chain}`,
    hasGold ? COLORS.accentGold : COLORS.accentGreen,
    1.7
  );

  pushEvent(state, {
    type: 'WORD_BANKED',
    word,
    points,
    chain: appliedChain,
    nextChain: state.chain,
    gold: hasGold,
  });

  return { ok: true, word, points, chain: appliedChain, gold: hasGold };
}

function updateEffects(state, dt) {
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.slagFlashTimer > 0) state.slagFlashTimer = Math.max(0, state.slagFlashTimer - dt);
  if (state.trayPopTimer > 0) state.trayPopTimer = Math.max(0, state.trayPopTimer - dt);
  if (state.toast.timer > 0) state.toast.timer = Math.max(0, state.toast.timer - dt);

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.vy += 320 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (let i = state.popups.length - 1; i >= 0; i -= 1) {
    const pop = state.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      state.popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
  }
}

function updateCatcher(state, dt, controls) {
  const minX = PLAY.x + 8;
  const maxX = PLAY.x + PLAY.w - state.catcher.w - 8;
  const prevX = state.catcher.x;

  if (controls && typeof controls.targetX === 'number' && Number.isFinite(controls.targetX)) {
    const desired = Math.max(minX, Math.min(maxX, controls.targetX - state.catcher.w / 2));
    const diff = desired - state.catcher.x;
    const maxStep = CATCHER.speed * 1.45 * dt;
    if (Math.abs(diff) <= maxStep) {
      state.catcher.x = desired;
    } else {
      state.catcher.x += Math.sign(diff) * maxStep;
    }
  } else if (controls && controls.moveDir) {
    const dir = Math.max(-1, Math.min(1, controls.moveDir));
    state.catcher.x += dir * CATCHER.speed * dt;
  }

  if (state.catcher.x < minX) state.catcher.x = minX;
  if (state.catcher.x > maxX) state.catcher.x = maxX;
  state.catcher.vx = dt > 0 ? (state.catcher.x - prevX) / dt : 0;
}

function stepAmbient(state, dt) {
  for (let i = 0; i < state.ambientTiles.length; i += 1) {
    const t = state.ambientTiles[i];
    t.y += t.vy * dt;
    if (t.y > PLAY.y + PLAY.h + 36) {
      t.y = PLAY.y - 36;
    }
  }
}

export function step(state, dt, controls = null) {
  state.events = [];
  state.clock += dt;

  if (state.screen === 'start') {
    stepAmbient(state, dt);
    return state.events;
  }

  if (state.screen === 'paused') {
    return state.events;
  }

  if (state.screen === 'over') {
    updateEffects(state, dt);
    return state.events;
  }

  // Active play step
  updateEffects(state, dt);
  updateCatcher(state, dt, controls);

  // Clock and difficulty level
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  state.elapsed = ROUND_SECONDS - state.timeLeft;
  const levelCfg = getLevelConfig(state.elapsed);
  if (levelCfg.level > state.level) {
    state.level = levelCfg.level;
    setToast(state, `LEVEL ${state.level} — FASTER LETTERFALL!`, COLORS.accentAmber, 1.9);
    pushEvent(state, { type: 'LEVEL_UP', level: state.level });
  }

  // Spawning
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnFallingTile(state, levelCfg);
    const jitter = state.rng.range(0.86, 1.14);
    state.spawnTimer = levelCfg.spawnInterval * jitter;
  }

  // Move falling tiles & check catches
  const catcherCenterX = state.catcher.x + state.catcher.w / 2;
  const catchHalfW = state.catcher.w / 2 + TILE.size / 2 - 4;
  const catchTop = state.catcher.y - CATCHER.catchPadY;
  const catchBottom = state.catcher.y + state.catcher.h + 4;
  const despawnY = PLAY.y + PLAY.h + TILE.size;

  for (let i = state.tiles.length - 1; i >= 0; i -= 1) {
    const tile = state.tiles[i];
    tile.y += tile.vy * dt;
    tile.pulse += dt * 4.2;

    const tileBottom = tile.y + TILE.size / 2;
    const tileTop = tile.y - TILE.size / 2;
    const hitY = tileBottom >= catchTop && tileTop <= catchBottom;
    const hitX = Math.abs(tile.x - catcherCenterX) <= catchHalfW;

    if (hitY && hitX) {
      state.tiles.splice(i, 1);

      if (tile.kind === 'slag') {
        state.lives = Math.max(0, state.lives - 1);
        state.chain = 1;
        state.slagFlashTimer = SLAG_FLASH_DURATION;
        state.shakeTimer = SHAKE_DURATION;
        spawnParticles(state, tile.x, state.catcher.y, COLORS.accentCoral, 18);
        spawnPopup(state, tile.x, state.catcher.y - 26, '-1 ♥ SLAG!', COLORS.accentCoral);
        setToast(state, 'Hit slag! Lost 1 life and chain reset.', COLORS.accentCoral, 1.6);
        pushEvent(state, {
          type: 'SLAG_HIT',
          lives: state.lives,
          x: tile.x,
          y: state.catcher.y,
        });
        if (state.lives <= 0) {
          finishRound(state, 'lives');
          return state.events;
        }
      } else if (state.tray.length < MAX_TRAY) {
        const isGold = tile.kind === 'gold';
        state.tray.push({ letter: tile.letter, gold: isGold });
        state.trayPopTimer = 0.16;
        spawnParticles(
          state,
          tile.x,
          state.catcher.y,
          isGold ? COLORS.accentGold : COLORS.woodFace,
          isGold ? 12 : 7
        );
        pushEvent(state, {
          type: 'CATCH',
          letter: tile.letter,
          gold: isGold,
          trayWord: getTrayWord(state),
        });
      } else {
        setToast(state, 'Tray full (8 max) — Enter to bank or Backspace!', COLORS.accentAmber, 1.2);
      }
      continue;
    }

    if (tile.y > despawnY) {
      state.tiles.splice(i, 1);
    }
  }

  if (state.timeLeft <= 0) {
    finishRound(state, 'time');
  }

  return state.events;
}

export { LEVELS };
