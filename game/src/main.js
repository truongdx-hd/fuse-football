// Mouse and keyboard, synthesized sound, menus and the game loop.
import { unproject, buttons, drawScene } from './view.js';
import { passTo, shoot, slideTackle, bestMateToward, laneIsBlocked, dist, unit, SCREEN, createMatch, createCup, opponentOf, settleRound, ROUNDS, CLUBS, LEVELS } from './rules.js';
import { stepMatch, STEP } from './players.js';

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

export function playEvents(events) {
  if (!context || muted) return;
  for (const name of events) sounds[name]?.();
}

export function readPlayerWish(match, input, dt) {
  const held = (...codes) => codes.some((c) => input.keys.has(c));
  const me = match.active;
  const team = match.teams[match.humanSide];
  const x = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
  const y = (held('KeyS', 'ArrowDown') ? 1 : 0) - (held('KeyW', 'ArrowUp') ? 1 : 0);
  const wish = { x, y, sprint: held('ShiftLeft', 'ShiftRight'), busy: x !== 0 || y !== 0 };
  team.press = held('KeyE');
  const mine = me && match.ball.owner === me;
  if (!me || match.phase !== 'play') { input.clicks.length = 0; input.charge = 0; input.released = 0; return wish; }

  if (mine) {
    input.charge = held('Space') ? Math.min(1, input.charge + dt * 1.25) : 0;
    const aim = unproject(input.pointer.x, input.pointer.y);
    if (input.released) {
      shoot(match, me, aim.y, input.released);
    } else if (input.clicks.length) {
      const mate = bestMateToward(match, me, aim);
      passTo(match, me, mate, input.clicks[0] === 2);
      match.active = mate;
    }
  } else {
    input.charge = 0;
    if (input.taps.includes('KeyF') || input.clicks.includes(0)) {
      const d = unit(match.ball.x - me.x, match.ball.y - me.y);
      if (dist(me, match.ball) < 12) { me.faceX = d.x; me.faceY = d.y; }
      slideTackle(match, me);
    }
    if (input.taps.includes('KeyQ')) {
      const others = match.players
        .filter((p) => p.side === match.humanSide && p.role !== 'keeper' && p !== me)
        .sort((a, b) => dist(a, match.ball) - dist(b, match.ball));
      match.active = others[0];
    }
  }
  input.released = 0;
  input.clicks.length = 0;
  return wish;
}

export function createInput(canvas) {
  const input = { keys: new Set(), pointer: { x: 800, y: 480 }, clicks: [], taps: [], charge: 0, released: 0 };
  const place = (e) => {
    const r = canvas.getBoundingClientRect();
    input.pointer = { x: ((e.clientX - r.left) * canvas.width) / r.width, y: ((e.clientY - r.top) * canvas.height) / r.height };
  };
  canvas.addEventListener('mousemove', place);
  canvas.addEventListener('mousedown', (e) => { place(e); input.clicks.push(e.button); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) input.taps.push(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    if (e.code === 'Space' && input.charge > 0) input.released = input.charge;
  });
  window.addEventListener('blur', () => input.keys.clear());
  return input;
}

export function aimedMate(match, input) {
  const carrier = match.ball.owner;
  if (!carrier || carrier.side !== match.humanSide) return null;
  const mate = bestMateToward(match, carrier, unproject(input.pointer.x, input.pointer.y));
  return { mate, blocked: laneIsBlocked(match, carrier, mate) };
}

let context = null;
let crowdGain = null;
let muted = false;

export function startAudio() {
  if (context) return;
  context = new AudioContext();
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.2; data[i] = last; }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 650;
  filter.Q.value = 0.6;
  crowdGain = context.createGain();
  crowdGain.gain.value = 0.09;
  source.connect(filter).connect(crowdGain).connect(context.destination);
  source.start();
}

export function toggleMute() {
  muted = !muted;
  if (context) { if (muted) context.suspend(); else context.resume(); }
}

function tone(freq, length, type, volume, slide = 1, delay = 0) {
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(freq * slide, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(gain).connect(context.destination);
  osc.start(start);
  osc.stop(start + length);
}

function roar(level, length) {
  const now = context.currentTime;
  crowdGain.gain.cancelScheduledValues(now);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
  crowdGain.gain.linearRampToValueAtTime(level, now + 0.15);
  crowdGain.gain.linearRampToValueAtTime(0.09, now + length);
}

const sounds = {
  kick: () => tone(170, 0.09, 'triangle', 0.35, 0.4),
  shot: () => { tone(130, 0.16, 'square', 0.25, 0.35); roar(0.35, 1.2); },
  tackle: () => tone(90, 0.12, 'sawtooth', 0.2, 0.5),
  tick: () => tone(520, 0.08, 'sine', 0.2, 1.2),
  lit: () => { [520, 660, 880].forEach((f, i) => tone(f, 0.14, 'square', 0.12, 1.05, i * 0.07)); roar(0.3, 1.5); },
  fuse: () => { tone(90, 0.7, 'sawtooth', 0.3, 5); roar(0.5, 1.6); },
  save: () => roar(0.45, 1.4),
  post: () => { tone(980, 0.35, 'triangle', 0.3, 0.97); roar(0.5, 1.5); },
  goal: () => { roar(0.9, 3.5); [392, 494, 587, 784].forEach((f, i) => tone(f, 0.45, 'square', 0.1, 1, 0.2 + i * 0.13)); },
  whistle: () => tone(2100, 0.22, 'square', 0.07, 1.04),
  longwhistle: () => { tone(2100, 0.3, 'square', 0.08); tone(2100, 0.8, 'square', 0.08, 1, 0.45); },
};
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
canvas.width = SCREEN.width;
canvas.height = SCREEN.height;
const input = createInput(canvas);
const setup = { cup: true, level: 1, shape: 'diamond', length: 90 };
const game = { screen: 'title', paused: false, seed: 11, match: createMatch(11, -1), cup: createCup(11), settled: false, frozen: false };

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
