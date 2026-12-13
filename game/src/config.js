// Emberfall Tactics — board layout, terrain table and unit class definitions.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 10;
export const ROWS = 8;
export const TILE = 72;
export const BOARD_X = 20;
export const BOARD_Y = 84;
export const PANEL_X = 756;
export const PANEL_W = 504;

export const TERRAIN = {
  '.': { name: 'Plains', cost: 1, def: 0, avoid: 0, passable: true },
  F: { name: 'Forest', cost: 2, def: 2, avoid: 20, passable: true },
  M: { name: 'Mountain', cost: 99, def: 3, avoid: 30, passable: false },
  '~': { name: 'River', cost: 99, def: 0, avoid: 0, passable: false },
  '=': { name: 'Bridge', cost: 1, def: 0, avoid: 0, passable: true },
  K: { name: 'Keep', cost: 1, def: 3, avoid: 25, passable: true },
};

export const CLASSES = {
  knight:   { label: 'Knight',   hp: 30, atk: 11, def: 6, mov: 4, minR: 1, maxR: 1, weapon: 'sword',  blurb: 'Armoured wall. Holds the ford.' },
  archer:   { label: 'Archer',   hp: 20, atk: 10, def: 3, mov: 4, minR: 2, maxR: 3, weapon: 'bow',    blurb: 'Longbow. Cannot counter up close.' },
  mage:     { label: 'Ember Mage', hp: 19, atk: 13, def: 2, mov: 4, minR: 1, maxR: 2, weapon: 'staff', blurb: 'Ignores half of enemy DEF.' },
  cavalier: { label: 'Cavalier', hp: 26, atk: 11, def: 4, mov: 6, minR: 1, maxR: 1, weapon: 'lance',  blurb: 'Fast rider. +3 ATK after moving 3+.' },
  spearman: { label: 'Spearman', hp: 25, atk: 10, def: 5, mov: 4, minR: 1, maxR: 2, weapon: 'spear',  blurb: 'Reach weapon. Counters at 1-2.' },
  brute:    { label: 'Brute',    hp: 34, atk: 12, def: 5, mov: 4, minR: 1, maxR: 1, weapon: 'axe',    blurb: 'Huge maul, huge temper.' },
  stalker:  { label: 'Stalker',  hp: 20, atk: 10, def: 3, mov: 5, minR: 2, maxR: 3, weapon: 'bow',    blurb: 'River-bandit bowman.' },
  hexer:    { label: 'Hexer',    hp: 19, atk: 13, def: 2, mov: 4, minR: 1, maxR: 2, weapon: 'staff',  blurb: 'Cinder hexes ignore half DEF.' },
  raider:   { label: 'Raider',   hp: 26, atk: 11, def: 4, mov: 6, minR: 1, maxR: 1, weapon: 'lance',  blurb: 'Fast rider. +3 ATK after moving 3+.' },
  pikeman:  { label: 'Pikeman',  hp: 25, atk: 10, def: 5, mov: 4, minR: 1, maxR: 2, weapon: 'spear',  blurb: 'Reach weapon. Counters at 1-2.' },
};

export const TEAM = {
  player: { name: 'Ember Company', main: '#1593a2', dark: '#0b5560', light: '#7fe3ea', cloth: '#14586e' },
  enemy:  { name: 'River Bandits', main: '#d94f30', dark: '#7e2413', light: '#ffb08a', cloth: '#6e2a1c' },
};
