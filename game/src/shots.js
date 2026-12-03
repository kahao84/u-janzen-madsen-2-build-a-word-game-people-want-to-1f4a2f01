// LETTERFALL — deterministic screenshot scene staging via real gameplay autopilot

import { CATCHER, FIXED_DT, MAX_TRAY, PLAY, ROUND_SECONDS } from './config.js';
import { getHelpfulNextLetters, isPrefixOfAny, isWord } from './words.js';
import {
  clearTray,
  dropLastLetter,
  getTrayWord,
  resetRound,
  step,
  submitWord,
} from './world.js';

function isDangerX(world, testX, lookaheadY = 175) {
  const halfCatch = CATCHER.w * 0.56 + 24;
  for (let i = 0; i < world.tiles.length; i += 1) {
    const t = world.tiles[i];
    if (t.kind !== 'slag') continue;
    if (t.y >= CATCHER.y - lookaheadY && t.y <= CATCHER.y + 18) {
      if (Math.abs(t.x - testX) < halfCatch) {
        return true;
      }
    }
  }
  return false;
}

function findSafeSpot(world, preferredX, avoidAllTiles = false) {
  const minX = PLAY.x + CATCHER.w / 2 + 10;
  const maxX = PLAY.x + PLAY.w - CATCHER.w / 2 - 10;
  let bestX = Math.max(minX, Math.min(maxX, preferredX));
  let bestScore = -Infinity;

  for (let s = 0; s <= 18; s += 1) {
    const candX = minX + ((maxX - minX) * s) / 18;
    let penalty = Math.abs(candX - preferredX) * 0.015;

    for (let i = 0; i < world.tiles.length; i += 1) {
      const t = world.tiles[i];
      if (t.y > CATCHER.y + 16) continue;
      const dy = Math.max(10, CATCHER.y - t.y);
      const dx = Math.abs(t.x - candX);
      if (t.kind === 'slag' && dy < 220 && dx < CATCHER.w * 0.72) {
        penalty += (260 - dy) * 8;
      } else if (avoidAllTiles && dy < 180 && dx < CATCHER.w * 0.62) {
        penalty += (200 - dy) * 3;
      }
    }

    const score = -penalty;
    if (score > bestScore) {
      bestScore = score;
      bestX = candX;
    }
  }

  return bestX;
}

function hasExtendingTileInSky(world, prefix) {
  for (let i = 0; i < world.tiles.length; i += 1) {
    const t = world.tiles[i];
    if (t.kind === 'slag' || t.y >= CATCHER.y - 6) continue;
    if (isPrefixOfAny(prefix + t.letter)) return true;
  }
  return false;
}

function isPathBlockedBySlag(world, fromX, toX) {
  const lo = Math.min(fromX, toX) - CATCHER.w * 0.45;
  const hi = Math.max(fromX, toX) + CATCHER.w * 0.45;
  for (let i = 0; i < world.tiles.length; i += 1) {
    const t = world.tiles[i];
    if (t.kind !== 'slag') continue;
    if (t.y >= CATCHER.y - 120 && t.y <= CATCHER.y + 18 && t.x >= lo && t.x <= hi) {
      return true;
    }
  }
  return false;
}

