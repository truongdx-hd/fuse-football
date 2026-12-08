// The match setup screen, the cup bracket and the full-time report.
import { SCREEN, TEAMS, FORMATIONS, NAMES } from '../config.js';
import { CLUBS, ROUNDS, LEVELS, SHAPES, SHAPE_NAMES, LENGTHS, opponentOf } from '../cup.js';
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

// The team sheet of the next match: both fives on a small pitch in the shapes they will play.
function drawLineUps(ctx, shape, rival) {
  panel(ctx, 578, 520, 660, 232, '#241a3e', 16);
  const x = 740, y = 556, w = 336, h = 184;
  panel(ctx, x, y, w, h, '#2c9149', 8);
  ctx.strokeStyle = '#e9fbe9';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
  ctx.strokeRect(x + 7, y + 54, 30, h - 108);
  ctx.strokeRect(x + w - 37, y + 54, 30, h - 108);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 7);
  ctx.lineTo(x + w / 2, y + h - 7);
  ctx.moveTo(x + w / 2 + 28, y + h / 2);
  ctx.arc(x + w / 2, y + h / 2, 28, 0, 7);
  ctx.stroke();
  [[TEAMS[0], shape, 0], [rival, rival.formation, 1]].forEach(([club, form, side]) => {
    const column = side ? 1157 : 659;
    text(ctx, club.long.toUpperCase(), column, 542, 17, side ? '#fff' : club.shirt);
    text(ctx, SHAPE_NAMES[form], column, 566, 15, '#ffe66b');
    text(ctx, side ? rival.habit : 'your team', column, 587, 15, '#c9bfe6', 'center', 600);
    FORMATIONS[form].forEach((spot, i) => {
      const along = 0.06 + spot.x * 0.63;
      const px = x + w * (side ? 1 - along : along);
      const py = y + 20 + (h - 40) * spot.y;
      ctx.fillStyle = spot.role === 'keeper' ? club.keeper : club.shirt;
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, 7);
      ctx.fill();
      ctx.stroke();
      text(ctx, spot.number, px, py + 1, 14, '#fff');
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111';
      ctx.strokeText(spot.number, px, py + 1);
      text(ctx, spot.number, px, py + 1, 14, '#fff');
      ctx.lineWidth = 2;
      text(ctx, `${spot.number}  ${NAMES[side][i]}`, column - 52, 615 + i * 27, 17, '#fff', 'left', 700);
    });
  });
  text(ctx, 'LINE-UPS', x + w / 2, 539, 17, '#ffb13d');
}

export function drawTitle(ctx, setup, cup) {
  buttons.length = 0;
  const rival = setup.cup ? opponentOf(cup) : CLUBS[0];
  panel(ctx, 0, 0, SCREEN.width, SCREEN.height, 'rgba(10,6,24,0.6)', 0);
  panel(ctx, 24, 14, 1232, 744, 'rgba(18,10,36,0.97)', 28);
  text(ctx, 'FUSE FOOTBALL', 310, 66, 56, '#ffb13d');
  text(ctx, 'Three passes light the fuse.', 310, 110, 21, '#f3e9dc', 'center', 600);
  text(ctx, setup.cup ? `NEXT: ${ROUNDS[cup.stage]}` : 'FRIENDLY MATCH', 908, 52, 34, '#fff');
  text(ctx, `EMBER ROVERS  v  ${rival.long.toUpperCase()}`, 908, 94, 26, '#ffe66b');

  const row = (label, y) => text(ctx, label, 56, y, 17, '#a99cc4', 'left');
  row('MODE', 156);
  chip(ctx, 56, 170, 300, 'HARBOUR NIGHT CUP', setup.cup, 'cup', true);
  chip(ctx, 368, 170, 168, 'FRIENDLY', !setup.cup, 'cup', false);
  row('DIFFICULTY', 250);
  LEVELS.forEach((level, i) => chip(ctx, 56 + i * 165, 264, 150, level.name, setup.level === i, 'level', i));
  row('YOUR FORMATION', 344);
  SHAPES.forEach((shape, i) => chip(ctx, 56, 358 + i * 54, 480, SHAPE_NAMES[shape], setup.shape === shape, 'shape', shape));
  row('HALF LENGTH', 540);
  LENGTHS.forEach((s, i) => chip(ctx, 56 + i * 165, 554, 150, `${s} SEC`, setup.length === s, 'length', s));

  if (setup.cup) drawBracket(ctx, cup, 637, 140);
  else text(ctx, `Single match against ${rival.long}`, 908, 320, 24, '#e9e0ff');
  drawLineUps(ctx, setup.shape, rival);

  panel(ctx, 56, 636, 480, 76, '#ff6a2b', 14);
  text(ctx, 'KICK OFF  (ENTER)', 296, 675, 32, '#1b0e10');
  buttons.push({ x: 56, y: 636, w: 480, h: 76, id: 'start' });
  text(ctx, 'Slides from behind risk free kicks, penalties and cards.', 296, 736, 16, '#c9bfe6', 'center', 600);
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
