// The Harbour Night Cup: eight clubs, three knock-out rounds, and the choices made before a match.
import { createRandom } from './math.js';

export const CLUBS = [
  { name: 'TIDE', long: 'Tide Athletic', shirt: '#19c3d6', trim: '#f4fbff', shorts: '#0b3550', keeper: '#8ee05a', formation: 'diamond', habit: 'high press' },
  { name: 'WHARF', long: 'Violet Wharf', shirt: '#a46bff', trim: '#ffffff', shorts: '#27104d', keeper: '#8ee05a', formation: 'wall', habit: 'sits deep' },
  { name: 'BEACON', long: 'Beacon United', shirt: '#f2f4f8', trim: '#12306b', shorts: '#12306b', keeper: '#ff5c9a', formation: 'spear', habit: 'two up front' },
  { name: 'GULLS', long: 'Gull City', shirt: '#2f6bff', trim: '#ffffff', shorts: '#ffffff', keeper: '#8ee05a', formation: 'diamond', habit: 'wide wingers' },
  { name: 'ANCHOR', long: 'Anchor Town', shirt: '#ff4f9a', trim: '#2b0618', shorts: '#2b0618', keeper: '#8ee05a', formation: 'wall', habit: 'sits deep' },
  { name: 'PIER', long: 'Pier Wanderers', shirt: '#23232e', trim: '#ffd23f', shorts: '#ffd23f', keeper: '#ff5c9a', formation: 'spear', habit: 'two up front' },
  { name: 'REEF', long: 'Reef Albion', shirt: '#d11d3f', trim: '#ffffff', shorts: '#ffffff', keeper: '#8ee05a', formation: 'diamond', habit: 'high press' },
];

export const ROUNDS = ['QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];

export const LEVELS = [
  { name: 'ROOKIE', pace: 0.86, react: 0.17, dive: 16 },
  { name: 'PRO', pace: 0.93, react: 0.14, dive: 18 },
  { name: 'LEGEND', pace: 1, react: 0.09, dive: 23 },
];

export const SHAPES = ['diamond', 'wall', 'spear'];
export const SHAPE_NAMES = { diamond: 'DIAMOND 1-2-1', wall: 'WALL 2-1-1', spear: 'SPEARHEAD 1-1-2' };
export const LENGTHS = [60, 90, 120];

// `rounds` holds the clubs still in at each stage, in bracket order; your own club is index -1.
export function createCup(seed = 1) {
  return { random: createRandom(seed), stage: 0, rounds: [[-1, 0, 1, 2, 3, 4, 5, 6]], scores: [], out: false, champion: false };
}

export function opponentOf(cup) {
  return CLUBS[cup.rounds[cup.stage][1]];
}

// Record your result, play out the other ties of the round, and move the winners on.
export function settleRound(cup, mine, theirs) {
  const field = cup.rounds[cup.stage];
  const winners = [];
  const results = [];
  for (let i = 0; i < field.length; i += 2) {
    let a = mine, b = theirs;
    if (i > 0) {
      a = Math.floor(cup.random() * 5);
      b = Math.floor(cup.random() * 4);
      if (a === b) a++;
    }
    results.push([a, b]);
    winners.push(a > b ? field[i] : field[i + 1]);
  }
  cup.scores[cup.stage] = results;
  cup.rounds[cup.stage + 1] = winners;
  if (mine < theirs) cup.out = true;
  else if (winners.length === 1) cup.champion = true;
  else cup.stage++;
}
