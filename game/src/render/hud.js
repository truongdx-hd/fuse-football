// Scoreboard, clock, cards, the two fuse meters, squad stamina, key help and big calls.
import { FUSE_MAX, SCREEN, TEAMS } from '../config.js';
import { minuteOf } from '../match.js';
import { text, panel } from './draw.js';

function drawFuse(ctx, match, side) {
  const team = match.teams[side];
  const left = side === 0;
  const x = left ? 150 : 850;
  const burning = !match.ball.owner && match.ball.heat >= FUSE_MAX && match.ball.last.side === side;
  const lit = team.chain >= FUSE_MAX || burning;
  panel(ctx, x, 14, 280, 66, lit ? '#7a1f05' : 'rgba(12,8,24,0.85)');
  text(ctx, lit ? 'FUSE LIT — SHOOT!' : `${TEAMS[side].name} FUSE`, x + 140, 31, 18, lit ? '#ffe66b' : '#fff');
  for (let i = 0; i < FUSE_MAX; i++) {
    const on = burning || team.chain > i;
    const bx = x + 20 + i * 84;
    panel(ctx, bx, 47, 72, 22, on ? (lit ? '#ffd23f' : TEAMS[side].shirt) : '#3a2f50', 6);
    text(ctx, on ? 'PASS ✓' : `PASS ${i + 1}`, bx + 36, 59, 13, on ? '#1b0e10' : '#a99cc4');
  }
}

export function drawScoreboard(ctx, match) {
  drawFuse(ctx, match, 0);
  drawFuse(ctx, match, 1);
  panel(ctx, 442, 8, 396, 82, '#0c0818');
  panel(ctx, 450, 16, 116, 44, TEAMS[0].shirt, 8);
  panel(ctx, 714, 16, 116, 44, TEAMS[1].shirt, 8);
  text(ctx, TEAMS[0].name, 508, 39, 25, '#240b04');
  text(ctx, TEAMS[1].name, 772, 39, 25, '#04222c');
  text(ctx, `${match.teams[0].score} - ${match.teams[1].score}`, 640, 40, 46, '#fff');
  const period = ['1ST HALF', '2ND HALF', 'GOLDEN GOAL'][match.half - 1];
  text(ctx, `${String(minuteOf(match)).padStart(2, '0')}'  ·  ${period}`, 640, 76, 19, '#ffe66b');
  panel(ctx, 442, 94, 396, 28, 'rgba(12,8,24,0.9)', 7);
  text(ctx, `${match.title}  ·  ${match.level.name}`, 640, 109, 16, '#ffb13d');
  // cards shown so far, beside each team's name
  match.teams.forEach((team, side) => {
    const cards = [...Array(team.yellows).fill('#ffe11f'), ...Array(team.reds).fill('#ff2434')];
    cards.slice(0, 5).forEach((colour, i) => panel(ctx, side === 0 ? 444 + i * 15 : 825 - i * 15, 62, 11, 16, colour, 2));
  });
}

// Both squads' legs, side by side; the header turns red while that team is pressing.
export function drawStaminaBoards(ctx, match) {
  if (match.phase === 'goal' || match.phase === 'fulltime') return;
  match.teams.forEach((team, side) => {
    const x = side === 0 ? 8 : 1010;
    const pressing = team.press && match.ball.owner && match.ball.owner.side !== side;
    panel(ctx, x, 624, 262, 134, 'rgba(12,8,24,0.86)');
    if (pressing) panel(ctx, x, 624, 262, 32, '#ff2e63');
    text(ctx, pressing ? `${TEAMS[side].name} PRESSING!` : `${TEAMS[side].name} STAMINA`, x + 131, 641, 20, pressing ? '#fff' : TEAMS[side].shirt);
    match.players.filter((p) => p.side === side && p.role !== 'keeper').forEach((p, i) => {
      const y = 670 + i * 23;
      text(ctx, `${p.number} ${p.name}`, x + 12, y, 16, '#fff', 'left', 800);
      panel(ctx, x + 112, y - 8, 138, 16, '#3a2f50', 5);
      panel(ctx, x + 112, y - 8, Math.max(6, 138 * p.stamina), 16, p.stamina > 0.55 ? '#8dff6a' : p.stamina > 0.28 ? '#ffd23f' : '#ff4d4d', 5);
    });
  });
}

