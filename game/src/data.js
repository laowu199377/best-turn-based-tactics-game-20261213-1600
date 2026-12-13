// Emberbanner — static game data: terrain, unit classes, skills and the three campaign maps.
// Everything the rules and the renderer agree on lives here so a balance tweak is one edit.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 70;

// Terrain keyed by the map glyph. cost = movement points to enter (Infinity = impassable),
// def = flat damage soaked, avoid = hit-chance penalty for attackers shooting into it.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avoid: 0 },
  'R': { name: 'Old Road', cost: 1, def: 0, avoid: 0 },
  'F': { name: 'Ashwood', cost: 2, def: 2, avoid: 15 },
  'H': { name: 'Hill', cost: 2, def: 1, avoid: 10 },
  'K': { name: 'Keep', cost: 1, def: 3, avoid: 10, heal: 5 },
  '=': { name: 'Ford Bridge', cost: 1, def: 0, avoid: 0 },
  '~': { name: 'River', cost: Infinity, def: 0, avoid: 0 },
  '^': { name: 'Crag', cost: Infinity, def: 0, avoid: 0 },
};

// Unit classes. range is [min, max] in Manhattan tiles; skill names a SKILLS entry.
export const CLASSES = {
  knight: { title: 'Knight', glyph: '♞', hp: 34, move: 4, atk: 10, def: 5, range: [1, 1], crit: 5, skill: 'bulwark',
            blurb: 'Armoured anchor of the squad. Holds a bridge alone.' },
  archer: { title: 'Archer', glyph: '➶', hp: 21, move: 5, atk: 9, def: 2, range: [2, 3], crit: 15, skill: 'pierce',
            blurb: 'Longbow over the river. Cannot shoot point-blank.' },
  mage:   { title: 'Ember Mage', glyph: '✦', hp: 19, move: 4, atk: 11, def: 1, range: [1, 2], crit: 10, skill: 'nova',
            blurb: 'Carries a coal of the old fire. Fragile, devastating.' },
  cleric: { title: 'Cleric', glyph: '✚', hp: 20, move: 4, atk: 5, def: 2, range: [1, 2], crit: 0, skill: 'mend',
            blurb: 'Mends wounds with dawn-water and a stern look.' },
  scout:  { title: 'Scout', glyph: '⚔', hp: 24, move: 6, atk: 8, def: 3, range: [1, 1], crit: 25, skill: 'shove',
            blurb: 'Fast feet, twin knives, no respect for formations.' },
  brute:  { title: 'Cinder Brute', glyph: '♟', hp: 24, move: 4, atk: 8, def: 3, range: [1, 1], crit: 5,
            blurb: 'A raider the size of a door, swinging a wood axe.' },
  pikeman:{ title: 'Ash Pikeman', glyph: '♜', hp: 21, move: 4, atk: 7, def: 4, range: [1, 1], crit: 5,
            blurb: 'Disciplined spear wall of the Cinderborn.' },
  slinger:{ title: 'Slinger', glyph: '◎', hp: 16, move: 5, atk: 6, def: 1, range: [2, 3], crit: 10,
            blurb: 'Hurls river stones from a safe, cowardly distance.' },
  hexer:  { title: 'Hexer', glyph: '☾', hp: 17, move: 4, atk: 8, def: 1, range: [1, 2], crit: 10,
            blurb: 'Whispers curses that smoulder under the skin.' },
  hound:  { title: 'Ash Hound', glyph: '♘', hp: 15, move: 6, atk: 6, def: 1, range: [1, 1], crit: 15,
            blurb: 'All teeth and embers. Runs down stragglers.' },
  captain:{ title: 'Cinder Captain', glyph: '♛', hp: 32, move: 4, atk: 10, def: 5, range: [1, 1], crit: 10,
            blurb: 'The banner-thief herself. End her, end the raid.' },
};

// Hero skills. kind drives targeting in the engine: self / enemy / tile / ally.
export const SKILLS = {
  bulwark: { name: 'Bulwark Stance', kind: 'self', cooldown: 0,
             text: 'Plant the shield: +4 DEF and foes must attack Maren first while adjacent, until next turn. Ends her action.' },
  pierce:  { name: 'Piercing Shot', kind: 'enemy', cooldown: 3, range: [2, 4],
             text: 'Range 2–4, ignores terrain defence and cover. Cooldown 3 turns.' },
  nova:    { name: 'Ember Nova', kind: 'tile', cooldown: 3, range: [1, 2],
             text: 'Blast a tile and its four neighbours for full magic damage. Cooldown 3 turns.' },
  mend:    { name: 'Mend', kind: 'ally', cooldown: 0, range: [1, 2], amount: 13,
             text: 'Restore 13 HP to an ally within 2 tiles (or herself).' },
  shove:   { name: 'Shove', kind: 'enemy', cooldown: 2, range: [1, 1],
             text: 'Deal 3 damage and knock the foe 1 tile back — off the bridge, out of the keep. Cooldown 2 turns.' },
};

