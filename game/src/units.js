// Rosters for both armies: five named units, five distinct classes a side.
import { CLASSES } from './config.js';

function makeUnit(id, name, cls, side, x, y) {
  const c = CLASSES[cls];
  return {
    id, name, cls, side, x, y,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, mov: c.mov,
    minR: c.minR, maxR: c.maxR, weapon: c.weapon,
    acted: false, movedTiles: 0, alive: true,
  };
}

export function createArmies() {
  return [
    makeUnit('p1', 'Bram', 'knight', 'player', 4, 6),
    makeUnit('p2', 'Sella', 'archer', 'player', 2, 7),
    makeUnit('p3', 'Ivo', 'mage', 'player', 4, 7),
    makeUnit('p4', 'Rhea', 'cavalier', 'player', 7, 6),
    makeUnit('p5', 'Tam', 'spearman', 'player', 6, 7),
    makeUnit('e1', 'Ghor', 'brute', 'enemy', 5, 1),
    makeUnit('e2', 'Vex', 'stalker', 'enemy', 7, 0),
    makeUnit('e3', 'Morga', 'hexer', 'enemy', 5, 0),
    makeUnit('e4', 'Kett', 'raider', 'enemy', 2, 1),
    makeUnit('e5', 'Odric', 'pikeman', 'enemy', 3, 0),
  ];
}

export const unitAt = (units, x, y) => units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const aliveOf = (units, side) => units.filter((u) => u.alive && u.side === side);
export const byId = (units, id) => units.find((u) => u.id === id) || null;
