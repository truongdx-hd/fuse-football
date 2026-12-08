// Moves players and the ball: running, tiring, tackling, flight, bounce, saves.
import { PITCH, GOAL, GRAVITY, ROLL_DRAG, RUN_SPEED, SPRINT_SPEED, TEAMS } from './config.js';
import { clamp, dist, unit } from './math.js';
import { judgeBallOut, announce } from './match.js';
import { control } from './actions.js';
import { isFoul, whistleFoul } from './referee.js';

export function movePlayer(match, p, wish, dt) {
  p.stun = Math.max(0, p.stun - dt);
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.dive = Math.max(0, p.dive - dt);
  let vx = 0, vy = 0;
  const moving = wish && (wish.x || wish.y) && p.stun <= 0;
  const sprinting = moving && wish.sprint && p.stamina > 0.05;
  if (moving) {
    const d = unit(wish.x, wish.y);
    let speed = (sprinting ? SPRINT_SPEED : RUN_SPEED) * (0.72 + 0.28 * p.stamina);
    if (match.ball.owner === p) speed *= 0.86;
    if (p.side !== match.humanSide && match.humanSide >= 0) speed *= match.level.pace;
    vx = d.x * speed;
    vy = d.y * speed;
    p.faceX = d.x;
    p.faceY = d.y;
  }
  p.stamina = clamp(p.stamina + (sprinting ? -0.16 : moving ? 0.025 : 0.1) * dt, 0, 1);
  if (p.lunge > 0) {
    p.lunge -= dt;
    vx = p.faceX * 24;
    vy = p.faceY * 24;
    if (p.lunge <= 0 && match.ball.owner !== p) p.stun = 0.45;
  }
  const ease = Math.min(1, dt * 11);
  p.vx += (vx - p.vx) * ease;
  p.vy += (vy - p.vy) * ease;
  p.x = clamp(p.x + p.vx * dt, 0.5, PITCH.length - 0.5);
  p.y = clamp(p.y + p.vy * dt, 0.3, PITCH.width - 0.3);
  p.stride += Math.hypot(p.vx, p.vy) * dt * 0.75;
}

function tryTackle(match, dt) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.role === 'keeper' || match.penalty) return;
  for (const p of match.players) {
    if (p.side === carrier.side || p.stun > 0 || p.role === 'keeper') continue;
    const gap = dist(p, ball);
    const lunging = p.lunge > 0 && gap < 2.6;
    const nibble = gap < 1.5 && match.random() < dt * 1.7;
    if (lunging || nibble) {
      const foul = lunging && isFoul(match, p, carrier);
      if (foul) { whistleFoul(match, p, carrier, foul); return; }
      carrier.stun = lunging ? 0.7 : 0.4;
      p.lunge = 0;
      control(match, p);
      match.events.push('tackle');
      return;
    }
  }
}

// The keeper stops what crosses within reach; a hot ball is harder to hold.
function keeperSave(match, keeper) {
  const ball = match.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  const reach = (keeper.dive > 0 ? 4.4 : 3.1) - ball.heat * 0.3;
  if (Math.abs(ball.x - keeper.x) > 2 + speed / 60) return false;
  if (Math.abs(ball.y - keeper.y) > reach || ball.z > 6.8 - ball.heat * 0.35) return false;
  if (ball.kind === 'shot') {
    announce(match, 'SAVE!', keeper.name, keeper.side, 1);
    match.events.push('save');
  }
  if (speed > 40 && match.random() < 0.65) {
    // parried back into play, or tipped round the post for a corner
    const tipped = match.random() < 0.6;
    const away = ball.y < 30 ? -1 : 1;
    ball.vx = tipped ? Math.sign(ball.vx) * 16 : -ball.vx * 0.35;
    ball.vy = tipped ? away * 46 : (match.random() - 0.5) * 34;
    ball.vz = tipped ? 11 : 7;
    ball.kind = 'loose';
    ball.heat = 0;
    ball.last = keeper;
    keeper.cooldown = 0.5;
    return true;
  }
  control(match, keeper);
  return true;
}

export function moveBall(match, dt) {
  const ball = match.ball;
  if (ball.owner) {
    const p = ball.owner;
    const nudge = 1.25 + Math.sin(p.stride * 2.2) * 0.25;
    ball.x = clamp(p.x + p.faceX * nudge, 0.4, PITCH.length - 0.4);
    ball.y = clamp(p.y + p.faceY * nudge, 0.2, PITCH.width - 0.2);
    ball.z = 0;
    ball.spin = p.stride * 2;
    p.hold += dt;
    tryTackle(match, dt);
    return;
  }
  const before = { x: ball.x, y: ball.y };
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.5;
  if (ball.z > 0 || ball.vz > 0) ball.vz -= GRAVITY * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = ball.vz < -5 ? -ball.vz * 0.45 : 0;
    const speed = Math.hypot(ball.vx, ball.vy);
    const slower = Math.max(0, speed - ROLL_DRAG * dt * (ball.kind === 'shot' ? 1.6 : 1));
    if (speed) { ball.vx *= slower / speed; ball.vy *= slower / speed; }
  }

  // woodwork
  for (const gx of [0, PITCH.length]) {
    const crossed = (before.x - gx) * (ball.x - gx) <= 0 && before.x !== ball.x;
    if (!crossed) continue;
    const onPost = Math.abs(ball.y - GOAL.top) < 0.55 || Math.abs(ball.y - GOAL.bottom) < 0.55;
    const onBar = Math.abs(ball.z - GOAL.height) < 0.55 && ball.y > GOAL.top && ball.y < GOAL.bottom;
    if ((onPost && ball.z < GOAL.height) || onBar) {
      ball.x = before.x;
      ball.vx = -ball.vx * 0.45;
      ball.vy += (match.random() - 0.5) * 16;
      announce(match, 'OFF THE POST!', 'So close', ball.last.side, 1);
      match.events.push('post');
    }
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of match.players) {
    if (p.stun > 0) continue;
    if (p.cooldown > 0 && p === ball.last) continue;
    if (p.role === 'keeper') {
      const inBox = TEAMS[p.side].dir > 0 ? p.x < 16 : p.x > 84;
      if (inBox && keeperSave(match, p)) return;
      continue;
    }
    if (ball.z > 3.4) continue;
    const mine = ball.last && ball.last.side === p.side;
    const radius = mine ? (ball.receiver === p ? 2.4 : 1.7) : speed > 30 ? 1.05 : 1.6;
    if (dist(p, ball) > radius) continue;
    if (ball.kind === 'shot' && speed > 28) {
      ball.vx *= -0.2;
      ball.vy = (match.random() - 0.5) * 22;
      ball.kind = 'loose';
      ball.heat = 0;
      ball.last = p;
      p.cooldown = 0.4;
      match.events.push('tackle');
      return;
    }
    control(match, p);
    return;
  }
  judgeBallOut(match, before);
}
