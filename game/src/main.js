// Emberbanner entry point: wires engine, renderer, HUD, input and sound together,
// runs the animation loop, sequences attacks and the enemy phase, and stages the
// ?shot= screenshot scenes. All rules live in engine.js; this file is choreography.
import { planEnemyAction } from './ai.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { canHitFrom, key, unitAt } from './board.js';
import { SKILLS } from './data.js';
import {
  cancelSelection, checkBattleEnd, createGame, enemiesAlive, finishUnit, forecastPair,
  heroesAlive, log, moveSelectedTo, performSkill, performStrike, refreshOverlays,
  selectUnit, selected, showBanner, startBattle, startPlayerTurn,
} from './engine.js';
import { hideOverlay, refreshHud, showEnding, showHelp, showTitle } from './hud.js';
import { attachInput } from './input.js';
import { drawBoard } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const state = createGame();
state.activeEnemyId = null;
let hudDirty = true;
let endingShown = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const markHud = () => { hudDirty = true; };

function startMap(mapIdx, seed) {
  if (mapIdx === 0) state.campaign = { turns: 0, heroesLost: 0, kills: 0, mapsCleared: 0 };
  startBattle(state, mapIdx, state.difficulty, seed);
  state.campaign.turns++;
  endingShown = false;
  hideOverlay();
  sfx.hornPlayer();
  markHud();
}

function toTitle() {
  state.screen = 'title';
  showTitle(state, {
    onDifficulty: (d) => { state.difficulty = d; },
    onStart: (mapIdx) => startMap(mapIdx),
    onTitle: toTitle,
  });
  markHud();
}

async function maybeShowEnding() {
  if (state.phase !== 'done' || endingShown) return false;
  endingShown = true;
  if (state.result === 'victory' || state.result === 'seized') {
    state.campaign.mapsCleared = Math.max(state.campaign.mapsCleared, state.mapIdx + 1);
    if (state.result === 'seized') sfx.seize(); else sfx.victory();
  } else {
    sfx.defeat();
  }
  await sleep(1100);
  showEnding(state, { onStart: (m) => startMap(m), onTitle: toTitle });
  markHud();
  return true;
}

/** Tween a unit's drawn position along a path of tiles, one step at a time. */
async function animatePath(unit, path) {
  for (const step of path) {
    const fromX = unit.drawX, fromY = unit.drawY;
    const steps = 7;
    for (let i = 1; i <= steps; i++) {
      unit.drawX = fromX + (step.x - fromX) * (i / steps);
      unit.drawY = fromY + (step.y - fromY) * (i / steps);
      await sleep(16);
    }
    unit.x = step.x; unit.y = step.y;
    unit.drawX = step.x; unit.drawY = step.y;
    sfx.step();
  }
}

function strikeSound(attacker, result) {
  if (!result.hit) { sfx.miss(); return; }
  if (result.crit) sfx.crit(); else sfx.hit();
  if (result.killed) setTimeout(() => sfx.death(), 160);
}

function windupSound(unit) {
  if (unit.cls === 'archer' || unit.cls === 'slinger') sfx.bow();
  else if (unit.cls === 'mage' || unit.cls === 'hexer' || unit.cls === 'cleric') sfx.magic();
  else sfx.swing();
}

/** Attack with a beat before the counterattack, so both blows read clearly. */
async function resolveAttack(attacker, defender, opts = {}) {
  windupSound(attacker);
  await sleep(190);
  const first = performStrike(state, attacker, defender, opts);
  strikeSound(attacker, first);
  markHud();
  await sleep(620);
  if (defender.hp > 0 && !opts.noCounter &&
      canHitFrom(state.grid, defender, defender.x, defender.y, attacker)) {
    log(state, `<b>${defender.name}</b> counterattacks!`, attacker.side === 'hero' ? 'bad' : '');
    windupSound(defender);
    await sleep(190);
    const counter = performStrike(state, defender, attacker, { scale: 0.7 });
    strikeSound(defender, counter);
    markHud();
    await sleep(620);
  }
  checkBattleEnd(state);
}

