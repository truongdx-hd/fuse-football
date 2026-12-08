// Opens the real game in headless Chrome, plays seeded matches and captures the moments worth showing.
// Usage: node tools/shoot.mjs   (needs google-chrome, or set BROWSER_PATH)
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..', 'game');
const out = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..', 'screenshots'));
const mime = { '.html': 'text/html', '.js': 'text/javascript' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(out, { recursive: true });

const server = http.createServer((req, res) => {
  const file = path.join(root, req.url === '/' ? 'index.html' : req.url);
  if (!file.startsWith(root) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' }).end(fs.readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const chrome = spawn(process.env.BROWSER_PATH ?? 'google-chrome', ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'fuse-'))}`, '--mute-audio', 'about:blank']);
const wsUrl = await new Promise((resolve) => { let log = ''; chrome.stderr.on('data', (d) => { log += d; const m = log.match(/ws:\/\/\S+/); if (m) resolve(m[0]); }); });
const tabs = await (await fetch(`http://127.0.0.1:${new URL(wsUrl).port}/json`)).json();
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
const pending = new Map(); const errors = []; let seq = 0;
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) pending.get(m.id)(m.result);
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
};
const cdp = (method, params = {}) => new Promise((r) => { pending.set(++seq, r); ws.send(JSON.stringify({ id: seq, method, params })); });
const run = async (expression) => (await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;

await cdp('Runtime.enable'); await cdp('Page.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await cdp('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
await wait(1200);

const shoot = async (name) => {
  let quality = 92, bytes;
  do {
    const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality });
    fs.writeFileSync(path.join(out, name), Buffer.from(data, 'base64'));
    bytes = fs.statSync(path.join(out, name)).size; quality -= 4;
  } while (bytes > 250000);
  console.log(name, bytes);
};

// Step a computer-played match (the first player marked as yours) until `moment` is true, then draw.
const playUntil = (seeds, moment, side = -1, stage = 0) => run(`(async () => {
  const { createCup, settleRound, opponentOf, ROUNDS } = await import('./src/rules.js');
  const { createMatch } = await import('./src/rules.js');
  const { project } = await import('./src/view.js');
  const { rankPasses } = await import('./src/players.js');
  const f = window.__fuse, g = f.game;
  g.frozen = true;
  for (const seed of ${JSON.stringify(seeds)}) {
    const cup = createCup(7);
    for (let r = 0; r < ${stage}; r++) settleRound(cup, 3, 1);
    g.cup = cup;
    g.settled = false;
    const m = createMatch(seed, ${side}, { knockout: true, rival: opponentOf(cup), title: 'CUP ' + ROUNDS[cup.stage] });
    g.match = m;
    for (let i = 0; i < 60 * 420; i++) {
      g.screen = 'watch';
      f.tick();
      if (m.ball.owner && m.ball.owner.side === 0) m.active = m.ball.owner;
      if ((${moment})(m)) {
        if (${side} === 0 && m.ball.owner) {
          // your side: point the mouse at the best team-mate so the pass guide shows
          const mate = rankPasses(m, m.ball.owner)[0].mate;
          const p = project(mate.x, mate.y);
          f.input.pointer = { x: p.x, y: p.y };
          g.screen = 'play';
        }
        if (m.phase === 'fulltime') f.tick(); // let the cup record the result
        f.render(); return seed + ':' + i;
      }
      // the ball's comet tail is built from drawn frames, so draw only while a shot flies
      if (!m.ball.owner && m.ball.kind === 'shot') f.render();
      if (m.phase === 'fulltime') break;
    }
  }
  return null;
})()`);

const seeds = Array.from({ length: 150 }, (_, i) => 1000 + i * 31);
// cover: a lit-fuse shot by the orange side in flight at the far goal, the numbered move still on the grass.
// Seed and clock were picked from 1500 simulated matches as the frame where the fewest figures overlap.
console.log(await playUntil([23258], `(m) => m.time > 29.96 && m.ball.kind === 'shot' && m.ball.heat >= 3`));
await shoot('1-fuse-shot.jpg');
// the goal: a lit-fuse goal for the orange side, camera pushed in, their stand on its feet
console.log(await playUntil(seeds.slice(0, 60), `(m) => m.phase === 'goal' && m.wait < 2.1 && m.wait > 1.2 && m.ball.x > 50 && m.banner.side === 0 && m.banner.sub.includes('FUSE') && [...m.players, m.referee].filter((p) => p.x > 55).every((p, i, near) => near.every((q, j) => i >= j || Math.hypot(p.x - q.x, (p.y - q.y) * 1.4) > 5.5))`));
await shoot('2-goal.jpg');
// the press: two orange chasers close on the ball carrier, nobody standing on top of anybody
console.log(await playUntil([...seeds, ...seeds.map((n) => n + 5000)], `(m) => {
  const c = m.ball.owner;
  if (!c || c.side !== 1 || c.role === 'keeper' || m.phase !== 'play' || !m.teams[0].press) return false;
  if (c.x < 25 || c.x > 75 || c.y < 14 || c.y > 46 || m.time < 20) return false;
  const near = m.players.filter((p) => p.side === 0 && p.role !== 'keeper').map((p) => Math.hypot(p.x - c.x, p.y - c.y)).sort((a, b) => a - b);
  const clear = m.players.every((p, i) => m.players.every((q, j) => i >= j || Math.hypot(p.x - q.x, (p.y - q.y) * 1.4) > 9.5));
  const open = m.players.every((p) => p === c || Math.hypot(p.x - c.x, (p.y - c.y) * 1.4) > 10);
  return clear && open && near[0] > 10 && near[1] < 24;
}`));
await shoot('3-press.jpg');
console.log(await playUntil(seeds.slice(7), `(m) => m.phase === 'fulltime' && m.teams[0].score > m.teams[1].score && m.teams[1].score >= 2 && m.teams[0].yellows + m.teams[1].yellows > 1 && m.teams[0].corners > 1 && m.teams[1].corners > 0`, -1, 1));
await shoot('4-full-time.jpg');

console.log(errors.slice(0, 3));
ws.close(); chrome.kill(); server.close();
