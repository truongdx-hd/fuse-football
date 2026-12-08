// Puts one frame together, back to front.
import { project } from './camera.js';
import { drawStadium } from './stadium.js';
import { drawPitch, drawGoal } from './pitch.js';
import { drawPlayer, drawReferee } from './players.js';
import { drawPassTrail, drawGuides, drawPress, drawBall, drawShotMeter } from './effects.js';
import { drawScoreboard, drawStaminaBoards, drawControls, drawBanner, drawMoveCard } from './hud.js';
import { drawTitle, drawFullTime } from './menus.js';

// After a goal the camera dives into the scoring end, then pulls back for the restart.
function goalCamera(ctx, match) {
  if (match.phase !== 'goal') return;
  const age = 3 - match.wait;
  const push = Math.max(0, Math.min(1, age * 3, (2.7 - age) * 3));
  const zoom = 1 + 0.72 * push;
  const focusX = 640 + (match.ball.x < 50 ? -266 : 266) * push;
  const focusY = 400 - 62 * push; // high enough to keep the stand that is going wild in frame
  ctx.translate(640, 400);
  ctx.scale(zoom, zoom);
  ctx.translate(-focusX, -focusY);
}

// While a lit shot is in the air the camera leans in on the shooter's end.
function fuseCamera(ctx, match) {
  const ball = match.ball;
  if (match.phase !== 'play' || ball.owner || ball.heat < 3 || !match.move) return;
  const push = Math.min(1, (match.time - match.move.at) * 9);
  const aim = project(ball.x < 50 ? 24 : 76, 30);
  ctx.translate(640, 400);
  ctx.scale(1 + 0.42 * push, 1 + 0.42 * push);
  ctx.translate(-640 - (aim.x - 640) * 0.72 * push, -400 - (aim.y - 430) * push);
}

export function drawScene(ctx, match, view) {
  ctx.save();
  goalCamera(ctx, match);
  fuseCamera(ctx, match);
  if (match.shake > 0) ctx.translate(Math.sin(match.time * 90) * match.shake * 7, Math.cos(match.time * 70) * match.shake * 5);
  drawStadium(ctx, match);
  drawPitch(ctx);
  drawPassTrail(ctx, match);
  drawGuides(ctx, match, view.aim);
  drawGoal(ctx, 0);
  drawGoal(ctx, 100);
  const actors = match.players.map((p) => ({ y: p.y, paint: () => drawPlayer(ctx, match, p) }));
  actors.push({ y: match.ball.y + 0.05, paint: () => drawBall(ctx, match) });
  actors.push({ y: match.referee.y, paint: () => drawReferee(ctx, match.referee) });
  actors.sort((a, b) => a.y - b.y).forEach((a) => a.paint());
  drawPress(ctx, match); // over the players, so the chase reads in a crowd
  drawShotMeter(ctx, match, view.charge);
  if (match.phase === 'goal') drawConfetti(ctx, match);
  ctx.restore();
  drawScoreboard(ctx, match);
  drawControls(ctx);
  drawStaminaBoards(ctx, match);
  drawMoveCard(ctx, match);
  drawBanner(ctx, match);
  if (view.screen === 'title') drawTitle(ctx, view.setup, view.cup);
  else if (match.phase === 'fulltime') drawFullTime(ctx, match, view.cup);
}

function drawConfetti(ctx, match) {
  const age = 3 - match.wait;
  const colours = ['#ffd23f', '#ff6a2b', '#ffffff', '#19c3d6', '#ff5c9a'];
  const mouth = project(match.ball.x < 50 ? 0 : 100, 30, 6);
  for (let i = 0; i < 220; i++) {
    const a = i * 2.399;
    const reach = 40 + ((i * 53) % 330);
    const x = mouth.x + Math.cos(a) * reach * Math.min(1, age * 1.6) * 1.5;
    const y = mouth.y + Math.sin(a) * reach * Math.min(1, age * 1.6) * 0.8 + age * age * 22;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + age * 5);
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(-5, -2.5, 10, 5);
    ctx.restore();
  }
}
