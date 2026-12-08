// How computer players decide: support runs, marking, pressing, passing, shooting, keeping goal.
import { PITCH, GOAL, FUSE_MAX, TEAMS } from './config.js';
import { clamp, dist, laneGap } from './math.js';
import { homeSpot } from './match.js';
import { passTo, shoot, lunge } from './actions.js';

const toward = (p, target, sprint) => {
  const dx = target.x - p.x, dy = target.y - p.y;
  return Math.hypot(dx, dy) < 0.8 ? null : { x: dx, y: dy, sprint };
};

function openness(match, side, point) {
  let nearest = 30;
  for (const p of match.players) if (p.side !== side) nearest = Math.min(nearest, dist(p, point));
  return nearest;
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
      lunge(match, p);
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
