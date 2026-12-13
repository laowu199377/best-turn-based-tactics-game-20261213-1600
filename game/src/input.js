// Input: mouse hover/click translated to board tiles, and a full keyboard scheme
// (cursor + Enter plays the whole game without touching the mouse).
import { COLS, ROWS, TILE } from './data.js';

export function attachInput(canvas, state, callbacks) {
  function tileFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / rect.width * COLS);
    const y = Math.floor((event.clientY - rect.top) / rect.height * ROWS);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { x, y };
  }

  canvas.addEventListener('mousemove', (event) => {
    const tile = tileFromEvent(event);
    if (tile) { state.hover = tile; state.cursor = tile; callbacks.onHover(tile); }
  });
  canvas.addEventListener('mouseleave', () => { state.hover = null; callbacks.onHover(null); });
  canvas.addEventListener('click', (event) => {
    const tile = tileFromEvent(event);
    if (tile) callbacks.onTile(tile.x, tile.y);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    callbacks.onAction('cancel');
  });

  window.addEventListener('keydown', (event) => {
    const k = event.key;
    const move = (dx, dy) => {
      event.preventDefault();
      state.cursor = {
        x: Math.max(0, Math.min(COLS - 1, state.cursor.x + dx)),
        y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + dy)),
      };
      state.hover = { ...state.cursor };
      callbacks.onHover(state.hover);
      callbacks.onAction('cursor');
    };
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') move(-1, 0);
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') move(1, 0);
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') move(0, -1);
    else if (k === 'ArrowDown' || k === 's' || k === 'S') move(0, 1);
    else if (k === 'Enter') { event.preventDefault(); callbacks.onTile(state.cursor.x, state.cursor.y); }
    else if (k === 'Escape') callbacks.onAction('cancel');
    else if (k === ' ') { event.preventDefault(); callbacks.onAction('endTurn'); }
    else if (k === 'Tab' || k === 'q' || k === 'Q') { event.preventDefault(); callbacks.onAction('nextUnit'); }
    else if (k === '1') callbacks.onAction('attackMode');
    else if (k === '2') callbacks.onAction('skillMode');
    else if (k === '3') callbacks.onAction('wait');
    else if (k === 'h' || k === 'H') callbacks.onAction('help');
    else if (k === 'm' || k === 'M') callbacks.onAction('mute');
    else if (k === 'r' || k === 'R') callbacks.onAction('restart');
    else if (k === 'e' || k === 'E') callbacks.onAction('endTurn');
  });

  return { tileSize: TILE };
}