export function drawControls(ctx) {
  panel(ctx, 0, 764, SCREEN.width, 36, 'rgba(10,7,20,0.92)', 0);
  const keys = [['WASD', 'run'], ['SHIFT', 'sprint'], ['CLICK', 'pass to pointer'], ['RIGHT CLICK', 'lob'], ['HOLD SPACE', 'shoot'], ['E', 'team press'], ['F', 'tackle'], ['Q', 'switch']];
  let x = 22;
  for (const [key, what] of keys) {
    ctx.font = '900 14px system-ui, sans-serif';
    const kw = ctx.measureText(key).width + 12;
    panel(ctx, x, 772, kw, 21, '#f3e9dc', 5);
    text(ctx, key, x + kw / 2, 783, 14, '#1b1030');
    x += kw + 6;
    text(ctx, what, x, 783, 15, '#e9e0ff', 'left', 600);
    ctx.font = '600 15px system-ui, sans-serif';
    x += ctx.measureText(what).width + 20;
  }
}

// The broadcast card for a lit shot: who built it, what the fuse added, and what else the game holds.
export function drawMoveCard(ctx, match) {
  const move = match.move;
  if (!move || match.phase !== 'play' || match.time - move.at > 1.4) return;
  panel(ctx, 278, 640, 724, 118, 'rgba(14,8,28,0.94)');
  panel(ctx, 278, 640, 724, 6, TEAMS[move.side].shirt, 3);
  text(ctx, move.names.join('  ▸  '), 640, 670, 34, '#ffe66b');
  text(ctx, `POWER +${move.boost}  ·  KEEPER ${move.delay}s LATE`, 640, 710, 32, '#fff');
  text(ctx, '8-CLUB CUP · FOULS · CARDS · PENALTIES · CORNERS', 640, 743, 22, '#ffb13d');
}

export function drawBanner(ctx, match) {
  const b = match.banner;
  if (!b.text || b.age > b.life || match.phase === 'fulltime') return;
  const big = b.text === 'GOAL!';
  const pop = Math.min(1, b.age * 7);
  ctx.save();
  // the goal call sits low and to the side of the action the goal camera is showing
  ctx.translate(big ? (match.ball.x < 50 ? 930 : 350) : 640, big ? 630 : 188);
  ctx.scale(0.6 + pop * 0.4, 0.6 + pop * 0.4);
  if (big) {
    panel(ctx, -300, -100, 600, 214, 'rgba(14,8,28,0.84)', 24);
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#fff';
    ctx.font = '900 150px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(b.text, 0, -18);
    text(ctx, b.text, 0, -18, 150, TEAMS[b.side].shirt);
    text(ctx, b.sub, 0, 84, 30, '#ffe66b');
  } else {
    const card = b.text === 'YELLOW CARD' ? '#ffe11f' : b.text === 'RED CARD' ? '#ff2434' : null;
    const size = card || b.text === 'PENALTY!' ? 54 : b.text === 'FUSE SHOT!' ? 58 : 32;
    ctx.font = `900 ${size}px system-ui, sans-serif`;
    let w = Math.max(260, ctx.measureText(b.text).width + 80);
    ctx.font = '800 27px system-ui, sans-serif';
    if (b.sub) w = Math.max(w, ctx.measureText(b.sub).width + 40);
    panel(ctx, -w / 2, -size, w, size * 2 + 6, 'rgba(14,8,28,0.88)');
    text(ctx, b.text, 0, b.sub ? -size * 0.25 : 0, size, card ?? TEAMS[b.side].shirt);
    if (card) panel(ctx, -w / 2 - 62, -size, 46, size * 2 + 6, card, 6);
    if (b.sub) text(ctx, b.sub, 0, size * 0.66, size > 40 ? 27 : 20, '#fff', 'center', 800);
  }
  ctx.restore();
}