export const DIFFICULTIES = {
  story:  { label: 'Story', enemyHp: -4, enemyAtk: -1, note: 'A gentler raid.' },
  normal: { label: 'Normal', enemyHp: 0, enemyAtk: 0, note: 'The intended fight.' },
  hard:   { label: 'Hard', enemyHp: 5, enemyAtk: 1, note: 'The Cinderborn came angry.' },
};

// The three campaign maps. heroes/enemies: [class, name, x, y, guard?] — guard units hold
// their ground until a hero comes close or the given turn arrives.
export const MAPS = [
  {
    name: 'The Ford at Emberfall',
    objective: 'Rout the raiders crossing the ford. The bridge is a chokepoint — hold it, and the keep tile <b>heals 5 HP</b> each turn.',
    rows: [
      '.F....~..F..',
      '....F.~...^.',
      '..H...~..F..',
      '.F....~.....',
      '.KR.RR=RR.K.',
      '....F.~..H..',
      '.F....~....F',
      '...H..~.F...',
      '..F...~...^.',
    ],
    heroes: [
      ['knight', 'Maren', 2, 4], ['archer', 'Tillo', 1, 3], ['mage', 'Sef', 1, 5],
      ['cleric', 'Odile', 0, 4], ['scout', 'Pip', 3, 3],
    ],
    enemies: [
      ['brute', 'Brute', 8, 4], ['brute', 'Brute', 9, 3], ['slinger', 'Slinger', 10, 2],
      ['hexer', 'Hexer', 10, 6], ['hound', 'Ash Hound', 8, 6], ['hound', 'Ash Hound', 9, 5],
      ['captain', 'Captain Vex', 10, 4, 4],
    ],
  },
  {
    name: 'Ashwood Ambush',
    objective: 'The raiders fell back into the ashwood. <b>Forest gives +2 DEF and +15 avoid</b> but costs 2 movement — fight from the trees, not against them.',
    rows: [
      'F..F....F..F',
      '.FF..HH..FF.',
      '..F......F..',
      'F...FKKF...F',
      '....FKKF....',
      '.F...RR...F.',
      '..F..RR..F..',
      '.FF..HH..FF.',
      'F..F....F..F',
    ],
    heroes: [
      ['knight', 'Maren', 5, 7], ['archer', 'Tillo', 4, 8], ['mage', 'Sef', 7, 8],
      ['cleric', 'Odile', 6, 7], ['scout', 'Pip', 3, 7],
    ],
    enemies: [
      ['pikeman', 'Pikeman', 4, 3], ['pikeman', 'Pikeman', 7, 3], ['brute', 'Brute', 5, 2],
      ['hexer', 'Hexer', 6, 1], ['slinger', 'Slinger', 2, 2], ['hound', 'Ash Hound', 9, 2],
      ['hound', 'Ash Hound', 1, 5], ['captain', 'Captain Vex', 6, 3, 5],
    ],
  },
  {
    name: 'Cinder Keep',
    objective: 'Storm the keep the Cinderborn stole. Rout them all — or end a hero\'s turn on the <b>banner tile</b> (top keep) to seize it early.',
    rows: [
      '..^..KKK..^.',
      '.F...K.K...F',
      '....H.R.H...',
      '.F....R....F',
      '...FF.R.FF..',
      '.H....R....H',
      '....F.R.F...',
      '.F....R....F',
      '..F...R...F.',
    ],
    seize: [6, 0],
    heroes: [
      ['knight', 'Maren', 5, 8], ['archer', 'Tillo', 4, 7], ['mage', 'Sef', 7, 7],
      ['cleric', 'Odile', 6, 8], ['scout', 'Pip', 8, 8],
    ],
    enemies: [
      ['pikeman', 'Pikeman', 5, 3], ['hound', 'Ash Hound', 7, 3], ['brute', 'Brute', 6, 2],
      ['hexer', 'Hexer', 4, 1], ['slinger', 'Slinger', 8, 1], ['slinger', 'Slinger', 2, 3],
      ['hound', 'Ash Hound', 9, 4], ['captain', 'Captain Vex', 6, 0, 8],
    ],
  },
];
