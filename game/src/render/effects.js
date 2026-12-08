// The ball, its fire, the numbered passing move on the grass, and aiming guides.
import { FUSE_MAX } from '../config.js';
import { project } from './camera.js';

const history = [];

// A lit shot is in the air: the move that built it is replayed over the players.
export function litShot(match) {
  const ball = match.ball;
  return match.phase === 'play' && !ball.owner && ball.heat >= FUSE_MAX && !!match.move;
}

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
