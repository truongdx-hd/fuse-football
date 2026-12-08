// Match state and the laws: kick-off, goals, restarts, halves and full time.
import { PITCH, GOAL, HALF_SECONDS, FORMATIONS, NAMES, TEAMS } from './config.js';
import { createRandom, clamp, dist } from './math.js';
import { LEVELS } from './cup.js';
import { createReferee } from './referee.js';

export function createMatch(seed = 1, humanSide = 0, options = {}) {
  const { shapes = ['diamond', 'diamond'], level = LEVELS[1], halfSeconds = HALF_SECONDS, knockout = false, title = 'FRIENDLY' } = options;
  if (options.rival) Object.assign(TEAMS[1], options.rival, { dir: -1 });
  const match = {
    level,
    halfSeconds,
    knockout,
    title,
    referee: createReferee(),
    sentOff: [],
    penalty: null,
    random: createRandom(seed),
    humanSide,
    players: [],
    ball: { x: 50, y: 30, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null, heat: 0, kind: 'loose', spin: 0 },
    teams: TEAMS.map((kit) => ({ kit, score: 0, fouls: 0, yellows: 0, reds: 0, corners: 0, chain: 0, bestChain: 0, shots: 0, onTarget: 0, passes: 0, held: 0, press: false, trail: [] })),
    phase: 'kickoff',
    wait: 1.4,
    half: 1,
    clock: 0,
    time: 0,
    banner: { text: 'KICK OFF', sub: 'Three passes light the fuse', age: 0, life: 1.8, side: 0 },
    events: [],
    active: null,
    cheer: [0, 0],
    shake: 0,
  };
  for (let side = 0; side < 2; side++) {
    FORMATIONS[shapes[side]].forEach((spot, i) => {
      match.players.push({
        side, role: spot.role, number: spot.number, name: NAMES[side][i], spot,
        x: 0, y: 0, vx: 0, vy: 0, faceX: TEAMS[side].dir, faceY: 0,
        stamina: 1, stun: 0, cooldown: 0, lunge: 0, hold: 0, stride: 0, dive: 0, diveY: 0, react: 0, yellows: 0,
      });
    });
  }
  lineUp(match, 0);
  return match;
}

export function homeSpot(player) {
  const dir = TEAMS[player.side].dir;
  const fx = dir > 0 ? player.spot.x : 1 - player.spot.x;
  return { x: fx * PITCH.length, y: player.spot.y * PITCH.width };
}

// Everyone back to their own half; the side given restarts from the centre spot.
export function lineUp(match, side) {
  for (const p of match.players) {
    const home = homeSpot(p);
    const own = TEAMS[p.side].dir > 0 ? Math.min(home.x, 46) : Math.max(home.x, 54);
    Object.assign(p, { x: own, y: home.y, vx: 0, vy: 0, stun: 0, lunge: 0, cooldown: 0, hold: 0, dive: 0 });
  }
  match.penalty = null;
  const taker = match.players.filter((p) => p.side === side && p.role !== 'keeper')
    .sort((a, b) => b.spot.x - a.spot.x)[0];
  taker.x = 50 - TEAMS[side].dir * 1.2;
  taker.y = 30;
  giveBall(match, taker);
  resetChains(match);
  match.active = pickActive(match);
}

export function giveBall(match, player) {
  const ball = match.ball;
  Object.assign(ball, { owner: player, last: player, vx: 0, vy: 0, vz: 0, z: 0, heat: 0, kind: 'held', x: player.x + player.faceX * 1.3, y: player.y + player.faceY * 1.3 });
  player.hold = 0;
}

export function resetChains(match) {
  for (const team of match.teams) { team.chain = 0; team.trail = []; }
}

export function pickActive(match) {
  const side = match.humanSide;
  if (side < 0) return null;
  const ball = match.ball;
  if (ball.owner && ball.owner.side === side) return ball.owner;
  let best = null;
  for (const p of match.players) {
    if (p.side !== side || p.role === 'keeper') continue;
    if (!best || dist(p, ball) < dist(best, ball)) best = p;
  }
  return best;
}

