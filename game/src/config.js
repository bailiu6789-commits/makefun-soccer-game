// FLOODLIGHT CUP — Pitch geometry, 4 original clubs, 3 formations, tactical mentalities, and physics constants.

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
  centerRadius: 76,
  penaltyWidth: 168,
  penaltyHeight: 312,
  goalAreaWidth: 66,
  goalAreaHeight: 178,
  penaltySpotOffset: 120,
  goalWidth: 46,
  goalHeight: 146,
  goalTop: 405 - 73,
  goalBottom: 405 + 73,
  crossbarHeight: 54,
};

export const PHYSICS = {
  step: 1 / 60,
  ballRadius: 9.5,
  playerRadius: 16,
  gravity: 470,
  groundDrag: 1.52,
  airDrag: 0.26,
  bounceRestitution: 0.62,
  magnusFactor: 1.9,
  passSpeed: 545,
  minShotSpeed: 530,
  maxShotSpeed: 900,
  maxShotLoft: 300,
  dribbleSpeed: 218,
  baseMoveSpeed: 238,
  sprintSpeed: 318,
  tackleSpeed: 425,
  tackleDuration: 0.28,
  tackleCooldown: 0.9,
  staminaDrainSprint: 26,
  staminaDrainTackle: 20,
  staminaRecover: 16,
  staminaRecoverIdle: 24,
  shotChargeRate: 1.35,
};

export const CLUBS = {
  solaris: {
    key: 'solaris',
    name: 'SOLARIS FC',
    code: 'SOL',
    jersey: '#f5b700',
    sash: '#c81d25',
    shorts: '#1e293b',
    socks: '#f5b700',
    keeper: '#10b981',
    numberColor: '#111827',
    crowdA: '#f5b700',
    crowdB: '#dc2626',
    roster: [
      { num: 1, name: 'OKAFOR', role: 'GK', skin: '#8d5524', hair: '#111827' },
      { num: 4, name: 'KOVACS', role: 'DEF', skin: '#f1c27d', hair: '#451a03' },
      { num: 8, name: 'SOLIS', role: 'MID', skin: '#e0ac69', hair: '#1e293b' },
      { num: 11, name: 'BENTO', role: 'WING', skin: '#c68642', hair: '#0f172a' },
      { num: 9, name: 'VARGA', role: 'FWD', skin: '#f5cfa0', hair: '#92400e' },
    ],
  },
  ironport: {
    key: 'ironport',
    name: 'IRONPORT SC',
    code: 'IRP',
    jersey: '#1d4ed8',
    sash: '#f8fafc',
    shorts: '#0f172a',
    socks: '#2563eb',
    keeper: '#fb7185',
    numberColor: '#ffffff',
    crowdA: '#2563eb',
    crowdB: '#f8fafc',
    roster: [
      { num: 1, name: 'HALDOR', role: 'GK', skin: '#f5cfa0', hair: '#d97706' },
      { num: 5, name: 'MOREL', role: 'DEF', skin: '#e0ac69', hair: '#1e293b' },
      { num: 6, name: 'SATO', role: 'MID', skin: '#f1c27d', hair: '#0f172a' },
      { num: 7, name: 'NDIAYE', role: 'WING', skin: '#8d5524', hair: '#111827' },
      { num: 10, name: 'REYES', role: 'FWD', skin: '#c68642', hair: '#3b2f2f' },
    ],
  },
  valecrest: {
    key: 'valecrest',
    name: 'VALECREST',
    code: 'VAL',
    jersey: '#059669',
    sash: '#fef08a',
    shorts: '#064e3b',
    socks: '#10b981',
    keeper: '#f97316',
    numberColor: '#ffffff',
    crowdA: '#10b981',
    crowdB: '#fef08a',
    roster: [
      { num: 1, name: 'LINDEN', role: 'GK', skin: '#f5cfa0', hair: '#78350f' },
      { num: 3, name: 'BARROS', role: 'DEF', skin: '#c68642', hair: '#111827' },
      { num: 8, name: 'KAWAI', role: 'MID', skin: '#f1c27d', hair: '#0f172a' },
      { num: 14, name: 'DIALLO', role: 'WING', skin: '#8d5524', hair: '#111827' },
      { num: 9, name: 'NOVAK', role: 'FWD', skin: '#e0ac69', hair: '#3f2e26' },
    ],
  },
  harborline: {
    key: 'harborline',
    name: 'HARBORLINE',
    code: 'HBL',
    jersey: '#dc2626',
    sash: '#111827',
    shorts: '#111827',
    socks: '#ef4444',
    keeper: '#38bdf8',
    numberColor: '#ffffff',
    crowdA: '#ef4444',
    crowdB: '#f8fafc',
    roster: [
      { num: 1, name: 'CALLEN', role: 'GK', skin: '#f1c27d', hair: '#1e293b' },
      { num: 2, name: 'MENSAH', role: 'DEF', skin: '#8d5524', hair: '#111827' },
      { num: 6, name: 'ORLOV', role: 'MID', skin: '#f5cfa0', hair: '#b45309' },
      { num: 7, name: 'SILVA', role: 'WING', skin: '#c68642', hair: '#0f172a' },
      { num: 10, name: 'TARIQ', role: 'FWD', skin: '#e0ac69', hair: '#111827' },
    ],
  },
};

export const TEAMS = {
  home: CLUBS.solaris,
  away: CLUBS.ironport,
};

export const MENTALITIES = {
  press: {
    key: 'press',
    label: 'HIGH PRESS',
    hotkey: '1',
    lineShift: 0.08,
    pressBoost: 1.24,
    staminaCost: 1.18,
    color: '#ef4444',
  },
  balanced: {
    key: 'balanced',
    label: 'BALANCED',
    hotkey: '2',
    lineShift: 0.0,
    pressBoost: 1.0,
    staminaCost: 1.0,
    color: '#22c55e',
  },
  counter: {
    key: 'counter',
    label: 'COUNTER',
    hotkey: '3',
    lineShift: -0.08,
    pressBoost: 0.85,
    staminaCost: 0.84,
    color: '#38bdf8',
  },
};

export const DIFFICULTIES = {
  club: {
    label: 'CLUB',
    aiSpeed: 0.85,
    aiReaction: 0.7,
    keeperReflex: 0.74,
    passSkill: 0.78,
    shotSkill: 0.75,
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
  { id: 0, label: 'QUARTERFINAL', opponentKey: 'valecrest', diff: 'club' },
  { id: 1, label: 'SEMIFINAL', opponentKey: 'ironport', diff: 'continental' },
  { id: 2, label: 'CUP FINAL', opponentKey: 'harborline', diff: 'worldcup' },
];

export function createSeededRandom(seed = 7) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
