// Sunbanner Tactics — data tables: terrain, unit classes and the three campaign maps.
// Everything the engine and renderer need to know about "what exists" lives here,
// so balancing a unit or painting a new map never touches game logic.

export const COLS = 9;
export const ROWS = 7;
export const TILE = 76;

// Terrain legend used by the map strings below.
// move: cost to enter. def: damage soaked by a unit standing there.
// cover: chance an incoming shot misses. rangeBonus: extra attack range from high ground.
export const TERRAIN = {
  '.': { name: 'Meadow', move: 1, def: 0, cover: 0, rangeBonus: 0, color: '#8fd45e', alt: '#7fc953' },
  'F': { name: 'Pine Forest', move: 2, def: 1, cover: 25, rangeBonus: 0, color: '#4e9b47', alt: '#458f3f' },
  'H': { name: 'Sunny Hill', move: 2, def: 1, cover: 0, rangeBonus: 1, color: '#e8c96a', alt: '#dfc05c' },
  '~': { name: 'River', move: 99, def: 0, cover: 0, rangeBonus: 0, color: '#4db8e8', alt: '#43aede' },
  '=': { name: 'Stone Bridge', move: 1, def: 0, cover: 0, rangeBonus: 0, color: '#cbb27f', alt: '#c2a878' },
  'V': { name: 'Village', move: 1, def: 2, cover: 10, rangeBonus: 0, color: '#f2d492', alt: '#ecc987' },
  'B': { name: 'Sun Banner', move: 1, def: 1, cover: 0, rangeBonus: 0, color: '#ffe9a8', alt: '#ffe29a' },
};
// Unit classes. range is [min, max] in Manhattan tiles. skill is the special action
// each hero can use instead of a normal attack; enemies use plain attacks.
export const CLASSES = {
  knight: { name: 'Knight', glyph: 'K', hp: 30, atk: 9, def: 4, move: 3, range: [1, 1], speed: 5,
            skill: 'Shield Wall', skillText: 'Guard: +5 DEF until next turn, allies beside you +2 DEF.',
            color: '#3a7bd5', accent: '#ffd94d' },
  archer: { name: 'Archer', glyph: 'A', hp: 20, atk: 8, def: 1, move: 4, range: [2, 3], speed: 8,
            skill: 'Volley', skillText: 'Rain arrows on a tile: 5 damage to every enemy on or beside it.',
            color: '#37a86b', accent: '#ffe08a' },
  mage:   { name: 'Mage', glyph: 'M', hp: 18, atk: 10, def: 0, move: 3, range: [1, 2], speed: 6,
            skill: 'Fireball', skillText: 'Blast a tile: 7 damage to every enemy on or beside it.',
            color: '#8b5cf6', accent: '#ffb347' },
  cleric: { name: 'Cleric', glyph: 'C', hp: 21, atk: 5, def: 2, move: 4, range: [1, 2], speed: 7,
            skill: 'Mend', skillText: 'Heal an ally in range for 12 HP (or tap yourself).',
            color: '#f2f5f9', accent: '#ffcf4d' },
  goblin: { name: 'Goblin', glyph: 'g', hp: 14, atk: 6, def: 0, move: 4, range: [1, 1], speed: 9,
            color: '#6ab04c', accent: '#3d6b2e' },
  wolf:   { name: 'Dire Wolf', glyph: 'w', hp: 16, atk: 7, def: 1, move: 5, range: [1, 1], speed: 10,
            color: '#8d99ae', accent: '#4a5568' },
  orc:    { name: 'Orc Brute', glyph: 'o', hp: 26, atk: 9, def: 3, move: 3, range: [1, 1], speed: 4,
            color: '#4e7a3a', accent: '#d9c27a' },
  shaman: { name: 'Shaman', glyph: 's', hp: 16, atk: 8, def: 1, move: 3, range: [1, 2], speed: 6,
            color: '#b5651d', accent: '#ffd94d' },
  ogre:   { name: 'Ogre Chief', glyph: 'O', hp: 38, atk: 11, def: 4, move: 3, range: [1, 1], speed: 3,
            color: '#7a9e43', accent: '#e4572e' },
};

// Three hand-made maps. Heroes always start on the left, enemies on the right,
// and the Sun Banner tile is the prize both sides fight over.
export const MAPS = [
  {
    name: 'Map 1 · Banner Meadow',
    objective: 'Defeat every enemy. The banner meadow is yours to hold!',
    grid: [
      '....F....',
      '.F...H.F.',
      '...~~...B',
      '.V.==....',
      '...~~.F..',
      '.H...F...',
      '....F..H.',
    ],
    heroes: [['knight', 0, 3], ['archer', 0, 1], ['mage', 1, 5], ['cleric', 0, 5]],
    enemies: [['goblin', 7, 1], ['goblin', 8, 3], ['wolf', 7, 5], ['shaman', 8, 5], ['orc', 7, 3]],
  },
  {
    name: 'Map 2 · Twin Rivers',
    objective: 'Cross the bridges, use the hills, and break the raiding party.',
    grid: [
      '..F~~..F.',
      '.H.~~.H..',
      '...==....',
      '.F.~~.F.B',
      'V..==....',
      '..H~~..H.',
      '.F.~~.F..',
    ],
    heroes: [['knight', 1, 3], ['archer', 0, 1], ['mage', 0, 5], ['cleric', 1, 5]],
    enemies: [['wolf', 7, 1], ['goblin', 8, 2], ['orc', 7, 3], ['shaman', 8, 4], ['wolf', 7, 5], ['goblin', 6, 3]],
  },
  {
    name: 'Map 3 · The Ogre Chief',
    objective: 'The Ogre Chief guards the banner. Focus fire — and keep the Cleric alive!',
    grid: [
      '.F..H..F.',
      '...F.F...',
      '.H.....H.',
      '..F.B.F..',
      '.V.....V.',
      '...F.F...',
      '.H..H..H.',
    ],
    heroes: [['knight', 0, 3], ['archer', 0, 1], ['mage', 1, 5], ['cleric', 0, 5]],
    enemies: [['goblin', 7, 1], ['wolf', 8, 2], ['ogre', 7, 3], ['shaman', 8, 4], ['orc', 7, 5], ['goblin', 6, 3], ['wolf', 8, 6]],
  },
];

export const HERO_NAMES = { knight: 'Bram', archer: 'Wren', mage: 'Solene', cleric: 'Pell' };
