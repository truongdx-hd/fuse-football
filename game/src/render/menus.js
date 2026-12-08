// The match setup screen, the cup bracket and the full-time report.
import { SCREEN, TEAMS } from '../config.js';
import { CLUBS, ROUNDS, LEVELS, SHAPES, SHAPE_NAMES, LENGTHS } from '../cup.js';
import { text, panel } from './draw.js';

// Click targets of the setup screen, filled as it is drawn and read by the main loop.
export const buttons = [];

function chip(ctx, x, y, w, label, on, id, value) {
  panel(ctx, x, y, w, 46, on ? '#ffd23f' : '#3a2f50', 10);
  text(ctx, label, x + w / 2, y + 24, 18, on ? '#1b0e10' : '#e9e0ff');
  buttons.push({ x, y, w, h: 46, id, value });
}

function clubTag(ctx, index, x, y, w, score, lost) {
  const club = index < 0 ? TEAMS[0] : CLUBS[index];
  panel(ctx, x, y, w, 30, index < 0 ? '#7a2c10' : '#2a2142', 6);
  panel(ctx, x + 5, y + 5, 20, 20, club.shirt, 4);
  ctx.globalAlpha = lost ? 0.45 : 1;
  text(ctx, index < 0 ? 'EMBER ★' : club.name, x + 34, y + 16, 16, '#fff', 'left', 800);
  if (score !== undefined) text(ctx, score, x + w - 14, y + 16, 19, '#ffe66b');
  ctx.globalAlpha = 1;
}

// Three columns of ties and the trophy: who you meet next and who has gone out.
export function drawBracket(ctx, cup, x, y) {
  const w = 166;
  ROUNDS.forEach((round, r) => {
    const left = x + r * (w + 22);
    text(ctx, round, left + w / 2, y, 17, r === cup.stage && !cup.champion ? '#ffd23f' : '#a99cc4');
    const field = cup.rounds[r];
    const ties = 4 >> r;
    for (let t = 0; t < ties; t++) {
      const top = y + 22 + (t + 0.5) * (304 / ties) - 33;
      for (let s = 0; s < 2; s++) {
        const result = cup.scores[r]?.[t];
        if (field) clubTag(ctx, field[t * 2 + s], left, top + s * 34, w, result?.[s], result && result[s] < result[1 - s]);
        else panel(ctx, left, top + s * 34, w, 30, '#2a2142', 6);
      }
    }
  });
  const end = cup.champion ? 'EMBER LIFT THE CUP!' : cup.out ? 'KNOCKED OUT' : 'WIN THREE TIES TO LIFT THE CUP';
  text(ctx, end, x + 271, y + 352, 20, cup.out ? '#ff8d6a' : '#ffe66b');
}

