// Evening sky, floodlights, two tiers of supporters who rise for a goal, and the boards.
import { SCREEN, TEAMS } from '../config.js';
import { createRandom } from '../math.js';

const random = createRandom(4242);
const fans = [];
for (let row = 0; row < 9; row++) {
  for (let x = 6 + (row % 2) * 6; x < SCREEN.width; x += 13) {
    if (Math.abs(x % 214 - 107) < 6) continue; // stairways
    // mostly home fans at their own end, with a travelling block that also jumps for its goals
    const end = x < 640 ? 0 : 1;
    const side = random() < 0.66 ? end : 1 - end;
    const roll = random();
    fans.push({
      x: x + random() * 3, y: 112 + row * 12 + (row > 4 ? 9 : 0), side,
      colour: roll < 0.62 ? TEAMS[side].shirt : roll < 0.78 ? '#f3e9dc' : roll < 0.9 ? '#46324f' : TEAMS[side].keeper,
      skin: ['#f2c9a4', '#c98d62', '#8a5a3b', '#e8b48c'][Math.floor(random() * 4)],
      phase: random() * 6.3,
    });
  }
}

function drawSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#0b0a24');
  sky.addColorStop(0.55, '#2b1b4d');
  sky.addColorStop(1, '#8a3b4f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
}

function drawLamp(ctx, x) {
  const glow = ctx.createRadialGradient(x, 74, 4, x, 74, 170);
  glow.addColorStop(0, 'rgba(255,246,214,0.75)');
  glow.addColorStop(0.18, 'rgba(255,230,170,0.22)');
  glow.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 170, 0, 340, 260);
  ctx.fillStyle = '#171331';
  ctx.fillRect(x - 3, 74, 6, 40);
  ctx.fillRect(x - 30, 58, 60, 26);
  ctx.fillStyle = '#fff8e0';
  for (let i = 0; i < 10; i++) ctx.fillRect(x - 26 + (i % 5) * 11, 62 + Math.floor(i / 5) * 11, 8, 8);
}

export function drawStadium(ctx, match) {
  drawSky(ctx);
  drawLamp(ctx, 62);
  drawLamp(ctx, SCREEN.width - 62);
  ctx.fillStyle = '#1a1230';
  ctx.fillRect(0, 100, SCREEN.width, 132);
  ctx.fillStyle = '#35244d';
  ctx.fillRect(0, 168, SCREEN.width, 8);
  for (const fan of fans) {
    const excited = match.cheer[fan.side];
    const jump = excited > 0 ? Math.abs(Math.sin(match.time * 11 + fan.phase)) * 9 : Math.sin(match.time * 2 + fan.phase) * 0.8;
    const y = fan.y - jump;
    ctx.fillStyle = fan.colour;
    ctx.fillRect(fan.x - 4.5, y, 9, 10);
    ctx.fillStyle = fan.skin;
    ctx.beginPath();
    ctx.arc(fan.x, y - 2.5, 3.4, 0, 7);
    ctx.fill();
    if (excited > 0) {
      ctx.strokeStyle = fan.skin;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(fan.x - 4, y + 2); ctx.lineTo(fan.x - 7, y - 7);
      ctx.moveTo(fan.x + 4, y + 2); ctx.lineTo(fan.x + 7, y - 7);
      ctx.stroke();
    }
  }
  drawBoards(ctx, match);
}

function drawBoards(ctx, match) {
  const words = ['PASS · PASS · PASS · BOOM', 'EMBER ROVERS', 'LIGHT THE FUSE', 'TIDE ATHLETIC', 'HARBOUR NIGHT CUP'];
  ctx.fillStyle = '#0d0a1c';
  ctx.fillRect(0, 226, SCREEN.width, 28);
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  words.forEach((word, i) => {
    const x = 128 + i * 256;
    ctx.fillStyle = ['#ffb13d', '#ff6a2b', '#fff1c9', '#19c3d6', '#c9a4ff'][i];
    ctx.fillText(word, x, 240 + (match.cheer[0] + match.cheer[1] > 0 ? Math.sin(match.time * 18 + i) * 2 : 0));
  });
}
