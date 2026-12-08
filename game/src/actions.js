// What a footballer can do with the ball: pass, lob, shoot, lunge, control it.
import { GOAL, GRAVITY, ROLL_DRAG, FUSE_MAX, TEAMS } from './config.js';
import { clamp, dist, unit, laneGap } from './math.js';
import { announce, pickActive } from './match.js';

function release(match, player, vx, vy, vz, kind) {
  const ball = match.ball;
  Object.assign(ball, { owner: null, last: player, vx, vy, vz, kind, x: player.x + player.faceX * 1.4, y: player.y + player.faceY * 1.4, z: 0.3 });
  player.cooldown = 0.35;
  match.events.push(kind === 'shot' ? 'shot' : 'kick');
}

export function laneIsBlocked(match, from, to) {
  return match.players.some((p) => p.side !== from.side && dist(p, from) > 2 && laneGap(p, from, to) < 2.4);
}

// A pass led into the runner's path. A blocked lane is lifted over the defender.
export function passTo(match, passer, mate, forceLob = false) {
  const flight = dist(passer, mate) / 34;
  const aim = { x: clamp(mate.x + mate.vx * flight, 2, 98), y: clamp(mate.y + mate.vy * flight, 2, 58) };
  const d = Math.max(4, dist(passer, aim));
  const dir = unit(aim.x - passer.x, aim.y - passer.y);
  passer.faceX = dir.x;
  passer.faceY = dir.y;
  const lob = forceLob || (d > 22 && laneIsBlocked(match, passer, aim));
  if (lob) {
    const air = clamp(d / 30, 0.55, 1.5);
    release(match, passer, (dir.x * d) / air, (dir.y * d) / air, (GRAVITY * air) / 2, 'lob');
  } else {
    const speed = Math.sqrt(2 * ROLL_DRAG * d + 18 * 18);
    release(match, passer, dir.x * speed, dir.y * speed, 0, 'pass');
  }
  match.ball.receiver = mate;
  match.ball.from = { x: passer.x, y: passer.y };
}

export function bestMateToward(match, passer, point) {
  let best = null, bestScore = Infinity;
  for (const p of match.players) {
    if (p.side !== passer.side || p === passer) continue;
    const score = dist(p, point) + (p.role === 'keeper' ? 14 : 0);
    if (score < bestScore) { bestScore = score; best = p; }
  }
  return best;
}

// charge 0..1 sets pace and height; a lit fuse adds pace and unsettles the keeper.
export function shoot(match, player, aimY, charge) {
  const dir = TEAMS[player.side].dir;
  const team = match.teams[player.side];
  const goalX = dir > 0 ? 100.5 : -0.5;
  const fuse = team.chain;
  const tired = 0.78 + 0.22 * player.stamina;
  const speed = (33 + charge * 22 + fuse * 5) * tired;
  const spread = (0.6 + dist(player, { x: goalX, y: 30 }) / 22) * (1.5 - player.stamina * 0.5) * (fuse >= FUSE_MAX ? 0.4 : 1);
  const y = clamp(aimY, GOAL.top - 2, GOAL.bottom + 2) + (match.random() - 0.5) * spread * 2.2;
  const d = Math.hypot(goalX - player.x, y - player.y);
  const air = d / speed;
  const height = 0.6 + charge * charge * 5.2 + (charge > 0.93 ? 2.5 * match.random() : 0);
  const vz = clamp((height + 0.5 * GRAVITY * air * air) / air, 0, 22);
  const v = unit(goalX - player.x, y - player.y);
  player.faceX = v.x;
  player.faceY = v.y;
  if (match.penalty === player) guessPenalty(match, player, y);
  release(match, player, v.x * speed, v.y * speed, vz, 'shot');
  match.ball.heat = fuse;
  // the move behind a lit shot, kept for the broadcast card and camera
  if (fuse >= FUSE_MAX) {
    match.move = {
      names: [...team.trail.map((leg) => leg.by), player.name],
      power: Math.round(speed),
      boost: Math.round(fuse * 5 * tired),
      delay: (fuse * 0.056).toFixed(2),
      side: player.side,
      at: match.time,
    };
  }
  team.chain = 0;
  team.shots++;
  if (y > GOAL.top && y < GOAL.bottom && height < GOAL.height) team.onTarget++;
  if (fuse >= FUSE_MAX) { announce(match, 'FUSE SHOT!', `3 passes lit it · ${player.name} fires`, player.side, 1.1); match.events.push('fuse'); match.shake = 0.5; }
}

// From the spot the keeper cannot wait: he commits to a side and is sometimes right.
function guessPenalty(match, taker, y) {
  const keeper = match.players.find((p) => p.side !== taker.side && p.role === 'keeper');
  const right = match.random() < 0.3;
  const side = (y >= 30 ? 1 : -1) * (right ? 1 : -1);
  keeper.dive = 0.55;
  keeper.diveY = side;
  keeper.y += side * 3.5;
  keeper.react = -0.4;
}

export function lunge(match, player) {
  if (player.stun > 0 || player.lunge > 0 || player.cooldown > 0) return;
  player.lunge = 0.28;
  player.cooldown = 0.7;
  player.stamina = Math.max(0, player.stamina - 0.07);
}

// A player takes the ball: extend the fuse for a team-mate's pass, snuff it for a turnover.
export function control(match, player) {
  const ball = match.ball;
  const team = match.teams[player.side];
  const previous = ball.last;
  if (previous && previous.side === player.side && previous !== player && (ball.kind === 'pass' || ball.kind === 'lob')) {
    team.passes++;
    if (team.chain === 0) team.trail = []; // a new move starts its own drawing on the grass
    team.chain = Math.min(FUSE_MAX, team.chain + 1);
    team.bestChain = Math.max(team.bestChain, team.chain);
    team.trail.push({ x1: ball.from.x, y1: ball.from.y, x2: player.x, y2: player.y, n: team.chain, age: 0, by: previous.name });
    if (team.trail.length > FUSE_MAX) team.trail.shift();
    match.events.push(team.chain >= FUSE_MAX ? 'lit' : 'tick');
  } else if (!previous || previous.side !== player.side) {
    for (const t of match.teams) { t.chain = 0; t.trail = []; }
  }
  Object.assign(ball, { owner: player, last: player, vx: 0, vy: 0, vz: 0, z: 0, heat: 0, kind: 'held', receiver: null });
  player.hold = 0;
  match.active = pickActive(match);
}
