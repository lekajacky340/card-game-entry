// EMBER DUEL — shared constants. One job: every number and name the rules
// and the renderer agree on, so a balance tweak lands in one place.
export const W = 1280;
export const H = 800;
export const MAX_HP = 20;
export const HAND_SIZE = 5;
export const ULT_COST = 6;
export const ULT_DAMAGE = 10;
export const ENERGY_GAIN = 3;
export const ADVANTAGE_BONUS = 3;
export const CHAIN_BONUS = 2;
export const TIE_DAMAGE = 0;

// The four elements, in the cycle EMBER > LEAF > STONE > TIDE > EMBER.
// Each element is told apart by colour AND shape AND name, never by text
// alone, so a card stays readable at thumbnail size.
export const ELEMENTS = {
  ember: { key: 'ember', name: 'EMBER', color: '#e8542f', dark: '#7e2a10', ink: '#ffd9c9', shape: 'flame', beats: 'leaf' },
  leaf: { key: 'leaf', name: 'LEAF', color: '#43a047', dark: '#1d5c22', ink: '#d8f3d8', shape: 'diamond', beats: 'stone' },
  stone: { key: 'stone', name: 'STONE', color: '#9c8a76', dark: '#4e4238', ink: '#f0e8dd', shape: 'square', beats: 'tide' },
  tide: { key: 'tide', name: 'TIDE', color: '#2e86de', dark: '#144a7d', ink: '#d6e9ff', shape: 'drop', beats: 'ember' },
};
export const ELEMENT_ORDER = ['ember', 'leaf', 'stone', 'tide'];
export const ENERGY = { key: 'energy', name: 'ENERGY', color: '#f2b705', dark: '#7a5c00', ink: '#fff3c4', shape: 'bolt' };

// Canvas layout: the table is one fixed 1280x800 stage.
export const LAYOUT = {
  aiHandY: 108,
  aiCardW: 104,
  aiCardH: 146,
  centerY: 292,
  centerCardW: 150,
  centerCardH: 190,
  playerHandY: 560,
  playerCardW: 148,
  playerCardH: 208,
  hpBarW: 340,
  hpBarH: 22,
};
