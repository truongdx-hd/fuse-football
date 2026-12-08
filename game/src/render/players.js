// Chunky footballers in readable kits, with stamina under their boots.
import { TEAMS } from '../config.js';
import { project } from './camera.js';
import { litShot } from './effects.js';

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

export function drawPlayer(ctx, match, p) {
  const spot = project(p.x, p.y);
  const k = spot.s * FIGURE;
  const { x, y } = spot;
  const kit = TEAMS[p.side];
  const shirt = p.role === 'keeper' ? kit.keeper : kit.shirt;
  const running = Math.hypot(p.vx, p.vy) > 2;
  const swing = running ? Math.sin(p.stride * 1.9) : 0;
  const diving = p.role === 'keeper' && p.dive > 0;
  const sliding = p.lunge > 0 || p.stun > 0.3;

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
