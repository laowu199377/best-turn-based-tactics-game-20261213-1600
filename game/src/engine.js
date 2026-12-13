// Battle engine: game state, turn flow, selection overlays, attacks, skills and endings.
// Rendering and input read this state; only the functions here mutate the rules.
import { attackRing, blastTiles, canHitFrom, key, manhattan, reachableTiles, terrainAt, unitAt } from './board.js';
import { forecastStrike, rollStrike } from './combat.js';
import { CLASSES, DIFFICULTIES, MAPS, SKILLS } from './data.js';
import { makeRng } from './random.js';

let nextId = 1;

export function createGame() {
  return {
    screen: 'title', mapIdx: 0, difficulty: 'normal', grid: [], turn: 1, phase: 'player',
    units: [], selectedId: null, activeEnemyId: null, mode: 'idle', skillArmed: false, origin: null,
    hover: null, cursor: { x: 2, y: 4 }, log: [], banner: null, fx: [], shake: 0,
    moveTiles: new Map(), attackTiles: [], skillTiles: [], busy: false, result: null,
    stats: { kills: 0, heroesLost: 0, damage: 0, healing: 0 },
    campaign: { turns: 0, heroesLost: 0, kills: 0, mapsCleared: 0 },
    rng: makeRng(1), time: 0,
  };
}

function spawnUnit(side, cls, name, x, y, guardUntil, diff) {
  const base = CLASSES[cls];
  const hp = base.hp + (side === 'enemy' ? diff.enemyHp : 0);
  return {
    id: nextId++, side, cls, name, x, y, drawX: x, drawY: y,
    hp, maxHp: hp, move: base.move, atk: base.atk + (side === 'enemy' ? diff.enemyAtk : 0),
    def: base.def, range: base.range, crit: base.crit, skill: base.skill || null,
    acted: false, stance: false, cooldown: 0, guardUntil: guardUntil || 0,
    flash: 0, lungeT: 0, lungeDx: 0, lungeDy: 0, fade: 1,
  };
}

export function startBattle(state, mapIdx, difficulty, seed) {
  const map = MAPS[mapIdx];
  const diff = DIFFICULTIES[difficulty];
  state.mapIdx = mapIdx;
  state.difficulty = difficulty;
  state.grid = map.rows.map((r) => r.split(''));
  state.turn = 1;
  state.phase = 'player';
  state.screen = 'battle';
  state.result = null;
  state.selectedId = null;
  state.mode = 'idle';
  state.skillArmed = false;
  state.origin = null;
  state.fx = [];
  state.log = [];
  state.stats = { kills: 0, heroesLost: 0, damage: 0, healing: 0 };
  state.rng = makeRng(seed ?? (Date.now() % 2147483647));
  state.units = [
    ...map.heroes.map(([cls, name, x, y]) => spawnUnit('hero', cls, name, x, y, 0, diff)),
    ...map.enemies.map(([cls, name, x, y, guard]) => spawnUnit('enemy', cls, name, x, y, guard, diff)),
  ];
  const first = state.units[0];
  state.cursor = { x: first.x, y: first.y };
  log(state, `<b>${map.name}</b> — ${map.heroes.length} heroes against ${map.enemies.length} Cinderborn. Your move.`, 'good');
  showBanner(state, 'PLAYER PHASE', `${map.name} · Turn 1`, '#7fe3d4');
  return state;
}

export const heroesAlive = (s) => s.units.filter((u) => u.side === 'hero' && u.hp > 0);
export const enemiesAlive = (s) => s.units.filter((u) => u.side === 'enemy' && u.hp > 0);
export const selected = (s) => s.units.find((u) => u.id === s.selectedId) || null;
export const currentMap = (s) => MAPS[s.mapIdx];

export function log(state, text, cls = '') {
  state.log.push({ text, cls });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function showBanner(state, text, sub, color) {
  state.banner = { text, sub, color, until: state.time + 1.6 };
}

export function addFloater(state, x, y, text, color, big = false) {
  state.fx.push({ kind: 'floater', x, y, text, color, t: 0, life: big ? 1.5 : 1.15, big });
}
export function addBurst(state, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + state.rng() * 0.5;
    const sp = 0.9 + state.rng() * 1.8;
    state.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8, color, t: 0, life: 0.55 + state.rng() * 0.3 });
  }
}

