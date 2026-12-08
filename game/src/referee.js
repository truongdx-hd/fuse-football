// The referee: follows play, judges tackles, shows cards, awards free kicks and penalties.
import { dist, clamp } from './math.js';
import { restartFor, announce, pickActive } from './match.js';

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

// A slide from behind is risky; one from the front is rarely mistimed.
export function isFoul(match, tackler, carrier) {
  const behind = tackler.faceX * carrier.faceX + tackler.faceY * carrier.faceY > 0.35;
  return match.random() < (behind ? 0.4 : 0.04) ? { behind } : null;
}

export function whistleFoul(match, offender, victim, foul) {
  const side = victim.side;
  const spot = { x: clamp(victim.x, 2, 98), y: clamp(victim.y, 2, 58) };
  const team = match.teams[offender.side];
  team.fouls++;
  victim.stun = 0;
  offender.lunge = 0;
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

function sendOff(match, player) {
  match.players.splice(match.players.indexOf(player), 1);
  match.sentOff.push(player);
  if (match.active === player) match.active = pickActive(match);
}

// Rebound spots as [distance from the goal line, y], spaced so that no figure stands in front of another.
const WAITING = [[24, 15], [24, 45], [33, 30], [36, 10], [36, 54], [45, 18], [45, 43], [55, 30]];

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
