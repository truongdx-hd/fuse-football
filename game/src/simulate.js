// One fixed step of the match, shared by the browser loop and the balance test.
import { thinkPlayers } from './ai.js';
import { movePlayer, moveBall } from './physics.js';
import { advanceClock, lineUp, pickActive, announce } from './match.js';
import { moveReferee } from './referee.js';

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
