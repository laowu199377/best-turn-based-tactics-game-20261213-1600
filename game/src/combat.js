// Combat maths: the forecast the player reads before committing, and the roll that
// resolves it. Terrain defence and cover are always named in the forecast note, so a
// miss never feels arbitrary — the log repeats the reason after the fact.
import { terrainAt } from './board.js';
import { chance, randInt } from './random.js';

/** Flat defence a unit enjoys right now: class DEF + terrain + Bulwark stance. */
export function defenceOf(grid, unit, ignoreTerrain = false) {
  const t = ignoreTerrain ? 0 : terrainAt(grid, unit.x, unit.y).def;
  return unit.def + t + (unit.stance ? 4 : 0);
}

/**
 * Forecast one strike from (fx, fy) at `defender`.
 * opts: { ignoreTerrain, flatDamage } for skills like Piercing Shot and Shove.
 */
export function forecastStrike(grid, attacker, defender, fx, fy, opts = {}) {
  const ground = terrainAt(grid, defender.x, defender.y);
  const dist = Math.abs(fx - defender.x) + Math.abs(fy - defender.y);
  let dmg;
  if (opts.flatDamage != null) {
    dmg = opts.flatDamage;
  } else {
    dmg = Math.max(1, attacker.atk - defenceOf(grid, defender, opts.ignoreTerrain));
  }
  if (opts.scale) dmg = Math.max(1, Math.floor(dmg * opts.scale)); // counterattacks land softer
  let hit = 92 - (opts.ignoreTerrain ? 0 : ground.avoid);
  if (dist > 2) hit -= (dist - 2) * 6;               // long shots drift
  if (attacker.cls === 'scout' && grid[fy][fx] === 'F') hit += 8; // ambush from the trees
  hit = Math.max(35, Math.min(100, hit));
  let crit = attacker.crit || 0;
  if (attacker.cls === 'scout' && grid[fy][fx] === 'F') crit += 15;
  const notes = [];
  if (!opts.ignoreTerrain && ground.def > 0) notes.push(`${ground.name}: +${ground.def} DEF`);
  if (!opts.ignoreTerrain && ground.avoid > 0) notes.push(`${ground.name} cover: −${ground.avoid} hit`);
  if (defender.stance) notes.push('Bulwark stance: +4 DEF');
  if (dist > 2) notes.push('Long shot: −' + (dist - 2) * 6 + ' hit');
  if (attacker.range[1] >= 2 && grid[fy][fx] === 'H') notes.push('Hilltop: +1 range');
  return { dmg, hit, crit, dist, notes, lethal: dmg >= defender.hp };
}

/** Roll a forecast: returns {hit, crit, dmg, reason} — reason explains a miss in plain words. */
export function rollStrike(rng, grid, attacker, defender, fc) {
  if (!chance(rng, fc.hit)) {
    const ground = terrainAt(grid, defender.x, defender.y);
    const reason = ground.avoid > 0 ? `${ground.name} cover` : fc.dist > 2 ? 'the long shot drifted' : 'a clean dodge';
    return { hit: false, crit: false, dmg: 0, reason };
  }
  const crit = chance(rng, fc.crit);
  let dmg = fc.dmg + randInt(rng, -1, 1);
  if (crit) dmg = Math.round(dmg * 1.5);
  return { hit: true, crit, dmg: Math.max(1, dmg), reason: '' };
}

/** Expected damage of a forecast — what the enemy AI shops with. */
export function expectedDamage(fc) {
  return (fc.hit / 100) * fc.dmg * (1 + fc.crit / 200);
}
