// HUD: the DOM around the canvas — phase banner, turn-order strip, unit card,
// battle forecast, action buttons, battle log and the title / help / ending sheets.
import { CLASSES, DIFFICULTIES, MAPS, SKILLS, TERRAIN } from './data.js';
import { campaignRating, currentMap, enemiesAlive, heroesAlive, selected } from './engine.js';
import { unitAt } from './board.js';

const $ = (id) => document.getElementById(id);
let lastLogLength = -1;
let lastBannerText = '';

function chipHtml(unit, state) {
  const cls = CLASSES[unit.cls];
  const frac = Math.max(0, unit.hp / unit.maxHp) * 100;
  const active = state.selectedId === unit.id || state.activeEnemyId === unit.id;
  return `<div class="chip ${unit.side}${unit.acted || unit.hp <= 0 ? ' acted' : ''}${active ? ' active' : ''}" title="${unit.name} — ${cls.title}, ${unit.hp}/${unit.maxHp} HP">
    <div class="glyph">${cls.glyph}</div><div class="cname">${unit.name.split(' ')[0]}</div>
    <div class="hpbar"><div class="hpfill" style="width:${frac}%"></div></div></div>`;
}

export function refreshHud(state, forecast) {
  const map = currentMap(state);
  const phaseEl = $('phaselabel');
  if (state.phase === 'player') { phaseEl.textContent = '⚑ PLAYER PHASE'; phaseEl.className = 'player'; }
  else if (state.phase === 'enemy') { phaseEl.textContent = '☠ ENEMY PHASE'; phaseEl.className = 'enemy'; }
  else { phaseEl.textContent = state.result === 'defeat' ? '☠ DEFEAT' : '★ VICTORY'; phaseEl.className = state.result === 'defeat' ? 'enemy' : 'player'; }
  phaseEl.id = 'phaselabel';
  $('turnlabel').textContent = `Turn ${state.turn} · Map ${state.mapIdx + 1}/3 ${map.name} · ${DIFFICULTIES[state.difficulty].label}`;
  $('objective').innerHTML = map.objective +
    `<div style="margin-top:5px;font-size:12.5px;color:#cbb488">Heroes standing: <b>${heroesAlive(state).length}/5</b> · Cinderborn left: <b>${enemiesAlive(state).length}</b></div>`;

  const heroes = state.units.filter((u) => u.side === 'hero');
  const foes = state.units.filter((u) => u.side === 'enemy');
  $('order').innerHTML = heroes.map((u) => chipHtml(u, state)).join('') +
    '<div class="vs">vs</div>' + foes.map((u) => chipHtml(u, state)).join('');

  // Unit card: selection first, else whatever the cursor rests on.
  const focus = selected(state) ||
    (state.hover ? unitAt(state.units, state.hover.x, state.hover.y) : null) ||
    unitAt(state.units, state.cursor.x, state.cursor.y);
  const body = $('unitbody');
  if (focus) {
    const cls = CLASSES[focus.cls];
    const ground = TERRAIN[state.grid[focus.y][focus.x]];
    const skill = focus.skill ? SKILLS[focus.skill] : null;
    const frac = Math.max(0, focus.hp / focus.maxHp) * 100;
    body.innerHTML = `
      <div><span class="uname">${cls.glyph} ${focus.name}</span> <span class="uclass">${cls.title.toUpperCase()} · ${focus.side === 'hero' ? 'YOUR SQUAD' : 'CINDERBORN'}${focus.acted && focus.side === 'hero' ? ' · DONE' : ''}</span></div>
      <div class="bigbar"><div class="fill${frac <= 30 ? ' low' : ''}" style="width:${frac}%"></div><span>${focus.hp} / ${focus.maxHp} HP</span></div>
      <div class="statgrid">
        <div class="stat"><div class="v">${focus.atk}</div><div class="k">ATTACK</div></div>
        <div class="stat"><div class="v">${focus.def}${ground.def ? '+' + ground.def : ''}</div><div class="k">DEFENCE</div></div>
        <div class="stat"><div class="v">${focus.move}</div><div class="k">MOVE</div></div>
        <div class="stat"><div class="v">${focus.range[0]}–${focus.range[1]}</div><div class="k">RANGE</div></div>
      </div>
      <div id="skillline">${skill ? `<b>✦ ${skill.name}</b>${focus.cooldown > 0 ? ` (ready in ${focus.cooldown})` : ''} — ${skill.text}` : cls.blurb}
      <br><span style="color:#cbb488">Standing on <b style="color:#ffe9b0">${ground.name}</b>${ground.def ? ` (+${ground.def} DEF` : ''}${ground.avoid ? `${ground.def ? ', ' : ' ('}+${ground.avoid} avoid` : ''}${ground.def || ground.avoid ? ')' : ''}${ground.heal ? ` · heals ${ground.heal}/turn` : ''}</span></div>`;
  } else {
    body.innerHTML = '<div style="font-size:13.5px;color:#dcc9a2;line-height:1.5">Click a hero to command them. Blue tiles are movement, red tiles are weapon reach. Forest and hills protect whoever stands in them.</div>';
  }

  // Forecast card.
  const fc = $('forecast');
  if (forecast) {
    const { attacker, defender, strike, counter } = forecast;
    fc.className = 'card show';
    $('forecastbody').innerHTML = `
      <div class="frow"><span>⚔ <b>${attacker.name}</b> → <b>${defender.name}</b></span><b>${strike.dmg} dmg</b></div>
      <div class="frow"><span>Hit chance</span><b>${strike.hit}%</b></div>
      <div class="frow"><span>Critical</span><b>${strike.crit}%</b></div>
      ${strike.lethal ? '<div class="frow" style="color:#ffd76a"><span>☠ This strike can finish them</span></div>' : ''}
      ${counter ? `<div class="frow" style="color:#ffb59a"><span>↩ Counterattack</span><b>${counter.dmg} dmg · ${counter.hit}%</b></div>`
                : '<div class="frow" style="color:#b5e8a0"><span>↩ No counterattack</span><b>safe</b></div>'}
      ${strike.notes.length ? `<div class="fnote">${strike.notes.join(' · ')}</div>` : ''}`;
  } else {
    fc.className = 'card';
  }

  // Action buttons.
  const unit = selected(state);
  const canAct = state.phase === 'player' && !state.busy && unit && state.mode !== 'move';
  $('btn-attack').disabled = !canAct;
  $('btn-wait').disabled = !canAct;
  const skillBtn = $('btn-skill');
  if (unit && unit.skill) {
    const skill = SKILLS[unit.skill];
    skillBtn.textContent = `✦ ${skill.name}${unit.cooldown > 0 ? ' (' + unit.cooldown + ')' : ''}`;
    skillBtn.disabled = !canAct || unit.cooldown > 0;
  } else {
    skillBtn.textContent = '✦ Skill';
    skillBtn.disabled = true;
  }
  skillBtn.className = state.mode === 'skill' ? 'armed' : '';
  $('btn-end').disabled = state.phase !== 'player' || state.busy || state.screen !== 'battle';

  // Log (only repaint when it grows).
  if (state.log.length !== lastLogLength) {
    lastLogLength = state.log.length;
    $('log').innerHTML = state.log.slice(-9).map((e) => `<div class="le ${e.cls}">${e.text}</div>`).join('');
  }

  // Phase banner.
  const banner = $('banner');
  if (state.banner && state.time < state.banner.until) {
    if (lastBannerText !== state.banner.text + state.banner.sub) {
      lastBannerText = state.banner.text + state.banner.sub;
      $('bannertext').textContent = state.banner.text;
      $('bannertext').style.color = state.banner.color;
      $('bannersub').textContent = state.banner.sub;
    }
    banner.className = 'show';
  } else {
    banner.className = '';
    lastBannerText = '';
  }
}

export function hideOverlay() { $('overlay').className = ''; $('overlay').innerHTML = ''; }

export function showTitle(state, callbacks) {
  const overlay = $('overlay');
  overlay.className = 'show';
  overlay.innerHTML = `<div class="sheet">
    <h1>EMBERBANNER</h1>
    <div class="tag">HOLD THE FORD · A TURN-BASED TACTICS TALE IN THREE MAPS</div>
    <p>The Cinderborn stole the banner and burned the tollhouse. Five heroes — a knight, an archer,
    an ember mage, a cleric and a scout — march to take it back across a river ford, an ambush
    wood and the keep itself. Positioning wins: forests blunt arrows, hills lengthen them,
    the bridge fits one hero at a time, and every strike shows its forecast before you commit.</p>
    <div class="row" id="diffrow">
      ${Object.entries(DIFFICULTIES).map(([k, d]) =>
        `<button data-diff="${k}" class="${state.difficulty === k ? 'sel' : ''}" title="${d.note}">${d.label}</button>`).join('')}
    </div>
    <div class="row">
      <button class="primary" id="btn-campaign" style="font-size:18px;padding:13px 34px">⚑ Begin the Campaign</button>
      <button id="btn-how">How to Play</button>
    </div>
    <div class="row" id="maprow">
      ${MAPS.map((m, i) => `<button data-map="${i}">Map ${i + 1}: ${m.name}</button>`).join('')}
    </div>
    <p style="font-size:12px;color:#a98f63">Mouse or keyboard · sound on for horns (M to mute) · no network, runs from its own files</p>
  </div>`;
  overlay.querySelectorAll('[data-diff]').forEach((b) => b.onclick = () => { callbacks.onDifficulty(b.dataset.diff); showTitle(state, callbacks); });
  overlay.querySelectorAll('[data-map]').forEach((b) => b.onclick = () => callbacks.onStart(Number(b.dataset.map)));
  $('btn-campaign').onclick = () => callbacks.onStart(0);
  $('btn-how').onclick = () => showHelp(() => showTitle(state, callbacks));
}

export function showHelp(onClose) {
  const overlay = $('overlay');
  overlay.className = 'show';
  overlay.innerHTML = `<div class="sheet">
    <h2>How to Play</h2>
    <div class="cols">
      <div><b>Your phase</b><br>
      Click a hero — <b style="color:#8fc7ff">blue tiles</b> are where they can move,
      <b style="color:#ff9a7a">red tiles</b> what their weapon can reach. Click a blue tile to move
      (Esc undoes it), then click a foe in range, use a <b>✦ skill</b>, or <b>Wait</b>.
      Hover any foe to read the <b>battle forecast</b>: damage, hit %, crit % and the counterattack
      you would eat. <b>Space</b> ends your turn; the Cinderborn then move and strike on their own.</div>
      <div><b>Terrain matters</b><br>
      <b>Ashwood</b> +2 DEF, +15 avoid, costs 2 to enter. <b>Hill</b> +1 DEF, +10 avoid,
      +1 range for bows and spells. <b>Keep</b> +3 DEF and heals 5 HP a turn.
      Rivers and crags block movement — the bridge is the only crossing.
      Archers cannot shoot point-blank; mages and hexers can.</div>
    </div>
    <div class="cols">
      <div><b>Skills</b><br>
      Maren's <b>Bulwark</b> taunts adjacent foes. Tillo's <b>Piercing Shot</b> ignores cover at range 4.
      Sef's <b>Ember Nova</b> blasts a plus-shaped area. Odile <b>Mends</b> 13 HP.
      Pip <b>Shoves</b> foes off bridges and out of keeps.</div>
      <div><b>Keys</b><br>
      <b>Arrows/WASD</b> cursor · <b>Enter</b> select/confirm · <b>Tab</b> next hero ·
      <b>Esc</b> cancel/undo · <b>Space</b> end turn · <b>1</b> attack mode · <b>2</b> skill ·
      <b>3</b> wait · <b>H</b> help · <b>M</b> mute · <b>R</b> restart map</div>
    </div>
    <div class="row"><button class="primary" id="btn-close-help">Back to the Battle</button></div>
  </div>`;
  $('btn-close-help').onclick = onClose;
}

export function showEnding(state, callbacks) {
  const overlay = $('overlay');
  const map = currentMap(state);
  const won = state.result === 'victory' || state.result === 'seized';
  const lastMap = state.mapIdx === MAPS.length - 1;
  overlay.className = 'show';
  let inner = '';
  if (won && lastMap) {
    inner = `<h2>★ The Banner Flies Again</h2>
      <p>Captain Vex is routed, the keep is yours, and the ford tollhouse can be rebuilt
      with slightly less flammable timber. The squad's campaign is sung about for a whole winter.</p>
      <div class="rating">${campaignRating(state)}</div>
      <div class="tag">CAMPAIGN RATING · ${DIFFICULTIES[state.difficulty].label.toUpperCase()}</div>
      <div class="endstats">
        <div class="stat"><div class="v">${state.campaign.turns}</div><div class="k">TOTAL TURNS</div></div>
        <div class="stat"><div class="v">${heroesAlive(state).length}/5</div><div class="k">HEROES STANDING</div></div>
        <div class="stat"><div class="v">${state.campaign.kills}</div><div class="k">FOES ROUTED</div></div>
        <div class="stat"><div class="v">${state.campaign.heroesLost}</div><div class="k">HEROES FALLEN</div></div>
      </div>
      <div class="row"><button class="primary" id="btn-again">Play the Campaign Again</button>
      <button id="btn-title">Title Screen</button></div>`;
  } else if (won) {
    inner = `<h2>★ ${map.name} — Won in ${state.turn} Turns</h2>
      <p>${state.result === 'seized' ? 'The banner is raised and the raiders scatter.' : 'The last raider breaks and runs.'}
      ${heroesAlive(state).length} of 5 heroes still stand. Wounds are bound, arrows gathered —
      the road leads on to <b>${MAPS[state.mapIdx + 1].name}</b>.</p>
      <div class="endstats">
        <div class="stat"><div class="v">${state.turn}</div><div class="k">TURNS</div></div>
        <div class="stat"><div class="v">${heroesAlive(state).length}/5</div><div class="k">HEROES STANDING</div></div>
        <div class="stat"><div class="v">${state.stats.kills}</div><div class="k">FOES ROUTED</div></div>
        <div class="stat"><div class="v">${state.stats.damage}</div><div class="k">DAMAGE DEALT</div></div>
      </div>
      <div class="row"><button class="primary" id="btn-next">March On ▸ ${MAPS[state.mapIdx + 1].name}</button>
      <button id="btn-replay">Replay This Map</button></div>`;
  } else {
    inner = `<h2>☠ The Squad Has Fallen</h2>
      <p>The Cinderborn keep the ford, the wood and the banner — for now.
      Hold the bridge with Maren, shoot from hills, mend early, and never let the hounds
      reach Sef. The tale can be retold.</p>
      <div class="endstats">
        <div class="stat"><div class="v">${state.turn}</div><div class="k">TURNS HELD</div></div>
        <div class="stat"><div class="v">${state.stats.kills}</div><div class="k">FOES ROUTED</div></div>
        <div class="stat"><div class="v">${enemiesAlive(state).length}</div><div class="k">FOES REMAINING</div></div>
      </div>
      <div class="row"><button class="primary" id="btn-retry">Try This Map Again</button>
      <button id="btn-title">Title Screen</button></div>`;
  }
  overlay.innerHTML = `<div class="sheet">${inner}</div>`;
  const wire = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  wire('btn-next', () => callbacks.onStart(state.mapIdx + 1));
  wire('btn-replay', () => callbacks.onStart(state.mapIdx));
  wire('btn-retry', () => callbacks.onStart(state.mapIdx));
  wire('btn-again', () => callbacks.onStart(0));
  wire('btn-title', () => callbacks.onTitle());
}
