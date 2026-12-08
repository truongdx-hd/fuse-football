// A fixed broadcast camera: the whole pitch and both goals are always on screen.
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
