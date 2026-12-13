// Enemy AI: pick the reachable tile that attacks hardest, else closes in.
import { movementRange, enemiesInRange } from './path.js';
import { previewAttack } from './combat.js';
import { terrainAt, manhattan } from './map.js';
import { aliveOf, unitAt } from './units.js';

export function planEnemyMove(units, unit) {
  const range = movementRange(units, unit);
  const foes = aliveOf(units, 'player');
  let best = null;
  for (const node of range.values()) {
    const occ = unitAt(units, node.x, node.y);
    if (occ && occ.id !== unit.id) continue;
    const targets = enemiesInRange(units, unit, node.x, node.y);
    let score = -Math.min(...foes.map((f) => manhattan(node, f))) * 4;
    score += terrainAt(node.x, node.y).def * 2;
    let target = null;
    for (const t of targets) {
      const saved = { x: unit.x, y: unit.y, moved: unit.movedTiles };
      unit.x = node.x; unit.y = node.y; unit.movedTiles = node.cost;
      const p = previewAttack(unit, t);
      unit.x = saved.x; unit.y = saved.y; unit.movedTiles = saved.moved;
      const value = p.damage * (p.hit / 100) + (p.damage >= t.hp ? 30 : 0)
        - (p.counter ? p.counter.damage * 0.5 : 0);
      if (!target || value > target.value) target = { unit: t, value };
    }
    if (target) score += 40 + target.value;
    if (!best || score > best.score) best = { node, target: target?.unit || null, score };
  }
  return best;
}
