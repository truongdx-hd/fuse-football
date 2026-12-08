// The laws of Fuse Football: fouls, cards, penalties, restarts, passing, shooting and the cup.

// Ball on the spot, everyone else outside the area until it is struck.
export function awardPenalty(match, side) {
  const goalX = side === 0 ? 100 : 0;
  const into = side === 0 ? -1 : 1;
  restartFor(match, side, goalX + into * 12, 30, 'PENALTY!');
  const taker = match.ball.owner;
  let queue = 0;
  for (const p of match.players) {
    if (p === taker) continue;
    p.vx = 0;
    p.vy = 0;
    if (p.role === 'keeper' && p.side !== side) { p.x = goalX + into * 2.2; p.y = 30; }
    else if (p.role !== 'keeper') {
      const [out, y] = WAITING[queue++ % WAITING.length];
      p.x = goalX + into * out;
      p.y = y;
    }
  }
  // the referee waits beside the spot, in clear view with the card
  match.referee.x = goalX + into * 15;
  match.referee.y = 14;
  match.penalty = taker;
  match.active = pickActive(match);
  match.wait = 1.8;
}

export function whistleFoul(match, offender, victim, foul) {
  const side = victim.side;
  const spot = { x: clamp(victim.x, 2, 98), y: clamp(victim.y, 2, 58) };
  const team = match.teams[offender.side];
  team.fouls++;
  victim.stun = 0;
  offender.slideTackle = 0;
  offender.stun = 0.8;
  let card = null;
  // one dismissal a side at most, so five-a-side stays a match
  const booked = offender.yellows && team.reds;
  if (foul.behind && !booked && match.random() < 0.35) {
    offender.yellows++;
    card = offender.yellows > 1 ? 'red' : 'yellow';
    team[card === 'red' ? 'reds' : 'yellows']++;
    if (card === 'red') sendOff(match, offender);
  }
  // he stands upfield of the foul, behind it from the camera, so nobody is hidden
  match.referee.x = clamp(spot.x + (spot.x > 50 ? -9 : 9), 3, 97);
  match.referee.y = clamp(spot.y - 9, 3, 57);
  match.referee.card = card;
  match.referee.show = card ? 2.4 : 1;
  match.events.push('whistle');
  const penalty = inPenaltyArea(offender.side, spot);
  if (penalty) awardPenalty(match, side);
  else restartFor(match, side, spot.x, spot.y, 'FREE KICK');
  const title = card === 'red' ? 'RED CARD' : card === 'yellow' ? 'YELLOW CARD' : penalty ? 'PENALTY!' : 'FREE KICK';
  const what = penalty ? 'penalty' : 'free kick';
  announce(match, title, `${offender.name} fouls ${victim.name} · ${what}`, side, 2);
  if (card) match.wait = 2;
}

// `rounds` holds the clubs still in at each stage, in bracket order; your own club is index -1.
export function createCup(seed = 1) {
  return { random: createRandom(seed), stage: 0, rounds: [[-1, 0, 1, 2, 3, 4, 5, 6]], scores: [], out: false, champion: false };
}

function sendOff(match, player) {
  match.players.splice(match.players.indexOf(player), 1);
  match.sentOff.push(player);
  if (match.active === player) match.active = pickActive(match);
}

