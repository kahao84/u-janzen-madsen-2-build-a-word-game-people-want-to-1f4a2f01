// LETTERFALL — canvas renderer for title/how-to, play, paused, and game-over screens

import {
  CANVAS_H,
  CANVAS_W,
  COLORS,
  GAME_SUBTITLE,
  GAME_TITLE,
  HUD_H,
  MAX_TRAY,
  PLAY,
  RECENT_WORDS_MAX,
  ROUND_SECONDS,
  SIDE,
  TARGET_SCORE,
  TILE,
  TRAY_TILE,
} from './config.js';
import { getTrayStatus } from './world.js';

const FONT_UI = '"Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif';
const FONT_TILE = '"Trebuchet MS", "Arial Black", system-ui, sans-serif';

export const BUTTONS = {
  start: [
    { id: 'start', label: 'START GAME', x: 340, y: 544, w: 280, h: 56 },
  ],
  play: [
    { id: 'submit', label: 'SUBMIT WORD', x: SIDE.x + 14, y: SIDE.y + 114, w: SIDE.w - 28, h: 42 },
    { id: 'drop', label: '⌫ DROP', x: SIDE.x + 14, y: SIDE.y + 164, w: 96, h: 30 },
    { id: 'clear', label: 'C CLEAR', x: SIDE.x + 118, y: SIDE.y + 164, w: 96, h: 30 },
    { id: 'pause', label: 'PAUSE (P)', x: SIDE.x + 14, y: SIDE.y + SIDE.h - 40, w: SIDE.w - 28, h: 28 },
  ],
  paused: [
    { id: 'resume', label: 'RESUME (P)', x: 350, y: 320, w: 260, h: 52 },
    { id: 'restart', label: 'PLAY AGAIN (R)', x: 350, y: 386, w: 260, h: 46 },
  ],
  over: [
    { id: 'playAgain', label: 'PLAY AGAIN (R)', x: 340, y: 552, w: 280, h: 54 },
  ],
};

export function getButtonsForScreen(screen) {
  return BUTTONS[screen] || [];
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, w, h, r, fill, stroke = null, lineWidth = 1.5) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

function drawHeart(ctx, cx, cy, size, filled) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.36);
  ctx.bezierCurveTo(-size * 0.65, -size * 0.12, -size * 0.62, -size * 0.72, 0, -size * 0.32);
  ctx.bezierCurveTo(size * 0.62, -size * 0.72, size * 0.65, -size * 0.12, 0, size * 0.36);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = COLORS.accentCoral;
    ctx.fill();
    ctx.strokeStyle = '#ffaba8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawFlame(ctx, cx, cy, scale = 1, phase = 0) {
  const flicker = 1 + Math.sin(phase * 9) * 0.08;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale * flicker, scale * flicker);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.bezierCurveTo(7, -4, 9, 4, 0, 10);
  ctx.bezierCurveTo(-9, 4, -7, -4, 0, -11);
  ctx.closePath();
  ctx.fillStyle = COLORS.accentFlame;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.bezierCurveTo(4, -1, 4, 4, 0, 8);
  ctx.bezierCurveTo(-4, 4, -4, -1, 0, -5);
  ctx.closePath();
  ctx.fillStyle = COLORS.accentGold;
  ctx.fill();
  ctx.restore();
}