export function announce(match, text, sub, side, life = 2) {
  match.banner = { text, sub, side, age: 0, life };
}

export function minuteOf(match) {
  if (match.half === 3) return 90 + Math.floor((match.clock / match.halfSeconds) * 45);
  const base = match.half === 1 ? 0 : 45;
  return Math.min(base + 45, Math.floor(base + (match.clock / match.halfSeconds) * 45));
}

export function restartFor(match, side, x, y, label) {
  const taker = match.players
    .filter((p) => p.side === side && (label === 'GOAL KICK' ? p.role === 'keeper' : p.role !== 'keeper'))
    .sort((a, b) => dist(a, { x, y }) - dist(b, { x, y }))[0];
  taker.x = x;
  taker.y = y;
  taker.faceX = x < 50 ? 1 : -1;
  taker.faceY = 0;
  giveBall(match, taker);
  resetChains(match);
  match.penalty = null;
  if (label === 'CORNER') match.teams[side].corners++;
  for (const p of match.players) {
    if (p.side !== side && dist(p, taker) < 8) p.x = clamp(p.x + (p.x < 50 ? 8 : -8), 2, 98);
  }
  match.phase = 'restart';
  match.wait = 0.8;
  announce(match, label, TEAMS[side].long, side, 1.1);
}

export function scoreGoal(match, side) {
  const team = match.teams[side];
  const ball = match.ball;
  team.score++;
  const scorer = ball.last && ball.last.side === side ? ball.last.name : 'Own goal';
  const how = ball.heat >= 3 ? 'FUSE GOAL' : ball.heat ? `after ${ball.heat} pass${ball.heat > 1 ? 'es' : ''}` : 'solo strike';
  announce(match, 'GOAL!', `${scorer} · ${minuteOf(match)}' · ${how}`, side, 3);
  match.phase = 'goal';
  match.wait = 3;
  match.cheer[side] = 3.4;
  match.shake = 1;
  match.events.push('goal');
}

// Ball left the field or crossed a goal line: decide what happens.
export function judgeBallOut(match, before) {
  const ball = match.ball;
  const lastSide = ball.last ? ball.last.side : 0;
  if (ball.x < 0 || ball.x > PITCH.length) {
    const endRight = ball.x > PITCH.length;
    const attacking = endRight ? 0 : 1;
    const inMouth = ball.y > GOAL.top && ball.y < GOAL.bottom && ball.z < GOAL.height;
    if (inMouth) { scoreGoal(match, attacking); return true; }
    ball.owner = null;
    match.events.push('whistle');
    if (lastSide === attacking) restartFor(match, 1 - attacking, endRight ? 94 : 6, 30, 'GOAL KICK');
    else restartFor(match, attacking, endRight ? 99 : 1, before.y < 30 ? 1 : 59, 'CORNER');
    return true;
  }
  if (ball.y < 0 || ball.y > PITCH.width) {
    restartFor(match, 1 - lastSide, clamp(ball.x, 2, 98), ball.y < 0 ? 0.8 : 59.2, 'KICK IN');
    return true;
  }
  return false;
}

export function advanceClock(match, dt) {
  match.clock += dt;
  if (match.half === 3 || match.clock < match.halfSeconds) return; // golden goal runs until someone scores
  match.events.push('longwhistle');
  if (match.half === 1) {
    match.half = 2;
    match.clock = 0;
    lineUp(match, 1);
    for (const p of match.players) p.stamina = Math.min(1, p.stamina + 0.5);
    match.phase = 'kickoff';
    match.wait = 2.5;
    announce(match, 'HALF TIME', `${match.teams[0].score} – ${match.teams[1].score}`, 0, 2.4);
  } else if (match.knockout && match.teams[0].score === match.teams[1].score) {
    match.half = 3;
    match.clock = 0;
    lineUp(match, 0);
    match.phase = 'kickoff';
    match.wait = 2.5;
    announce(match, 'GOLDEN GOAL', 'Next goal wins the tie', 0, 2.4);
  } else {
    match.clock = match.halfSeconds;
    match.phase = 'fulltime';
  }
}
