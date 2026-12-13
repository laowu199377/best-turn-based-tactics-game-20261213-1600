// Screenshot scenes behind ?shot=cover|skill|enemy|victory. Each stages a real battle
// state through the same engine calls a player makes — selection, overlays, forecasts,
// phase banners and the ending sheet — so every frame is the game as it truly renders.
import { addFloater, log, refreshOverlays, selectUnit } from './engine.js';
import { showEnding } from './hud.js';

function place(state, name, x, y, hp) {
  const unit = state.units.find((u) => u.name === name);
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp != null) unit.hp = hp;
  return unit;
}

function placeFoe(state, index, x, y, hp) {
  const unit = state.units.filter((u) => u.side === 'enemy')[index];
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp != null) unit.hp = hp;
  return unit;
}

function freezeFx(state) {
  for (const fx of state.fx) fx.life = 9999;
}

/** Cover: turn 3 at the ford — archer selected, blue move tiles, red reach, live forecast. */
function shotCover(state, helpers) {
  helpers.startMap(0, 7);
  state.turn = 3;
  state.campaign.turns = 3;
  place(state, 'Maren', 6, 4, 22);
  place(state, 'Tillo', 4, 4, 21);
  place(state, 'Sef', 4, 6, 15);
  place(state, 'Odile', 3, 4, 20);
  place(state, 'Pip', 5, 3, 16);
  placeFoe(state, 0, 7, 4, 17);   // brute facing Maren on the bridge
  placeFoe(state, 1, 8, 3, 14);
  placeFoe(state, 2, 9, 2, 16);   // slinger
  placeFoe(state, 3, 10, 6, 17);  // hexer
  placeFoe(state, 4, 8, 5, 11);   // hound
  placeFoe(state, 5, 9, 6, 15);   // hound
  placeFoe(state, 6, 10, 4, 32);  // Captain Vex on her keep
  state.log = [];
  log(state, '<b>Maren</b> holds the bridge — the brute cannot pass.');
  log(state, '<b>Pip</b> crits <b>Ash Hound</b> for <b>9</b>.');
  log(state, '<b>Slinger</b> misses <b>Sef</b> — Ashwood cover.');
  log(state, 'Turn 3: <b>Tillo</b> lines up a shot over the river.');
  const tillo = state.units.find((u) => u.name === 'Tillo');
  selectUnit(state, tillo);
  state.hover = { x: 7, y: 4 };
  state.cursor = { x: 7, y: 4 };
  state.banner = null;
}

/** Skill: Ember Nova targeting in the ashwood, blast cross over four Cinderborn. */
function shotSkill(state, helpers) {
  helpers.startMap(1, 11);
  state.turn = 4;
  place(state, 'Maren', 4, 5, 24);
  place(state, 'Tillo', 4, 6, 18);
  place(state, 'Sef', 6, 5, 19);
  place(state, 'Odile', 7, 5, 20);
  place(state, 'Pip', 8, 4, 19);
  placeFoe(state, 0, 5, 3, 21);   // pikeman
  placeFoe(state, 1, 7, 3, 18);   // pikeman
  placeFoe(state, 2, 6, 3, 21);   // brute, blast centre
  placeFoe(state, 3, 6, 2, 17);   // hexer
  placeFoe(state, 4, 2, 2, 16);   // slinger
  placeFoe(state, 5, 9, 2, 12);   // slinger
  placeFoe(state, 6, 1, 5, 15);   // hound
  placeFoe(state, 7, 5, 1, 32);   // Captain Vex on the hill
  state.log = [];
  log(state, 'The Cinderborn bunch up in the keep ruins — a mistake.');
  log(state, '<b>Odile</b> mends <b>Maren</b> for <b>6</b> HP.', 'good');
  log(state, '<b>Ember Nova</b> — choose the blast centre.', 'good');
  const sef = state.units.find((u) => u.name === 'Sef');
  selectUnit(state, sef);
  state.mode = 'skill';
  state.skillArmed = true;
  state.origin = { x: 6, y: 5 };
  refreshOverlays(state);
  state.hover = { x: 6, y: 3 };
  state.cursor = { x: 6, y: 3 };
  state.banner = null;
}

