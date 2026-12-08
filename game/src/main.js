// Runs the loop: match setup (a live computer match behind it), play, pause, full time, next tie.
import { SCREEN } from './config.js';
import { createMatch } from './match.js';
import { createCup, opponentOf, settleRound, ROUNDS, CLUBS, LEVELS } from './cup.js';
import { buttons } from './render/menus.js';
import { stepMatch, STEP } from './simulate.js';
import { drawScene } from './render/scene.js';
import { createInput, readPlayerWish, aimedMate } from './input.js';
import { startAudio, playEvents, toggleMute } from './audio.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
canvas.width = SCREEN.width;
canvas.height = SCREEN.height;
const input = createInput(canvas);

const setup = { cup: true, level: 1, shape: 'diamond', length: 90 };
const game = { screen: 'title', paused: false, seed: 11, match: createMatch(11, -1), cup: createCup(11), settled: false, frozen: false };

function kickOffMatch() {
  game.seed += 97;
  const rival = setup.cup ? opponentOf(game.cup) : CLUBS[0];
  game.match = createMatch(game.seed, 0, {
    rival,
    shapes: [setup.shape, rival.formation],
    level: LEVELS[setup.level],
    halfSeconds: setup.length,
    knockout: setup.cup,
    title: setup.cup ? `CUP ${ROUNDS[game.cup.stage]}` : 'FRIENDLY',
  });
  game.settled = false;
  game.screen = 'play';
  startAudio();
}

// Between cup ties: back to the team sheet, with the bracket updated and the next rival named.
function openMatchDay() {
  if (game.cup.champion || game.cup.out) game.cup = createCup(++game.seed);
  game.match = createMatch(++game.seed, -1);
  game.screen = 'title';
}

function pressButton() {
  const hit = buttons.find((b) => input.pointer.x >= b.x && input.pointer.x <= b.x + b.w && input.pointer.y >= b.y && input.pointer.y <= b.y + b.h);
  if (!hit) return;
  if (hit.id === 'start') kickOffMatch();
  else setup[hit.id] = hit.value;
}

function handleMenuKeys() {
  if (game.screen === 'title') {
    if (input.taps.includes('Enter')) kickOffMatch();
    else if (input.clicks.length) pressButton();
    input.clicks.length = 0;
  } else if (game.match.phase === 'fulltime') {
    const [mine, theirs] = game.match.teams;
    if (setup.cup && !game.settled) { settleRound(game.cup, mine.score, theirs.score); game.settled = true; }
    if (input.taps.includes('Enter')) {
      if (setup.cup) openMatchDay();
      else kickOffMatch();
    }
  }
  if (input.taps.includes('KeyP')) game.paused = !game.paused;
  if (input.taps.includes('KeyM')) toggleMute();
}

function tick() {
  handleMenuKeys();
  if (!game.paused) {
    const human = game.screen === 'play' ? readPlayerWish(game.match, input, STEP) : null;
    stepMatch(game.match, human);
    playEvents(game.match.events);
    game.match.events.length = 0;
    if (game.screen === 'title' && game.match.phase === 'fulltime') game.match = createMatch(++game.seed, -1);
  }
  input.taps.length = 0;
}

function render() {
  const aim = game.screen === 'play' ? aimedMate(game.match, input) : null;
  drawScene(ctx, game.match, { screen: game.screen, aim, charge: input.charge, setup, cup: setup.cup ? game.cup : null });
}

let previous = performance.now();
let owed = 0;
function frame(now) {
  if (!game.frozen) {
    owed = Math.min(0.1, owed + (now - previous) / 1000);
    while (owed >= STEP) { tick(); owed -= STEP; }
    render();
  }
  previous = now;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hook for the screenshot tool: drive the same loop one step at a time.
window.__fuse = { game, tick, render, input };
