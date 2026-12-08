// Mown stripes, every marked area, and two goals with their nets.
import { PITCH, GOAL, SCREEN } from '../config.js';
import { project, tracePath } from './camera.js';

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
