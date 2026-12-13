// The ford map: a river split by one bridge, forests, peaks and two keeps.
import { COLS, ROWS, TERRAIN } from './config.js';

const ROW_STRINGS = [
  'M.F.K..F.M',
  '.F..FF..F.',
  '..F....F..',
  '~~~~==~~~~',
  '~~~~==~~~~',
  '..F....F..',
  '.F..FF..F.',
  'M.F.K..F.M',
];

export const MAP = ROW_STRINGS.map((row) => row.split(''));
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const tileKey = (x, y) => `${x},${y}`;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
