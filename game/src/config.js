// Numbers that shape a match. Pitch units: x runs goal to goal, y from the far touchline to the near one.
export const PITCH = { length: 100, width: 60 };
export const GOAL = { top: 22, bottom: 38, height: 6.2, depth: 4 };
export const HALF_SECONDS = 90;
export const GRAVITY = 32;
export const ROLL_DRAG = 11;
export const FUSE_MAX = 3;
export const RUN_SPEED = 12.5;
export const SPRINT_SPEED = 17.5;
export const SCREEN = { width: 1280, height: 800 };

export const TEAMS = [
  { name: 'EMBER', long: 'Ember Rovers', shirt: '#ff6a2b', trim: '#3a0f08', shorts: '#22120f', keeper: '#ffd23f', dir: 1 },
  { name: 'TIDE', long: 'Tide Athletic', shirt: '#19c3d6', trim: '#f4fbff', shorts: '#0b3550', keeper: '#8ee05a', dir: -1 },
];

// Home spots as fractions of the pitch for a team attacking to the right.
export const FORMATION = [
  { role: 'keeper', x: 0.03, y: 0.5, number: 1 },
  { role: 'back', x: 0.22, y: 0.5, number: 4 },
  { role: 'wing', x: 0.42, y: 0.17, number: 7 },
  { role: 'wing', x: 0.42, y: 0.83, number: 11 },
  { role: 'striker', x: 0.62, y: 0.5, number: 9 },
];

export const NAMES = [
  ['Okoro', 'Brandt', 'Salas', 'Ivey', 'Marquez'],
  ['Holm', 'Duarte', 'Kimura', 'Farouk', 'Novak'],
];
