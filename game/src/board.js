// Board geometry: terrain lookup, Dijkstra movement ranges with terrain costs,
// path reconstruction for the move animation, and Manhattan attack rings.
import { COLS, ROWS, TERRAIN } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function terrainAt(grid, x, y) {
  return TERRAIN[grid[y][x]] || TERRAIN['.'];
}

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

/**
 * Every tile `unit` can reach this turn: Map key -> {x, y, cost, path:[{x,y}...]}.
 * Allies may be passed through but not stopped on; enemies block outright;
 * rivers and crags are never entered. The start tile is included at cost 0.
 */
export function reachableTiles(grid, units, unit) {
  const dist = new Map();
  const prev = new Map();
  const startK = key(unit.x, unit.y);
  dist.set(startK, 0);
  // Small board: a simple array-backed priority scan beats a heap in clarity.
  const open = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (open.length) {
    let bestI = 0;
    for (let i = 1; i < open.length; i++) if (open[i].cost < open[bestI].cost) bestI = i;
    const cur = open.splice(bestI, 1)[0];
    if (cur.cost > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(grid, nx, ny);
      if (!isFinite(t.cost)) continue;
      const blocker = unitAt(units, nx, ny);
      if (blocker && blocker.side !== unit.side) continue;
      const nc = cur.cost + t.cost;
      if (nc > unit.move) continue;
      const nk = key(nx, ny);
      if (nc < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nc);
        prev.set(nk, key(cur.x, cur.y));
        open.push({ x: nx, y: ny, cost: nc });
      }
    }
  }
  const out = new Map();
  for (const [k, cost] of dist) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(units, x, y);
    if (occupant && occupant !== unit) continue; // may pass an ally, may not share a tile
    const path = [];
    let ck = k;
    while (ck && ck !== startK) {
      const [px, py] = ck.split(',').map(Number);
      path.unshift({ x: px, y: py });
      ck = prev.get(ck);
    }
    out.set(k, { x, y, cost, path });
  }
  return out;
}

/** Tiles a weapon with range [minR, maxR] can hit from (x, y). Hills extend ranged reach by 1. */
export function attackRing(grid, x, y, minR, maxR) {
  const bonus = effectiveMaxRange(grid, x, y, maxR) - maxR;
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= minR && d <= maxR + bonus) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

/** Effective max range from a tile, including the hill bonus for ranged weapons. */
export function effectiveMaxRange(grid, x, y, maxR) {
  return maxR + (maxR >= 2 && grid[y][x] === 'H' ? 1 : 0);
}

export function canHitFrom(grid, unit, fx, fy, target, rangeOverride = null) {
  const [minR, maxR] = rangeOverride || unit.range;
  const d = manhattan(fx, fy, target.x, target.y);
  return d >= minR && d <= effectiveMaxRange(grid, fx, fy, maxR);
}

/** The plus-shaped blast of Ember Nova centred on (x, y), clipped to the board. */
export function blastTiles(x, y) {
  return [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .filter(([tx, ty]) => inBounds(tx, ty))
    .map(([tx, ty]) => ({ x: tx, y: ty }));
}
