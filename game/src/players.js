// Computer team-mates and rivals, the keeper, and ball and player physics.
import { PITCH, GOAL, FUSE_MAX, TEAMS, clamp, dist, laneGap, homeSpot, passTo, shoot, slideTackle, GRAVITY, ROLL_DRAG, RUN_SPEED, SPRINT_SPEED, unit, awardThrowInCornerOrGoalKick, announce, control, isFoul, whistleFoul, advanceClock, lineUp, pickActive, moveReferee } from './rules.js';

// The keeper narrows the angle, then dives after a delay; a lit fuse lengthens the delay.
function keepGoal(match, p, dt) {
  const dir = TEAMS[p.side].dir;
  const ball = match.ball;
  const lineX = dir > 0 ? 2.2 : 97.8;
  const struck = ball.kind === 'shot' || ball.kind === 'loose';
  const incoming = !ball.owner && struck && ball.vx * dir < -14 && Math.abs(ball.x - lineX) < 42;
  if (incoming) {
    p.react += dt;
    // the keeper facing you is a shade slower than your own, so a well-placed shot pays
    const facingYou = match.humanSide >= 0 && p.side !== match.humanSide;
    if (p.react > (facingYou ? match.level.react : 0.07) + ball.heat * 0.056) {
      const t = Math.max(0, (lineX - ball.x) / ball.vx);
      const y = clamp(ball.y + ball.vy * t, GOAL.top - 1, GOAL.bottom + 1);
      if (Math.abs(y - p.y) > 1.2 && p.dive <= 0) { p.dive = 0.55; p.diveY = Math.sign(y - p.y); }
      const pace = facingYou ? match.level.dive : 25;
      p.y += clamp(y - p.y, -dt * pace, dt * pace);
    }
    p.x += clamp(lineX - p.x, -dt * 10, dt * 10);
    return null;
  }
  p.react = 0;
  if (!ball.owner && ball.kind === 'loose' && Math.abs(ball.x - lineX) < 11 && ball.y > 14 && ball.y < 46) return toward(p, ball, true);
  const out = clamp(Math.abs(ball.x - lineX) * 0.08, 0, 4);
  return toward(p, { x: lineX + dir * out, y: clamp(30 + (ball.y - 30) * 0.38, GOAL.top + 1, GOAL.bottom - 1) }, false);
}

// A computer side calls the press when the rival brings the ball into its attacking half, or when it
// is chasing the game, as long as its legs can take it.
function callPress(match, side) {
  const carrier = match.ball.owner;
  const team = match.teams[side];
  if (!carrier || carrier.side === side) { team.press = false; return; }
  const eager = side === 1 && TEAMS[1].habit === 'high press' ? -10 : 8;
  const high = (carrier.x - 50) * TEAMS[side].dir > eager;
  const chasing = team.score < match.teams[1 - side].score;
  const legs = match.players.filter((p) => p.side === side && p.role !== 'keeper').reduce((sum, p) => sum + p.stamina, 0) / 4;
  team.press = (high || chasing) && legs > 0.45;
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

function tryTackle(match, dt) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.role === 'keeper' || match.penalty) return;
  for (const p of match.players) {
    if (p.side === carrier.side || p.stun > 0 || p.role === 'keeper') continue;
    const gap = dist(p, ball);
    const lunging = p.slideTackle > 0 && gap < 2.6;
    const nibble = gap < 1.5 && match.random() < dt * 1.7;
    if (lunging || nibble) {
      const foul = lunging && isFoul(match, p, carrier);
      if (foul) { whistleFoul(match, p, carrier, foul); return; }
      carrier.stun = lunging ? 0.7 : 0.4;
      p.slideTackle = 0;
      control(match, p);
      match.events.push('tackle');
      return;
    }
  }
}

// Rate every team-mate: forward, unmarked, with a clean lane.
export function rankPasses(match, passer) {
  const dir = TEAMS[passer.side].dir;
  return match.players
    .filter((m) => m.side === passer.side && m !== passer && m.role !== 'keeper')
    .map((mate) => {
      let lane = 8;
      for (const p of match.players) if (p.side !== passer.side) lane = Math.min(lane, laneGap(p, passer, mate));
      const d = dist(passer, mate);
      const score = (mate.x - passer.x) * dir * 0.35 + openness(match, passer.side, mate) * 0.9 + lane * 1.6 - Math.abs(d - 20) * 0.2;
      return { mate, score, lane };
    })
    .sort((a, b) => b.score - a.score);
}

