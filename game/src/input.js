// LETTERFALL — keyboard + mouse input handler and on-canvas button hit-testing

import { CANVAS_H, CANVAS_W, PLAY } from './config.js';
import { getButtonsForScreen } from './render.js';

export function hitTestButton(screen, x, y) {
  const buttons = getButtonsForScreen(screen);
  for (let i = 0; i < buttons.length; i += 1) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return b;
    }
  }
  return null;
}

export function toCanvasPoint(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return { x: 0, y: 0 };
  }
  return {
    x: ((clientX - rect.left) / rect.width) * CANVAS_W,
    y: ((clientY - rect.top) / rect.height) * CANVAS_H,
  };
}

export function createInput(canvas, getScreen, actions) {
  const held = {
    left: false,
    right: false,
  };

  let pointerTargetX = null;
  let hoveredButton = null;

  function triggerButton(btnId) {
    if (!btnId || !actions) return;
    if (btnId === 'start') actions.onStart && actions.onStart();
    else if (btnId === 'submit') actions.onSubmit && actions.onSubmit();
    else if (btnId === 'drop') actions.onDrop && actions.onDrop();
    else if (btnId === 'clear') actions.onClear && actions.onClear();
    else if (btnId === 'pause' || btnId === 'resume') {
      actions.onTogglePause && actions.onTogglePause();
    } else if (btnId === 'restart' || btnId === 'playAgain') {
      actions.onRestart && actions.onRestart();
    }
  }

  function onKeyDown(e) {
    const key = e.key;
    const lower = key.length === 1 ? key.toLowerCase() : key;
    const screen = getScreen();

    if (
      key === 'ArrowLeft' ||
      key === 'ArrowRight' ||
      key === ' ' ||
      key === 'Backspace' ||
      key === 'Enter'
    ) {
      e.preventDefault();
    }

    if (key === 'ArrowLeft' || lower === 'a') {
      held.left = true;
      pointerTargetX = null;
      return;
    }
    if (key === 'ArrowRight' || lower === 'd') {
      held.right = true;
      pointerTargetX = null;
      return;
    }

    if (e.repeat) return;

    if (screen === 'start') {
      if (key === 'Enter' || key === ' ') {
        actions.onStart && actions.onStart();
      }
      return;
    }

    if (screen === 'play') {
      if (key === 'Enter' || key === ' ') {
        actions.onSubmit && actions.onSubmit();
      } else if (key === 'Backspace') {
        actions.onDrop && actions.onDrop();
      } else if (lower === 'c') {
        actions.onClear && actions.onClear();
      } else if (lower === 'p' || key === 'Escape') {
        actions.onTogglePause && actions.onTogglePause();
      }
      return;
    }

    if (screen === 'paused') {
      if (lower === 'p' || key === 'Escape' || key === 'Enter' || key === ' ') {
        actions.onTogglePause && actions.onTogglePause();
      } else if (lower === 'r') {
        actions.onRestart && actions.onRestart();
      }
      return;
    }

    if (screen === 'over') {
      if (lower === 'r' || key === 'Enter' || key === ' ') {
        actions.onRestart && actions.onRestart();
      }
    }
  }

  function onKeyUp(e) {
    const key = e.key;
    const lower = key.length === 1 ? key.toLowerCase() : key;
    if (key === 'ArrowLeft' || lower === 'a') held.left = false;
    if (key === 'ArrowRight' || lower === 'd') held.right = false;
  }

  function onBlur() {
    held.left = false;
    held.right = false;
  }

  function updateHover(pt) {
    const screen = getScreen();
    const hit = hitTestButton(screen, pt.x, pt.y);
    hoveredButton = hit ? hit.id : null;
    if (canvas && canvas.style) {
      canvas.style.cursor = hoveredButton ? 'pointer' : 'default';
    }
  }

  function onPointerMove(e) {
    const pt = toCanvasPoint(canvas, e.clientX, e.clientY);
    updateHover(pt);
    if (getScreen() === 'play') {
      if (pt.x >= PLAY.x && pt.x <= PLAY.x + PLAY.w && pt.y >= PLAY.y && pt.y <= PLAY.y + PLAY.h) {
        pointerTargetX = pt.x;
      }
    }
  }

  function onPointerDown(e) {
    const pt = toCanvasPoint(canvas, e.clientX, e.clientY);
    const screen = getScreen();
    const hit = hitTestButton(screen, pt.x, pt.y);
    if (hit) {
      e.preventDefault();
      triggerButton(hit.id);
      return;
    }
    if (screen === 'play' && pt.x >= PLAY.x && pt.x <= PLAY.x + PLAY.w) {
      pointerTargetX = pt.x;
    }
  }

  function onMouseLeave() {
    hoveredButton = null;
    if (canvas && canvas.style) {
      canvas.style.cursor = 'default';
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onPointerMove);
  canvas.addEventListener('mousedown', onPointerDown);
  canvas.addEventListener('mouseleave', onMouseLeave);

  return {
    getControls() {
      const moveDir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      return {
        moveDir,
        targetX: moveDir === 0 ? pointerTargetX : null,
      };
    },
    getUiState() {
      return { hoveredButton };
    },
    resetPointer() {
      pointerTargetX = null;
      hoveredButton = null;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousemove', onPointerMove);
      canvas.removeEventListener('mousedown', onPointerDown);
      canvas.removeEventListener('mouseleave', onMouseLeave);
    },
  };
}
