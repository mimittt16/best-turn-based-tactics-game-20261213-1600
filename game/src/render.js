// All canvas drawing: board, terrain, unit silhouettes, HUD, panels, overlays.
import {
  VIEW_W, VIEW_H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, PANEL_W, CLASSES, TEAM,
} from './config.js';
import { MAP, terrainAt, tileKey } from './map.js';
import { previewAttack } from './combat.js';
import { aliveOf, byId, unitAt } from './units.js';

export const BUTTONS = [
  { id: 'end', label: 'END TURN  (E)', x: PANEL_X + 16, y: 646, w: 224, h: 52 },
  { id: 'wait', label: 'WAIT  (W)', x: PANEL_X + 252, y: 646, w: 110, h: 52 },
  { id: 'restart', label: 'RESTART', x: PANEL_X + 374, y: 646, w: 114, h: 52 },
];

const tilePx = (x, y) => ({ px: BOARD_X + x * TILE, py: BOARD_Y + y * TILE });

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = 'rgba(16,24,34,0.92)') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#f4ead8', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawTerrainTile(ctx, x, y, t) {
  const { px, py } = tilePx(x, y);
  const ch = MAP[y][x];
  const checker = (x + y) % 2 === 0;
  if (ch === '~') {
    ctx.fillStyle = checker ? '#1d6f9e' : '#1a648f';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,235,255,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + Math.sin(t / 500 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 24, wy - 5, px + 38, wy);
      ctx.quadraticCurveTo(px + 52, wy + 5, px + 64, wy);
      ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = '#1d6f9e'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#a4713d'; ctx.fillRect(px + 3, py + 6, TILE - 6, TILE - 12);
    ctx.fillStyle = '#8a5a2e';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 6, py + 12 + i * 15, TILE - 12, 4);
    ctx.fillStyle = '#6e4520';
    ctx.fillRect(px + 3, py + 4, 6, TILE - 8); ctx.fillRect(px + TILE - 9, py + 4, 6, TILE - 8);
  } else {
    ctx.fillStyle = checker ? '#7fa653' : '#74994b';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(255,255,220,0.07)';
    ctx.fillRect(px, py, TILE, 5);
    if (ch === 'F') {
      const trees = [[20, 44, 17], [46, 38, 21], [34, 56, 14]];
      for (const [tx, ty, r] of trees) {
        ctx.fillStyle = '#5d3d1e'; ctx.fillRect(px + tx - 3, py + ty, 6, 12);
        ctx.fillStyle = '#2e6b34';
        ctx.beginPath(); ctx.arc(px + tx, py + ty - 6, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3d8a44';
        ctx.beginPath(); ctx.arc(px + tx - 5, py + ty - 13, r * 0.62, 0, Math.PI * 2); ctx.fill();
      }
    } else if (ch === 'M') {
      ctx.fillStyle = '#6b6f78';
      ctx.beginPath();
      ctx.moveTo(px + 6, py + 62); ctx.lineTo(px + 36, py + 10); ctx.lineTo(px + 66, py + 62);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#565b64';
      ctx.beginPath();
      ctx.moveTo(px + 36, py + 10); ctx.lineTo(px + 66, py + 62); ctx.lineTo(px + 36, py + 62);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2f5f7';
      ctx.beginPath();
      ctx.moveTo(px + 27, py + 24); ctx.lineTo(px + 36, py + 10); ctx.lineTo(px + 45, py + 24);
      ctx.lineTo(px + 39, py + 20); ctx.lineTo(px + 35, py + 27); ctx.lineTo(px + 31, py + 20);
      ctx.closePath(); ctx.fill();
    } else if (ch === 'K') {
      ctx.fillStyle = '#c9b18a'; ctx.fillRect(px + 14, py + 18, 44, 44);
      ctx.fillStyle = '#b39a6d';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 14 + i * 12, py + 10, 8, 12);
      ctx.fillStyle = '#7a4a26'; ctx.fillRect(px + 30, py + 40, 13, 22);
      ctx.fillStyle = '#31435c'; ctx.fillRect(px + 24, py + 26, 9, 11); ctx.fillRect(px + 42, py + 26, 9, 11);
      ctx.strokeStyle = '#8a6f45'; ctx.lineWidth = 2; ctx.strokeRect(px + 14, py + 18, 44, 44);
    }
  }
  ctx.strokeStyle = 'rgba(30,45,25,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// Distinct class silhouettes: shield+sword, bow, staff+hat, horse+lance, spear, axe.