/** Recompute the blue move tiles / red attack tiles / violet skill tiles for the selection. */
export function refreshOverlays(state) {
  const unit = selected(state);
  state.moveTiles = new Map();
  state.attackTiles = [];
  state.skillTiles = [];
  if (!unit || state.phase !== 'player') return;
  if (state.mode === 'move') {
    state.moveTiles = reachableTiles(state.grid, state.units, unit);
    // Attack reach preview: every tile strikeable from any reachable tile, minus move tiles.
    const seen = new Set();
    for (const tile of state.moveTiles.values()) {
      for (const t of attackRing(state.grid, tile.x, tile.y, unit.range[0], unit.range[1])) {
        const k = key(t.x, t.y);
        if (!seen.has(k) && !state.moveTiles.has(k)) { seen.add(k); state.attackTiles.push(t); }
      }
    }
  } else if (state.mode === 'action' || state.mode === 'skill') {
    const skill = unit.skill ? SKILLS[unit.skill] : null;
    if (state.mode === 'skill' && skill && skill.range) {
      state.skillTiles = attackRing(state.grid, unit.x, unit.y, skill.range[0], skill.range[1]);
    } else {
      state.attackTiles = attackRing(state.grid, unit.x, unit.y, unit.range[0], unit.range[1]);
    }
  }
}

export function selectUnit(state, unit) {
  state.selectedId = unit.id;
  state.mode = 'move';
  state.skillArmed = false;
  state.origin = { x: unit.x, y: unit.y };
  state.cursor = { x: unit.x, y: unit.y };
  refreshOverlays(state);
}

/** Esc: back out one step — undo an uncommitted move, disarm a skill, or deselect. */
export function cancelSelection(state) {
  const unit = selected(state);
  if (!unit) return false;
  if (state.mode === 'skill') {
    state.mode = 'action'; state.skillArmed = false; refreshOverlays(state); return true;
  }
  if (state.mode === 'action' && state.origin && (unit.x !== state.origin.x || unit.y !== state.origin.y)) {
    unit.x = state.origin.x; unit.y = state.origin.y;
    unit.drawX = unit.x; unit.drawY = unit.y;
    state.mode = 'move'; refreshOverlays(state);
    log(state, `<b>${unit.name}</b> steps back — move undone.`);
    return true;
  }
  state.selectedId = null; state.mode = 'idle'; state.skillArmed = false; state.origin = null;
  refreshOverlays(state);
  return true;
}

/** Commit a move along a reachable path; returns the path for animation, or null. */
export function moveSelectedTo(state, x, y) {
  const unit = selected(state);
  if (!unit || state.mode !== 'move') return null;
  const tile = state.moveTiles.get(key(x, y));
  if (!tile) return null;
  unit.x = x; unit.y = y;
  state.mode = 'action';
  refreshOverlays(state);
  return tile.path;
}

/** Enemies the selected unit can strike right now (action mode), honouring Bulwark taunt. */
export function strikeableEnemies(state, unit) {
  const bulwark = state.units.find((u) => u.side === 'hero' && u.hp > 0 && u.stance);
  return enemiesAlive(state).filter((e) => {
    if (!canHitFrom(state.grid, unit, unit.x, unit.y, e)) return false;
    if (unit.side === 'enemy' && bulwark && e !== bulwark) return false;
    return true;
  });
}

function applyDamage(state, attacker, defender, dmg) {
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 0.35;
  if (attacker && attacker.side === 'hero') state.stats.damage += dmg;
  if (defender.hp === 0) {
    defender.fade = 0.999;
    addBurst(state, defender.x, defender.y, defender.side === 'hero' ? '#7fe3d4' : '#ff9a5a', 20);
    addFloater(state, defender.x, defender.y - 0.4, 'FALLEN', defender.side === 'hero' ? '#ff8a7a' : '#ffd76a', true);
    if (defender.side === 'enemy') { state.stats.kills++; state.campaign.kills++; }
    else { state.stats.heroesLost++; state.campaign.heroesLost++; }
    log(state, `<b>${defender.name}</b> falls!`, defender.side === 'hero' ? 'bad' : 'good');
  }
}

