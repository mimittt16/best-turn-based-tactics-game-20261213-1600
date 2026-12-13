// Emberfall Tactics — game state machine: select, move, attack, enemy phase.
import { VIEW_W, VIEW_H } from './config.js';
import { makeRng, seedFromQuery } from './random.js';
import { createArmies, unitAt, aliveOf, byId } from './units.js';
import { movementRange, pathTo, attackTilesFrom, enemiesInRange } from './path.js';
import { strike } from './combat.js';
import { planEnemyMove } from './ai.js';
import { terrainAt, tileKey, MAP } from './map.js';
import { draw } from './render.js';
import { bindInput, tileAtPoint, buttonAtPoint } from './input.js';
import { applyShot } from './shots.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const rng = makeRng(seedFromQuery(params));
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function freshState() {
  return {
    screen: 'start', phase: 'player', turn: 1, time: 0,
    units: createArmies(), selectedId: null, targetId: null,
    actingId: null, hover: null, hoverUnitId: null, cursor: { x: 4, y: 6 },
    moveRange: null, attackTiles: [], pathPreview: [],
    preMove: null, hasMoved: false, floaters: [], banner: null,
    log: ['Hold the ford — defeat all 5 River Bandits.'],
    winner: null, muted: isMuted(), shotMode: null, busy: false,
  };
}
let state = freshState();

function say(msg) {
  state.log.push(msg);
  if (state.log.length > 6) state.log.shift();
  if (status) status.textContent = msg;
}
function floater(x, y, text, color = '#ffd94d', size = 24) {
  state.floaters.push({ x, y, text, color, size, born: state.time });
}
function banner(text, enemy = false) {
  state.banner = { text, enemy, born: state.time };
}

function refreshOverlays() {
  const unit = byId(state.units, state.selectedId);
  if (!unit || state.phase !== 'player') {
    state.moveRange = null; state.attackTiles = []; state.pathPreview = [];
    return;
  }
  state.moveRange = state.hasMoved ? null : movementRange(state.units, unit);
  // Red overlay: every tile attackable from any reachable tile (or current).
  const origins = state.hasMoved
    ? [{ x: unit.x, y: unit.y }]
    : [...state.moveRange.values()];
  const seen = new Set();
  state.attackTiles = [];
  for (const o of origins) {
    for (const t of attackTilesFrom(unit, o.x, o.y)) {
      const k = tileKey(t.x, t.y);
      if (!seen.has(k) && !(state.moveRange && state.moveRange.has(k))) {
        seen.add(k); state.attackTiles.push(t);
      }
    }
  }
  refreshPath();
}
function refreshPath() {
  const unit = byId(state.units, state.selectedId);
  if (!unit || !state.moveRange || !state.cursor) { state.pathPreview = []; return; }
  state.pathPreview = state.moveRange.has(tileKey(state.cursor.x, state.cursor.y))
    ? pathTo(state.moveRange, state.cursor.x, state.cursor.y) : [];
}

function select(id) {
  const unit = byId(state.units, id);
  if (!unit) return;
  state.selectedId = id;
  state.targetId = null;
  state.hasMoved = false;
  state.preMove = null;
  state.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
  say(`${unit.name} ready — blue tiles move, red ✕ strike.`);
}

function deselect() {
  state.selectedId = null; state.targetId = null;
  state.moveRange = null; state.attackTiles = []; state.pathPreview = [];
  state.hasMoved = false; state.preMove = null;
}

function checkEnd() {
  if (aliveOf(state.units, 'enemy').length === 0) return finish('player');
  if (aliveOf(state.units, 'player').length === 0) return finish('enemy');
  return false;
}
function finish(winner) {
  state.winner = winner;
  state.screen = 'end';
  deselect();
  say(winner === 'player' ? 'Victory — the ford holds!' : 'Defeat — the ford falls.');
  if (winner === 'player') sfx.victory(); else sfx.defeat();
  return true;
}

function doStrike(attacker, defender) {
  const ev = strike(rng, attacker, defender);
  if (attacker.weapon === 'bow') sfx.bow();
  else if (attacker.weapon === 'staff') sfx.magic();
  else sfx.sword();
  if (!ev.hit) {
    floater(defender.x, defender.y, `MISS — ${ev.ground} cover!`, '#cfe3ee', 19);
    say(`${attacker.name} misses ${defender.name} (${ev.ground} cover).`);
    sfx.miss();
  } else {
    floater(defender.x, defender.y, `${ev.crit ? 'CRIT ' : ''}-${ev.damage}`,
      ev.crit ? '#ff5040' : '#ffd94d', ev.crit ? 30 : 25);
    say(`${attacker.name} hits ${defender.name} for ${ev.damage}${ev.crit ? ' (crit!)' : ''}.`);
    if (ev.killed) {
      floater(defender.x, defender.y, '☠ DOWN', '#ff8a70', 22);
      say(`${defender.name} is down!`);
      sfx.death();
    }
  }
  return ev;
}