async function afterHeroAction(unit) {
  finishUnit(state, unit);
  markHud();
  if (await maybeShowEnding()) return;
  if (heroesAlive(state).every((h) => h.acted)) {
    log(state, 'Every hero has acted — the Cinderborn answer.');
    await sleep(450);
    await runEnemyPhase();
  }
}

async function heroAttack(unit, target) {
  state.busy = true; markHud();
  await resolveAttack(unit, target);
  state.busy = false;
  await afterHeroAction(unit);
}

async function heroSkill(unit, target) {
  state.busy = true; markHud();
  const skill = SKILLS[unit.skill];
  if (unit.skill === 'nova') sfx.magic();
  await sleep(unit.skill === 'nova' ? 260 : 120);
  const summary = performSkill(state, unit, target);
  if (!summary) { state.busy = false; markHud(); return; }
  if (unit.skill === 'nova') { sfx.nova(); if (summary.hits.some((h) => h.killed)) setTimeout(() => sfx.death(), 200); }
  else if (unit.skill === 'mend') sfx.heal();
  else if (unit.skill === 'bulwark') sfx.confirm();
  else if (unit.skill === 'pierce') { sfx.bow(); strikeSound(unit, summary.hits[0] || { hit: false }); }
  else if (unit.skill === 'shove') { sfx.hit(); if (summary.shoved) await animatePath(summary.shoved, [{ x: summary.shoved.x, y: summary.shoved.y }]); }
  markHud();
  await sleep(680);
  checkBattleEnd(state);
  state.busy = false;
  await afterHeroAction(unit);
}

function armSkill() {
  const unit = selected(state);
  if (!unit || !unit.skill || unit.cooldown > 0 || state.mode === 'move') return;
  const skill = SKILLS[unit.skill];
  if (skill.kind === 'self') { heroSkill(unit, null); return; }
  state.mode = state.mode === 'skill' ? 'action' : 'skill';
  state.skillArmed = state.mode === 'skill';
  if (state.mode === 'skill') {
    log(state, `<b>${skill.name}</b> — ${skill.kind === 'tile' ? 'choose the blast centre.' : skill.kind === 'ally' ? 'choose an ally to mend.' : 'choose a target.'}`);
    sfx.select();
  }
  refreshOverlays(state);
  markHud();
}

async function runEnemyPhase() {
  if (state.phase !== 'player' || state.busy) return;
  state.selectedId = null; state.mode = 'idle'; state.skillArmed = false;
  refreshOverlays(state);
  state.phase = 'enemy';
  state.busy = true;
  showBanner(state, 'ENEMY PHASE', `Turn ${state.turn} · the Cinderborn move`, '#ff9a7a');
  sfx.hornEnemy();
  markHud();
  await sleep(1050);
  for (const enemy of enemiesAlive(state)) {
    if (state.phase === 'done' || enemy.hp <= 0) break;
    state.activeEnemyId = enemy.id;
    markHud();
    const plan = planEnemyAction(state, enemy);
    if (plan.hold && !plan.target) {
      log(state, `<b>${enemy.name}</b> holds position, watching.`);
      markHud();
      await sleep(420);
      continue;
    }
    if (plan.path.length) {
      const destX = plan.dest.x, destY = plan.dest.y;
      enemy.x = destX; enemy.y = destY; // reserve the tile; drawing catches up
      await animatePath(enemy, plan.path);
      enemy.x = destX; enemy.y = destY; enemy.drawX = destX; enemy.drawY = destY;
    }
    await sleep(240);
    if (plan.target && plan.target.hp > 0) {
      await resolveAttack(enemy, plan.target);
    }
    markHud();
    await sleep(320);
    if (await maybeShowEnding()) { state.busy = false; state.activeEnemyId = null; return; }
  }
  state.activeEnemyId = null;
  state.busy = false;
  if (state.phase === 'done') { await maybeShowEnding(); return; }
  state.turn++;
  startPlayerTurn(state);
  sfx.hornPlayer();
  const first = heroesAlive(state)[0];
  if (first) state.cursor = { x: first.x, y: first.y };
  markHud();
}