/** One strike, no counter. Returns {hit, crit, dmg, killed, forecast}. */
export function performStrike(state, attacker, defender, opts = {}) {
  const fc = forecastStrike(state.grid, attacker, defender, attacker.x, attacker.y, opts);
  const roll = rollStrike(state.rng, state.grid, attacker, defender, fc);
  attacker.lungeT = 0.28;
  const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
  attacker.lungeDx = dx * 0.32; attacker.lungeDy = dy * 0.32;
  if (!roll.hit) {
    addFloater(state, defender.x, defender.y - 0.3, 'MISS', '#cfd8dc');
    log(state, `<b>${attacker.name}</b> misses <b>${defender.name}</b> — ${roll.reason}.`, attacker.side === 'hero' ? 'bad' : '');
    return { ...roll, killed: false, forecast: fc };
  }
  addFloater(state, defender.x, defender.y - 0.3, (roll.crit ? 'CRIT ' : '') + '−' + roll.dmg,
    roll.crit ? '#ffd76a' : defender.side === 'hero' ? '#ff8a7a' : '#ffffff', roll.crit);
  addBurst(state, defender.x, defender.y, roll.crit ? '#ffd76a' : '#ffb59a', roll.crit ? 18 : 10);
  if (roll.crit) state.shake = Math.max(state.shake, 0.35);
  log(state, `<b>${attacker.name}</b> ${roll.crit ? 'crits' : 'hits'} <b>${defender.name}</b> for <b>${roll.dmg}</b>.`,
    defender.side === 'hero' ? 'bad' : '');
  applyDamage(state, attacker, defender, roll.dmg);
  return { ...roll, killed: defender.hp === 0, forecast: fc };
}

/** Attack plus the defender's counterattack when they survive and can reach back. */
export function performAttack(state, attacker, defender, opts = {}) {
  const first = performStrike(state, attacker, defender, opts);
  let counter = null;
  if (defender.hp > 0 && !opts.noCounter && canHitFrom(state.grid, defender, defender.x, defender.y, attacker)) {
    counter = performStrike(state, defender, attacker, { scale: 0.7 });
    if (counter.hit) log(state, `<b>${defender.name}</b> counterattacks!`, attacker.side === 'hero' ? 'bad' : '');
  }
  return { first, counter };
}

/** Forecast pair for the HUD: your strike and the counter you would eat. */
export function forecastPair(state, attacker, defender, opts = {}) {
  const strike = forecastStrike(state.grid, attacker, defender, attacker.x, attacker.y, opts);
  let counter = null;
  if (!opts.noCounter && defender.hp > strike.dmg &&
      canHitFrom(state.grid, defender, defender.x, defender.y, attacker)) {
    counter = forecastStrike(state.grid, defender, attacker, defender.x, defender.y, { scale: 0.7 });
  }
  return { strike, counter };
}

/**
 * Resolve the selected hero's skill. target is a unit (enemy/ally skills) or {x,y} (nova).
 * Returns a summary for sound selection, or null when the target is invalid.
 */