export function drawTitle(ctx, setup, cup) {
  buttons.length = 0;
  panel(ctx, 0, 0, SCREEN.width, SCREEN.height, 'rgba(10,6,24,0.6)', 0);
  panel(ctx, 40, 40, 1200, 720, 'rgba(18,10,36,0.96)', 28);
  text(ctx, 'FUSE FOOTBALL', 640, 100, 70, '#ffb13d');
  text(ctx, 'Three passes light the fuse. Build the move, then let it burn.', 640, 150, 22, '#f3e9dc', 'center', 600);

  const row = (label, y) => text(ctx, label, 80, y, 17, '#a99cc4', 'left');
  row('MODE', 196);
  chip(ctx, 80, 210, 280, 'HARBOUR NIGHT CUP', setup.cup, 'cup', true);
  chip(ctx, 372, 210, 168, 'FRIENDLY', !setup.cup, 'cup', false);
  row('DIFFICULTY', 284);
  LEVELS.forEach((level, i) => chip(ctx, 80 + i * 155, 298, 145, level.name, setup.level === i, 'level', i));
  row('YOUR FORMATION', 372);
  SHAPES.forEach((shape, i) => chip(ctx, 80, 386 + i * 52, 460, SHAPE_NAMES[shape], setup.shape === shape, 'shape', shape));
  row('HALF LENGTH', 562);
  LENGTHS.forEach((s, i) => chip(ctx, 80 + i * 155, 576, 145, `${s} SEC`, setup.length === s, 'length', s));

  if (setup.cup) drawBracket(ctx, cup, 650, 200);
  else text(ctx, `Single match against ${CLUBS[0].long}`, 920, 400, 24, '#e9e0ff');

  panel(ctx, 80, 650, 460, 70, '#ff6a2b', 14);
  text(ctx, 'KICK OFF  (ENTER)', 310, 686, 30, '#1b0e10');
  buttons.push({ x: 80, y: 650, w: 460, h: 70, id: 'start' });
  text(ctx, 'WASD run · SHIFT sprint · CLICK pass · RIGHT CLICK lob', 900, 654, 17, '#ffe66b', 'center', 700);
  text(ctx, 'hold SPACE shoot · E team press · F tackle · Q switch', 900, 680, 17, '#ffe66b', 'center', 700);
  text(ctx, 'P pause · M mute', 900, 706, 17, '#ffe66b', 'center', 700);
  text(ctx, 'Slides from behind risk free kicks, penalties and cards.', 900, 734, 16, '#c9bfe6', 'center', 600);
}

export function drawFullTime(ctx, match, cup) {
  const [a, b] = match.teams;
  panel(ctx, 0, 124, SCREEN.width, 640, 'rgba(10,6,24,0.55)', 0);
  panel(ctx, 24, 126, 1232, 628, 'rgba(18,10,36,0.97)', 26);
  const centre = cup ? 335 : 640;
  const won = a.score === b.score ? 'HONOURS EVEN' : `${(a.score > b.score ? TEAMS[0] : TEAMS[1]).long.toUpperCase()} WIN`;
  text(ctx, `FULL TIME · ${match.title}${match.half === 3 ? ' · GOLDEN GOAL' : ''}`, centre, 160, 21, '#c9bfe6');
  text(ctx, won, centre, 202, 36, '#ffe66b');
  text(ctx, `${a.score} - ${b.score}`, centre, 270, 88, '#fff');
  text(ctx, TEAMS[0].name, centre - 205, 270, 30, TEAMS[0].shirt);
  text(ctx, TEAMS[1].name, centre + 205, 270, 30, TEAMS[1].shirt);
  const total = a.held + b.held || 1;
  const rows = [
    ['Possession %', Math.round((a.held / total) * 100), Math.round((b.held / total) * 100)],
    ['Shots', a.shots, b.shots],
    ['Passes completed', a.passes, b.passes],
    ['Corners', a.corners, b.corners],
    ['Fouls', a.fouls, b.fouls],
    ['Yellow cards', a.yellows, b.yellows],
    ['Red cards', a.reds, b.reds],
    ['Longest fuse', a.bestChain, b.bestChain],
  ];
  rows.forEach(([label, x, y], i) => {
    const line = 345 + i * 45;
    const share = x + y ? x / (x + y) : 0.5;
    panel(ctx, centre - 190, line + 12, 380 * share, 7, TEAMS[0].shirt, 3);
    panel(ctx, centre - 190 + 380 * share, line + 12, 380 * (1 - share), 7, TEAMS[1].shirt, 3);
    text(ctx, x, centre - 245, line, 28, '#fff');
    text(ctx, label, centre, line - 4, 20, '#e9e0ff', 'center', 700);
    text(ctx, y, centre + 245, line, 28, '#fff');
  });
  if (cup) {
    text(ctx, 'HARBOUR NIGHT CUP', 920, 180, 38, '#ffb13d');
    drawBracket(ctx, cup, 649, 240);
  }
  const next = !cup ? 'rematch' : cup.champion || cup.out ? 'a new cup' : `the ${ROUNDS[cup.stage].toLowerCase()}`;
  text(ctx, `Press ENTER for ${next}`, 640, 728, 23, '#ffb13d');
}