function attackWith(attacker, defender, done) {
  doStrike(attacker, defender);
  if (checkEnd()) { done?.(); return; }
  const dist = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y);
  if (defender.alive && dist >= defender.minR && dist <= defender.maxR) {
    setTimeout(() => {
      if (defender.alive && attacker.alive) {
        say(`${defender.name} counters!`);
        doStrike(defender, attacker);
        checkEnd();
      }
      done?.();
    }, state.shotMode ? 0 : 550);
  } else {
    done?.();
  }
}

function endUnitTurn(unit) {
  unit.acted = true;
  deselect();
  if (checkEnd()) return;
  const next = aliveOf(state.units, 'player').find((u) => !u.acted);
  if (next) select(next.id);
  else say('All units acted — press END TURN (E).');
}

function moveSelectedTo(x, y) {
  const unit = byId(state.units, state.selectedId);
  const node = state.moveRange?.get(tileKey(x, y));
  if (!unit || !node || unitAt(state.units, x, y)) return;
  state.preMove = { x: unit.x, y: unit.y };
  unit.x = x; unit.y = y;
  unit.movedTiles = node.cost;
  state.hasMoved = true;
  state.cursor = { x, y };
  sfx.step();
  const targets = enemiesInRange(state.units, unit);
  refreshOverlays();
  if (targets.length) {
    state.targetId = targets[0].id;
    say(`${unit.name} moved — ${targets.map((t) => t.name).join(', ')} in range. Click to attack, W to wait.`);
  } else {
    say(`${unit.name} moved to ${terrainAt(x, y).name}. No target in range.`);
    setTimeout(() => { if (state.selectedId === unit.id) endUnitTurn(unit); }, 350);
  }
}

function waitSelected() {
  const unit = byId(state.units, state.selectedId);
  if (!unit) return;
  say(`${unit.name} waits on ${terrainAt(unit.x, unit.y).name}.`);
  endUnitTurn(unit);
}

