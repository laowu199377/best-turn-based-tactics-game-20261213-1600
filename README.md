# Emberbanner — Hold the Ford

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/laowu199377/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/laowu199377/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

An original turn-based tactics game for make.fun's **Make the best turn-based
tactics game** (`best-turn-based-tactics-game-20261213-1600`).
Referrer: **golden-panda-13-3529**.

The Cinderborn stole the Emberbanner and burned the tollhouse. Five heroes — a
knight, an archer, an ember mage, a cleric and a scout — march to take it back
across three maps: a river ford with one narrow bridge, an ambush in the
ashwood, and the stolen keep itself, which can be seized early by ending a
hero's turn on the banner tile. Every strike shows its forecast before you
commit, terrain is a real decision, and the enemy AI focuses your wounded,
silences your support and holds its captain back until you come to her.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server, e.g. `node serve.ts`). No network, no build step, no dependencies.

- **Click a hero** — blue tiles are movement, red tiles are weapon reach
- **Click a blue tile** to move (path preview follows the mouse; **Esc** undoes)
- **Hover a foe** for the battle forecast: damage, hit %, crit %, counterattack
- **Click a foe** in range to strike, or use a **✦ skill**, or **Wait**
- **Space** ends your turn — the Cinderborn then move and strike on their own
- **Tab** next hero · **Arrows/WASD + Enter** full keyboard play ·
  **1/2/3** attack/skill/wait · **H** help · **M** mute · **R** restart map

## The squad and their skills

- **Maren, Knight** — Bulwark Stance: +4 DEF and adjacent foes must attack her
- **Tillo, Archer** — Piercing Shot: range 2–4, ignores terrain cover
- **Sef, Ember Mage** — Ember Nova: blasts a tile and its four neighbours
- **Odile, Cleric** — Mend: restores 13 HP within 2 tiles
- **Pip, Scout** — Shove: knocks a foe back a tile, off bridges and out of keeps

Against them: cinder brutes, ash pikemen, slingers, hexers, ash hounds and
Captain Vex herself.

## Terrain is the plan

Ashwood gives +2 DEF and +15 avoid but costs 2 movement. Hills give +1 DEF,
+10 avoid and +1 range to bows and spells. Keeps give +3 DEF and heal 5 HP a
turn. Rivers and crags cannot be entered at all — which is why the bridge
matters, and why shoving someone off it feels so good. Misses always name
their reason ("Ashwood cover", "the long shot drifted") in the battle log.

Three difficulties (Story / Normal / Hard), a campaign rating from S to D
based on turns, survivors and difficulty, synthesised WebAudio horns, bows
and ember-blasts, and a turn-order strip that always shows who has acted.

## Layout

- `game/` — the playable game: `index.html` plus ES modules in `game/src/`
  (`data`, `board`, `combat`, `ai`, `engine`, `render`, `hud`, `input`,
  `audio`, `shots`, `main`), each with one clear job
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny static server for local play-testing
- `shots.json` + `game/src/shots.js` — the staged screenshot scenes
  (`?shot=cover|skill|enemy|victory`)
- `screenshots/` — four real renders of the game at 1280×800

## Screenshots

1. `1-cover.jpg` — turn 3 at the ford: archer selected, blue movement tiles,
   red weapon reach and the live battle forecast
2. `2-skill.jpg` — Ember Nova targeting in the ashwood, blast cross over four foes
3. `3-enemy.jpg` — the enemy phase: banner up, brute lunging on the bridge
4. `4-victory.jpg` — campaign won, S rating and the full tallies

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 laowu199377.