function currentForecast() {
  const unit = selected(state);
  if (!unit || !state.hover || state.phase !== 'player' || state.busy) return null;
  const target = unitAt(state.units, state.hover.x, state.hover.y);
  if (!target || target.side !== 'enemy') return null;
  if (state.mode === 'skill' && unit.skill === 'pierce') {
    if (!canHitFrom(state.grid, unit, unit.x, unit.y, target, SKILLS.pierce.range)) return null;
    return { attacker: unit, defender: target, ...forecastPair(state, unit, target, { ignoreTerrain: true, noCounter: true }) };
  }
  if (state.mode !== 'action' && state.mode !== 'move') return null;
  if (!canHitFrom(state.grid, unit, unit.x, unit.y, target)) return null;
  return { attacker: unit, defender: target, ...forecastPair(state, unit, target) };
}

async function onTile(x, y) {
  if (state.screen !== 'battle' || state.phase !== 'player' || state.busy) return;
  const clicked = unitAt(state.units, x, y);
  const unit = selected(state);

  if (!unit) {
    if (clicked && clicked.side === 'hero' && !clicked.acted) { selectUnit(state, clicked); sfx.select(); }
    else if (clicked && clicked.side === 'hero') log(state, `<b>${clicked.name}</b> has already acted this turn.`);
    markHud();
    return;
  }

  if (state.mode === 'move') {
    if (clicked && clicked.side === 'hero' && clicked !== unit && !clicked.acted) {
      selectUnit(state, clicked); sfx.select(); markHud(); return;
    }
    if (clicked && clicked.side === 'enemy' && canHitFrom(state.grid, unit, unit.x, unit.y, clicked)) {
      state.mode = 'action'; refreshOverlays(state);
      await heroAttack(unit, clicked);
      return;
    }
    const tile = state.moveTiles.get(key(x, y));
    if (tile) {
      state.busy = true; markHud();
      const path = moveSelectedTo(state, x, y);
      // moveSelectedTo commits the destination; walk the drawing along the path.
      const destX = unit.x, destY = unit.y;
      unit.x = state.origin.x; unit.y = state.origin.y;
      await animatePath(unit, path || []);
      unit.x = destX; unit.y = destY; unit.drawX = destX; unit.drawY = destY;
      state.busy = false;
      sfx.confirm();
      refreshOverlays(state);
      markHud();
      return;
    }
    cancelSelection(state); sfx.cancel(); markHud();
    return;
  }

  if (state.mode === 'action') {
    if (clicked && clicked.side === 'enemy' && canHitFrom(state.grid, unit, unit.x, unit.y, clicked)) {
      await heroAttack(unit, clicked);
      return;
    }
    if (clicked && clicked.side === 'hero' && clicked !== unit && !clicked.acted &&
        state.origin && unit.x === state.origin.x && unit.y === state.origin.y) {
      selectUnit(state, clicked); sfx.select(); markHud(); return;
    }
    if (clicked && clicked.side === 'enemy') {
      log(state, `<b>${clicked.name}</b> is out of ${unit.name}'s reach from here.`);
      sfx.cancel();
    }
    markHud();
    return;
  }

  if (state.mode === 'skill') {
    const skill = SKILLS[unit.skill];
    if (skill.kind === 'tile') {
      if (state.skillTiles.some((t) => t.x === x && t.y === y)) { await heroSkill(unit, { x, y }); return; }
    } else if (skill.kind === 'ally') {
      if (clicked && clicked.side === 'hero') { await heroSkill(unit, clicked); return; }
    } else if (skill.kind === 'enemy') {
      if (clicked && clicked.side === 'enemy' &&
          canHitFrom(state.grid, unit, unit.x, unit.y, clicked, skill.range)) {
        await heroSkill(unit, clicked); return;
      }
    }
    state.mode = 'action'; state.skillArmed = false; refreshOverlays(state); sfx.cancel(); markHud();
  }
}