function drawDuskBackdrop(ctx, state, x, y, w, h) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 14);
  ctx.clip();

  // Gradient dusk sky
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.45, COLORS.skyMid);
  sky.addColorStop(0.80, COLORS.skyHorizon);
  sky.addColorStop(1, COLORS.skyGlow);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // Subtle sun glow on horizon
  const glow = ctx.createRadialGradient(
    x + w * 0.72, y + h * 0.78, 12,
    x + w * 0.72, y + h * 0.78, w * 0.45
  );
  glow.addColorStop(0, 'rgba(255, 214, 140, 0.35)');
  glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  // Crescent dusk moon
  const mx = x + w * 0.16;
  const my = y + h * 0.18;
  ctx.fillStyle = 'rgba(255, 240, 200, 0.85)';
  ctx.beginPath();
  ctx.arc(mx, my, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.skyTop;
  ctx.beginPath();
  ctx.arc(mx + 7, my - 4, 16, 0, Math.PI * 2);
  ctx.fill();

  // Twinkling stars
  for (let i = 0; i < state.stars.length; i += 1) {
    const s = state.stars[i];
    const sx = x + ((s.x - PLAY.x) / PLAY.w) * w;
    const sy = y + ((s.y - PLAY.y) / PLAY.h) * h;
    const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(state.clock * s.speed + s.phase));
    ctx.fillStyle = `rgba(255, 246, 224, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layered soft rolling dusk hills
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + h * 0.74);
  ctx.quadraticCurveTo(x + w * 0.25, y + h * 0.62, x + w * 0.52, y + h * 0.73);
  ctx.quadraticCurveTo(x + w * 0.78, y + h * 0.83, x + w, y + h * 0.68);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COLORS.hillMid;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + h * 0.82);
  ctx.quadraticCurveTo(x + w * 0.32, y + h * 0.72, x + w * 0.64, y + h * 0.83);
  ctx.quadraticCurveTo(x + w * 0.86, y + h * 0.90, x + w, y + h * 0.78);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + h * 0.90);
  ctx.quadraticCurveTo(x + w * 0.45, y + h * 0.84, x + w, y + h * 0.91);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawTile(ctx, cx, cy, size, kind, letter, rot = 0, pulse = 0) {
  const half = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);

  if (kind === 'gold') {
    const halo = 12 + Math.sin(pulse) * 4;
    ctx.shadowColor = COLORS.goldGlow;
    ctx.shadowBlur = halo;
  }

  // Drop shadow
  fillRoundRect(ctx, -half + 2, -half + 4, size, size, TILE.radius, 'rgba(10, 8, 20, 0.42)');
  ctx.shadowBlur = 0;

  if (kind === 'slag') {
    fillRoundRect(ctx, -half, -half, size, size, TILE.radius, COLORS.slagEdge);
    fillRoundRect(ctx, -half + 2, -half + 2, size - 4, size - 7, TILE.radius - 2, COLORS.slagFace, COLORS.accentCoral, 2);
    // Bold X mark
    ctx.strokeStyle = COLORS.slagMark;
    ctx.lineWidth = Math.max(3, size * 0.1);
    ctx.lineCap = 'round';
    const d = size * 0.24;
    ctx.beginPath();
    ctx.moveTo(-d, -d - 1);
    ctx.lineTo(d, d - 1);
    ctx.moveTo(d, -d - 1);
    ctx.lineTo(-d, d - 1);
    ctx.stroke();
  } else {
    const isGold = kind === 'gold';
    const edge = isGold ? COLORS.goldEdge : COLORS.woodEdge;
    const face = isGold ? COLORS.goldFace : COLORS.woodFace;
    const trim = isGold ? '#fff5c0' : '#fae8c8';

    // Wooden bevel base
    fillRoundRect(ctx, -half, -half, size, size, TILE.radius, edge);
    // Main top face
    fillRoundRect(ctx, -half + 2, -half + 2, size - 4, size - 7, TILE.radius - 2, face);
    // Top specular highlight
    fillRoundRect(ctx, -half + 5, -half + 4, size - 10, 4, 2, trim);

    if (isGold) {
      ctx.fillStyle = '#b4690e';
      ctx.font = `bold ${Math.round(size * 0.22)}px ${FONT_UI}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('2×', half - 5, -half + 4);
    }

    // Crisp big letter
    ctx.fillStyle = COLORS.woodText;
    ctx.font = `900 ${Math.round(size * 0.56)}px ${FONT_TILE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 0, -1);
  }

  ctx.restore();
}

function drawCatcherAndTray(ctx, state) {
  const { catcher, tray } = state;
  const shakeOffset = state.shakeTimer > 0
    ? Math.sin(state.shakeTimer * 52) * 8 * (state.shakeTimer / 0.36)
    : 0;
  const popScale = state.trayPopTimer > 0 ? 1 + 0.08 * (state.trayPopTimer / 0.22) : 1;

  // Woven wooden basket catcher
  const bx = catcher.x;
  const by = catcher.y;
  const bw = catcher.w;
  const bh = catcher.h;

  ctx.save();
  // Basket shadow on ground
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(bx + bw / 2, by + bh + 6, bw * 0.48, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Basket trough body (trapezoid)
  ctx.beginPath();
  ctx.moveTo(bx + 4, by + 5);
  ctx.lineTo(bx + bw - 4, by + 5);
  ctx.lineTo(bx + bw - 14, by + bh);
  ctx.lineTo(bx + 14, by + bh);
  ctx.closePath();
  ctx.fillStyle = COLORS.basketBody;
  ctx.fill();
  ctx.strokeStyle = COLORS.woodShadow;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Decorative wooden slats
  ctx.strokeStyle = 'rgba(244, 192, 120, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 4; i += 1) {
    const sx = bx + (bw / 5) * i;
    ctx.beginPath();
    ctx.moveTo(sx, by + 7);
    ctx.lineTo(sx, by + bh - 2);
    ctx.stroke();
  }

  // Basket rim
  fillRoundRect(ctx, bx - 2, by, bw + 4, 9, 5, COLORS.basketTop, COLORS.basketTrim, 1.5);
  ctx.restore();

  // Caught letters row above the catcher (tracks catcher X, clamped inside playfield)
  const slotCount = Math.max(tray.length, 4);
  const slotW = TRAY_TILE.size;
  const gap = TRAY_TILE.gap;
  const rowW = slotCount * slotW + (slotCount - 1) * gap;
  const padX = 10;
  const trayBoxW = rowW + padX * 2;
  const trayBoxH = slotW + 14;
  const catcherCenter = bx + bw / 2;
  const minTrayX = PLAY.x + 12;
  const maxTrayX = PLAY.x + PLAY.w - trayBoxW - 12;
  const trayX = Math.max(minTrayX, Math.min(maxTrayX, catcherCenter - trayBoxW / 2)) + shakeOffset;
  const trayY = by - TRAY_TILE.yOffsetAboveCatcher - 8;

  const status = getTrayStatus(state);
  const trayBorder = status.valid
    ? COLORS.accentGreen
    : state.shakeTimer > 0
      ? COLORS.accentCoral
      : 'rgba(255, 224, 178, 0.35)';

  ctx.save();
  fillRoundRect(ctx, trayX, trayY, trayBoxW, trayBoxH, 10, 'rgba(14, 16, 32, 0.72)', trayBorder, status.valid ? 2.5 : 1.5);

  for (let i = 0; i < slotCount; i += 1) {
    const tx = trayX + padX + i * (slotW + gap) + slotW / 2;
    const ty = trayY + trayBoxH / 2;
    if (i < tray.length) {
      const item = tray[i];
      const sz = i === tray.length - 1 ? slotW * popScale : slotW;
      drawTile(ctx, tx, ty, sz, item.gold ? 'gold' : 'letter', item.letter, 0, state.clock * 4);
    } else {
      fillRoundRect(
        ctx,
        tx - slotW / 2 + 2,
        ty - slotW / 2 + 2,
        slotW - 4,
        slotW - 4,
        7,
        'rgba(255, 255, 255, 0.05)',
        'rgba(255, 255, 255, 0.14)',
        1
      );
    }
  }

  // Small capacity counter if > 4 letters
  if (tray.length > 0) {
    ctx.fillStyle = status.valid ? COLORS.accentGreen : COLORS.textMuted;
    ctx.font = `bold 11px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const caption = status.valid
      ? `✓ ${status.word} (+${status.previewPoints})`
      : `${tray.length}/${MAX_TRAY}`;
    ctx.fillText(caption, trayX + trayBoxW / 2, trayY - 4);
  }

  ctx.restore();
}