function defend(match, p, rank) {
  const ball = match.ball;
  const team = match.teams[p.side];
  const dir = TEAMS[p.side].dir;
  const goal = { x: dir > 0 ? 0 : 100, y: 30 };
  const pressers = team.press ? 2 : 1;
  if (rank < pressers) {
    const lead = { x: ball.x + ball.vx * 0.25, y: ball.y + ball.vy * 0.25 };
    const carrier = ball.owner;
    if (carrier && dist(p, carrier) < 3.4 && match.random() < (team.press ? 0.05 : 0.015)) {
      p.faceX = (ball.x - p.x) / (dist(p, ball) || 1);
      p.faceY = (ball.y - p.y) / (dist(p, ball) || 1);
      slideTackle(match, p);
    }
    return toward(p, lead, p.stamina > (team.press ? 0.1 : 0.45));
  }
  const threats = match.players
    .filter((o) => o.side !== p.side && o.role !== 'keeper' && o !== ball.owner)
    .sort((a, b) => dist(a, goal) - dist(b, goal));
  const mark = threats[rank - pressers];
  const spot = mark
    ? { x: mark.x * 0.78 + goal.x * 0.1 + ball.x * 0.12, y: mark.y * 0.74 + goal.y * 0.12 + ball.y * 0.14 }
    : { x: (ball.x + goal.x) / 2, y: (ball.y + goal.y) / 2 };
  return toward(p, spot, dist(p, spot) > 12 && p.stamina > 0.5);
}

function support(match, p) {
  const dir = TEAMS[p.side].dir;
  const ball = match.ball;
  const home = homeSpot(p);
  const push = (ball.x - 50) * 0.75 + dir * (p.role === 'back' ? 2 : 13);
  const base = { x: clamp(home.x + push, 6, 94), y: home.y + (ball.y - 30) * 0.2 };
  let best = base, bestScore = -Infinity;
  for (const [ox, oy] of [[0, 0], [8, 0], [-6, 0], [0, 9], [0, -9], [7, 7], [7, -7]]) {
    const spot = { x: clamp(base.x + ox, 4, 96), y: clamp(base.y + oy, 4, 56) };
    const lane = Math.min(8, ...match.players.filter((o) => o.side !== p.side).map((o) => laneGap(o, ball, spot)));
    const score = Math.min(14, openness(match, p.side, spot)) + lane - dist(p, spot) * 0.15;
    if (score > bestScore) { bestScore = score; best = spot; }
  }
  return toward(p, best, p.stamina > 0.6 && dist(p, best) > 10);
}

function carry(match, p) {
  const dir = TEAMS[p.side].dir;
  const team = match.teams[p.side];
  const goal = { x: dir > 0 ? 100 : 0, y: 30 };
  const range = dist(p, goal);
  const pressure = openness(match, p.side, p);
  const lit = team.chain >= FUSE_MAX;
  if (p.role === 'keeper') {
    if (p.hold > 0.7) passTo(match, p, rankPasses(match, p)[0].mate);
    return null;
  }
  if (p.hold > 0.25 && (range < (lit ? 29 : 18) || (range < 25 && pressure < 3.5 && team.chain > 1))) {
    const keeper = match.players.find((k) => k.side !== p.side && k.role === 'keeper');
    const corner = keeper.y > 30 ? GOAL.top + 1.8 : GOAL.bottom - 1.8;
    shoot(match, p, corner, 0.35 + match.random() * 0.55);
    return null;
  }
  const best = rankPasses(match, p)[0];
  const wantsPass = (pressure < 6 && p.hold > 0.3) || p.hold > 1.1 - team.chain * 0.15 || (team.chain < FUSE_MAX && p.hold > 0.7);
  if (wantsPass && best && best.lane > 1.8) {
    passTo(match, p, best.mate);
    return null;
  }
  let dodge = 0;
  for (const o of match.players) {
    if (o.side !== p.side && dist(o, p) < 9 && (o.x - p.x) * dir > 0) dodge += o.y > p.y ? -1 : 1;
  }
  return { x: dir * 10, y: clamp(goal.y - p.y, -6, 6) + dodge * 8, sprint: pressure < 7 && p.stamina > 0.4 };
}

