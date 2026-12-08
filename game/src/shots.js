// FLOODLIGHT CUP — Deterministic screenshot staging (?shot=action|goal|title|fulltime) for 2.5D broadcast showcase.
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
  mentality: null,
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
  match.configure({
    homeClubKey: 'solaris',
    awayClubKey: 'ironport',
    format: '5v5',
    formationKey: 'diamond',
    mentalityKey: 'press',
    difficultyKey: 'continental',
    durationSeconds: 90,
    cupMode: true,
    cupRound: 1,
    demoMode: true,
  });
  match.startMatch(seed);

  if (shotName === 'title') {
    for (let i = 0; i < 48; i++) match.step(PHYSICS.step, NEUTRAL_INPUT);
    match.phase = PHASE_TITLE;
    match.matchClock = 0;
    match.score = { home: 0, away: 0 };
    match.crowdExcitement = 0.45;
    return;
  }

  if (shotName === 'action') {
    for (let i = 0; i < 150; i++) match.step(PHYSICS.step, NEUTRAL_INPUT);
    match.phase = PHASE_PLAY;
    match.demoMode = false;
    match.score = { home: 2, away: 1 };
    match.matchClock = 67.3;
    match.stats.possessionTicks = { home: 58, away: 42 };
    match.stats.xg = { home: 1.84, away: 0.92 };
    match.lastShotKmh = 109;
    match.passChain = { team: 'home', count: 3 };
    match.passHistory = [
      { x: 430, y: 445, team: 'home' },
      { x: 605, y: 245, team: 'home' },
    ];
    match.crowdExcitement = 0.68;

    const place = (id, x, y, facing, stamina = 82, vx = 140, vy = 0) => {
      const p = match.players.find((pl) => pl.id === id);
      if (!p) return null;
      p.x = x;
      p.y = y;
      p.facing = facing;
      p.stamina = stamina;
      p.vx = vx;
      p.vy = vy;
      p.stridePhase = x * 0.04;
      p.diveTimer = 0;
      p.tackleTimer = 0;
      return p;
    };

    place('home-0', PITCH.left + 32, PITCH.centerY + 8, 0, 96, 0, 0);
    const presser = place('home-1', 430, 445, 0.1, 84, 150, 20);
    const passer = place('home-2', 605, 245, 0.32, 74, 145, 45);
    const winger = place('home-3', 912, 548, -0.35, 81, 185, -40);
    const striker = place('home-4', 792, 378, 0.25, 68, 175, 25);

    place('away-0', PITCH.right - 34, PITCH.centerY - 10, Math.PI, 95, 0, 0);
    place('away-1', 968, 398, Math.PI + 0.1, 71, -90, 20);
    place('away-2', 838, 286, Math.PI - 0.35, 62, -140, 60);
    place('away-3', 705, 502, Math.PI - 0.2, 66, -120, -40);
    place('away-4', 525, 368, Math.PI, 79, -110, 15);

    if (passer && striker && winger && presser) {
      passer.kickAnim = 0.16;
      match.controlledId = striker.id;
      match.passTargetId = winger.id;
      match.pressingAllyId = presser.id;
      striker.chargingShot = true;
      striker.shotCharge = 0.66;

      // Lofted through-pass visibly traveling through the air from #8 SOLIS to #9 VARGA!
      match.ball.ownerId = null;
      match.ball.passActive = true;
      match.ball.shotActive = false;
      match.ball.x = 742;
      match.ball.y = 338;
      match.ball.z = 26;
      match.ball.trail = [];
      for (let i = 0; i < 15; i++) {
        const t = i / 14;
        const bx = 616 + (742 - 616) * t;
        const by = 250 + (338 - 250) * t;
        const bz = Math.sin(t * Math.PI * 0.72) * 34;
        match.ball.trail.push({ x: bx, y: by, z: bz, shot: false, age: (1 - t) * 0.34 });
      }
      match.spawnParticles(striker.x - 10, striker.y + 8, 8, '#a7f3d0', 52, 0.35, 'turf');
    }
    return;
  }

  if (shotName === 'goal') {
    for (let i = 0; i < 120; i++) match.step(PHYSICS.step, NEUTRAL_INPUT);
    match.score = { home: 2, away: 1 };
    match.matchClock = 74.2;
    match.stats.possessionTicks = { home: 57, away: 43 };
    match.stats.xg = { home: 2.18, away: 0.96 };
    match.lastShotKmh = 116;
    match.passChain = { team: 'home', count: 4 };

    const striker = match.players.find((p) => p.id === 'home-4');
    const keeper = match.players.find((p) => p.id === 'away-0');
    const def = match.players.find((p) => p.id === 'away-1');

    if (striker) {
      striker.x = 908;
      striker.y = 456;
      striker.facing = -0.35;
      striker.kickAnim = 0.14;
      striker.stamina = 64;
      striker.goals = 1;
      match.controlledId = striker.id;
    }
    if (keeper) {
      keeper.x = PITCH.right - 34;
      keeper.y = PITCH.goalTop + 56;
      keeper.diveTimer = 0.38;
      keeper.diveDirY = -1;
    }
    if (def) {
      def.x = 984;
      def.y = 482;
      def.facing = -0.25;
    }

    // Screaming rising curved strike slamming into the upper-right top corner of the 3D net!
    kickBall(match.ball, {
      vx: 790,
      vy: -220,
      vz: 165,
      spin: -1.45,
      team: 'home',
      playerId: striker?.id ?? 'home-4',
      isShot: true,
    });
    match.ball.x = PITCH.right + 22;
    match.ball.y = PITCH.goalTop + 26;
    match.ball.z = 42;
    match.ball.trail = [];
    for (let i = 0; i < 20; i++) {
      const t = i / 19;
      const tx = 924 + (match.ball.x - 924) * t;
      const curveArc = Math.sin(t * Math.PI) * 34;
      const ty = 452 + (match.ball.y - 452) * t + curveArc;
      const tz = Math.pow(t, 0.78) * 44;
      match.ball.trail.push({ x: tx, y: ty, z: tz, shot: true, age: (1 - t) * 0.36 });
    }
    triggerNetRipple(match.nets, 'right', match.ball.y, 1.85);
    match.nets.right.ripple = 1.12;
    match.spawnParticles(922, 452, 16, '#fde047', 135, 0.35, 'spark');
    match.shockwaves.push({ x: 922, y: 452, z: 10, radius: 34, maxRadius: 56, life: 0.16, maxLife: 0.28, color: '#fde047' });
    match.triggerGoal('home');
    return;
  }

  if (shotName === 'fulltime') {
    for (let i = 0; i < 180; i++) match.step(PHYSICS.step, NEUTRAL_INPUT);
    match.phase = PHASE_FULLTIME;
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
      shotMap: [
        { x: 0.78, y: 0.38, team: 'home', scored: true },
        { x: 0.84, y: 0.56, team: 'home', scored: true },
        { x: 0.75, y: 0.61, team: 'home', scored: true },
        { x: 0.72, y: 0.32, team: 'home', scored: false },
        { x: 0.86, y: 0.48, team: 'home', scored: false },
        { x: 0.68, y: 0.52, team: 'home', scored: false },
        { x: 0.21, y: 0.44, team: 'away', scored: true },
        { x: 0.18, y: 0.59, team: 'away', scored: true },
        { x: 0.26, y: 0.36, team: 'away', scored: false },
        { x: 0.29, y: 0.62, team: 'away', scored: false },
      ],
    };
    match.lastShotKmh = 116;
    const varga = match.players.find((p) => p.id === 'home-4');
    if (varga) varga.goals = 2;
    match.crowdExcitement = 0.85;
  }
}