function choosePlayTarget(world) {
  const trayWord = getTrayWord(world);
  const catcherCenter = world.catcher.x + world.catcher.w / 2;

  // Immediate slag dodge takes top priority
  if (isDangerX(world, catcherCenter, 195)) {
    return findSafeSpot(world, catcherCenter, false);
  }

  // If tray is already full, avoid catching anything else
  if (world.tray.length >= MAX_TRAY) {
    return findSafeSpot(world, catcherCenter, true);
  }

  let bestTile = null;
  let bestScore = -Infinity;

  for (let i = 0; i < world.tiles.length; i += 1) {
    const t = world.tiles[i];
    if (t.kind === 'slag') continue;
    if (t.y >= CATCHER.y - 6) continue;

    const candidate = trayWord + t.letter;
    if (!isPrefixOfAny(candidate)) continue;

    const timeToCatch = (CATCHER.y - t.y) / Math.max(40, t.vy);
    const distX = Math.abs(t.x - catcherCenter);
    const maxReach = timeToCatch * CATCHER.speed * 1.15 + CATCHER.w * 0.32;
    if (distX > maxReach) continue;
    if (isDangerX(world, t.x, 185) || isPathBlockedBySlag(world, catcherCenter, t.x)) continue;

    const nextCount = getHelpfulNextLetters(candidate).length;
    const completesWord = isWord(candidate);

    // Count how many other tiles above this one can immediately continue `candidate`
    let followUps = 0;
    for (let j = 0; j < world.tiles.length; j += 1) {
      if (j === i) continue;
      const other = world.tiles[j];
      if (other.kind === 'slag' || other.y >= t.y - 18) continue;
      if (isPrefixOfAny(candidate + other.letter)) {
        followUps += isWord(candidate + other.letter) ? 3 : 1;
      }
    }

    let priority = 100 - distX * 0.12 + t.y * 0.25 + Math.min(nextCount, 12) * 10 + followUps * 45;
    if (completesWord) {
      priority += candidate.length >= 4 ? 320 : 180;
    }
    if (t.kind === 'gold') {
      priority += 60;
    }

    if (priority > bestScore) {
      bestScore = priority;
      bestTile = t;
    }
  }

  if (bestTile) {
    return bestTile.x;
  }

  // No helpful falling tile right now: stay safe and avoid catching unhelpful tiles
  return findSafeSpot(world, catcherCenter, trayWord.length > 0);
}

function chooseSlagTarget(world) {
  const catcherCenter = world.catcher.x + world.catcher.w / 2;
  let bestSlag = null;
  let bestScore = -Infinity;

  for (let i = 0; i < world.tiles.length; i += 1) {
    const t = world.tiles[i];
    if (t.kind !== 'slag') continue;
    if (t.y >= CATCHER.y + 8) continue;

    const timeToCatch = (CATCHER.y - t.y) / Math.max(40, t.vy);
    const distX = Math.abs(t.x - catcherCenter);
    const maxReach = timeToCatch * CATCHER.speed * 1.25 + CATCHER.w * 0.4;
    if (distX > maxReach) continue;

    const score = t.y * 1.5 - distX * 0.25;
    if (score > bestScore) {
      bestScore = score;
      bestSlag = t;
    }
  }

  if (bestSlag) {
    return bestSlag.x;
  }
  return PLAY.x + PLAY.w / 2;
}

function stepPlayAutopilot(world, allowSubmit) {
  const trayWord = getTrayWord(world);

  if (trayWord.length > 0 && !isPrefixOfAny(trayWord)) {
    dropLastLetter(world);
  } else if (allowSubmit) {
    if (trayWord.length >= 4 && isWord(trayWord)) {
      submitWord(world);
    } else if (trayWord.length === 3 && isWord(trayWord) && !hasExtendingTileInSky(world, trayWord)) {
      submitWord(world);
    } else if (trayWord.length >= MAX_TRAY) {
      if (isWord(trayWord)) submitWord(world);
      else clearTray(world);
    }
  }

  const targetX = choosePlayTarget(world);
  step(world, FIXED_DT, { targetX });
}