export function thinkPlayers(match, dt) {
  for (const side of [0, 1]) if (side !== match.humanSide) callPress(match, side);
  const ball = match.ball;
  const order = [0, 1].map((side) =>
    match.players
      .filter((p) => p.side === side && p.role !== 'keeper' && !(side === match.humanSide && p === match.active))
      .sort((a, b) => dist(a, ball) - dist(b, ball)));
  const wishes = new Map();
  for (const p of match.players) {
    let wish = null;
    const mineHeld = ball.owner && ball.owner.side === p.side;
    const rank = order[p.side].indexOf(p);
    if (ball.owner === p) wish = carry(match, p);
    else if (p.role === 'keeper') wish = keepGoal(match, p, dt);
    else if (mineHeld) wish = support(match, p);
    else if (!ball.owner && ball.receiver === p) wish = toward(p, { x: ball.x + ball.vx * 0.2, y: ball.y + ball.vy * 0.2 }, true);
    else if (!ball.owner && ball.last && ball.last.side === p.side && ball.kind !== 'loose') wish = support(match, p);
    else wish = defend(match, p, rank);
    wishes.set(p, wish);
  }
  return wishes;
}

const toward = (p, target, sprint) => {
  const dx = target.x - p.x, dy = target.y - p.y;
  return Math.hypot(dx, dy) < 0.8 ? null : { x: dx, y: dy, sprint };
};

function openness(match, side, point) {
  let nearest = 30;
  for (const p of match.players) if (p.side !== side) nearest = Math.min(nearest, dist(p, point));
  return nearest;
}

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
  if (p.slideTackle > 0) {
    p.slideTackle -= dt;
    vx = p.faceX * 24;
    vy = p.faceY * 24;
    if (p.slideTackle <= 0 && match.ball.owner !== p) p.stun = 0.45;
  }
  const ease = Math.min(1, dt * 11);
  p.vx += (vx - p.vx) * ease;
  p.vy += (vy - p.vy) * ease;
  p.x = clamp(p.x + p.vx * dt, 0.5, PITCH.length - 0.5);
  p.y = clamp(p.y + p.vy * dt, 0.3, PITCH.width - 0.3);
  p.stride += Math.hypot(p.vx, p.vy) * dt * 0.75;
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
  awardThrowInCornerOrGoalKick(match, before);
}

export const STEP = 1 / 60;

export function stepMatch(match, humanWish, dt = STEP) {
  match.time += dt;
  match.banner.age += dt;
  match.shake = Math.max(0, match.shake - dt * 2);
  match.cheer = match.cheer.map((c) => Math.max(0, c - dt));
  for (const team of match.teams) for (const leg of team.trail) leg.age += dt;
  if (match.phase === 'fulltime') return;
  moveReferee(match, dt);
  if (match.phase === 'goal') {
    match.wait -= dt;
    const ball = match.ball;
    // let the ball settle in the net while the stands erupt
    ball.x = Math.max(-3.4, Math.min(103.4, ball.x + ball.vx * dt));
    ball.vx *= 0.9;
    ball.z = Math.max(0, ball.z - 9 * dt);
    if (match.wait <= 0 && match.half === 3) { match.phase = 'fulltime'; match.events.push('longwhistle'); return; }
    if (match.wait <= 0) {
      const conceding = ball.x < 50 ? 0 : 1;
      lineUp(match, conceding);
      match.phase = 'kickoff';
      match.wait = 1;
      announce(match, 'KICK OFF', '', conceding, 1);
    }
    return;
  }
  if (match.phase === 'kickoff' || match.phase === 'restart') {
    match.wait -= dt;
    if (match.wait <= 0) { match.phase = 'play'; match.events.push('whistle'); }
    return;
  }
  if (match.ball.owner) match.teams[match.ball.owner.side].held += dt;
  if (!match.ball.owner || match.ball.owner.side !== match.humanSide) {
    // keep control of the same player unless someone else is clearly closer
    const next = pickActive(match);
    const now = match.active;
    const far = (p) => Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
    if (next && (!now || (far(now) > far(next) + 9 && !humanWish?.busy))) match.active = next;
  }
  const wishes = thinkPlayers(match, dt);
  for (const p of match.players) {
    const mine = humanWish && p === match.active;
    // during a penalty only the taker and the keepers may move
    const held = match.penalty && p !== match.penalty && p.role !== 'keeper';
    movePlayer(match, p, held ? null : mine ? humanWish : wishes.get(p), dt);
  }
  moveBall(match, dt);
  if (match.penalty && match.ball.owner !== match.penalty) match.penalty = null;
  if (match.phase === 'play') advanceClock(match, dt);
}
