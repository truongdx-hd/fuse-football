// Runs the loop: title (a live computer match behind it), play, pause, full time, rematch.
import { SCREEN } from './config.js';
import { createMatch } from './match.js';
import { stepMatch, STEP } from './simulate.js';
import { drawScene } from './render/scene.js';
import { createInput, readPlayerWish, aimedMate } from './input.js';
import { startAudio, playEvents, toggleMute } from './audio.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
canvas.width = SCREEN.width;
canvas.height = SCREEN.height;
const input = createInput(canvas);

const game = { screen: 'title', paused: false, seed: 11, match: createMatch(11, -1), frozen: false };

function kickOffMatch() {
  game.seed += 97;
  game.match = createMatch(game.seed, 0);
  game.screen = 'play';
  startAudio();
}

function handleMenuKeys() {
  const confirm = input.taps.includes('Enter') || (game.screen === 'title' && input.clicks.length);
  if (game.screen === 'title' && confirm) { kickOffMatch(); input.clicks.length = 0; }
  else if (game.match.phase === 'fulltime' && input.taps.includes('Enter')) kickOffMatch();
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
  drawScene(ctx, game.match, { screen: game.screen, aim, charge: input.charge });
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
