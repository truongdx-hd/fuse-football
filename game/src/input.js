// Turns keyboard and mouse into what the player you control wants to do.
import { unproject } from './render/camera.js';
import { passTo, shoot, lunge, bestMateToward, laneIsBlocked } from './actions.js';
import { dist, unit } from './math.js';

export function createInput(canvas) {
  const input = { keys: new Set(), pointer: { x: 800, y: 480 }, clicks: [], taps: [], charge: 0, released: 0 };
  const place = (e) => {
    const r = canvas.getBoundingClientRect();
    input.pointer = { x: ((e.clientX - r.left) * canvas.width) / r.width, y: ((e.clientY - r.top) * canvas.height) / r.height };
  };
  canvas.addEventListener('mousemove', place);
  canvas.addEventListener('mousedown', (e) => { place(e); input.clicks.push(e.button); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) input.taps.push(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    if (e.code === 'Space' && input.charge > 0) input.released = input.charge;
  });
  window.addEventListener('blur', () => input.keys.clear());
  return input;
}

export function aimedMate(match, input) {
  const carrier = match.ball.owner;
  if (!carrier || carrier.side !== match.humanSide) return null;
  const mate = bestMateToward(match, carrier, unproject(input.pointer.x, input.pointer.y));
  return { mate, blocked: laneIsBlocked(match, carrier, mate) };
}

export function readPlayerWish(match, input, dt) {
  const held = (...codes) => codes.some((c) => input.keys.has(c));
  const me = match.active;
  const team = match.teams[match.humanSide];
  const x = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
  const y = (held('KeyS', 'ArrowDown') ? 1 : 0) - (held('KeyW', 'ArrowUp') ? 1 : 0);
  const wish = { x, y, sprint: held('ShiftLeft', 'ShiftRight'), busy: x !== 0 || y !== 0 };
  team.press = held('KeyE');
  const mine = me && match.ball.owner === me;
  if (!me || match.phase !== 'play') { input.clicks.length = 0; input.charge = 0; input.released = 0; return wish; }

  if (mine) {
    input.charge = held('Space') ? Math.min(1, input.charge + dt * 1.25) : 0;
    const aim = unproject(input.pointer.x, input.pointer.y);
    if (input.released) {
      shoot(match, me, aim.y, input.released);
    } else if (input.clicks.length) {
      const mate = bestMateToward(match, me, aim);
      passTo(match, me, mate, input.clicks[0] === 2);
      match.active = mate;
    }
  } else {
    input.charge = 0;
    if (input.taps.includes('KeyF') || input.clicks.includes(0)) {
      const d = unit(match.ball.x - me.x, match.ball.y - me.y);
      if (dist(me, match.ball) < 12) { me.faceX = d.x; me.faceY = d.y; }
      lunge(match, me);
    }
    if (input.taps.includes('KeyQ')) {
      const others = match.players
        .filter((p) => p.side === match.humanSide && p.role !== 'keeper' && p !== me)
        .sort((a, b) => dist(a, match.ball) - dist(b, match.ball));
      match.active = others[0];
    }
  }
  input.released = 0;
  input.clicks.length = 0;
  return wish;
}
