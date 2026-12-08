// Everything drawn: stadium, pitch, players, referee, the fuse replay, boards and cup bracket.
import { PITCH, GOAL, SCREEN, TEAMS, createRandom, FUSE_MAX, minuteOf, FORMATIONS, NAMES, CLUBS, ROUNDS, LEVELS, SHAPES, SHAPE_NAMES, LENGTHS, opponentOf } from './rules.js';

export function drawLitMove(ctx, match) {
  if (!litShot(match)) return;
  const trail = match.teams[match.move.side].trail;
  // each arrow ends where the next pass was struck, so the move reads as one unbroken chain
  const legs = trail.map((leg, i) => {
    const next = trail[i + 1];
    return { a: project(leg.x1, leg.y1), b: next ? project(next.x1, next.y1) : project(leg.x2, leg.y2) };
  });
  const colour = match.move.side === 0 ? '#ffd23f' : '#c8fbff';
  ctx.lineCap = 'round';
  for (const { a, b } of legs) {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    const tip = Math.max(30, length - 14);
    for (const [width, paint] of [[15, '#1b0e10'], [8, colour]]) {
      ctx.strokeStyle = paint;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(tip - 12, 0);
      ctx.moveTo(tip - 20, -15);
      ctx.lineTo(tip, 0);
      ctx.lineTo(tip - 20, 15);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.lineCap = 'butt';
  const placed = [];
  legs.forEach(({ a, b }, index) => {
    // a one-two runs back along its own line: slide the number along until it has room
    let at = 0.5, x, y;
    for (const t of [0.45, 0.3, 0.65, 0.18, 0.8]) {
      at = t;
      x = a.x + (b.x - a.x) * at;
      y = a.y + (b.y - a.y) * at;
      if (placed.every((p) => Math.hypot(p.x - x, p.y - y) > 52)) break;
    }
    placed.push({ x, y });
    ctx.fillStyle = colour;
    ctx.strokeStyle = '#1b0e10';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 23, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b0e10';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(index + 1, x, y + 2);
  });
}

// Three columns of ties and the trophy: who you meet next and who has gone out.
export function drawBracket(ctx, cup, x, y) {
  const w = 166;
  ROUNDS.forEach((round, r) => {
    const left = x + r * (w + 22);
    text(ctx, round, left + w / 2, y, 17, r === cup.stage && !cup.champion ? '#ffd23f' : '#a99cc4');
    const field = cup.rounds[r];
    const ties = 4 >> r;
    for (let t = 0; t < ties; t++) {
      const top = y + 22 + (t + 0.5) * (304 / ties) - 33;
      for (let s = 0; s < 2; s++) {
        const result = cup.scores[r]?.[t];
        if (field) clubTag(ctx, field[t * 2 + s], left, top + s * 34, w, result?.[s], result && result[s] < result[1 - s]);
        else panel(ctx, left, top + s * 34, w, 30, '#2a2142', 6);
      }
    }
  });
  const end = cup.champion ? 'EMBER LIFT THE CUP!' : cup.out ? 'KNOCKED OUT' : 'WIN THREE TIES TO LIFT THE CUP';
  text(ctx, end, x + 271, y + 352, 20, cup.out ? '#ff8d6a' : '#ffe66b');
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

function drawFuseMeter(ctx, match, side) {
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

// The man in yellow-and-black, holding the card up when he books someone.
export function drawReferee(ctx, ref) {
  const { x, y, s } = project(ref.x, ref.y);
  const k = s * FIGURE;
  const swing = Math.hypot(ref.vx, ref.vy) > 2 ? Math.sin(ref.stride * 1.9) : 0;
  ctx.lineCap = 'round';
  limb(ctx, x - 4 * k, y - 17 * k, x + (-5 + swing * 8) * k, y, 5.5 * k, '#15151c');
  limb(ctx, x + 4 * k, y - 17 * k, x + (5 - swing * 8) * k, y, 5.5 * k, '#15151c');
  limb(ctx, x - 9 * k, y - 34 * k, x - 15 * k, y - 22 * k, 5 * k, '#e8ff3a');
  limb(ctx, x + 9 * k, y - 34 * k, x + 17 * k, y - (ref.card ? 58 : 22) * k, 5 * k, '#e8ff3a');
  ctx.fillStyle = '#e8ff3a';
  ctx.fillRect(x - 11 * k, y - 39 * k, 22 * k, 21 * k);
  ctx.fillStyle = '#15151c';
  ctx.fillRect(x - 3 * k, y - 39 * k, 6 * k, 21 * k);
  ctx.fillStyle = '#c98d62';
  ctx.beginPath();
  ctx.arc(x, y - 47 * k, 8 * k, 0, 7);
  ctx.fill();
  ctx.lineCap = 'butt';
  if (ref.card) {
    ctx.fillStyle = ref.card === 'red' ? '#ff2434' : '#ffe11f';
    ctx.strokeStyle = '#15151c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 12 * k, y - 82 * k, 15 * k, 23 * k, 3);
    ctx.fill();
    ctx.stroke();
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

// A called press: two arrows from the nearest chasers close in on the man with the ball.
export function drawPress(ctx, match) {
  const carrier = match.ball.owner;
  if (!carrier || match.phase !== 'play') return;
  const side = 1 - carrier.side;
  if (!match.teams[side].press) return;
  const c = project(carrier.x, carrier.y);
  const chasers = match.players
    .filter((p) => p.side === side && p.role !== 'keeper')
    .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y))
    .slice(0, 2);
  for (const p of chasers) drawChaseArrow(ctx, project(p.x, p.y), c);
  ctx.strokeStyle = '#ff2e63';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 40 + Math.sin(match.time * 12) * 4, 18, 0, 0, 7);
  ctx.stroke();
}

// The card for a press as it starts: who is closed down, and what the running costs.
const pressStart = { match: null, at: -1, seen: -1 };

export function drawPressCard(ctx, match) {
  const carrier = match.ball.owner;
  if (!carrier || match.phase !== 'play' || !match.teams[1 - carrier.side].press) return;
  const side = 1 - carrier.side;
  if (pressStart.match !== match || match.time - pressStart.seen > 0.2) Object.assign(pressStart, { match, at: match.time });
  pressStart.seen = match.time;
  const card = match.move && match.time - match.move.at <= 1.4;
  if (card || match.time - pressStart.at > 1.6) return;
  panel(ctx, 278, 640, 724, 118, 'rgba(14,8,28,0.94)');
  panel(ctx, 278, 640, 724, 6, TEAMS[side].shirt, 3);
  text(ctx, `${TEAMS[side].name} PRESS!`, 640, 674, 44, '#ff4d7a');
  text(ctx, `TWO CLOSE DOWN ${carrier.name.toUpperCase()}`, 640, 714, 30, '#fff');
  text(ctx, 'SPRINTING DRAINS STAMINA · TIRED SHOTS SPRAY WIDE', 640, 743, 21, '#ffb13d');
}

export function drawFullTime(ctx, match, cup) {
  const [a, b] = match.teams;
  panel(ctx, 0, 124, SCREEN.width, 640, 'rgba(10,6,24,0.55)', 0);
  panel(ctx, 24, 126, 1232, 628, 'rgba(18,10,36,0.97)', 26);
  const centre = cup ? 335 : 640;
  const won = a.score === b.score ? 'HONOURS EVEN' : `${(a.score > b.score ? TEAMS[0] : TEAMS[1]).long.toUpperCase()} WIN`;
  text(ctx, `FULL TIME · ${match.title}${match.half === 3 ? ' · GOLDEN GOAL' : ''}`, centre, 160, 21, '#c9bfe6');
  text(ctx, won, centre, 202, 36, '#ffe66b');
  text(ctx, `${a.score} - ${b.score}`, centre, 270, 88, '#fff');
  text(ctx, TEAMS[0].name, centre - 205, 270, 30, TEAMS[0].shirt);
  text(ctx, TEAMS[1].name, centre + 205, 270, 30, TEAMS[1].shirt);
  const total = a.held + b.held || 1;
  const rows = [
    ['Possession %', Math.round((a.held / total) * 100), Math.round((b.held / total) * 100)],
    ['Shots', a.shots, b.shots],
    ['Passes completed', a.passes, b.passes],
    ['Corners', a.corners, b.corners],
    ['Fouls', a.fouls, b.fouls],
    ['Yellow cards', a.yellows, b.yellows],
    ['Red cards', a.reds, b.reds],
    ['Longest fuse', a.bestChain, b.bestChain],
  ];
  rows.forEach(([label, x, y], i) => {
    const line = 345 + i * 45;
    const share = x + y ? x / (x + y) : 0.5;
    panel(ctx, centre - 190, line + 12, 380 * share, 7, TEAMS[0].shirt, 3);
    panel(ctx, centre - 190 + 380 * share, line + 12, 380 * (1 - share), 7, TEAMS[1].shirt, 3);
    text(ctx, x, centre - 245, line, 28, '#fff');
    text(ctx, label, centre, line - 4, 20, '#e9e0ff', 'center', 700);
    text(ctx, y, centre + 245, line, 28, '#fff');
  });
  if (cup) {
    text(ctx, 'HARBOUR NIGHT CUP', 920, 180, 38, '#ffb13d');
    drawBracket(ctx, cup, 649, 240);
  }
  const next = !cup ? 'rematch' : cup.champion || cup.out ? 'a new cup' : `the ${ROUNDS[cup.stage].toLowerCase()}`;
  text(ctx, `Press ENTER for ${next}`, 640, 728, 23, '#ffb13d');
}

// After a goal the camera dives into the scoring end, then pulls back for the restart.
function goalCamera(ctx, match) {
  if (match.phase !== 'goal') return;
  const age = 3 - match.wait;
  const push = Math.max(0, Math.min(1, age * 3, (2.7 - age) * 3));
  const zoom = 1 + 0.72 * push;
  const focusX = 640 + (match.ball.x < 50 ? -266 : 266) * push;
  const focusY = 400 - 62 * push; // high enough to keep the stand that is going wild in frame
  ctx.translate(640, 400);
  ctx.scale(zoom, zoom);
  ctx.translate(-focusX, -focusY);
}

// While a lit shot is in the air the camera leans in a little, keeping both goals in frame.
function fuseCamera(ctx, match) {
  const ball = match.ball;
  if (match.phase !== 'play' || ball.owner || ball.heat < 3 || !match.move) return;
  const push = Math.min(1, (match.time - match.move.at) * 9);
  ctx.translate(640, 440);
  ctx.scale(1 + 0.05 * push, 1 + 0.05 * push);
  ctx.translate(-640, -440);
}

const FAR_Y = 258;
const NEAR_Y = 738;

export function scaleAt(y) {
  return 0.86 + (y / 60) * 0.24;
}

export function project(x, y, z = 0) {
  const s = scaleAt(y);
  const t = y / 60;
  const depth = (t * (0.86 + 0.12 * t)) / 0.98;
  return { x: 640 + (x - 50) * s * 10.75, y: FAR_Y + depth * (NEAR_Y - FAR_Y) - z * s * 11.5, s };
}

// Screen point back to a spot on the grass, for aiming with the mouse.
export function unproject(sx, sy) {
  let lo = -10, hi = 70;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (project(50, mid).y < sy) lo = mid; else hi = mid;
  }
  return { x: 50 + (sx - 640) / (scaleAt(lo) * 10.75), y: lo };
}

export function tracePath(ctx, points, close = true) {
  ctx.beginPath();
  points.forEach(([x, y, z], i) => {
    const p = project(x, y, z);
    if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
  });
  if (close) ctx.closePath();
}

export function text(ctx, value, x, y, size, colour, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

export function panel(ctx, x, y, w, h, colour, radius = 12) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

export function drawPitch(ctx) {
  ctx.fillStyle = '#12452c';
  ctx.fillRect(0, 254, SCREEN.width, SCREEN.height - 254);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#2f9a4a' : '#278a42';
    tracePath(ctx, [[i * 10, 0], [i * 10 + 10, 0], [i * 10 + 10, 60], [i * 10, 60]]);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.6;
  const box = (x1, y1, x2, y2) => { tracePath(ctx, [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]); ctx.stroke(); };
  const arc = (cx, cy, r, from, to) => {
    const points = [];
    for (let i = 0; i <= 40; i++) {
      const a = from + ((to - from) * i) / 40;
      points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    tracePath(ctx, points, false);
    ctx.stroke();
  };
  box(0, 0, PITCH.length, PITCH.width);
  tracePath(ctx, [[50, 0], [50, 60]], false);
  ctx.stroke();
  arc(50, 30, 9, 0, Math.PI * 2);
  box(0, 13, 15, 47);
  box(85, 13, 100, 47);
  box(0, 19.5, 6, 40.5);
  box(94, 19.5, 100, 40.5);
  arc(11, 30, 8, -1.05, 1.05);
  arc(89, 30, 8, Math.PI - 1.05, Math.PI + 1.05);
  arc(0, 0, 2.4, 0, Math.PI / 2);
  arc(100, 0, 2.4, Math.PI / 2, Math.PI);
  arc(100, 60, 2.4, Math.PI, Math.PI * 1.5);
  arc(0, 60, 2.4, -Math.PI / 2, 0);
  ctx.fillStyle = '#fff';
  for (const [x, y] of [[50, 30], [11, 30], [89, 30]]) {
    const p = project(x, y);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 4, 2.6, 0, 0, 7);
    ctx.fill();
  }
}

export function drawGoal(ctx, line) {
  const back = line === 0 ? -GOAL.depth : line + GOAL.depth;
  const { top, bottom, height } = GOAL;
  ctx.fillStyle = 'rgba(230,240,255,0.14)';
  tracePath(ctx, [[line, top, height], [back, top, height * 0.7], [back, bottom, height * 0.7], [line, bottom, height]]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 10; i++) {
    const y = top + ((bottom - top) * i) / 10;
    tracePath(ctx, [[line, y, height], [back, y, height * 0.7], [back, y, 0]], false);
    ctx.stroke();
  }
  for (let i = 0; i <= 5; i++) {
    const z = (height * 0.7 * i) / 5;
    tracePath(ctx, [[line, top, (z / 0.7)], [back, top, z], [back, bottom, z], [line, bottom, z / 0.7]], false);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  tracePath(ctx, [[line, top, 0], [line, top, height], [line, bottom, height], [line, bottom, 0]], false);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

const random = createRandom(4242);
const fans = [];

for (let row = 0; row < 9; row++) {
  for (let x = 6 + (row % 2) * 6; x < SCREEN.width; x += 13) {
    if (Math.abs(x % 214 - 107) < 6) continue; // stairways
    // mostly home fans at their own end, with a travelling block that also jumps for its goals
    const end = x < 640 ? 0 : 1;
    const side = random() < 0.66 ? end : 1 - end;
    const roll = random();
    fans.push({
      x: x + random() * 3, y: 112 + row * 12 + (row > 4 ? 9 : 0), side,
      colour: roll < 0.62 ? TEAMS[side].shirt : roll < 0.78 ? '#f3e9dc' : roll < 0.9 ? '#46324f' : TEAMS[side].keeper,
      skin: ['#f2c9a4', '#c98d62', '#8a5a3b', '#e8b48c'][Math.floor(random() * 4)],
      phase: random() * 6.3,
    });
  }
}

function drawSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#0b0a24');
  sky.addColorStop(0.55, '#2b1b4d');
  sky.addColorStop(1, '#8a3b4f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
}

function drawLamp(ctx, x) {
  const glow = ctx.createRadialGradient(x, 74, 4, x, 74, 170);
  glow.addColorStop(0, 'rgba(255,246,214,0.75)');
  glow.addColorStop(0.18, 'rgba(255,230,170,0.22)');
  glow.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 170, 0, 340, 260);
  ctx.fillStyle = '#171331';
  ctx.fillRect(x - 3, 74, 6, 40);
  ctx.fillRect(x - 30, 58, 60, 26);
  ctx.fillStyle = '#fff8e0';
  for (let i = 0; i < 10; i++) ctx.fillRect(x - 26 + (i % 5) * 11, 62 + Math.floor(i / 5) * 11, 8, 8);
}

export function drawStadium(ctx, match) {
  drawSky(ctx);
  drawLamp(ctx, 62);
  drawLamp(ctx, SCREEN.width - 62);
  ctx.fillStyle = '#1a1230';
  ctx.fillRect(0, 100, SCREEN.width, 132);
  ctx.fillStyle = '#35244d';
  ctx.fillRect(0, 168, SCREEN.width, 8);
  for (const fan of fans) {
    const excited = match.cheer[fan.side];
    const jump = excited > 0 ? Math.abs(Math.sin(match.time * 11 + fan.phase)) * 9 : Math.sin(match.time * 2 + fan.phase) * 0.8;
    const y = fan.y - jump;
    ctx.fillStyle = fan.colour;
    ctx.fillRect(fan.x - 4.5, y, 9, 10);
    ctx.fillStyle = fan.skin;
    ctx.beginPath();
    ctx.arc(fan.x, y - 2.5, 3.4, 0, 7);
    ctx.fill();
    if (excited > 0) {
      ctx.strokeStyle = fan.skin;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(fan.x - 4, y + 2); ctx.lineTo(fan.x - 7, y - 7);
      ctx.moveTo(fan.x + 4, y + 2); ctx.lineTo(fan.x + 7, y - 7);
      ctx.stroke();
    }
  }
  drawBoards(ctx, match);
}

function drawBoards(ctx, match) {
  const words = ['PASS · PASS · PASS · BOOM', 'EMBER ROVERS', 'LIGHT THE FUSE', 'TIDE ATHLETIC', 'HARBOUR NIGHT CUP'];
  ctx.fillStyle = '#0d0a1c';
  ctx.fillRect(0, 226, SCREEN.width, 28);
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  words.forEach((word, i) => {
    const x = 128 + i * 256;
    ctx.fillStyle = ['#ffb13d', '#ff6a2b', '#fff1c9', '#19c3d6', '#c9a4ff'][i];
    ctx.fillText(word, x, 240 + (match.cheer[0] + match.cheer[1] > 0 ? Math.sin(match.time * 18 + i) * 2 : 0));
  });
}

// Figures are drawn large, so shirts and numbers still read on a thumbnail.
const FIGURE = 1.9;

function limb(ctx, x1, y1, x2, y2, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawStaminaBar(ctx, p, x, y, k) {
  const w = 42 * k;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(x - w / 2 - 2, y + 6 * k - 1, w + 4, 11);
  ctx.fillStyle = p.stamina > 0.55 ? '#8dff6a' : p.stamina > 0.28 ? '#ffd23f' : '#ff4d4d';
  ctx.fillRect(x - w / 2, y + 6 * k + 1, w * p.stamina, 7);
}

export function drawPlayer(ctx, match, p) {
  const spot = project(p.x, p.y);
  const k = spot.s * FIGURE;
  const { x, y } = spot;
  const kit = TEAMS[p.side];
  const shirt = p.role === 'keeper' ? kit.keeper : kit.shirt;
  const running = Math.hypot(p.vx, p.vy) > 2;
  const swing = running ? Math.sin(p.stride * 1.9) : 0;
  const diving = p.role === 'keeper' && p.dive > 0;
  const sliding = p.slideTackle > 0 || p.stun > 0.3;

  ctx.fillStyle = 'rgba(0,25,10,0.38)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 1, 15 * k, 5.5 * k, 0, 0, 7);
  ctx.fill();

  if (match.active === p) {
    ctx.strokeStyle = '#fff36b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 20 * k, 8.5 * k, 0, 0, 7);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(x, y);
  if (diving) {
    ctx.translate(0, -14 * k);
    ctx.rotate((p.diveY || 1) * 1.15);
    ctx.translate(0, 14 * k);
  } else if (sliding) {
    ctx.rotate((p.faceX >= 0 ? -1 : 1) * 0.75);
  }
  ctx.lineCap = 'round';
  limb(ctx, -4 * k, -17 * k, (-5 + swing * 9) * k, (-1 - Math.max(0, swing) * 5) * k, 5.5 * k, '#e9b089');
  limb(ctx, 4 * k, -17 * k, (5 - swing * 9) * k, (-1 - Math.max(0, -swing) * 5) * k, 5.5 * k, '#e9b089');
  limb(ctx, (-5 + swing * 9) * k, (-1 - Math.max(0, swing) * 5) * k, (-2 + swing * 9) * k, (-1 - Math.max(0, swing) * 5) * k, 5 * k, '#111');
  limb(ctx, (5 - swing * 9) * k, (-1 - Math.max(0, -swing) * 5) * k, (8 - swing * 9) * k, (-1 - Math.max(0, -swing) * 5) * k, 5 * k, '#111');
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(-9 * k, -21 * k, 18 * k, 8 * k);
  const reach = diving ? -52 : -22;
  limb(ctx, -9 * k, -34 * k, (-15 - swing * 4) * k, reach * k, 5 * k, shirt);
  limb(ctx, 9 * k, -34 * k, (15 + swing * 4) * k, reach * k, 5 * k, shirt);
  ctx.fillStyle = shirt;
  ctx.strokeStyle = '#120a14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-11 * k, -39 * k, 22 * k, 20 * k, 6 * k);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = kit.trim;
  ctx.font = `900 ${12 * k}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.number, 0, -28.5 * k);
  ctx.fillStyle = ['#f2c9a4', '#c98d62', '#8a5a3b'][(p.number + p.side) % 3];
  ctx.beginPath();
  ctx.arc(0, -47 * k, 8 * k, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ['#2a1708', '#f5d36b', '#0f0f14', '#8c2f1b'][(p.number * 3 + p.side) % 4];
  ctx.beginPath();
  ctx.arc(0, -49 * k, 8.2 * k, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineCap = 'butt';

  const replay = litShot(match); // the lit move gets a clean pitch: no bars or name tags
  if (!replay) drawStaminaBar(ctx, p, x, y, k);
  if (p.yellows) {
    ctx.fillStyle = '#ffe11f';
    ctx.fillRect(x + 13 * k, y - 58 * k, 7 * k, 11 * k);
  }
  if (!replay && (match.active === p || match.ball.owner === p)) {
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(p.name).width + 14;
    ctx.fillStyle = 'rgba(12,8,24,0.82)';
    ctx.fillRect(x - w / 2, y - 71 * k, w, 22);
    ctx.fillStyle = match.active === p ? '#fff36b' : '#fff';
    ctx.fillText(p.name, x, y - 71 * k + 11.5);
  }
}

const history = [];

// A lit shot is in the air: the move that built it is replayed over the players.
export function litShot(match) {
  const ball = match.ball;
  return match.phase === 'play' && !ball.owner && ball.heat >= FUSE_MAX && !!match.move;
}

export function drawPassTrail(ctx, match) {
  if (litShot(match)) return; // drawLitMove paints it on top instead
  match.teams.forEach((team, side) => {
    for (const [index, leg] of team.trail.entries()) {
      const fade = Math.max(0, 1 - leg.age / 7);
      if (!fade) continue;
      const a = project(leg.x1, leg.y1), b = project(leg.x2, leg.y2);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = side === 0 ? '#ffd23f' : '#c8fbff';
      ctx.lineWidth = 5;
      ctx.setLineDash([14, 9]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      ctx.fillStyle = side === 0 ? '#ffd23f' : '#c8fbff';
      ctx.beginPath();
      ctx.arc(mx, my, 15, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#1b0e10';
      ctx.font = '900 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(index + 1, mx, my + 1);
      ctx.globalAlpha = 1;
    }
  });
}

export function drawGuides(ctx, match, aim) {
  const carrier = match.ball.owner;
  if (aim && carrier && carrier.side === match.humanSide) {
    const a = project(carrier.x, carrier.y), b = project(aim.mate.x, aim.mate.y);
    ctx.strokeStyle = aim.blocked ? '#ff8d6a' : '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 28 * b.s, 12 * b.s, 0, 0, 7);
    ctx.stroke();
    const chain = match.teams[carrier.side].chain;
    const call = chain >= FUSE_MAX ? 'HOLD SPACE: FIRE!' : chain === FUSE_MAX - 1 ? 'ONE MORE PASS LIGHTS IT' : '';
    if (call) {
      const c = project(carrier.x, carrier.y);
      ctx.font = '900 26px system-ui, sans-serif';
      const w = ctx.measureText(call).width + 28;
      const x = Math.max(w / 2 + 8, Math.min(1272 - w / 2, c.x));
      const y = c.y - 158 > 260 ? c.y - 158 : c.y + 24;
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(x - w / 2, y, w, 40);
      ctx.fillStyle = '#240b04';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(call, x, y + 21);
    }
  }
}

function drawChaseArrow(ctx, from, to) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length < 55) return;
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  const tip = length - 40;
  ctx.fillStyle = 'rgba(255,46,99,0.9)';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(18, -5);
  ctx.lineTo(tip - 20, -7);
  ctx.lineTo(tip - 20, -17);
  ctx.lineTo(tip, 0);
  ctx.lineTo(tip - 20, 17);
  ctx.lineTo(tip - 20, 7);
  ctx.lineTo(18, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// A struck ball shows how high it has risen: a ring on the grass and a post up to the ball.
function drawFlightHeight(ctx, ball, ground, at) {
  if (ball.kind !== 'shot' || ball.owner || ball.z < 1) return;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(ground.x, ground.y);
  ctx.lineTo(at.x, at.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, 18, 8, 0, 0, 7);
  ctx.stroke();
}

function flame(ctx, x, y, r, hot) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, `rgba(255,250,200,${0.95 * hot})`);
  glow.addColorStop(0.35, `rgba(255,170,30,${0.75 * hot})`);
  glow.addColorStop(1, 'rgba(255,40,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}

export function drawBall(ctx, match) {
  const ball = match.ball;
  const ground = project(ball.x, ball.y);
  const at = project(ball.x, ball.y, ball.z + 0.7);
  const chain = ball.owner ? match.teams[ball.owner.side].chain : ball.heat;
  const tail = history[history.length - 1];
  if (tail && Math.hypot(tail.x - at.x, tail.y - at.y) > 60) history.length = 0; // the ball was moved, not kicked
  history.push({ x: at.x, y: at.y });
  if (history.length > 16) history.shift();

  ctx.fillStyle = 'rgba(0,20,8,0.45)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, 12, 5, 0, 0, 7);
  ctx.fill();

  drawFlightHeight(ctx, ball, ground, at);
  const flying = !ball.owner && Math.hypot(ball.vx, ball.vy) > 18;
  if (flying) {
    history.forEach((h, i) => {
      const t = i / history.length;
      if (ball.heat >= FUSE_MAX) flame(ctx, h.x, h.y + Math.sin(i * 2.3 + match.time * 30) * 4, 8 + t * 26, t);
      else { ctx.fillStyle = `rgba(255,255,255,${t * 0.45})`; ctx.beginPath(); ctx.arc(h.x, h.y, 2 + t * 5, 0, 7); ctx.fill(); }
    });
  }
  if (chain > 0) flame(ctx, at.x, at.y, 12 + chain * 8 + Math.sin(match.time * 20) * 2, 0.35 + chain * 0.2);

  const r = 13.5 * at.s + (ball.heat >= FUSE_MAX ? 3 : 0);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(at.x, at.y, r, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = chain >= FUSE_MAX ? '#e8420c' : '#1a1a22';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + i * 2.09;
    ctx.beginPath();
    ctx.arc(at.x + Math.cos(a) * r * 0.55, at.y + Math.sin(a) * r * 0.55, r * 0.22, 0, 7);
    ctx.fill();
  }
}

export function drawShotMeter(ctx, match, charge) {
  if (charge <= 0 || !match.ball.owner) return;
  const p = project(match.ball.owner.x, match.ball.owner.y);
  const x = p.x - 44, y = p.y + 20;
  ctx.fillStyle = 'rgba(12,8,24,0.85)';
  ctx.fillRect(x - 3, y - 3, 94, 18);
  ctx.fillStyle = charge > 0.93 ? '#ff4d4d' : '#ffb13d';
  ctx.fillRect(x, y, 88 * charge, 12);
}

export function drawScoreboard(ctx, match) {
  drawFuseMeter(ctx, match, 0);
  drawFuseMeter(ctx, match, 1);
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

// Click targets of the setup screen, filled as it is drawn and read by the main loop.
export const buttons = [];

function chip(ctx, x, y, w, label, on, id, value) {
  panel(ctx, x, y, w, 46, on ? '#ffd23f' : '#3a2f50', 10);
  text(ctx, label, x + w / 2, y + 24, 18, on ? '#1b0e10' : '#e9e0ff');
  buttons.push({ x, y, w, h: 46, id, value });
}

function clubTag(ctx, index, x, y, w, score, lost) {
  const club = index < 0 ? TEAMS[0] : CLUBS[index];
  panel(ctx, x, y, w, 30, index < 0 ? '#7a2c10' : '#2a2142', 6);
  panel(ctx, x + 5, y + 5, 20, 20, club.shirt, 4);
  ctx.globalAlpha = lost ? 0.45 : 1;
  text(ctx, index < 0 ? 'EMBER ★' : club.name, x + 34, y + 16, 16, '#fff', 'left', 800);
  if (score !== undefined) text(ctx, score, x + w - 14, y + 16, 19, '#ffe66b');
  ctx.globalAlpha = 1;
}

// The team sheet of the next match: both fives on a small pitch in the shapes they will play.
function drawLineUps(ctx, shape, rival) {
  panel(ctx, 578, 520, 660, 232, '#241a3e', 16);
  const x = 740, y = 556, w = 336, h = 184;
  panel(ctx, x, y, w, h, '#2c9149', 8);
  ctx.strokeStyle = '#e9fbe9';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
  ctx.strokeRect(x + 7, y + 54, 30, h - 108);
  ctx.strokeRect(x + w - 37, y + 54, 30, h - 108);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 7);
  ctx.lineTo(x + w / 2, y + h - 7);
  ctx.moveTo(x + w / 2 + 28, y + h / 2);
  ctx.arc(x + w / 2, y + h / 2, 28, 0, 7);
  ctx.stroke();
  [[TEAMS[0], shape, 0], [rival, rival.formation, 1]].forEach(([club, form, side]) => {
    const column = side ? 1157 : 659;
    text(ctx, club.long.toUpperCase(), column, 542, 17, side ? '#fff' : club.shirt);
    text(ctx, SHAPE_NAMES[form], column, 566, 15, '#ffe66b');
    text(ctx, side ? rival.habit : 'your team', column, 587, 15, '#c9bfe6', 'center', 600);
    FORMATIONS[form].forEach((spot, i) => {
      const along = 0.06 + spot.x * 0.63;
      const px = x + w * (side ? 1 - along : along);
      const py = y + 20 + (h - 40) * spot.y;
      ctx.fillStyle = spot.role === 'keeper' ? club.keeper : club.shirt;
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, 7);
      ctx.fill();
      ctx.stroke();
      text(ctx, spot.number, px, py + 1, 14, '#fff');
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111';
      ctx.strokeText(spot.number, px, py + 1);
      text(ctx, spot.number, px, py + 1, 14, '#fff');
      ctx.lineWidth = 2;
      text(ctx, `${spot.number}  ${NAMES[side][i]}`, column - 52, 615 + i * 27, 17, '#fff', 'left', 700);
    });
  });
  text(ctx, 'LINE-UPS', x + w / 2, 539, 17, '#ffb13d');
}

export function drawTitle(ctx, setup, cup) {
  buttons.length = 0;
  const rival = setup.cup ? opponentOf(cup) : CLUBS[0];
  panel(ctx, 0, 0, SCREEN.width, SCREEN.height, 'rgba(10,6,24,0.6)', 0);
  panel(ctx, 24, 14, 1232, 744, 'rgba(18,10,36,0.97)', 28);
  text(ctx, 'FUSE FOOTBALL', 310, 66, 56, '#ffb13d');
  text(ctx, 'Three passes light the fuse.', 310, 110, 21, '#f3e9dc', 'center', 600);
  text(ctx, setup.cup ? `NEXT: ${ROUNDS[cup.stage]}` : 'FRIENDLY MATCH', 908, 52, 34, '#fff');
  text(ctx, `EMBER ROVERS  v  ${rival.long.toUpperCase()}`, 908, 94, 26, '#ffe66b');

  const row = (label, y) => text(ctx, label, 56, y, 17, '#a99cc4', 'left');
  row('MODE', 156);
  chip(ctx, 56, 170, 300, 'HARBOUR NIGHT CUP', setup.cup, 'cup', true);
  chip(ctx, 368, 170, 168, 'FRIENDLY', !setup.cup, 'cup', false);
  row('DIFFICULTY', 250);
  LEVELS.forEach((level, i) => chip(ctx, 56 + i * 165, 264, 150, level.name, setup.level === i, 'level', i));
  row('YOUR FORMATION', 344);
  SHAPES.forEach((shape, i) => chip(ctx, 56, 358 + i * 54, 480, SHAPE_NAMES[shape], setup.shape === shape, 'shape', shape));
  row('HALF LENGTH', 540);
  LENGTHS.forEach((s, i) => chip(ctx, 56 + i * 165, 554, 150, `${s} SEC`, setup.length === s, 'length', s));

  if (setup.cup) drawBracket(ctx, cup, 637, 140);
  else text(ctx, `Single match against ${rival.long}`, 908, 320, 24, '#e9e0ff');
  drawLineUps(ctx, setup.shape, rival);

  panel(ctx, 56, 636, 480, 76, '#ff6a2b', 14);
  text(ctx, 'KICK OFF  (ENTER)', 296, 675, 32, '#1b0e10');
  buttons.push({ x: 56, y: 636, w: 480, h: 76, id: 'start' });
  text(ctx, 'Slides from behind risk free kicks, penalties and cards.', 296, 736, 16, '#c9bfe6', 'center', 600);
}

export function drawScene(ctx, match, view) {
  ctx.save();
  goalCamera(ctx, match);
  fuseCamera(ctx, match);
  if (match.shake > 0) ctx.translate(Math.sin(match.time * 90) * match.shake * 7, Math.cos(match.time * 70) * match.shake * 5);
  drawStadium(ctx, match);
  drawPitch(ctx);
  drawPassTrail(ctx, match);
  drawGuides(ctx, match, view.aim);
  drawGoal(ctx, 0);
  drawGoal(ctx, 100);
  const actors = match.players.map((p) => ({ y: p.y, paint: () => drawPlayer(ctx, match, p) }));
  actors.push({ y: match.ball.y + 0.05, paint: () => drawBall(ctx, match) });
  actors.push({ y: match.referee.y, paint: () => drawReferee(ctx, match.referee) });
  actors.sort((a, b) => a.y - b.y).forEach((a) => a.paint());
  drawLitMove(ctx, match);
  drawPress(ctx, match); // over the players, so the chase reads in a crowd
  drawShotMeter(ctx, match, view.charge);
  if (match.phase === 'goal') drawConfetti(ctx, match);
  ctx.restore();
  drawScoreboard(ctx, match);
  drawControls(ctx);
  drawStaminaBoards(ctx, match);
  drawMoveCard(ctx, match);
  drawPressCard(ctx, match);
  drawBanner(ctx, match);
  if (view.screen === 'title') {
    drawTitle(ctx, view.setup, view.cup);
    drawControls(ctx);
  }
  else if (match.phase === 'fulltime') drawFullTime(ctx, match, view.cup);
}

function drawConfetti(ctx, match) {
  const age = 3 - match.wait;
  const colours = ['#ffd23f', '#ff6a2b', '#ffffff', '#19c3d6', '#ff5c9a'];
  const mouth = project(match.ball.x < 50 ? 0 : 100, 30, 6);
  for (let i = 0; i < 220; i++) {
    const a = i * 2.399;
    const reach = 40 + ((i * 53) % 330);
    const x = mouth.x + Math.cos(a) * reach * Math.min(1, age * 1.6) * 1.5;
    const y = mouth.y + Math.sin(a) * reach * Math.min(1, age * 1.6) * 0.8 + age * age * 22;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + age * 5);
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(-5, -2.5, 10, 5);
    ctx.restore();
  }
}
