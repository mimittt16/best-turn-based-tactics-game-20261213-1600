// Mouse + keyboard input, translated into board tiles and game actions.
import { BOARD_X, BOARD_Y, TILE, COLS, ROWS, VIEW_W, VIEW_H } from './config.js';
import { BUTTONS } from './render.js';

export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}

export function tileAtPoint(point) {
  const x = Math.floor((point.x - BOARD_X) / TILE);
  const y = Math.floor((point.y - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function buttonAtPoint(point) {
  return BUTTONS.find((b) => point.x >= b.x && point.x <= b.x + b.w
    && point.y >= b.y && point.y <= b.y + b.h)?.id || null;
}

export function bindInput(canvas, game) {
  canvas.addEventListener('mousemove', (event) => {
    game.onHover(canvasPoint(canvas, event));
  });
  canvas.addEventListener('click', (event) => {
    game.onClick(canvasPoint(canvas, event));
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    game.onCancel();
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(key)) {
      event.preventDefault();
    }
    game.onKey(key);
  });
}