// Ball left the field or crossed a goal line: decide what happens.
export function awardThrowInCornerOrGoalKick(match, before) {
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

// Record your result, play out the other ties of the round, and move the winners on.
export function settleRound(cup, mine, theirs) {
  const field = cup.rounds[cup.stage];
  const winners = [];
  const results = [];
  for (let i = 0; i < field.length; i += 2) {
    let a = mine, b = theirs;
    if (i > 0) {
      a = Math.floor(cup.random() * 5);
      b = Math.floor(cup.random() * 4);
      if (a === b) a++;
    }
    results.push([a, b]);
    winners.push(a > b ? field[i] : field[i + 1]);
  }
  cup.scores[cup.stage] = results;
  cup.rounds[cup.stage + 1] = winners;
  if (mine < theirs) cup.out = true;
  else if (winners.length === 1) cup.champion = true;
  else cup.stage++;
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

export function slideTackle(match, player) {
  if (player.stun > 0 || player.slideTackle > 0 || player.cooldown > 0) return;
  player.slideTackle = 0.28;
  player.cooldown = 0.7;
  player.stamina = Math.max(0, player.stamina - 0.07);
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

// A slide from behind is risky; one from the front is rarely mistimed.
export function isFoul(match, tackler, carrier) {
  const behind = tackler.faceX * carrier.faceX + tackler.faceY * carrier.faceY > 0.35;
  return match.random() < (behind ? 0.4 : 0.04) ? { behind } : null;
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

export const PITCH = { length: 100, width: 60 };
export const GOAL = { top: 22, bottom: 38, height: 6.2, depth: 4 };
export const HALF_SECONDS = 90;
export const GRAVITY = 32;
export const ROLL_DRAG = 11;
export const FUSE_MAX = 3;
export const RUN_SPEED = 12.5;
export const SPRINT_SPEED = 17.5;
export const SCREEN = { width: 1280, height: 800 };

export const TEAMS = [
  { name: 'EMBER', long: 'Ember Rovers', shirt: '#ff6a2b', trim: '#3a0f08', shorts: '#22120f', keeper: '#ffd23f', dir: 1 },
  { name: 'TIDE', long: 'Tide Athletic', shirt: '#19c3d6', trim: '#f4fbff', shorts: '#0b3550', keeper: '#8ee05a', dir: -1 },
];

// Home spots as fractions of the pitch for a team attacking to the right, one list per shape.
const spot = (role, x, y, number) => ({ role, x, y, number });

export const FORMATIONS = {
  diamond: [spot('keeper', 0.03, 0.5, 1), spot('back', 0.22, 0.5, 4), spot('wing', 0.42, 0.17, 7), spot('wing', 0.42, 0.83, 11), spot('striker', 0.62, 0.5, 9)],
  wall: [spot('keeper', 0.03, 0.5, 1), spot('back', 0.2, 0.28, 4), spot('back', 0.2, 0.72, 7), spot('wing', 0.43, 0.5, 11), spot('striker', 0.66, 0.5, 9)],
  spear: [spot('keeper', 0.03, 0.5, 1), spot('back', 0.22, 0.5, 4), spot('wing', 0.42, 0.5, 7), spot('striker', 0.62, 0.25, 11), spot('striker', 0.62, 0.75, 9)],
};

export const NAMES = [
  ['Okoro', 'Brandt', 'Salas', 'Ivey', 'Marquez'],
  ['Holm', 'Duarte', 'Kimura', 'Farouk', 'Novak'],
];
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function unit(dx, dy) {
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

// Distance from point p to the segment a-b: how much a defender blocks a passing lane.
export function laneGap(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

export function createRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function createReferee() {
  return { x: 50, y: 40, vx: 0, vy: 0, card: null, show: 0, stride: 0 };
}

// He keeps a few strides behind the ball and off the passing lanes.
export function moveReferee(match, dt) {
  const ref = match.referee;
  ref.show = Math.max(0, ref.show - dt);
  if (!ref.show) ref.card = null;
  const ball = match.ball;
  const spot = { x: clamp(ball.x - 9, 8, 92), y: ball.y > 30 ? ball.y - 12 : ball.y + 12 };
  const gap = ref.show ? 0 : dist(ref, spot);
  const speed = gap > 1.5 ? Math.min(13, gap * 2) : 0;
  ref.vx = speed ? ((spot.x - ref.x) / gap) * speed : 0;
  ref.vy = speed ? ((spot.y - ref.y) / gap) * speed : 0;
  ref.x += ref.vx * dt;
  ref.y += ref.vy * dt;
  ref.stride += speed * dt * 0.75;
}

export function inPenaltyArea(side, spot) {
  // `side` is the team defending that area
  const deep = side === 0 ? spot.x < 16 : spot.x > 84;
  return deep && spot.y > 14 && spot.y < 46;
}

// Rebound spots as [distance from the goal line, y], spaced so that no figure stands in front of another.
const WAITING = [[24, 15], [24, 45], [33, 30], [36, 10], [36, 54], [45, 18], [45, 43], [55, 30]];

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
        stamina: 1, stun: 0, cooldown: 0, slideTackle: 0, hold: 0, stride: 0, dive: 0, diveY: 0, react: 0, yellows: 0,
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
    Object.assign(p, { x: own, y: home.y, vx: 0, vy: 0, stun: 0, slideTackle: 0, cooldown: 0, hold: 0, dive: 0 });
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

function release(match, player, vx, vy, vz, kind) {
  const ball = match.ball;
  Object.assign(ball, { owner: null, last: player, vx, vy, vz, kind, x: player.x + player.faceX * 1.4, y: player.y + player.faceY * 1.4, z: 0.3 });
  player.cooldown = 0.35;
  match.events.push(kind === 'shot' ? 'shot' : 'kick');
}

export function laneIsBlocked(match, from, to) {
  return match.players.some((p) => p.side !== from.side && dist(p, from) > 2 && laneGap(p, from, to) < 2.4);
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

export const CLUBS = [
  { name: 'TIDE', long: 'Tide Athletic', shirt: '#19c3d6', trim: '#f4fbff', shorts: '#0b3550', keeper: '#8ee05a', formation: 'diamond', habit: 'high press' },
  { name: 'WHARF', long: 'Violet Wharf', shirt: '#a46bff', trim: '#ffffff', shorts: '#27104d', keeper: '#8ee05a', formation: 'wall', habit: 'sits deep' },
  { name: 'BEACON', long: 'Beacon United', shirt: '#f2f4f8', trim: '#12306b', shorts: '#12306b', keeper: '#ff5c9a', formation: 'spear', habit: 'two up front' },
  { name: 'GULLS', long: 'Gull City', shirt: '#2f6bff', trim: '#ffffff', shorts: '#ffffff', keeper: '#8ee05a', formation: 'diamond', habit: 'wide wingers' },
  { name: 'ANCHOR', long: 'Anchor Town', shirt: '#ff4f9a', trim: '#2b0618', shorts: '#2b0618', keeper: '#8ee05a', formation: 'wall', habit: 'sits deep' },
  { name: 'PIER', long: 'Pier Wanderers', shirt: '#23232e', trim: '#ffd23f', shorts: '#ffd23f', keeper: '#ff5c9a', formation: 'spear', habit: 'two up front' },
  { name: 'REEF', long: 'Reef Albion', shirt: '#d11d3f', trim: '#ffffff', shorts: '#ffffff', keeper: '#8ee05a', formation: 'diamond', habit: 'high press' },
];
export const ROUNDS = ['QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];

export const LEVELS = [
  { name: 'ROOKIE', pace: 0.86, react: 0.17, dive: 16 },
  { name: 'PRO', pace: 0.93, react: 0.14, dive: 18 },
  { name: 'LEGEND', pace: 1, react: 0.09, dive: 23 },
];
export const SHAPES = ['diamond', 'wall', 'spear'];
export const SHAPE_NAMES = { diamond: 'DIAMOND 1-2-1', wall: 'WALL 2-1-1', spear: 'SPEARHEAD 1-1-2' };
export const LENGTHS = [60, 90, 120];

export function opponentOf(cup) {
  return CLUBS[cup.rounds[cup.stage][1]];
}