export function stageShot(name, world) {
  const kind = String(name || '').toLowerCase();

  if (kind === 'start') {
    world.screen = 'start';
    for (let i = 0; i < 90; i += 1) {
      step(world, FIXED_DT);
    }
    return world;
  }

  if (kind === 'play') {
    resetRound(world, world.seed);
    const totalFrames = Math.round(26 / FIXED_DT);
    let staleFrames = 0;
    let lastTray = '';

    for (let f = 0; f < totalFrames && world.screen === 'play'; f += 1) {
      const trayWord = getTrayWord(world);
      if (trayWord === lastTray) {
        staleFrames += 1;
      } else {
        staleFrames = 0;
        lastTray = trayWord;
      }

      // Hold banking in the final ~3s once we already scored, so the tray has active letters visible
      const holdForVisual = f > totalFrames - 180 && world.wordsFound.length >= 1;
      if (!holdForVisual && trayWord.length === 3 && isWord(trayWord) && staleFrames > 210) {
        submitWord(world);
        staleFrames = 0;
      } else if (
        !holdForVisual &&
        trayWord.length >= 2 &&
        staleFrames > 420 &&
        !hasExtendingTileInSky(world, trayWord)
      ) {
        dropLastLetter(world);
        staleFrames = 0;
      }

      stepPlayAutopilot(world, !holdForVisual);
    }

    // Guarantee at least 1 banked word and positive score if seed had an unlucky 26s run
    let extraFrames = 0;
    while (world.screen === 'play' && (world.score <= 0 || world.wordsFound.length < 1) && extraFrames < 1200) {
      const trayWord = getTrayWord(world);
      if (trayWord.length >= 3 && isWord(trayWord)) {
        submitWord(world);
      } else if (
        extraFrames > 0 &&
        extraFrames % 360 === 0 &&
        trayWord.length > 0 &&
        !hasExtendingTileInSky(world, trayWord)
      ) {
        dropLastLetter(world);
      }
      stepPlayAutopilot(world, true);
      extraFrames += 1;
    }

    // Ensure the mid-game shot shows a real valid word sitting in the tray ready to submit
    let fillFrames = 0;
    let fillStale = 0;
    let fillLastTray = getTrayWord(world);
    while (world.screen === 'play' && !isWord(getTrayWord(world)) && fillFrames < 900) {
      const cur = getTrayWord(world);
      if (cur === fillLastTray) fillStale += 1;
      else {
        fillStale = 0;
        fillLastTray = cur;
      }
      if (cur.length >= 2 && fillStale > 360 && !hasExtendingTileInSky(world, cur)) {
        dropLastLetter(world);
        fillStale = 0;
      }
      stepPlayAutopilot(world, false);
      fillFrames += 1;
    }

    return world;
  }

  if (kind === 'end') {
    resetRound(world, world.seed);

    // First play cleanly until ~3 words are banked (or 70s) so the end screen showcases real stats
    const warmupMax = Math.round(70 / FIXED_DT);
    let staleFrames = 0;
    let lastTray = '';
    for (let f = 0; f < warmupMax && world.screen === 'play'; f += 1) {
      const trayWord = getTrayWord(world);
      if (trayWord === lastTray) staleFrames += 1;
      else {
        staleFrames = 0;
        lastTray = trayWord;
      }
      if (trayWord.length === 3 && isWord(trayWord) && staleFrames > 150) {
        submitWord(world);
        staleFrames = 0;
      } else if (
        trayWord.length >= 2 &&
        staleFrames > 420 &&
        !hasExtendingTileInSky(world, trayWord)
      ) {
        dropLastLetter(world);
        staleFrames = 0;
      }
      stepPlayAutopilot(world, true);
      if (world.wordsFound.length >= 3 || (world.wordsFound.length >= 2 && world.elapsed >= 40)) {
        break;
      }
    }

    // Now chase slag until lives run out (genuine game over from real play)
    const maxFrames = Math.ceil((ROUND_SECONDS + 2) / FIXED_DT);
    for (let f = 0; f < maxFrames && world.screen === 'play'; f += 1) {
      const targetX = chooseSlagTarget(world);
      step(world, FIXED_DT, { targetX });
    }

    // Let end-of-round particles settle slightly
    for (let i = 0; i < 12; i += 1) {
      step(world, FIXED_DT);
    }

    return world;
  }

  return world;
}
