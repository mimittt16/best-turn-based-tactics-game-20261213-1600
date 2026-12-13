// Deterministic screenshot states: ?shot=start|play|attack|end&seed=1
import { byId } from './units.js';

function place(state, id, x, y, hp) {
  const u = byId(state.units, id);
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

// Mid-battle at the bridge: armies clashed, damage taken on both sides.
function midBattle(state) {
  state.turn = 3;
  place(state, 'p1', 4, 4, 22); // Bram the Knight on the bridge
  place(state, 'p2', 2, 5, 20); // Sella in the forest
  place(state, 'p3', 5, 5, 15); // Ivo the Mage
  place(state, 'p4', 7, 5, 19); // Rhea the Cavalier
  place(state, 'p5', 6, 6, 25); // Tam
  place(state, 'e1', 5, 3, 26); // Ghor on the bridge, facing Bram
  place(state, 'e2', 7, 2, 14);
  place(state, 'e3', 4, 2, 19);
  place(state, 'e4', 2, 3, 18);
  place(state, 'e5', 3, 2, 21);
  state.log = ['Turn 3 — Bram holds the bridge. Ghor is in sword range!'];
}

export function applyShot(state, shot, helpers) {
  if (!shot) return false;
  state.shotMode = shot;
  if (shot === 'start') {
    state.screen = 'start';
  } else if (shot === 'play') {
    state.screen = 'play';
    midBattle(state);
    helpers.select('p1'); // move + attack overlays, path to cursor
    state.targetId = 'e1'; // damage preview vs Ghor fills the panel
    state.cursor = { x: 5, y: 4 };
    helpers.refreshPath();
    state.floaters = [
      { x: 5, y: 3, text: '-8', color: '#ffd94d', born: state.time - 300, size: 26 },
      { x: 4, y: 4, text: 'BRIDGE HELD', color: '#7fe3ea', born: state.time - 500, size: 17 },
    ];
  } else if (shot === 'attack') {
    state.screen = 'play';
    midBattle(state);
    place(state, 'p2', 3, 5, 20);
    helpers.select('p2'); // Sella the Archer…
    state.targetId = 'e1'; // …lining up Ghor: preview panel open
    state.cursor = { x: 5, y: 3 };
    state.log = ['Sella draws on Ghor — check the damage preview, then loose!'];
  } else if (shot === 'end') {
    state.screen = 'end';
    state.turn = 6;
    midBattle(state);
    state.turn = 6;
    for (const u of state.units) {
      if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    }
    place(state, 'p1', 5, 3, 14);
    place(state, 'p4', 4, 3, 19);
    state.winner = 'player';
    state.log = ['Victory on turn 6 — the ford holds!'];
  } else {
    return false;
  }
  return true;
}
