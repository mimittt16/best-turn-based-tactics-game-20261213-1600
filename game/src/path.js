// Dijkstra movement range over terrain costs, plus attack-range overlays.
import { COLS, ROWS } from './config.js';
import { inBounds, terrainAt, tileKey, manhattan } from './map.js';
import { unitAt } from './units.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Returns Map key -> {x, y, cost, prev} for every tile the unit can end on.
export function movementRange(units, unit) {
  const dist = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  dist.set(tileKey(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of DIRS) {
      const x = cur.x + dx; const y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(x, y);
      if (!t.passable) continue;
      const occ = unitAt(units, x, y);
      if (occ && occ.side !== unit.side) continue; // allies: pass through, never end on
      const cost = cur.cost + t.cost;
      if (cost > unit.mov) continue;
      const key = tileKey(x, y);
      if (!dist.has(key) || cost < dist.get(key).cost) {
        const node = { x, y, cost, prev: tileKey(cur.x, cur.y) };
        dist.set(key, node);
        queue.push(node);
      }
    }
  }
  return dist;
}

export function pathTo(range, x, y) {
  const path = [];
  let key = tileKey(x, y);
  while (key && range.has(key)) {
    const node = range.get(key);
    path.unshift({ x: node.x, y: node.y });
    key = node.prev;
  }
  return path;
}

// Tiles this unit could attack from a given tile (for the red overlay).
export function attackTilesFrom(unit, fx, fy) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - fx) + Math.abs(y - fy);
      if (d >= unit.minR && d <= unit.maxR) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function enemiesInRange(units, unit, fx = unit.x, fy = unit.y) {
  return units.filter((u) => {
    if (!u.alive || u.side === unit.side) return false;
    const d = manhattan({ x: fx, y: fy }, u);
    return d >= unit.minR && d <= unit.maxR;
  });
}