function drawTopHud(ctx, state) {
  // Top HUD bar background
  ctx.fillStyle = COLORS.hudBg;
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, HUD_H);
  ctx.lineTo(CANVAS_W, HUD_H);
  ctx.stroke();

  // SCORE + TARGET
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('SCORE', 22, 10);

  ctx.fillStyle = state.score >= TARGET_SCORE ? COLORS.accentGreen : COLORS.textLight;
  ctx.font = `900 30px ${FONT_UI}`;
  ctx.fillText(String(state.score), 22, 24);

  const targetMet = state.score >= TARGET_SCORE;
  fillRoundRect(
    ctx,
    136,
    18,
    126,
    34,
    8,
    targetMet ? 'rgba(110, 222, 138, 0.18)' : 'rgba(255, 255, 255, 0.06)',
    targetMet ? COLORS.accentGreen : 'rgba(255, 255, 255, 0.14)',
    1.2
  );
  ctx.fillStyle = targetMet ? COLORS.accentGreen : COLORS.textMuted;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText(targetMet ? 'TARGET MET ✓' : 'TARGET', 146, 22);
  ctx.fillStyle = COLORS.textLight;
  ctx.font = `800 15px ${FONT_UI}`;
  ctx.fillText(String(TARGET_SCORE), 146, 36);

  // CHAIN multiplier
  const chainHot = state.chain >= 3;
  fillRoundRect(
    ctx,
    278,
    14,
    126,
    42,
    9,
    chainHot ? 'rgba(255, 123, 58, 0.22)' : 'rgba(255, 255, 255, 0.06)',
    chainHot ? COLORS.accentFlame : 'rgba(255, 255, 255, 0.14)',
    chainHot ? 1.8 : 1.2
  );
  ctx.fillStyle = chainHot ? COLORS.accentGold : COLORS.textMuted;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('CHAIN', 290, 19);
  ctx.fillStyle = chainHot ? COLORS.accentGold : COLORS.accentAmber;
  ctx.font = `900 22px ${FONT_UI}`;
  ctx.fillText(`×${state.chain}`, 290, 32);
  if (chainHot) {
    drawFlame(ctx, 378, 35, 1.05, state.clock);
  }

  // TIME bar + countdown
  const timeFrac = Math.max(0, Math.min(1, state.timeLeft / ROUND_SECONDS));
  const lowTime = state.timeLeft <= 15;
  ctx.fillStyle = lowTime ? COLORS.accentCoral : COLORS.textMuted;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('TIME', 422, 11);

  ctx.textAlign = 'right';
  ctx.fillStyle = lowTime ? COLORS.accentCoral : COLORS.textLight;
  ctx.font = `900 22px ${FONT_UI}`;
  ctx.fillText(formatTime(state.timeLeft), 638, 10);

  fillRoundRect(ctx, 422, 38, 216, 14, 7, 'rgba(255, 255, 255, 0.10)');
  if (timeFrac > 0) {
    const barColor = lowTime ? COLORS.accentCoral : timeFrac < 0.35 ? COLORS.accentAmber : COLORS.accentGreen;
    fillRoundRect(ctx, 422, 38, Math.max(12, 216 * timeFrac), 14, 7, barColor);
  }

  // LIVES hearts
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('LIVES', 666, 11);
  for (let i = 0; i < state.maxLives; i += 1) {
    drawHeart(ctx, 680 + i * 32, 42, 15, i < state.lives);
  }

  // LEVEL badge
  fillRoundRect(ctx, 804, 14, 134, 42, 9, 'rgba(246, 189, 96, 0.14)', 'rgba(246, 189, 96, 0.38)', 1.3);
  ctx.fillStyle = COLORS.accentAmber;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('LEVEL', 818, 19);
  ctx.fillStyle = COLORS.textLight;
  ctx.font = `900 21px ${FONT_UI}`;
  ctx.fillText(`LVL ${state.level}/4`, 818, 33);
}

