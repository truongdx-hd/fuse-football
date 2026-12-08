// Plays computer-against-computer matches and prints goals, shots and passing chains.
import { createMatch } from '../game/src/match.js';
import { stepMatch } from '../game/src/simulate.js';

const games = Number(process.argv[2] ?? 20);
const sum = { goals: 0, shots: 0, onTarget: 0, passes: 0, chain3: 0, fuseGoals: 0, draws: 0, fouls: 0, yellows: 0, reds: 0, corners: 0 };
for (let seed = 1; seed <= games; seed++) {
  const match = createMatch(seed * 7919, -1);
  let steps = 0;
  while (match.phase !== 'fulltime' && steps++ < 60 * 600) {
    stepMatch(match, null);
    for (const e of match.events) {
      if (e === 'goal' && match.ball.heat >= 3) sum.fuseGoals++;
      if (e === 'lit') sum.chain3++;
    }
    match.events.length = 0;
  }
  for (const t of match.teams) {
    sum.goals += t.score; sum.shots += t.shots; sum.onTarget += t.onTarget; sum.passes += t.passes;
    sum.fouls += t.fouls; sum.yellows += t.yellows; sum.reds += t.reds; sum.corners += t.corners;
  }
  if (match.teams[0].score === match.teams[1].score) sum.draws++;
}
console.log(Object.entries(sum).map(([k, v]) => `${k} ${(v / games).toFixed(2)}`).join(' | '));