/** Enemy phase: banner up, brute mid-lunge on the bridge, damage floating. */
function shotEnemy(state, helpers) {
  helpers.startMap(0, 13);
  state.turn = 3;
  place(state, 'Maren', 6, 4, 14);
  place(state, 'Tillo', 4, 3, 21);
  place(state, 'Sef', 5, 5, 12);
  place(state, 'Odile', 3, 4, 20);
  place(state, 'Pip', 5, 6, 12);
  const brute = placeFoe(state, 0, 7, 4, 17);
  placeFoe(state, 1, 8, 4, 24);
  placeFoe(state, 2, 9, 3, 16);
  placeFoe(state, 3, 9, 6, 17);
  placeFoe(state, 4, 7, 5, 11);
  placeFoe(state, 5, 8, 6, 15);
  placeFoe(state, 6, 10, 4, 32);
  for (const hero of state.units.filter((u) => u.side === 'hero')) hero.acted = true;
  state.phase = 'enemy';
  state.activeEnemyId = brute.id;
  brute.lungeT = 0.14; brute.lungeDx = -0.32; brute.lungeDy = 0;
  state.log = [];
  log(state, 'Every hero has acted — the Cinderborn answer.');
  log(state, '<b>Brute</b> hits <b>Maren</b> for <b>8</b>.', 'bad');
  log(state, '<b>Ash Hound</b> misses <b>Sef</b> — Ashwood cover.');
  log(state, '<b>Captain Vex</b> holds position, watching.');
  addFloater(state, 6, 3.6, '−8', '#ff8a7a', true);
  addFloater(state, 4.3, 4.7, 'MISS', '#cfd8dc');
  freezeFx(state);
  state.banner = { text: 'ENEMY PHASE', sub: 'Turn 3 · the Cinderborn move', color: '#ff9a7a', until: 99999 };
  state.hover = null;
  state.cursor = { x: 7, y: 4 };
}

/** Victory: campaign ending sheet over the taken keep, S rating and full tallies. */
function shotVictory(state, helpers) {
  helpers.startMap(2, 17);
  state.turn = 7;
  place(state, 'Maren', 6, 0, 19);
  place(state, 'Pip', 5, 1, 14);
  place(state, 'Tillo', 6, 2, 16);
  place(state, 'Sef', 7, 2, 11);
  place(state, 'Odile', 6, 3, 20);
  state.units.filter((u) => u.side === 'enemy').forEach((foe, i) => {
    foe.hp = 0; foe.fade = 0; foe.acted = true;
    foe.x = 1 + i; foe.y = 8; foe.drawX = foe.x; foe.drawY = foe.y;
  });
  state.phase = 'done';
  state.result = 'victory';
  state.campaign = { turns: 21, heroesLost: 0, kills: 23, mapsCleared: 3 };
  state.stats = { kills: 8, heroesLost: 0, damage: 164, healing: 39 };
  state.log = [];
  log(state, '<b>Captain Vex</b> falls!', 'good');
  log(state, '<b>Maren</b> raises the Emberbanner over the keep!', 'good');
  state.banner = null;
  state.hover = null;
  showEnding(state, { onStart: (m) => helpers.startMap(m), onTitle: () => {} });
  return true; // overlay is part of the shot — do not hide it
}

/** Stage the named screenshot scene; returns true when it raised its own overlay. */
export function stageShot(name, state, helpers) {
  if (name === 'skill') shotSkill(state, helpers);
  else if (name === 'enemy') shotEnemy(state, helpers);
  else if (name === 'victory') return shotVictory(state, helpers);
  else shotCover(state, helpers);
  helpers.markHud();
  return false;
}