function onAction(action) {
  if (action === 'mute') {
    setMuted(!isMuted());
    document.getElementById('btn-mute').textContent = isMuted() ? '✕' : '♪';
    return;
  }
  if (action === 'help') {
    const wasTitle = state.screen === 'title';
    showHelp(() => { if (wasTitle) toTitle(); else hideOverlay(); });
    return;
  }
  if (state.screen !== 'battle' || state.busy) return;
  if (action === 'cancel') { if (cancelSelection(state)) sfx.cancel(); markHud(); }
  else if (action === 'endTurn') runEnemyPhase();
  else if (action === 'nextUnit') {
    const ready = heroesAlive(state).filter((h) => !h.acted);
    if (!ready.length || state.phase !== 'player') return;
    const unit = selected(state);
    const idx = unit ? ready.findIndex((h) => h.id === unit.id) : -1;
    const next = ready[(idx + 1) % ready.length];
    selectUnit(state, next); sfx.select(); markHud();
  }
  else if (action === 'attackMode') {
    const unit = selected(state);
    if (unit && state.mode === 'skill') { state.mode = 'action'; state.skillArmed = false; refreshOverlays(state); markHud(); }
  }
  else if (action === 'skillMode') armSkill();
  else if (action === 'wait') {
    const unit = selected(state);
    if (unit && state.mode !== 'move') { log(state, `<b>${unit.name}</b> waits.`); afterHeroAction(unit); }
  }
  else if (action === 'restart') { log(state, 'The map is retold from the first horn.'); startMap(state.mapIdx); }
  else if (action === 'cursor') { sfx.cursor(); markHud(); }
}

document.getElementById('btn-end').onclick = () => onAction('endTurn');
document.getElementById('btn-help').onclick = () => onAction('help');
document.getElementById('btn-mute').onclick = () => onAction('mute');
document.getElementById('btn-skill').onclick = () => armSkill();
document.getElementById('btn-wait').onclick = () => onAction('wait');
document.getElementById('btn-attack').onclick = () => {
  const unit = selected(state);
  if (!unit) return;
  if (state.mode === 'skill') { onAction('attackMode'); return; }
  log(state, `Choose a foe in the <b style="color:#ff9a7a">red tiles</b> for ${unit.name} to strike.`);
  markHud();
};

attachInput(canvas, state, {
  onTile,
  onHover: () => markHud(),
  onAction,
});

// Boot: a live battle behind the title sheet, or a staged screenshot scene.
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
startBattle(state, 0, state.difficulty, seed);
state.banner = null;
if (params.get('shot')) {
  const overlayStaged = stageShot(params.get('shot'), state, { startMap, markHud });
  if (!overlayStaged) hideOverlay();
} else {
  toTitle();
}
markHud();

// Test / debugging hook: lets automated play drive the real input path.
window.__ember = { state, startMap, onTile, onAction, runEnemyPhase };

let last = performance.now();
let hudTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  state.fx = state.fx.filter((fx) => (fx.t += dt) < fx.life);
  state.shake = Math.max(0, state.shake - dt * 1.6);
  for (const unit of state.units) {
    unit.flash = Math.max(0, unit.flash - dt);
    unit.lungeT = Math.max(0, unit.lungeT - dt);
    if (unit.hp <= 0 && unit.fade > 0) unit.fade = Math.max(0, unit.fade - dt * 0.55);
  }
  drawBoard(ctx, state, state.time);
  hudTimer += dt;
  if (hudDirty || hudTimer > 0.14) {
    refreshHud(state, currentForecast());
    hudDirty = false;
    hudTimer = 0;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
