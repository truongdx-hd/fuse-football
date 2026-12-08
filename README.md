# fuse-football

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/truongdx-hd/fuse-football/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/truongdx-hd/fuse-football/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Fuse Football** is five-a-side soccer under harbour lights. String three passes together without losing the ball and the fuse lights: your next shot flies faster, burns, and keepers struggle to hold it. Win three knock-out ties to lift the **Harbour Night Cup**: eight clubs with their own colours and formations, three difficulty levels, three formations of your own, golden goal when a tie is level, or play a single friendly. A referee follows play: mistimed slides give free kicks, penalties, yellow and red cards. Two halves, a clock, a scoreboard, corners, goal kicks, kick-ins, saves, posts and a full-time report.

Before every cup tie a match-day screen shows the bracket so far, the next rival and both line-ups on a small pitch, so you can change formation, difficulty or half length before kick-off.

![A lit fuse shot](screenshots/1-fuse-shot.jpg)

![A fuse goal: camera in, the stand on its feet](screenshots/2-goal.jpg)

![A team press closing down the ball carrier](screenshots/3-press.jpg)

![Full time and the cup bracket](screenshots/4-full-time.jpg)

| Input | Action |
| --- | --- |
| WASD or arrows | run |
| Shift | sprint (drains stamina) |
| Left click | pass to the team-mate nearest the pointer |
| Right click | lob that pass over a defender |
| Hold Space, release | shoot at the pointer; longer is harder and higher |
| E (hold) | call a second player to press |
| F or click without the ball | tackle |
| Q | switch player |
| P / M | pause / mute |

Everything is drawn on one canvas and every sound is synthesised; no assets and no network.

- `game/src/rules.js` fouls, cards, penalties, restarts, passing and the fuse, the cup
- `game/src/players.js` computer players who call their own press, the keeper, physics
- `game/src/view.js` camera, stadium and crowd, pitch and goals, players, ball and passing trail, scoreboard
- `node tools/balance.mjs` plays computer matches and prints goals and passing figures; `node tools/shoot.mjs` takes the screenshots from the running game

```sh
python3 -m http.server 8080 -d game
```