export function drawUnitFigure(ctx, unit, cx, cy, scale = 1, t = 0) {
  const team = TEAM[unit.side];
  const s = scale * (unit.weapon === 'axe' ? 1.12 : 1);
  const bob = Math.sin(t / 420 + unit.x * 1.7 + unit.y) * 1.6 * scale;
  cy += bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 24, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.main; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 23, 21, 7, 0, 0, Math.PI * 2); ctx.stroke();

  if (unit.weapon === 'lance') { // horse
    ctx.fillStyle = unit.side === 'player' ? '#8a5a33' : '#4d4038';
    ctx.beginPath(); ctx.ellipse(-2, 12, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(19, 2, 9, 6, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 5;
    for (const lx of [-16, -7, 8, 15]) {
      ctx.beginPath(); ctx.moveTo(lx, 18); ctx.lineTo(lx - 2, 28); ctx.stroke();
    }
    ctx.strokeStyle = '#2e2015'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-22, 8); ctx.quadraticCurveTo(-30, 18, -26, 27); ctx.stroke();
  }
  // cloak / body
  const bodyTop = unit.weapon === 'lance' ? -16 : -8;
  ctx.fillStyle = team.cloth;
  ctx.beginPath();
  ctx.moveTo(-13, 24); ctx.lineTo(-9, bodyTop); ctx.lineTo(9, bodyTop); ctx.lineTo(13, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = team.main;
  ctx.beginPath();
  ctx.moveTo(-9, bodyTop); ctx.lineTo(9, bodyTop); ctx.lineTo(11, 8); ctx.lineTo(-11, 8);
  ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(0, bodyTop - 8, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath(); ctx.arc(0, bodyTop - 11, 8.5, Math.PI, Math.PI * 2); ctx.fill();

  ctx.lineCap = 'round';
  if (unit.weapon === 'sword') {
    ctx.fillStyle = '#c8ccd4'; // helmet
    ctx.beginPath(); ctx.arc(0, bodyTop - 10, 9.5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = team.light; ctx.fillRect(-2, bodyTop - 26, 4, 9); // plume
    ctx.fillStyle = '#9aa3b2'; // shield
    rr(ctx, -24, -6, 15, 24, 5); ctx.fill();
    ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = team.main; ctx.fillRect(-19, -2, 5, 16);
    ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 4; // sword
    ctx.beginPath(); ctx.moveTo(13, 6); ctx.lineTo(27, -16); ctx.stroke();
    ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(9, 2); ctx.lineTo(17, 10); ctx.stroke();
  } else if (unit.weapon === 'bow') {
    ctx.fillStyle = '#2e6b34'; // hood
    ctx.beginPath(); ctx.arc(0, bodyTop - 9, 10, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 3.5; // bow
    ctx.beginPath(); ctx.arc(16, -2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.4;
    const bx = 16 + Math.cos(1.25) * 17;
    ctx.beginPath(); ctx.moveTo(bx, -2 - Math.sin(1.25) * 17); ctx.lineTo(bx, -2 + Math.sin(1.25) * 17); ctx.stroke();
    ctx.strokeStyle = '#d8c9a3'; ctx.lineWidth = 2.4; // arrow
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(30, -2); ctx.stroke();
  } else if (unit.weapon === 'staff') {
    ctx.fillStyle = unit.side === 'player' ? '#274b73' : '#4a2140'; // pointed hat
    ctx.beginPath();
    ctx.moveTo(-13, bodyTop - 12); ctx.lineTo(3, bodyTop - 36); ctx.lineTo(13, bodyTop - 12);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-15, bodyTop - 14, 30, 4);
    ctx.strokeStyle = '#6e4520'; ctx.lineWidth = 3.5; // staff
    ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(20, -24); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(20, -27, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe6b0';
    ctx.beginPath(); ctx.arc(20, -27, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.weapon === 'lance') {
    ctx.strokeStyle = '#d8c9a3'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(34, -20); ctx.stroke();
    ctx.fillStyle = '#e8ecf2';
    ctx.beginPath(); ctx.moveTo(34, -20); ctx.lineTo(28, -18); ctx.lineTo(32, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = team.main; // pennant
    ctx.beginPath(); ctx.moveTo(28, -15); ctx.lineTo(16, -11); ctx.lineTo(27, -7); ctx.closePath(); ctx.fill();
  } else if (unit.weapon === 'spear') {
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(15, 24); ctx.lineTo(19, -28); ctx.stroke();
    ctx.fillStyle = '#e8ecf2';
    ctx.beginPath(); ctx.moveTo(19, -36); ctx.lineTo(14, -26); ctx.lineTo(24, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9aa3b2';
    rr(ctx, -23, 0, 13, 19, 6); ctx.fill();
    ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  } else if (unit.weapon === 'axe') {
    ctx.strokeStyle = '#5d3d1e'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(12, 14); ctx.lineTo(24, -18); ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(24, -24); ctx.quadraticCurveTo(40, -16, 34, -2);
    ctx.quadraticCurveTo(28, -10, 22, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2a1c'; // horns
    ctx.beginPath(); ctx.moveTo(-8, bodyTop - 14); ctx.lineTo(-16, bodyTop - 22); ctx.lineTo(-5, bodyTop - 8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, bodyTop - 14); ctx.lineTo(16, bodyTop - 22); ctx.lineTo(5, bodyTop - 8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, state, unit, t) {
  const { px, py } = tilePx(unit.x, unit.y);
  const cx = px + TILE / 2; const cy = py + TILE / 2 + 4;
  if (state.selectedId === unit.id) {
    const pulse = 3 + Math.sin(t / 180) * 1.5;
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = pulse;
    rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 10); ctx.stroke();
  }
  if (state.targetId === unit.id) {
    ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 4;
    rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 10); ctx.stroke();
    text(ctx, '▼', cx, py - 2, 20, '#ff5040', 'center');
  }
  ctx.save();
  if (unit.acted && unit.side === 'player' && state.phase === 'player') ctx.globalAlpha = 0.55;
  drawUnitFigure(ctx, unit, cx, cy, 0.92, t);
  ctx.restore();
  // name + HP bar
  ctx.fillStyle = 'rgba(10,16,22,0.78)';
  rr(ctx, px + 5, py + TILE - 17, TILE - 10, 14, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#57d95e' : frac > 0.25 ? '#ffb347' : '#ff5040';
  rr(ctx, px + 7, py + TILE - 13, (TILE - 14) * frac, 6, 3); ctx.fill();
  text(ctx, `${unit.name} ${unit.hp}`, cx, py + 9, 13, '#ffffff', 'center');
}

function drawOverlays(ctx, state) {
  if (state.moveRange) {
    for (const node of state.moveRange.values()) {
      const occ = unitAt(state.units, node.x, node.y);
      if (occ && occ.id !== state.selectedId) continue;
      const { px, py } = tilePx(node.x, node.y);
      ctx.fillStyle = 'rgba(64,170,255,0.34)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,220,255,0.8)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  for (const tile of state.attackTiles || []) {
    const { px, py } = tilePx(tile.x, tile.y);
    ctx.fillStyle = 'rgba(255,70,50,0.30)';
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(255,150,130,0.85)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    text(ctx, '✕', px + TILE - 11, py + 11, 15, 'rgba(255,210,200,0.95)', 'center');
  }
  if (state.pathPreview && state.pathPreview.length > 1) {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
    ctx.beginPath();
    state.pathPreview.forEach((p, i) => {
      const { px, py } = tilePx(p.x, p.y);
      if (i === 0) ctx.moveTo(px + TILE / 2, py + TILE / 2);
      else ctx.lineTo(px + TILE / 2, py + TILE / 2);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const last = state.pathPreview[state.pathPreview.length - 1];
    const { px, py } = tilePx(last.x, last.y);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 7, 0, Math.PI * 2); ctx.fill();
  }
  if (state.cursor) {
    const { px, py } = tilePx(state.cursor.x, state.cursor.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5;
    rr(ctx, px + 1, py + 1, TILE - 2, TILE - 2, 8); ctx.stroke();
  }
}

function drawTopBar(ctx, state) {
  panel(ctx, 12, 10, VIEW_W - 24, 62, 'rgba(14,22,32,0.96)');
  text(ctx, '⚔ EMBERFALL TACTICS', 28, 32, 27, '#ffd98a');
  text(ctx, 'Hold the Ford — defeat all 5 River Bandits', 28, 57, 15, '#cfe3ee', 'left', 400);
  const phase = state.screen !== 'play' ? '' : state.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN';
  text(ctx, `TURN ${state.turn}`, 620, 32, 26, '#ffffff', 'center');
  if (phase) {
    ctx.fillStyle = state.phase === 'player' ? '#1593a2' : '#d94f30';
    rr(ctx, 540, 46, 160, 22, 11); ctx.fill();
    text(ctx, phase, 620, 57, 15, '#ffffff', 'center');
  }
  const p = aliveOf(state.units, 'player').length;
  const e = aliveOf(state.units, 'enemy').length;
  text(ctx, `Ember Company  ${p} / 5`, 900, 32, 19, '#7fe3ea', 'center');
  text(ctx, `River Bandits  ${e} / 5`, 1130, 32, 19, '#ffb08a', 'center');
  text(ctx, state.muted ? 'M: sound off' : 'M: sound on', 1015, 57, 14, '#9fb6c4', 'center', 400);
}

function drawUnitCard(ctx, state, x, y, w) {
  const unit = byId(state.units, state.selectedId)
    || byId(state.units, state.hoverUnitId)
    || aliveOf(state.units, 'player').find((u) => !u.acted)
    || state.units[0];
  panel(ctx, x, y, w, 148);
  const team = TEAM[unit.side];
  ctx.fillStyle = team.dark;
  rr(ctx, x + 12, y + 12, 104, 124, 10); ctx.fill();
  drawUnitFigure(ctx, unit, x + 64, y + 72, 1.45, state.time);
  text(ctx, `${unit.name} — ${CLASSES[unit.cls].label}`, x + 132, y + 30, 25, '#ffffff');
  text(ctx, CLASSES[unit.cls].blurb, x + 132, y + 56, 15, '#bcd2df', 'left', 400);
  const ground = terrainAt(unit.x, unit.y);
  text(ctx, `HP ${unit.hp}/${unit.maxHp}   ATK ${unit.atk}   DEF ${unit.def}   MOV ${unit.mov}   RNG ${unit.minR}–${unit.maxR}`,
    x + 132, y + 86, 18, '#ffd98a');
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, x + 132, y + 102, w - 152, 13, 6); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57d95e' : frac > 0.25 ? '#ffb347' : '#ff5040';
  rr(ctx, x + 132, y + 102, (w - 152) * frac, 13, 6); ctx.fill();
  text(ctx, `Standing on ${ground.name}: DEF +${ground.def}, avoid +${ground.avoid}%${unit.acted && unit.side === 'player' ? '  ·  already acted' : ''}`,
    x + 132, y + 132, 15, '#cfe3ee', 'left', 400);
  return unit;
}

function drawPreview(ctx, state, x, y, w) {
  const attacker = byId(state.units, state.selectedId);
  const defender = byId(state.units, state.targetId);
  panel(ctx, x, y, w, 118, 'rgba(52,22,16,0.95)');
  if (!attacker || !defender) {
    text(ctx, 'DAMAGE PREVIEW', x + 16, y + 24, 17, '#ffb08a');
    text(ctx, state.phase === 'player'
      ? 'Select a unit: blue = move range, red ✕ = attack range.'
      : 'The bandits are moving… watch the bridge.',
    x + 16, y + 56, 17, '#f4ead8', 'left', 400);
    text(ctx, 'Forest +2 DEF/20% avoid · Keep +3 DEF, heals 4 · One bridge crosses.',
      x + 16, y + 86, 15, '#c9b8a3', 'left', 400);
    return;
  }
  const p = previewAttack(attacker, defender);
  text(ctx, `⚔ ${attacker.name}  →  ${defender.name}   (${p.ground})`, x + 16, y + 24, 21, '#ffffff');
  text(ctx, `Damage ${p.damage}${p.charge ? ` (incl. +${p.charge} charge)` : ''}    Hit ${p.hit}%    ${defender.name} HP ${defender.hp} → ${Math.max(0, defender.hp - p.damage)}${p.damage >= defender.hp ? '  ☠ LETHAL' : ''}`,
    x + 16, y + 56, 19, '#ffd98a');
  text(ctx, p.counter
    ? `Counter ${p.counter.damage} dmg at ${p.counter.hit}% if ${defender.name} survives · Click/Enter attack · Esc undo`
    : `No counter — ${defender.name} cannot reach back · Click/Enter attack · Esc undo`,
  x + 16, y + 90, 15.5, '#f0d9c8', 'left', 400);
}

function drawTurnOrder(ctx, state, x, y, w) {
  panel(ctx, x, y, w, 196);
  text(ctx, 'TURN ORDER', x + 16, y + 22, 17, '#ffd98a');
  text(ctx, state.phase === 'player' ? 'Your phase — every unit acts once' : 'Enemy phase',
    x + w - 16, y + 22, 14, '#9fb6c4', 'right', 400);
  const order = [...state.units].sort((a, b) => (a.side === b.side ? 0 : a.side === 'player' ? -1 : 1));
  order.forEach((u, i) => {
    const col = i % 2; const row = Math.floor(i / 2);
    const ux = x + 16 + col * (w / 2); const uy = y + 50 + row * 25;
    const active = state.selectedId === u.id || state.actingId === u.id;
    if (active) {
      ctx.fillStyle = 'rgba(255,217,77,0.20)';
      rr(ctx, ux - 6, uy - 13, w / 2 - 16, 26, 7); ctx.fill();
    }
    ctx.fillStyle = TEAM[u.side].main;
    ctx.beginPath(); ctx.arc(ux + 7, uy, 7, 0, Math.PI * 2); ctx.fill();
    const done = u.side === 'player' ? u.acted : state.phase === 'player';
    const label = `${u.name} · ${CLASSES[u.cls].label}  ${u.alive ? `${u.hp}hp` : '☠'}`;
    text(ctx, label, ux + 22, uy, 15.5,
      !u.alive ? '#7d8894' : done && u.side === 'player' ? '#8fa5b3' : '#f4ead8', 'left', active ? 800 : 500);
    if (!u.alive) {
      ctx.strokeStyle = '#7d8894'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(ux + 20, uy); ctx.lineTo(ux + 20 + ctx.measureText(label).width, uy); ctx.stroke();
    }
  });
  const logY = y + 196 - 24;
  text(ctx, state.log[state.log.length - 1] || '', x + 16, logY, 14.5, '#a9c6d4', 'left', 400);
}

function drawSidePanel(ctx, state) {
  drawUnitCard(ctx, state, PANEL_X, 84, PANEL_W);
  drawPreview(ctx, state, PANEL_X, 244, PANEL_W);
  drawTurnOrder(ctx, state, PANEL_X, 374, PANEL_W);
  text(ctx, 'Click unit → blue tile moves → red enemy attacks · Tab next · Arrows+Enter',
    PANEL_X + 4, 592, 14.5, '#9fb6c4', 'left', 400);
  text(ctx, '🌲 Forest cost2 +2DEF · 🏔 Peak blocks · 🌊 River blocks · 🏰 Keep +3DEF/heal',
    PANEL_X + 4, 618, 14.5, '#9fb6c4', 'left', 400);
  for (const b of BUTTONS) {
    const enabled = state.screen === 'play'
      && (b.id === 'restart' || state.phase === 'player');
    ctx.fillStyle = b.id === 'end' && enabled ? '#1593a2' : 'rgba(38,54,72,0.95)';
    rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,150,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 17,
      enabled ? '#ffffff' : '#7d8894', 'center');
  }
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    const { px, py } = tilePx(f.x, f.y);
    const age = state.time - f.born;
    const alpha = Math.max(0, 1 - age / 1600);
    ctx.save(); ctx.globalAlpha = alpha;
    text(ctx, f.text, px + TILE / 2, py - 6 - age / 28, f.size || 24, f.color, 'center', 900);
    ctx.restore();
  }
}

function drawBanner(ctx, state) {
  if (!state.banner || state.time - state.banner.born > 1500) return;
  const age = state.time - state.banner.born;
  const alpha = age < 200 ? age / 200 : age > 1150 ? (1500 - age) / 350 : 1;
  ctx.save(); ctx.globalAlpha = Math.max(0, alpha);
  panel(ctx, 150, 300, 460, 84, state.banner.enemy ? 'rgba(90,26,14,0.94)' : 'rgba(10,62,72,0.94)');
  text(ctx, state.banner.text, 380, 342, 40, '#ffffff', 'center', 900);
  ctx.restore();
}

function drawStart(ctx, state) {
  ctx.fillStyle = 'rgba(8,14,22,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 190, 96, 900, 500, 'rgba(13,24,36,0.96)');
  text(ctx, 'EMBERFALL TACTICS', 640, 160, 58, '#ffd98a', 'center', 900);
  text(ctx, '—  H O L D   T H E   F O R D  —', 640, 208, 24, '#7fe3ea', 'center');
  text(ctx, 'River bandits are crossing at the old bridge. Your five hold the south bank:',
    640, 252, 19, '#f4ead8', 'center', 400);
  const roster = state.units.filter((u) => u.side === 'player');
  roster.forEach((u, i) => {
    const x = 300 + i * 170;
    drawUnitFigure(ctx, u, x, 340, 1.5, state.time);
    text(ctx, u.name, x, 402, 20, '#ffffff', 'center');
    text(ctx, CLASSES[u.cls].label, x, 428, 15, '#9fd8de', 'center', 400);
    text(ctx, `MOV ${u.mov} · RNG ${u.minR}–${u.maxR}`, x, 452, 14, '#9fb6c4', 'center', 400);
  });
  text(ctx, 'Blue tiles = where a unit can move · Red ✕ = where it can strike · Forest & keeps protect',
    640, 496, 17, '#cfe3ee', 'center', 400);
  ctx.fillStyle = '#1593a2';
  rr(ctx, 440, 520, 400, 56, 14); ctx.fill();
  text(ctx, '▶  CLICK OR PRESS ENTER TO BATTLE', 640, 548, 21, '#ffffff', 'center', 900);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = state.winner === 'player' ? 'rgba(8,30,26,0.62)' : 'rgba(36,10,8,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 150, 700, 420, 'rgba(13,24,36,0.97)');
  const won = state.winner === 'player';
  text(ctx, won ? '🏆 VICTORY — THE FORD HOLDS' : '☠ DEFEAT — THE FORD FALLS',
    640, 225, 40, won ? '#ffd94d' : '#ff8a70', 'center', 900);
  text(ctx, won
    ? 'Every bandit is routed. The Ember Company keeps the crossing.'
    : 'The company is broken. The bandits take the bridge… this time.',
  640, 275, 19, '#f4ead8', 'center', 400);
  const survivors = aliveOf(state.units, 'player');
  survivors.forEach((u, i) => {
    const x = 640 + (i - (survivors.length - 1) / 2) * 130;
    drawUnitFigure(ctx, u, x, 360, 1.4, state.time);
    text(ctx, `${u.name} ${u.hp}hp`, x, 418, 16, '#ffffff', 'center');
  });
  text(ctx, `Turns taken: ${state.turn}    ·    Bandits defeated: ${5 - aliveOf(state.units, 'enemy').length}/5    ·    Company standing: ${survivors.length}/5`,
    640, 462, 19, '#ffd98a', 'center');
  ctx.fillStyle = '#1593a2';
  rr(ctx, 470, 492, 340, 54, 14); ctx.fill();
  text(ctx, '↻  PLAY AGAIN  (R)', 640, 519, 21, '#ffffff', 'center', 900);
}

export function draw(ctx, state) {
  ctx.fillStyle = '#101a26';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // board frame
  panel(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, '#22303f');
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, x, y, state.time);
  }
  drawOverlays(ctx, state);
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnitOnBoard(ctx, state, u, state.time);
  drawFloaters(ctx, state);
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === 'start') drawStart(ctx, state);
  if (state.screen === 'end') drawEnd(ctx, state);
  // hover tooltip
  if (state.screen === 'play' && state.hover) {
    const { x, y } = state.hover;
    const t = terrainAt(x, y);
    const label = `${t.name}${t.passable ? ` · cost ${t.cost} · DEF +${t.def} · avoid ${t.avoid}%` : ' · impassable'}`;
    ctx.font = "600 14px Georgia, serif";
    const w = ctx.measureText(label).width + 20;
    const { px, py } = tilePx(x, y);
    panel(ctx, Math.min(px, BOARD_X + COLS * TILE - w), py - 34, w, 28, 'rgba(10,16,22,0.92)');
    text(ctx, label, Math.min(px, BOARD_X + COLS * TILE - w) + 10, py - 20, 14, '#f4ead8', 'left', 600);
  }
}

export { tileKey };