function drawButton(ctx, btn, opts = {}) {
  const {
    fill = COLORS.accentAmber,
    stroke = '#fff1cf',
    textColor = '#1b1426',
    hovered = false,
    disabled = false,
    fontSize = 15,
  } = opts;

  ctx.save();
  if (disabled) {
    fillRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 9, 'rgba(255, 255, 255, 0.08)', 'rgba(255, 255, 255, 0.14)', 1.2);
    ctx.fillStyle = COLORS.textMuted;
  } else {
    if (hovered) {
      ctx.shadowColor = fill;
      ctx.shadowBlur = 12;
    }
    fillRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 9, fill, stroke, hovered ? 2.2 : 1.4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = textColor;
  }

  ctx.font = `800 ${fontSize}px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
  ctx.restore();
}

function drawSidebar(ctx, state, uiState) {
  const hovered = uiState && uiState.hoveredButton;
  fillRoundRect(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h, 14, COLORS.panelBg, COLORS.panelBorder, 1.5);

  const status = getTrayStatus(state);

  // Current Tray Word card
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('CURRENT TRAY', SIDE.x + 14, SIDE.y + 14);

  fillRoundRect(
    ctx,
    SIDE.x + 14,
    SIDE.y + 32,
    SIDE.w - 28,
    46,
    9,
    'rgba(10, 12, 24, 0.72)',
    status.valid ? COLORS.accentGreen : 'rgba(255, 255, 255, 0.14)',
    status.valid ? 2 : 1.2
  );

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = status.word ? (status.valid ? COLORS.accentGreen : COLORS.textLight) : 'rgba(255,255,255,0.28)';
  ctx.font = `900 ${status.word.length > 6 ? 20 : 24}px ${FONT_TILE}`;
  ctx.fillText(status.word || '— — —', SIDE.x + SIDE.w / 2, SIDE.y + 56);

  // Tray validity indicator
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 12px ${FONT_UI}`;
  if (status.valid) {
    ctx.fillStyle = COLORS.accentGreen;
    ctx.fillText('✓ VALID WORD — press Enter!', SIDE.x + SIDE.w / 2, SIDE.y + 88);
  } else if (status.word.length > 0 && !status.prefix) {
    ctx.fillStyle = COLORS.accentCoral;
    ctx.fillText('no match — Backspace / C', SIDE.x + SIDE.w / 2, SIDE.y + 88);
  } else {
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText('keep catching…', SIDE.x + SIDE.w / 2, SIDE.y + 88);
  }

  // Action buttons
  const playButtons = BUTTONS.play;
  const submitBtn = {
    ...playButtons[0],
    label: status.valid ? `SUBMIT (+${status.previewPoints})` : 'SUBMIT WORD',
  };
  drawButton(ctx, submitBtn, {
    fill: status.valid ? COLORS.accentGreen : 'rgba(255, 255, 255, 0.12)',
    stroke: status.valid ? '#d8ffdf' : 'rgba(255, 255, 255, 0.18)',
    textColor: status.valid ? '#102418' : COLORS.textMuted,
    hovered: hovered === 'submit',
    disabled: !status.word,
    fontSize: 14,
  });

  drawButton(ctx, playButtons[1], {
    fill: 'rgba(255, 255, 255, 0.10)',
    stroke: 'rgba(255, 255, 255, 0.22)',
    textColor: COLORS.textLight,
    hovered: hovered === 'drop',
    disabled: state.tray.length === 0,
    fontSize: 12,
  });

  drawButton(ctx, playButtons[2], {
    fill: 'rgba(255, 255, 255, 0.10)',
    stroke: 'rgba(255, 255, 255, 0.22)',
    textColor: COLORS.textLight,
    hovered: hovered === 'clear',
    disabled: state.tray.length === 0,
    fontSize: 12,
  });

  // Divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(SIDE.x + 14, SIDE.y + 208);
  ctx.lineTo(SIDE.x + SIDE.w - 14, SIDE.y + 208);
  ctx.stroke();

  // WORDS FOUND panel (last 6 words)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.accentAmber;
  ctx.font = `800 12px ${FONT_UI}`;
  ctx.fillText(`WORDS FOUND (${state.wordsFound.length})`, SIDE.x + 14, SIDE.y + 218);

  const recent = state.wordsFound.slice(-RECENT_WORDS_MAX).reverse();
  if (recent.length === 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.font = `600 12px ${FONT_UI}`;
    ctx.fillText('Bank 3+ letter words to', SIDE.x + 14, SIDE.y + 244);
    ctx.fillText('build your score chain.', SIDE.x + 14, SIDE.y + 262);
  } else {
    for (let i = 0; i < recent.length; i += 1) {
      const entry = recent[i];
      const ry = SIDE.y + 242 + i * 28;
      fillRoundRect(
        ctx,
        SIDE.x + 14,
        ry,
        SIDE.w - 28,
        24,
        6,
        i === 0 ? 'rgba(110, 222, 138, 0.14)' : 'rgba(255, 255, 255, 0.05)'
      );
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = entry.gold ? COLORS.accentGold : COLORS.textLight;
      ctx.font = `800 13px ${FONT_UI}`;
      const badge = entry.gold ? ' ★' : '';
      ctx.fillText(`${entry.word}${badge}`, SIDE.x + 22, ry + 12);

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.accentGreen;
      ctx.font = `800 13px ${FONT_UI}`;
      const mult = entry.chain > 1 ? `×${entry.chain} ` : '';
      ctx.fillText(`${mult}+${entry.points}`, SIDE.x + SIDE.w - 22, ry + 12);
    }
  }

  // Live round stats (BEST CHAIN + LONGEST WORD) dynamically placed above legend
  const legY = SIDE.y + SIDE.h - 102;
  const wordsBottom = recent.length === 0
    ? SIDE.y + 280
    : SIDE.y + 242 + (recent.length - 1) * 28 + 24;
  const bestChainText = `×${Math.max(1, state.bestChain)}`;
  const longestText = state.longestWord || '—';
  const availSpace = legY - wordsBottom - 10;

  if (availSpace >= 58) {
    const sy = wordsBottom + 10;
    fillRoundRect(ctx, SIDE.x + 14, sy, SIDE.w - 28, 54, 8, 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0.11)', 1);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `700 10px ${FONT_UI}`;
    ctx.fillText('BEST CHAIN', SIDE.x + 24, sy + 16);
    ctx.fillText('LONGEST WORD', SIDE.x + 24, sy + 38);

    ctx.textAlign = 'right';
    ctx.font = `800 13px ${FONT_UI}`;
    ctx.fillStyle = COLORS.accentAmber;
    ctx.fillText(bestChainText, SIDE.x + SIDE.w - 24, sy + 16);
    ctx.fillStyle = COLORS.textLight;
    ctx.fillText(longestText, SIDE.x + SIDE.w - 24, sy + 38);
  } else if (availSpace >= 22) {
    const sy = wordsBottom + 5;
    fillRoundRect(ctx, SIDE.x + 14, sy, SIDE.w - 28, 24, 6, 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0.11)', 1);
    ctx.textBaseline = 'middle';
    ctx.font = `800 11px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.accentAmber;
    ctx.fillText(`BEST ${bestChainText}`, SIDE.x + 22, sy + 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.textLight;
    ctx.fillText(`LONG ${longestText}`, SIDE.x + SIDE.w - 22, sy + 12);
  }

  // Mini legend near bottom
  fillRoundRect(ctx, SIDE.x + 14, legY, SIDE.w - 28, 52, 8, 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0.10)', 1);
  drawTile(ctx, SIDE.x + 34, legY + 26, 26, 'gold', 'G');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.accentGold;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('GOLD = 2×', SIDE.x + 52, legY + 19);
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `600 10px ${FONT_UI}`;
  ctx.fillText('word points', SIDE.x + 52, legY + 34);

  drawTile(ctx, SIDE.x + 130, legY + 26, 26, 'slag', '✕');
  ctx.fillStyle = COLORS.accentCoral;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('SLAG', SIDE.x + 148, legY + 19);
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `600 10px ${FONT_UI}`;
  ctx.fillText('-1 ♥ & reset', SIDE.x + 148, legY + 34);

  // Pause button
  drawButton(ctx, playButtons[3], {
    fill: 'rgba(255, 255, 255, 0.09)',
    stroke: 'rgba(255, 255, 255, 0.18)',
    textColor: COLORS.textMuted,
    hovered: hovered === 'pause',
    fontSize: 12,
  });
}

function drawPlayScene(ctx, state, uiState) {
  // Base canvas frame
  ctx.fillStyle = '#0d0f1d';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawTopHud(ctx, state);
  drawDuskBackdrop(ctx, state, PLAY.x, PLAY.y, PLAY.w, PLAY.h);

  // Subtle column lane dividers
  ctx.save();
  roundRectPath(ctx, PLAY.x, PLAY.y, PLAY.w, PLAY.h, 14);
  ctx.clip();

  const colW = PLAY.w / PLAY.columns;
  ctx.strokeStyle = 'rgba(255, 232, 200, 0.05)';
  ctx.lineWidth = 1;
  for (let c = 1; c < PLAY.columns; c += 1) {
    const lx = PLAY.x + c * colW;
    ctx.beginPath();
    ctx.moveTo(lx, PLAY.y);
    ctx.lineTo(lx, PLAY.y + PLAY.h);
    ctx.stroke();
  }

  // Falling tiles
  for (let i = 0; i < state.tiles.length; i += 1) {
    const t = state.tiles[i];
    drawTile(ctx, t.x, t.y, TILE.size, t.kind, t.letter, t.rot, t.pulse);
  }

  // Catcher and tray
  drawCatcherAndTray(ctx, state);

  // Particles
  for (let i = 0; i < state.particles.length; i += 1) {
    const p = state.particles[i];
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // Floating score popups
  for (let i = 0; i < state.popups.length; i += 1) {
    const pop = state.popups[i];
    const alpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 20px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(12, 10, 24, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  // Slag damage flash overlay
  if (state.slagFlashTimer > 0) {
    const a = (state.slagFlashTimer / 0.42) * 0.32;
    ctx.fillStyle = `rgba(239, 111, 108, ${a.toFixed(3)})`;
    ctx.fillRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h);
  }

  // Toast banner at top of playfield
  if (state.toast.timer > 0 && state.toast.text) {
    const alpha = Math.min(1, state.toast.timer * 2.2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 13px ${FONT_UI}`;
    const tw = Math.min(PLAY.w - 36, ctx.measureText(state.toast.text).width + 30);
    const tx = PLAY.x + (PLAY.w - tw) / 2;
    const ty = PLAY.y + 12;
    fillRoundRect(ctx, tx, ty, tw, 28, 14, 'rgba(14, 16, 32, 0.86)', state.toast.color, 1.4);
    ctx.fillStyle = state.toast.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.toast.text, PLAY.x + PLAY.w / 2, ty + 14);
    ctx.restore();
  }

  ctx.restore();

  // Playfield border
  fillRoundRect(ctx, PLAY.x, PLAY.y, PLAY.w, PLAY.h, 14, null, COLORS.panelBorder, 1.5);

  drawSidebar(ctx, state, uiState);
}

