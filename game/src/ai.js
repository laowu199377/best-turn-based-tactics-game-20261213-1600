// Enemy AI: each Cinderborn weighs every tile it can reach against every hero it could
// strike from there. Kills and wounded prey score highest, good ground is a tiebreak,
// and standing in three heroes' reach is a cost. Guards hold their post until roused.
import { canHitFrom, manhattan, reachableTiles, terrainAt } from './board.js';
import { expectedDamage, forecastStrike } from './combat.js';

/** Rough incoming damage if `unit` ended its turn on (x, y) — the exposure penalty. */
function exposureAt(grid, units, unit, x, y) {
  let threat = 0;
  for (const hero of units) {
    if (hero.side !== 'hero' || hero.hp <= 0) continue;
    const reach = hero.move + hero.range[1];
    if (manhattan(x, y, hero.x, hero.y) <= reach) {
      threat += Math.max(0, hero.atk - unit.def) * 0.45;
    }
  }
  return threat;
}

/**
 * Plan one enemy's whole action.
 * Returns { dest:{x,y}, path:[...], target:unit|null, hold:boolean }.
 */
export function planEnemyAction(state, unit) {
  const { grid, units, turn } = state;
  const heroes = units.filter((u) => u.side === 'hero' && u.hp > 0);
  if (!heroes.length) return { dest: { x: unit.x, y: unit.y }, path: [], target: null, hold: true };

  // Guards (the captain on her keep) stay put until a hero nears or her patience ends.
  if (unit.guardUntil && turn < unit.guardUntil) {
    const nearest = Math.min(...heroes.map((h) => manhattan(unit.x, unit.y, h.x, h.y)));
    if (nearest > 4) {
      const inRange = heroes.filter((h) => canHitFrom(grid, unit, unit.x, unit.y, h));
      const target = inRange.sort((a, b) => a.hp - b.hp)[0] || null;
      return { dest: { x: unit.x, y: unit.y }, path: [], target, hold: !target };
    }
  }

  // Bulwark: while Maren stands guard, adjacent foes must swing at her, not past her.
  const bulwark = units.find((u) => u.side === 'hero' && u.hp > 0 && u.stance);

  const reach = reachableTiles(grid, units, unit);
  let best = null;
  for (const tile of reach.values()) {
    const ground = terrainAt(grid, tile.x, tile.y);
    const groundBonus = ground.def * 0.9 + ground.avoid * 0.04 + (ground.heal ? 1.2 : 0);
    const exposure = exposureAt(grid, units, unit, tile.x, tile.y);
    for (const hero of heroes) {
      if (!canHitFrom(grid, unit, tile.x, tile.y, hero)) continue;
      if (bulwark && hero !== bulwark && manhattan(tile.x, tile.y, bulwark.x, bulwark.y) === 1) continue;
      const fc = forecastStrike(grid, unit, hero, tile.x, tile.y);
      let score = expectedDamage(fc) * 2.2 + groundBonus - exposure * 0.55;
      if (fc.dmg >= hero.hp) score += 26;                    // finish them
      score += (1 - hero.hp / hero.maxHp) * 7;               // focus the wounded
      // Wounded ranged raiders keep their distance instead of trading blows.
      if (unit.range[1] >= 2 && unit.hp <= unit.maxHp * 0.35) {
        const closest = Math.min(...heroes.map((h) => manhattan(tile.x, tile.y, h.x, h.y)));
        score += closest * 1.6;
      }
      if (hero.cls === 'cleric' || hero.cls === 'mage') score += 3.5; // silence support
      score -= tile.cost * 0.15;
      if (!best || score > best.score) best = { score, dest: tile, path: tile.path, target: hero };
    }
  }
  if (best) return { dest: { x: best.dest.x, y: best.dest.y }, path: best.path, target: best.target, hold: false };

  // Nobody in reach: advance on the nearest hero, preferring cover on the way.
  let bestMove = null;
  for (const tile of reach.values()) {
    const nearest = Math.min(...heroes.map((h) => manhattan(tile.x, tile.y, h.x, h.y)));
    const ground = terrainAt(grid, tile.x, tile.y);
    const score = -nearest * 3 + ground.def * 0.8 + ground.avoid * 0.03
      - exposureAt(grid, units, unit, tile.x, tile.y) * 0.35 - tile.cost * 0.1;
    if (!bestMove || score > bestMove.score) bestMove = { score, tile };
  }
  const dest = bestMove ? bestMove.tile : { x: unit.x, y: unit.y, path: [] };
  return { dest: { x: dest.x, y: dest.y }, path: dest.path || [], target: null, hold: false };
}