export function performSkill(state, unit, target) {
  const skill = SKILLS[unit.skill];
  if (!skill || unit.cooldown > 0) return null;
  let summary = { skill: unit.skill, hits: [] };
  if (skill.kind === 'self') {
    unit.stance = true;
    addFloater(state, unit.x, unit.y - 0.4, 'BULWARK!', '#8fe3d4', true);
    addBurst(state, unit.x, unit.y, '#8fe3d4', 12);
    log(state, `<b>${unit.name}</b> plants her shield — Bulwark stance, +4 DEF, foes must face her.`, 'good');
  } else if (skill.kind === 'ally') {
    if (!target || target.side !== 'hero' || target.hp <= 0) return null;
    if (manhattan(unit.x, unit.y, target.x, target.y) > skill.range[1]) return null;
    const healed = Math.min(skill.amount, target.maxHp - target.hp);
    target.hp += healed;
    state.stats.healing += healed;
    addFloater(state, target.x, target.y - 0.4, '+' + healed, '#a8e063', true);
    addBurst(state, target.x, target.y, '#a8e063', 12);
    log(state, `<b>${unit.name}</b> mends <b>${target.name}</b> for <b>${healed}</b> HP.`, 'good');
    summary.healed = healed;
  } else if (skill.kind === 'tile') {
    const tiles = blastTiles(target.x, target.y);
    state.fx.push({ kind: 'blast', tiles, t: 0, life: 0.6 });
    state.shake = Math.max(state.shake, 0.45);
    log(state, `<b>${unit.name}</b> unleashes <b>Ember Nova</b>!`, 'good');
    for (const t of tiles) {
      const victim = unitAt(state.units, t.x, t.y);
      if (victim && victim.side === 'enemy') summary.hits.push(performStrike(state, unit, victim));
    }
    if (!summary.hits.length) log(state, 'The nova scorches empty ground.');
  } else if (skill.kind === 'enemy') {
    if (!target || target.side !== 'enemy' || target.hp <= 0) return null;
    if (!canHitFrom(state.grid, unit, unit.x, unit.y, target, skill.range)) return null;
    if (unit.skill === 'pierce') {
      log(state, `<b>${unit.name}</b> looses a <b>Piercing Shot</b> — cover means nothing.`, 'good');
      summary.hits.push(performAttack(state, unit, target, { ignoreTerrain: true, noCounter: true }).first);
    } else if (unit.skill === 'shove') {
      const res = performStrike(state, unit, target, { flatDamage: 3 });
      summary.hits.push(res);
      if (target.hp > 0) {
        const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
        const nx = target.x + dx, ny = target.y + dy;
        const ground = nx >= 0 && ny >= 0 && nx < 12 && ny < 9 ? terrainAt(state.grid, nx, ny) : null;
        if (ground && isFinite(ground.cost) && !unitAt(state.units, nx, ny)) {
          target.x = nx; target.y = ny;
          addFloater(state, nx, ny - 0.4, 'SHOVED!', '#ffd76a');
          log(state, `<b>${target.name}</b> is shoved back a tile.`, 'good');
          summary.shoved = target;
        } else {
          log(state, `<b>${target.name}</b> has nowhere to fall back to.`);
        }
      }
    }
  }
  unit.cooldown = skill.cooldown;
  return summary;
}

/** Mark a hero done, clear selection, and test for seize / battle end. */
export function finishUnit(state, unit) {
  unit.acted = true;
  if (state.selectedId === unit.id) {
    state.selectedId = null; state.mode = 'idle'; state.skillArmed = false; state.origin = null;
  }
  refreshOverlays(state);
  const map = currentMap(state);
  if (map.seize && unit.side === 'hero' && unit.x === map.seize[0] && unit.y === map.seize[1]) {
    state.result = 'seized';
    state.phase = 'done';
    log(state, `<b>${unit.name}</b> raises the Emberbanner over the keep!`, 'good');
  }
  checkBattleEnd(state);
}

export function checkBattleEnd(state) {
  if (state.phase === 'done') return state.result;
  if (enemiesAlive(state).length === 0) {
    state.result = 'victory'; state.phase = 'done';
  } else if (heroesAlive(state).length === 0) {
    state.result = 'defeat'; state.phase = 'done';
  }
  return state.result;
}

/** Begin the player phase: refresh heroes, tick cooldowns, keep-tile healing. */
export function startPlayerTurn(state) {
  state.phase = 'player';
  state.campaign.turns++;
  for (const u of heroesAlive(state)) {
    u.acted = false;
    u.stance = false;
    if (u.cooldown > 0) u.cooldown--;
    const ground = terrainAt(state.grid, u.x, u.y);
    if (ground.heal && u.hp < u.maxHp) {
      const healed = Math.min(ground.heal, u.maxHp - u.hp);
      u.hp += healed;
      addFloater(state, u.x, u.y - 0.4, '+' + healed, '#a8e063');
      log(state, `The keep mends <b>${u.name}</b> for ${healed} HP.`, 'good');
    }
  }
  showBanner(state, 'PLAYER PHASE', `Turn ${state.turn} · ${currentMap(state).name}`, '#7fe3d4');
}

/** Campaign rating from total turns, survivors and the chosen difficulty. */
export function campaignRating(state) {
  const survivors = heroesAlive(state).length;
  const turns = state.campaign.turns;
  let score = 100 - Math.max(0, turns - 18) * 2 - state.campaign.heroesLost * 14 + survivors * 2;
  if (state.difficulty === 'hard') score += 8;
  if (state.difficulty === 'story') score -= 8;
  if (score >= 92) return 'S';
  if (score >= 78) return 'A';
  if (score >= 62) return 'B';
  if (score >= 45) return 'C';
  return 'D';
}