function drawStartScreen(ctx, state, uiState) {
  ctx.fillStyle = '#0d0f1d';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawDuskBackdrop(ctx, state, 16, 16, CANVAS_W - 32, CANVAS_H - 32);

  // Drifting ambient wooden tiles behind the card
  ctx.save();
  roundRectPath(ctx, 16, 16, CANVAS_W - 32, CANVAS_H - 32, 14);
  ctx.clip();
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < state.ambientTiles.length; i += 1) {
    const t = state.ambientTiles[i];
    const ax = 16 + ((t.x - PLAY.x) / PLAY.w) * (CANVAS_W - 32);
    drawTile(ctx, ax, t.y, 44, t.gold ? 'gold' : 'letter', t.letter, t.rot, state.clock * 3 + i);
  }
  ctx.restore();

  // Main readable glass card
  const cx = 66;
  const cy = 34;
  const cw = CANVAS_W - 132;
  const ch = CANVAS_H - 68;
  fillRoundRect(ctx, cx, cy, cw, ch, 18, 'rgba(15, 17, 34, 0.88)', 'rgba(255, 222, 173, 0.30)', 2);

  // Title spelled with mini wooden tiles + subtitle
  const titleWord = GAME_TITLE;
  const tileSz = 42;
  const tileGap = 6;
  const totalW = titleWord.length * tileSz + (titleWord.length - 1) * tileGap;
  const startX = CANVAS_W / 2 - totalW / 2 + tileSz / 2;
  for (let i = 0; i < titleWord.length; i += 1) {
    const isGold = i === 0 || i === 6;
    drawTile(ctx, startX + i * (tileSz + tileGap), cy + 50, tileSz, isGold ? 'gold' : 'letter', titleWord[i], 0, state.clock * 3 + i);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.accentAmber;
  ctx.font = `800 18px ${FONT_UI}`;
  ctx.fillText(`${GAME_TITLE} — ${GAME_SUBTITLE}`, CANVAS_W / 2, cy + 84);

  // Two-column body: Left = 4 short rules, Right = Scoring + The Twist + Tiles
  const leftX = cx + 28;
  const rightX = cx + 448;
  const boxY = cy + 122;

  fillRoundRect(ctx, leftX, boxY, 400, 294, 12, 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0.12)', 1.2);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.accentGold;
  ctx.font = `800 14px ${FONT_UI}`;
  ctx.fillText('HOW TO PLAY', leftX + 16, boxY + 14);

  const steps = [
    ['1. Catch falling letters', 'Slide the basket under tiles to fill your 8-slot tray.'],
    ['2. Bank real English words', 'Spell 3–8 letters and hit Enter / Space to score!'],
    ['3. Chain words & grab Gold', 'Back-to-back words climb ×1 → ×2 → ×3… Gold = 2×!'],
    ['4. Dodge dark Slag (✕)', 'Slag costs 1 of your 3 lives and resets your chain.'],
  ];

  for (let i = 0; i < steps.length; i += 1) {
    const sy = boxY + 46 + i * 60;
    fillRoundRect(ctx, leftX + 14, sy, 372, 50, 8, 'rgba(18, 22, 44, 0.72)');
    ctx.fillStyle = COLORS.textLight;
    ctx.font = `800 14px ${FONT_UI}`;
    ctx.fillText(steps[i][0], leftX + 26, sy + 8);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `600 12px ${FONT_UI}`;
    ctx.fillText(steps[i][1], leftX + 26, sy + 28);
  }

  // Right column: Scoring & The Twist
  fillRoundRect(ctx, rightX, boxY, 352, 168, 12, 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0.12)', 1.2);
  ctx.fillStyle = COLORS.accentGold;
  ctx.font = `800 14px ${FONT_UI}`;
  ctx.fillText('SCORING & GOAL (120 s)', rightX + 16, boxY + 14);

  ctx.fillStyle = COLORS.textLight;
  ctx.font = `800 13px ${FONT_UI}`;
  ctx.fillText('Points = length² × 10 × chain  (Gold ×2)', rightX + 16, boxY + 40);

  const rows = [
    ['3 letters → 90 pts', '4 letters → 160 pts'],
    ['5 letters → 250 pts', '6 letters → 360 pts'],
  ];
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `700 12px ${FONT_UI}`;
  ctx.fillText(rows[0][0], rightX + 16, boxY + 66);
  ctx.fillText(rows[0][1], rightX + 184, boxY + 66);
  ctx.fillText(rows[1][0], rightX + 16, boxY + 86);
  ctx.fillText(rows[1][1], rightX + 184, boxY + 86);

  fillRoundRect(ctx, rightX + 14, boxY + 112, 324, 44, 8, 'rgba(110, 222, 138, 0.12)', 'rgba(110, 222, 138, 0.35)', 1.2);
  ctx.fillStyle = COLORS.accentGreen;
  ctx.font = `800 13px ${FONT_UI}`;
  ctx.fillText('WIN TARGET: 400 pts   ·   3 LIVES', rightX + 26, boxY + 120);
  ctx.fillStyle = COLORS.textLight;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('Grades:  S ≥ 700   A ≥ 550   B ≥ 400   C < 400', rightX + 26, boxY + 138);

  // The Twist box
  const twistY = boxY + 180;
  fillRoundRect(ctx, rightX, twistY, 352, 114, 12, 'rgba(246, 189, 96, 0.08)', 'rgba(246, 189, 96, 0.32)', 1.2);
  ctx.fillStyle = COLORS.accentAmber;
  ctx.font = `800 13px ${FONT_UI}`;
  ctx.fillText('THE TWIST — KEEP YOUR TRAY!', rightX + 16, twistY + 12);
  ctx.fillStyle = COLORS.textLight;
  ctx.font = `600 12px ${FONT_UI}`;
  ctx.fillText('Wrong submit resets your chain to ×1, but your', rightX + 16, twistY + 34);
  ctx.fillText('letters STAY so you can fix them with Backspace!', rightX + 16, twistY + 52);

  // Visual tile showcase inside Twist card
  drawTile(ctx, rightX + 40, twistY + 88, 28, 'letter', 'A');
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('Letter', rightX + 60, twistY + 82);

  drawTile(ctx, rightX + 142, twistY + 88, 28, 'gold', 'S');
  ctx.fillStyle = COLORS.accentGold;
  ctx.fillText('Gold 2×', rightX + 162, twistY + 82);

  drawTile(ctx, rightX + 250, twistY + 88, 28, 'slag', '✕');
  ctx.fillStyle = COLORS.accentCoral;
  ctx.fillText('Slag -1♥', rightX + 270, twistY + 82);

  // Controls strip
  const ctrlY = boxY + 308;
  fillRoundRect(ctx, leftX, ctrlY, 772, 46, 10, 'rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.14)', 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accentGold;
  ctx.font = `800 11px ${FONT_UI}`;
  ctx.fillText('CONTROLS', CANVAS_W / 2, ctrlY + 7);
  ctx.fillStyle = COLORS.textLight;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText(
    '←/→ or A/D or mouse = move tray  ·  Enter/Space = bank word  ·  Backspace = drop last letter  ·  C = clear tray  ·  P = pause  ·  R = play again',
    CANVAS_W / 2,
    ctrlY + 25
  );

  // Start CTA button
  const hovered = uiState && uiState.hoveredButton;
  drawButton(ctx, BUTTONS.start[0], {
    fill: COLORS.accentGreen,
    stroke: '#e3ffe8',
    textColor: '#0e2416',
    hovered: hovered === 'start',
    fontSize: 20,
  });

  if (state.bestScore > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.accentAmber;
    ctx.font = `700 12px ${FONT_UI}`;
    ctx.fillText(`BEST: ${state.bestScore}`, cx + cw - 28, cy + ch - 26);
  }
}

function drawPausedOverlay(ctx, state, uiState) {
  drawPlayScene(ctx, state, uiState);

  ctx.fillStyle = 'rgba(10, 12, 24, 0.70)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  fillRoundRect(ctx, 290, 180, 380, 286, 16, 'rgba(18, 22, 44, 0.96)', 'rgba(255, 222, 173, 0.36)', 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.accentGold;
  ctx.font = `900 34px ${FONT_UI}`;
  ctx.fillText('PAUSED', CANVAS_W / 2, 206);

  ctx.fillStyle = COLORS.textLight;
  ctx.font = `700 15px ${FONT_UI}`;
  ctx.fillText(
    `Score: ${state.score}   ·   Chain: ×${state.chain}   ·   Time: ${formatTime(state.timeLeft)}`,
    CANVAS_W / 2,
    262
  );

  const hovered = uiState && uiState.hoveredButton;
  drawButton(ctx, BUTTONS.paused[0], {
    fill: COLORS.accentGreen,
    stroke: '#ddffe3',
    textColor: '#102418',
    hovered: hovered === 'resume',
    fontSize: 17,
  });
  drawButton(ctx, BUTTONS.paused[1], {
    fill: 'rgba(255, 255, 255, 0.12)',
    stroke: 'rgba(255, 255, 255, 0.28)',
    textColor: COLORS.textLight,
    hovered: hovered === 'restart',
    fontSize: 15,
  });
}

function drawGameOverScreen(ctx, state, uiState) {
  ctx.fillStyle = '#0d0f1d';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawDuskBackdrop(ctx, state, 16, 16, CANVAS_W - 32, CANVAS_H - 32);

  const cx = 76;
  const cy = 32;
  const cw = CANVAS_W - 152;
  const ch = CANVAS_H - 64;
  fillRoundRect(ctx, cx, cy, cw, ch, 18, 'rgba(14, 16, 32, 0.92)', 'rgba(255, 222, 173, 0.34)', 2);

  const won = state.score >= TARGET_SCORE;
  const headline = won ? 'Target smashed!' : 'So close —';
  const reasonLine = state.endReason === 'lives'
    ? 'Out of lives — too much slag!'
    : 'Time expired — round complete!';

  // Headline
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = won ? COLORS.accentGreen : COLORS.accentAmber;
  ctx.font = `900 36px ${FONT_UI}`;
  ctx.fillText(headline, cx + 32, cy + 26);

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `700 15px ${FONT_UI}`;
  ctx.fillText(reasonLine, cx + 34, cy + 72);

  // Big Grade badge on top-right
  const gx = cx + cw - 150;
  const gy = cy + 22;
  fillRoundRect(ctx, gx, gy, 118, 86, 14, 'rgba(255, 255, 255, 0.06)', state.grade.color, 2.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `700 11px ${FONT_UI}`;
  ctx.fillText('GRADE', gx + 59, gy + 10);
  ctx.fillStyle = state.grade.color;
  ctx.font = `900 44px ${FONT_UI}`;
  ctx.fillText(state.grade.grade, gx + 59, gy + 24);
  ctx.fillStyle = COLORS.textLight;
  ctx.font = `700 10px ${FONT_UI}`;
  ctx.fillText(state.grade.label, gx + 59, gy + 70);

  // Stats strip (5 cards)
  const stats = [
    { label: 'FINAL SCORE', value: String(state.score), color: won ? COLORS.accentGreen : COLORS.textLight },
    { label: 'BEST SCORE', value: String(state.bestScore), color: COLORS.accentGold },
    { label: 'BEST CHAIN', value: `×${Math.max(1, state.bestChain)}`, color: COLORS.accentAmber },
    { label: 'LONGEST WORD', value: state.longestWord || '—', color: COLORS.textLight },
    { label: 'WORDS BANKED', value: String(state.wordsFound.length), color: COLORS.accentGreen },
  ];

  const cardW = 140;
  const cardGap = 11;
  const statsX = cx + 32;
  const statsY = cy + 124;
  for (let i = 0; i < stats.length; i += 1) {
    const sx = statsX + i * (cardW + cardGap);
    fillRoundRect(ctx, sx, statsY, cardW, 74, 10, 'rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.14)', 1.2);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `700 11px ${FONT_UI}`;
    ctx.fillText(stats[i].label, sx + cardW / 2, statsY + 14);
    ctx.fillStyle = stats[i].color;
    ctx.font = `900 ${stats[i].value.length > 6 ? 18 : 24}px ${FONT_UI}`;
    ctx.fillText(stats[i].value, sx + cardW / 2, statsY + 34);
  }

  // Words found showcase box
  const listY = cy + 216;
  const listW = cw - 64;
  const listH = 278;
  fillRoundRect(ctx, cx + 32, listY, listW, listH, 12, 'rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0.12)', 1.2);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.accentGold;
  ctx.font = `800 13px ${FONT_UI}`;
  ctx.fillText(
    `WORDS FOUND THIS ROUND (${state.wordsFound.length})   ·   TARGET: ${TARGET_SCORE}`,
    cx + 48,
    listY + 14
  );

  if (state.wordsFound.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `700 16px ${FONT_UI}`;
    ctx.fillText('No words banked this round — dodge the slag and catch 3+ letters!', CANVAS_W / 2, listY + 126);
  } else {
    const cols = 3;
    const maxVisible = 18;
    const shown = state.wordsFound.slice(0, maxVisible);
    const cellW = (listW - 48) / cols;
    for (let i = 0; i < shown.length; i += 1) {
      const entry = shown[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const ex = cx + 48 + col * cellW;
      const ey = listY + 44 + row * 36;
      fillRoundRect(ctx, ex, ey, cellW - 12, 29, 7, 'rgba(255, 255, 255, 0.06)');
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = entry.gold ? COLORS.accentGold : COLORS.textLight;
      ctx.font = `800 14px ${FONT_UI}`;
      ctx.fillText(`${entry.word}${entry.gold ? ' ★' : ''}`, ex + 10, ey + 15);

      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.accentGreen;
      ctx.font = `800 13px ${FONT_UI}`;
      const mult = entry.chain > 1 ? `×${entry.chain} ` : '';
      ctx.fillText(`${mult}+${entry.points}`, ex + cellW - 22, ey + 15);
    }
    if (state.wordsFound.length > maxVisible) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = `700 12px ${FONT_UI}`;
      ctx.fillText(`+ ${state.wordsFound.length - maxVisible} more words banked`, CANVAS_W / 2, listY + listH - 24);
    }
  }

  // Play Again button
  const hovered = uiState && uiState.hoveredButton;
  drawButton(ctx, BUTTONS.over[0], {
    fill: COLORS.accentGreen,
    stroke: '#e3ffe8',
    textColor: '#0e2416',
    hovered: hovered === 'playAgain',
    fontSize: 19,
  });
}

export function draw(ctx, state, screen = state.screen, uiState = null) {
  ctx.save();
  if (screen === 'start') {
    drawStartScreen(ctx, state, uiState);
  } else if (screen === 'paused') {
    drawPausedOverlay(ctx, state, uiState);
  } else if (screen === 'over') {
    drawGameOverScreen(ctx, state, uiState);
  } else {
    drawPlayScene(ctx, state, uiState);
  }
  ctx.restore();
}
