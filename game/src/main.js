// LETTERFALL — entry point, fixed-step loop, ?seed= and ?shot= staging

import { CANVAS_H, CANVAS_W, FIXED_DT, MAX_FRAME_DT } from './config.js';
import { createInput } from './input.js';
import { normalizeSeed } from './random.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import {
  clearTray,
  createWorld,
  dropLastLetter,
  resetRound,
  step,
  submitWord,
  togglePause,
} from './world.js';

function boot() {
  const canvas = document.getElementById('game') || document.querySelector('canvas');
  if (!canvas) {
    throw new Error('LETTERFALL: missing <canvas id="game"> element');
  }

  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('LETTERFALL: failed to acquire 2D rendering context');
  }

  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const rawSeed = params.get('seed');
  const hasExplicitSeed = rawSeed !== null && rawSeed !== '';
  const initialSeed = hasExplicitSeed
    ? normalizeSeed(rawSeed, 7)
    : shotName
      ? 7
      : normalizeSeed((Date.now() & 0xffffffff) >>> 0, 7);

  const world = createWorld(initialSeed, { disableStorage: Boolean(shotName) });

  // Screenshot mode: deterministically stage scene, paint twice, signal __shotReady
  if (shotName) {
    stageShot(shotName, world);
    window.__letterfall = { world };

    draw(ctx, world, world.screen, null);
    requestAnimationFrame(() => {
      draw(ctx, world, world.screen, null);
      requestAnimationFrame(() => {
        window.__shotReady = true;
      });
    });
    return;
  }

  let input = null;

  function startNewRound(advanceSeed) {
    const nextSeed = hasExplicitSeed || !advanceSeed
      ? world.seed
      : normalizeSeed((world.seed + 1013904223) >>> 0, 7);
    resetRound(world, nextSeed);
    if (input) input.resetPointer();
  }

  input = createInput(canvas, () => world.screen, {
    onStart() {
      startNewRound(false);
    },
    onSubmit() {
      submitWord(world);
    },
    onDrop() {
      dropLastLetter(world);
    },
    onClear() {
      clearTray(world);
    },
    onTogglePause() {
      togglePause(world);
    },
    onRestart() {
      startNewRound(true);
    },
  });

  window.__letterfall = { world };

  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const rawDt = Math.max(0, (now - lastTime) / 1000);
    lastTime = now;
    const clampedDt = Math.min(rawDt, MAX_FRAME_DT);
    accumulator += clampedDt;

    const controls = input.getControls();
    while (accumulator >= FIXED_DT) {
      step(world, FIXED_DT, controls);
      accumulator -= FIXED_DT;
    }

    draw(ctx, world, world.screen, input.getUiState());
    requestAnimationFrame(frame);
  }

  draw(ctx, world, world.screen, input.getUiState());
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
