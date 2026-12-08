// Scoreboard, clock, the two fuse meters, big calls, and the title and full-time cards.
import { FUSE_MAX, SCREEN, TEAMS } from '../config.js';
import { minuteOf } from '../match.js';

function text(ctx, value, x, y, size, colour, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

function panel(ctx, x, y, w, h, colour, radius = 12) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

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
  text(ctx, `${String(minuteOf(match)).padStart(2, '0')}'  ·  ${match.half === 1 ? '1ST' : '2ND'} HALF`, 640, 76, 19, '#ffe66b');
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

export function drawBanner(ctx, match) {
  const b = match.banner;
  if (!b.text || b.age > b.life || match.phase === 'fulltime') return;
  const big = b.text === 'GOAL!';
  const pop = Math.min(1, b.age * 7);
  ctx.save();
  // the goal call sits low and to the side of the action the goal camera is showing
  ctx.translate(big ? (match.ball.x < 50 ? 930 : 350) : 640, big ? 630 : 160);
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
    const size = b.text === 'FUSE SHOT!' ? 58 : 32;
    ctx.font = `900 ${size}px system-ui, sans-serif`;
    const w = Math.max(260, ctx.measureText(b.text).width + 80);
    panel(ctx, -w / 2, -size, w, size * 2 + 6, 'rgba(14,8,28,0.88)');
    text(ctx, b.text, 0, b.sub ? -size * 0.25 : 0, size, TEAMS[b.side].shirt);
    if (b.sub) text(ctx, b.sub, 0, size * 0.62, 18, '#fff', 'center', 700);
  }
  ctx.restore();
}

export function drawTitle(ctx) {
  panel(ctx, 0, 0, SCREEN.width, SCREEN.height, 'rgba(10,6,24,0.55)', 0);
  panel(ctx, 170, 120, 940, 560, 'rgba(18,10,36,0.95)', 28);
  text(ctx, 'FUSE FOOTBALL', 640, 205, 92, '#ffb13d');
  text(ctx, 'Five-a-side under the harbour lights. Build the move, then let it burn.', 640, 275, 23, '#f3e9dc', 'center', 600);
  const steps = [['PASS', '#8f7bd0'], ['PASS', '#c96fa0'], ['PASS', '#ff8a3d'], ['BOOM!', '#ffd23f']];
  steps.forEach(([word, colour], i) => {
    const x = 245 + i * 205;
    panel(ctx, x, 320, 170, 84, colour, 16);
    text(ctx, word, x + 85, 363, 36, '#1b0e10');
    if (i < 3) text(ctx, '▶', x + 188, 363, 26, '#fff');
  });
  text(ctx, 'Three passes without losing the ball light the fuse: a faster shot keepers struggle to hold.', 640, 440, 20, '#fff', 'center', 600);
  text(ctx, 'Sprinting and pressing drain stamina. Tired legs run slower and shoot wider.', 640, 472, 20, '#c9bfe6', 'center', 600);
  text(ctx, 'WASD run · SHIFT sprint · CLICK pass · RIGHT CLICK lob · hold SPACE shoot (aim with mouse)', 640, 528, 19, '#ffe66b', 'center', 700);
  text(ctx, 'E call a press · F tackle · Q switch player · M mute · P pause', 640, 558, 19, '#ffe66b', 'center', 700);
  panel(ctx, 410, 595, 460, 60, '#ff6a2b', 14);
  text(ctx, 'CLICK OR PRESS ENTER TO KICK OFF', 640, 626, 23, '#1b0e10');
}

export function drawFullTime(ctx, match) {
  const [a, b] = match.teams;
  panel(ctx, 0, 100, SCREEN.width, 664, 'rgba(10,6,24,0.45)', 0);
  panel(ctx, 280, 150, 720, 560, 'rgba(18,10,36,0.96)', 26);
  const won = a.score === b.score ? 'HONOURS EVEN' : `${(a.score > b.score ? TEAMS[0] : TEAMS[1]).long.toUpperCase()} WIN`;
  text(ctx, 'FULL TIME', 640, 205, 30, '#c9bfe6');
  text(ctx, won, 640, 258, 46, '#ffe66b');
  text(ctx, `${a.score} - ${b.score}`, 640, 345, 108, '#fff');
  text(ctx, TEAMS[0].name, 420, 345, 38, TEAMS[0].shirt);
  text(ctx, TEAMS[1].name, 860, 345, 38, TEAMS[1].shirt);
  const total = a.held + b.held || 1;
  const rows = [
    ['Possession %', Math.round((a.held / total) * 100), Math.round((b.held / total) * 100)],
    ['Shots', a.shots, b.shots],
    ['On target', a.onTarget, b.onTarget],
    ['Passes completed', a.passes, b.passes],
    ['Longest fuse', a.bestChain, b.bestChain],
  ];
  rows.forEach(([label, x, y], i) => {
    const row = 430 + i * 42;
    const share = x + y ? x / (x + y) : 0.5;
    panel(ctx, 430, row + 11, 420 * share, 7, TEAMS[0].shirt, 3);
    panel(ctx, 430 + 420 * share, row + 11, 420 * (1 - share), 7, TEAMS[1].shirt, 3);
    text(ctx, x, 355, row, 28, '#fff');
    text(ctx, label, 640, row - 4, 20, '#e9e0ff', 'center', 700);
    text(ctx, y, 925, row, 28, '#fff');
  });
  text(ctx, 'Press ENTER for a rematch', 640, 674, 22, '#ffb13d');
}
