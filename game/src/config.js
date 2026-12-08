// FLOODLIGHT CUP — Pitch geometry, team rosters, physics constants, and difficulty tuning.

export const STAGE = {
  width: 1280,
  height: 800,
};

export const PITCH = {
  left: 112,
  right: 1168,
  top: 126,
  bottom: 684,
  width: 1056,
  height: 558,
  centerX: 640,
  centerY: 405,
  centerRadius: 74,
  penaltyWidth: 164,
  penaltyHeight: 306,
  goalAreaWidth: 64,
  goalAreaHeight: 176,
  penaltySpotOffset: 118,
  goalWidth: 38,
  goalHeight: 138,
  goalTop: 405 - 69,
  goalBottom: 405 + 69,
  crossbarHeight: 42,
};

export const PHYSICS = {
  step: 1 / 60,
  ballRadius: 9,
  playerRadius: 15,
  gravity: 460,
  groundDrag: 1.55,
  airDrag: 0.28,
  bounceRestitution: 0.62,
  magnusFactor: 1.85,
  passSpeed: 540,
  minShotSpeed: 520,
  maxShotSpeed: 880,
  maxShotLoft: 290,
  dribbleSpeed: 215,
  baseMoveSpeed: 235,
  sprintSpeed: 315,
  tackleSpeed: 420,
  tackleDuration: 0.28,
  tackleCooldown: 0.9,
  staminaDrainSprint: 26,
  staminaDrainTackle: 20,
  staminaRecover: 16,
  staminaRecoverIdle: 24,
  shotChargeRate: 1.35,
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'SOLARIS FC',
    code: 'SOL',
    jersey: '#f5b700',
    sash: '#d92638',
    shorts: '#1e293b',
    keeper: '#22d3ee',
    numberColor: '#111827',
    roster: [
      { num: 1, name: 'OKAFOR', role: 'GK', skin: '#8d5524', hair: '#111827' },
      { num: 4, name: 'KOVACS', role: 'DEF', skin: '#f1c27d', hair: '#451a03' },
      { num: 8, name: 'SOLIS', role: 'MID', skin: '#e0ac69', hair: '#1e293b' },
      { num: 11, name: 'BENTO', role: 'WING', skin: '#c68642', hair: '#0f172a' },
      { num: 9, name: 'VARGA', role: 'FWD', skin: '#f5cfa0', hair: '#b45309' },
    ],
  },
  away: {
    id: 'away',
    name: 'IRONPORT SC',
    code: 'IRP',
    jersey: '#2563eb',
    sash: '#f8fafc',
    shorts: '#0f172a',
    keeper: '#fb7185',
    numberColor: '#ffffff',
    roster: [
      { num: 1, name: 'HALDOR', role: 'GK', skin: '#f5cfa0', hair: '#d97706' },
      { num: 5, name: 'MOREL', role: 'DEF', skin: '#e0ac69', hair: '#1e293b' },
      { num: 6, name: 'SATO', role: 'MID', skin: '#f1c27d', hair: '#0f172a' },
      { num: 7, name: 'NDIAYE', role: 'WING', skin: '#8d5524', hair: '#111827' },
      { num: 10, name: 'REYES', role: 'FWD', skin: '#c68642', hair: '#3b2f2f' },
    ],
  },
};

export const DIFFICULTIES = {
  club: {
    label: 'CLUB',
    aiSpeed: 0.84,
    aiReaction: 0.68,
    keeperReflex: 0.72,
    passSkill: 0.76,
    shotSkill: 0.74,
  },
  continental: {
    label: 'CONTINENTAL',
    aiSpeed: 0.94,
    aiReaction: 0.86,
    keeperReflex: 0.88,
    passSkill: 0.88,
    shotSkill: 0.86,
  },
  worldcup: {
    label: 'WORLD CUP',
    aiSpeed: 1.02,
    aiReaction: 0.98,
    keeperReflex: 0.98,
    passSkill: 0.96,
    shotSkill: 0.96,
  },
};

export const TOURNAMENT_ROUNDS = [
  { id: 0, label: 'QUARTERFINAL', opponent: 'IRONPORT SC', code: 'IRP', diff: 'club' },
  { id: 1, label: 'SEMIFINAL', opponent: 'VALE UNITED', code: 'VAL', diff: 'continental' },
  { id: 2, label: 'CUP FINAL', opponent: 'NORTHSTAR XI', code: 'NST', diff: 'worldcup' },
];

export function createSeededRandom(seed = 7) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
