// Combat maths: damage preview, hit chance, crits, counters, resolution.
import { terrainAt, manhattan } from './map.js';

export function previewAttack(attacker, defender) {
  const ground = terrainAt(defender.x, defender.y);
  const charge = attacker.weapon === 'lance' && attacker.movedTiles >= 3 ? 3 : 0;
  const effDef = attacker.weapon === 'staff'
    ? Math.floor((defender.def + ground.def) / 2)
    : defender.def + ground.def;
  const damage = Math.max(1, attacker.atk + charge - effDef);
  const hit = Math.max(35, Math.min(100, 92 - ground.avoid));
  const dist = manhattan(attacker, defender);
  const canCounter = defender.alive
    && dist >= defender.minR && dist <= defender.maxR;
  let counter = null;
  if (canCounter) {
    const aGround = terrainAt(attacker.x, attacker.y);
    const cDef = defender.weapon === 'staff'
      ? Math.floor((attacker.def + aGround.def) / 2)
      : attacker.def + aGround.def;
    counter = {
      damage: Math.max(1, defender.atk - cDef),
      hit: Math.max(35, Math.min(100, 92 - aGround.avoid)),
    };
  }
  return { damage, hit, charge, ground: ground.name, counter };
}

// Resolves one strike; returns an event the caller turns into floaters/log.
export function strike(rng, attacker, defender) {
  const p = previewAttack(attacker, defender);
  const roll = Math.floor(rng() * 100);
  if (roll >= p.hit) {
    return { hit: false, damage: 0, crit: false, killed: false, ground: p.ground };
  }
  const crit = rng() < 0.1;
  const damage = crit ? Math.round(p.damage * 1.5) : p.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  const killed = defender.hp <= 0;
  if (killed) defender.alive = false;
  return { hit: true, damage, crit, killed, ground: p.ground };
}