function undoMove() {
  const unit = byId(state.units, state.selectedId);
  if (unit && state.preMove) {
    unit.x = state.preMove.x; unit.y = state.preMove.y;
    unit.movedTiles = 0;
    state.hasMoved = false; state.preMove = null; state.targetId = null;
    refreshOverlays();
    say(`${unit.name} steps back. Choose again.`);
  } else {
    deselect();
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function enemyPhase() {
  state.phase = 'enemy';
  deselect();
  banner('ENEMY TURN', true);
  sfx.turn();
  await wait(800);
  for (const unit of aliveOf(state.units, 'enemy')) {
    if (!unit.alive || state.screen !== 'play') break;
    state.actingId = unit.id;
    state.cursor = { x: unit.x, y: unit.y };
    const plan = planEnemyMove(state.units, unit);
    if (plan && (plan.node.x !== unit.x || plan.node.y !== unit.y)) {
      unit.x = plan.node.x; unit.y = plan.node.y;
      unit.movedTiles = plan.node.cost;
      sfx.step();
      say(`${unit.name} advances to ${terrainAt(unit.x, unit.y).name}.`);
      await wait(520);
    }
    const targets = enemiesInRange(state.units, unit);
    const target = (plan?.target && targets.includes(plan.target)) ? plan.target : targets[0];
    if (target) {
      state.targetId = target.id;
      await wait(320);
      await new Promise((resolve) => attackWith(unit, target, resolve));
      state.targetId = null;
      await wait(420);
    }
    if (checkEnd()) { state.actingId = null; return; }
  }
  state.actingId = null;
  state.turn += 1;
  state.phase = 'player';
  for (const u of state.units) { u.acted = false; u.movedTiles = 0; }
  // Keeps heal their holder at the start of your turn.
  for (const u of aliveOf(state.units, 'player')) {
    if (MAP[u.y][u.x] === 'K' && u.hp < u.maxHp) {
      const healed = Math.min(4, u.maxHp - u.hp);
      u.hp += healed;
      floater(u.x, u.y, `+${healed} keep`, '#57d95e', 19);
    }
  }
  banner(`TURN ${state.turn} — YOUR MOVE`);
  sfx.turn();
  say(`Turn ${state.turn} — your move, Commander.`);
  const first = aliveOf(state.units, 'player').find((u) => !u.acted);
  if (first) select(first.id);
}

function endTurn() {
  if (state.screen !== 'play' || state.phase !== 'player' || state.busy) return;
  state.busy = true;
  enemyPhase().finally(() => { state.busy = false; });
}

function restart() {
  const shot = state.shotMode;
  state = freshState();
  state.screen = 'play';
  banner('TURN 1 — YOUR MOVE');
  say('Hold the ford — defeat all 5 River Bandits.');
  const first = aliveOf(state.units, 'player')[0];
  if (first) select(first.id);
  if (shot) state.shotMode = null;
}

const game = {
  onHover(point) {
    const tile = tileAtPoint(point);
    state.hover = tile;
    if (tile) {
      state.cursor = tile;
      const u = unitAt(state.units, tile.x, tile.y);
      state.hoverUnitId = u?.id || null;
      if (u && u.side === 'enemy' && state.selectedId) {
        const sel = byId(state.units, state.selectedId);
        if (enemiesInRange(state.units, sel).includes(u)) state.targetId = u.id;
      }
      refreshPath();
    }
  },
  onClick(point) {
    if (state.screen === 'start') { restart(); return; }
    if (state.screen === 'end') { restart(); return; }
    const btn = buttonAtPoint(point);
    if (btn === 'end') return endTurn();
    if (btn === 'restart') return restart();
    if (btn === 'wait' && state.phase === 'player') return waitSelected();
    if (state.phase !== 'player' || state.busy) return;
    const tile = tileAtPoint(point);
    if (!tile) return;
    state.cursor = tile;
    const clicked = unitAt(state.units, tile.x, tile.y);
    const selected = byId(state.units, state.selectedId);
    if (selected && clicked && clicked.side === 'enemy'
      && enemiesInRange(state.units, selected).includes(clicked)) {
      if (state.targetId === clicked.id || state.hasMoved) {
        const attacker = selected;
        state.targetId = clicked.id;
        attackWith(attacker, clicked, () => endUnitTurn(attacker));
      } else {
        // Attacking without moving first is allowed.
        const attacker = selected;
        state.targetId = clicked.id;
        attackWith(attacker, clicked, () => endUnitTurn(attacker));
      }
      return;
    }
    if (clicked && clicked.side === 'player' && !clicked.acted) {
      if (state.selectedId === clicked.id && state.hasMoved) return waitSelected();
      select(clicked.id); sfx.select(); return;
    }
    if (selected && !state.hasMoved && state.moveRange?.has(tileKey(tile.x, tile.y))) {
      moveSelectedTo(tile.x, tile.y);
    }
  },
  onCancel() {
    if (state.screen === 'play' && state.phase === 'player') undoMove();
  },
  onKey(key) {
    if (key === 'm') {
      setMuted(!isMuted()); state.muted = isMuted();
      say(state.muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    if (state.screen === 'start' && (key === 'enter' || key === ' ')) return restart();
    if (state.screen === 'end' && (key === 'r' || key === 'enter')) return restart();
    if (state.screen !== 'play') return;
    if (key === 'r') return restart();
    if (state.phase !== 'player' || state.busy) return;
    const dirs = { arrowup: [0, -1], w: null, arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0], a: [-1, 0], d: [1, 0], s: [0, 1] };
    if (key === 'e') return endTurn();
    if (key === 'w') return waitSelected();
    if (key === 'escape') return undoMove();
    if (key === 'tab') {
      const ready = aliveOf(state.units, 'player').filter((u) => !u.acted);
      if (ready.length) {
        const idx = ready.findIndex((u) => u.id === state.selectedId);
        select(ready[(idx + 1) % ready.length].id);
      }
      return;
    }
    if (dirs[key]) {
      const [dx, dy] = dirs[key];
      state.cursor = {
        x: Math.max(0, Math.min(9, state.cursor.x + dx)),
        y: Math.max(0, Math.min(7, state.cursor.y + dy)),
      };
      state.hover = state.cursor;
      refreshPath();
      return;
    }
    if (key === 'enter' || key === ' ') {
      const { x, y } = state.cursor;
      const clicked = unitAt(state.units, x, y);
      const selected = byId(state.units, state.selectedId);
      if (selected && state.targetId && clicked?.id === state.targetId) {
        const target = clicked;
        attackWith(selected, target, () => endUnitTurn(selected));
      } else if (clicked && clicked.side === 'player' && !clicked.acted) {
        select(clicked.id);
      } else if (selected && !state.hasMoved && state.moveRange?.has(tileKey(x, y))) {
        moveSelectedTo(x, y);
      } else if (selected && clicked?.side === 'enemy'
        && enemiesInRange(state.units, selected).includes(clicked)) {
        state.targetId = clicked.id;
      }
    }
  },
};

function resize() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = VIEW_W; canvas.height = VIEW_H;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();
bindInput(canvas, game);

const shot = params.get('shot');
if (shot) {
  state.time = 1200;
  applyShot(state, shot, { select, refreshPath });
} else {
  const first = aliveOf(state.units, 'player')[0];
  if (first) { state.selectedId = first.id; }
}

function frame(now) {
  if (!state.shotMode) state.time = now;
  else state.time = 1200 + (now % 4000) / 8; // gentle idle motion, stable layout
  state.floaters = state.floaters.filter((f) => state.time - f.born < 1700 || state.shotMode);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
