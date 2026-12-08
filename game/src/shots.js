// FLOODLIGHT CUP — Deterministic screenshot staging (?shot=action|goal|title|fulltime).
import { PHYSICS, PITCH } from './config.js';
import { PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE } from './match.js';
import { kickBall, triggerNetRipple } from './physics.js';

const NEUTRAL_INPUT = {
  moveX: 0,
  moveY: 0,
  aimX: 1,
  aimY: 0,
  sprint: false,
  passPressed: false,
  tacklePressed: false,
  shotHeld: false,
  shotReleased: false,
};

export function readShotParam() {
  const params = new URLSearchParams(window.location.search);
  let shot = params.get('shot');
  let seed = Number(params.get('seed') ?? '7');
  if (!shot && window.location.hash.includes('shot=')) {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    shot = hashParams.get('shot');
    if (hashParams.has('seed')) seed = Number(hashParams.get('seed'));
  }
  return { shot, seed: Number.isFinite(seed) && seed > 0 ? seed : 7 };
}

/** Advance real match simulation deterministically to showcase each key gameplay moment. */
export function stageScreenshot(shotName, match, seed = 7) {
  match.configure({ format: '5v5', difficultyKey: 'continental', durationSeconds: 90, demoMode: true });
  match.startMatch(seed);

  if (shotName === 'title') {
    for (let i = 0; i < 45; i++) match.step(PHYSICS.step, NEUTRAL_INPUT);
    match.phase = PHASE_TITLE;
    match.matchClock = 0;
    match.score = { home: 0, away: 0 };
    return;
  }

  if (shotName === 'action') {
    // Run live simulation for a short stretch so stats and crowd feel alive
    for (let i = 0; i < 160; i++) match.step(PHYSICS.step, NEUTRAL_INPUT);
    match.phase = PHASE_PLAY;
    match.demoMode = false;
    match.cupMode = true;
    match.cupRound = 1;
    match.score = { home: 2, away: 1 };
    match.matchClock = 67.4;
    match.stats.possessionTicks = { home: 58, away: 42 };
    match.stats.xg = { home: 1.84, away: 0.92 };
    match.lastShotKmh = 109;
    match.crowdExcitement = 0.68;

    // Stage crisp attacking triangle in the opponent's half with passing lane & shot charge
    const setPlayer = (id, x, y, facing, stamina = 82) => {
      const p = match.players.find((pl) => pl.id === id);
      if (!p) return null;
      p.x = x;
      p.y = y;
      p.facing = facing;
      p.stamina = stamina;
      p.vx = Math.cos(facing) * 140;
      p.vy = Math.sin(facing) * 140;
      p.diveTimer = 0;
      p.tackleTimer = 0;
      return p;
    };

    setPlayer('home-0', PITCH.left + 32, PITCH.centerY + 6, 0, 96);
    setPlayer('home-1', 425, 425, 0.08, 86);
    setPlayer('home-2', 640, 265, 0.22, 74);
    const winger = setPlayer('home-3', 895, 535, -0.35, 79);
    const striker = setPlayer('home-4', 775, 365, 0.35, 68);

    setPlayer('away-0', PITCH.right - 34, PITCH.centerY - 12, Math.PI, 95);
    setPlayer('away-1', 960, 392, Math.PI + 0.12, 71);
    setPlayer('away-2', 825, 295, Math.PI - 0.42, 62);
    setPlayer('away-3', 710, 490, Math.PI - 0.2, 66);
    setPlayer('away-4', 535, 355, Math.PI, 81);

    if (striker && winger) {
      match.controlledId = striker.id;
      match.ball.ownerId = striker.id;
      match.ball.x = striker.x + Math.cos(striker.facing) * 26;
      match.ball.y = striker.y + Math.sin(striker.facing) * 26;
      match.ball.z = 0;
      match.ball.trail = [
        { x: 645, y: 272, z: 2, shot: false, age: 0.32 },
        { x: 685, y: 300, z: 5, shot: false, age: 0.24 },
        { x: 725, y: 332, z: 4, shot: false, age: 0.16 },
        { x: 760, y: 356, z: 1, shot: false, age: 0.08 },
        { x: match.ball.x, y: match.ball.y, z: 0, shot: false, age: 0.01 },
      ];
      match.passTargetId = winger.id;
      striker.chargingShot = true;
      striker.shotCharge = 0.72;
      match.spawnParticles(striker.x - 10, striker.y + 12, 8, '#a7f3d0', 55, 0.35, 'turf');
    }
    return;
  }

  if (shotName === 'goal') {
    for (let i = 0; i < 120; i++) match.step(PHYSICS.step, NEUTRAL_INPUT);
    match.cupMode = true;
    match.cupRound = 1;
    match.score = { home: 2, away: 1 };
    match.matchClock = 74.3;
    match.stats.possessionTicks = { home: 57, away: 43 };
    match.stats.xg = { home: 2.18, away: 0.96 };
    match.lastShotKmh = 114;

    const striker = match.players.find((p) => p.id === 'home-4');
    const keeper = match.players.find((p) => p.id === 'away-0');
    const def = match.players.find((p) => p.id === 'away-1');

    if (striker) {
      striker.x = 918;
      striker.y = 448;
      striker.facing = -0.34;
      striker.stamina = 64;
      striker.goals = 1;
      match.controlledId = striker.id;
    }
    if (keeper) {
      keeper.x = PITCH.right - 34;
      keeper.y = PITCH.goalTop + 44;
      keeper.diveTimer = 0.34;
      keeper.diveDirY = -1;
    }
    if (def) {
      def.x = 986;
      def.y = 468;
      def.facing = -0.25;
    }

    // Launch real rising curved strike into the upper-right corner of the rippling net
    kickBall(match.ball, {
      vx: 760,
      vy: -210,
      vz: 145,
      spin: -1.35,
      team: 'home',
      playerId: striker?.id ?? 'home-4',
      isShot: true,
    });
    match.ball.x = PITCH.right + 18;
    match.ball.y = PITCH.goalTop + 30;
    match.ball.z = 26;
    match.ball.trail = [];
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const tx = 935 + (match.ball.x - 935) * t;
      const curveArc = Math.sin(t * Math.PI) * 28;
      const ty = 442 + (match.ball.y - 442) * t + curveArc;
      const tz = Math.sin(t * Math.PI * 0.85) * 32;
      match.ball.trail.push({ x: tx, y: ty, z: tz, shot: true, age: (1 - t) * 0.36 });
    }
    triggerNetRipple(match.nets, 'right', match.ball.y, 1.65);
    match.nets.right.ripple = 0.96;
    match.spawnParticles(striker ? striker.x + 14 : 932, striker ? striker.y : 448, 14, '#fde047', 120, 0.35, 'spark');
    match.triggerGoal('home');
    match.cameraZoom = 1.0;
    return;
  }

  if (shotName === 'fulltime') {
    for (let i = 0; i < 200; i++) match.step(PHYSICS.step, NEUTRAL_INPUT);
    match.phase = PHASE_FULLTIME;
    match.cupMode = true;
    match.cupRound = 1;
    match.matchClock = match.durationSeconds;
    match.score = { home: 3, away: 2 };
    match.stats = {
      possessionTicks: { home: 56, away: 44 },
      shots: { home: 11, away: 8 },
      shotsOnTarget: { home: 7, away: 5 },
      xg: { home: 2.42, away: 1.38 },
      passesAttempted: { home: 44, away: 38 },
      passesCompleted: { home: 37, away: 29 },
      tacklesWon: { home: 9, away: 6 },
    };
    match.lastShotKmh = 114;
    const varga = match.players.find((p) => p.id === 'home-4');
    if (varga) varga.goals = 2;
    match.crowdExcitement = 0.78;
  }
}
