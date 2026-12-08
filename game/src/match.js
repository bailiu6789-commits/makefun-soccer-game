// FLOODLIGHT CUP — Core match simulation engine, stamina, tackles, shots, xG telemetry, particles, and cup mode.
import { DIFFICULTIES, PHYSICS, PITCH, TEAMS, TOURNAMENT_ROUNDS, createSeededRandom } from './config.js';
import { createBall, createGoalNets, kickBall, resetBallToCenter, stepBallPhysics, stepGoalNets } from './physics.js';
import { computePlayerAI, findBestPassTarget, FORMATIONS, formationPosition } from './tactics.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export class MatchEngine {
  constructor(seed = 7) {
    this.seed = seed;
    this.rng = createSeededRandom(seed);
    this.format = '5v5';
    this.difficultyKey = 'continental';
    this.durationSeconds = 90;
    this.demoMode = false;
    this.cupMode = false;
    this.cupRound = 0;

    this.phase = PHASE_TITLE;
    this.elapsed = 0;
    this.matchClock = 0;
    this.phaseTimer = 0;
    this.crowdExcitement = 0.2;
    this.screenShake = 0;
    this.cameraZoom = 1.0;
    this.cameraFocusX = PITCH.centerX;
    this.cameraFocusY = PITCH.centerY;

    this.score = { home: 0, away: 0 };
    this.stats = this.createEmptyStats();
    this.lastGoal = null;
    this.lastShotKmh = 0;
    this.particles = [];
    this.confetti = [];
    this.events = [];

    this.ball = createBall();
    this.nets = createGoalNets();
    this.players = [];
    this.controlledId = null;
    this.passTargetId = null;

    this.setupRoster();
  }

  createEmptyStats() {
    return {
      possessionTicks: { home: 1, away: 1 },
      shots: { home: 0, away: 0 },
      shotsOnTarget: { home: 0, away: 0 },
      xg: { home: 0, away: 0 },
      passesAttempted: { home: 0, away: 0 },
      passesCompleted: { home: 0, away: 0 },
      tacklesWon: { home: 0, away: 0 },
    };
  }

  configure({ format, difficultyKey, durationSeconds, demoMode, cupMode, cupRound } = {}) {
    if (format) this.format = format;
    if (difficultyKey && DIFFICULTIES[difficultyKey]) this.difficultyKey = difficultyKey;
    if (durationSeconds) this.durationSeconds = durationSeconds;
    if (typeof demoMode === 'boolean') this.demoMode = demoMode;
    if (typeof cupMode === 'boolean') this.cupMode = cupMode;
    if (typeof cupRound === 'number') this.cupRound = Math.max(0, Math.min(TOURNAMENT_ROUNDS.length - 1, cupRound));
  }

  getCupRoundInfo() {
    return TOURNAMENT_ROUNDS[this.cupRound] ?? TOURNAMENT_ROUNDS[0];
  }

  setupRoster() {
    this.players = [];
    const layout = FORMATIONS[this.format] ?? FORMATIONS['5v5'];
    for (const teamKey of ['home', 'away']) {
      const teamData = TEAMS[teamKey];
      const rosterPool =
        this.format === '3v3'
          ? [teamData.roster[0], teamData.roster[2], teamData.roster[4]]
          : teamData.roster;

      layout.forEach((slotDef, slotIdx) => {
        const meta = rosterPool[slotIdx] ?? teamData.roster[slotIdx];
        const pos = formationPosition(teamKey, slotIdx, this.format, this.ball);
        this.players.push({
          id: `${teamKey}-${slotIdx}`,
          team: teamKey,
          slot: slotIdx,
          role: slotDef.role,
          num: meta.num,
          name: meta.name,
          skin: meta.skin ?? '#f1c27d',
          hair: meta.hair ?? '#1e293b',
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          facing: teamKey === 'home' ? 0 : Math.PI,
          stamina: 100,
          shotCharge: 0,
          chargingShot: false,
          tackleTimer: 0,
          tackleCooldown: 0,
          diveTimer: 0,
          diveDirY: 0,
          pickupLock: 0,
          aiHoldTimer: 0,
          goals: 0,
          assists: 0,
          stridePhase: slotIdx * 1.1,
        });
      });
    }
    this.controlledId = this.players.find((p) => p.team === 'home' && p.role === 'FWD')?.id ?? 'home-1';
  }

  startMatch(seed = this.seed) {
    this.seed = seed;
    this.rng = createSeededRandom(seed);
    this.score = { home: 0, away: 0 };
    this.stats = this.createEmptyStats();
    this.matchClock = 0;
    this.elapsed = 0;
    this.crowdExcitement = 0.25;
    this.cameraZoom = 1.0;
    this.cameraFocusX = PITCH.centerX;
    this.cameraFocusY = PITCH.centerY;
    this.lastShotKmh = 0;
    this.particles = [];
    this.confetti = [];
    this.lastGoal = null;
    this.setupRoster();
    this.positionForKickoff('home');
    this.phase = PHASE_PLAY;
    this.events.push({ type: 'whistle', long: false });
  }

  positionForKickoff(kickoffTeam) {
    resetBallToCenter(this.ball);
    for (const p of this.players) {
      const pos = formationPosition(p.team, p.slot, this.format, this.ball);
      p.x = pos.x;
      p.y = pos.y;
      p.vx = 0;
      p.vy = 0;
      p.tackleTimer = 0;
      p.diveTimer = 0;
      p.chargingShot = false;
      p.shotCharge = 0;
      p.pickupLock = 0;
      p.aiHoldTimer = 0;
      if (p.role === 'FWD') {
        p.x = p.team === kickoffTeam ? PITCH.centerX + (p.team === 'home' ? -18 : 18) : PITCH.centerX + (p.team === 'home' ? -96 : 96);
        p.y = PITCH.centerY;
      }
      p.facing = p.team === 'home' ? 0 : Math.PI;
    }
    const homeFwd = this.players.find((p) => p.team === 'home' && p.role === 'FWD');
    if (homeFwd) this.controlledId = homeFwd.id;
  }

  getControlledPlayer() {
    return this.players.find((p) => p.id === this.controlledId) ?? this.players[1];
  }

  switchControlledPlayer(preferBallProximity = true) {
    let best = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.team !== 'home' || p.role === 'GK') continue;
      if (!preferBallProximity && p.id === this.controlledId) continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (best) this.controlledId = best.id;
  }

  executePass(passer, explicitTarget = null, aimX = 0, aimY = 0) {
    const target = explicitTarget ?? findBestPassTarget(passer, this.players, aimX, aimY);
    let dx = Math.cos(passer.facing);
    let dy = Math.sin(passer.facing);
    let speed = PHYSICS.passSpeed;

    if (target) {
      const leadX = target.x + target.vx * 0.22 - passer.x;
      const leadY = target.y + target.vy * 0.22 - passer.y;
      const dist = Math.hypot(leadX, leadY) || 1;
      dx = leadX / dist;
      dy = leadY / dist;
      speed = Math.max(410, Math.min(640, dist * 1.75 + 210));
      if (passer.team === 'home' && target.role !== 'GK') {
        this.controlledId = target.id;
      }
    }

    passer.facing = Math.atan2(dy, dx);
    passer.pickupLock = 0.24;
    this.stats.passesAttempted[passer.team] += 1;
    this.ball.passOriginTeam = passer.team;
    this.ball.passOriginId = passer.id;

    kickBall(this.ball, {
      vx: dx * speed,
      vy: dy * speed,
      vz: 24,
      spin: 0,
      team: passer.team,
      playerId: passer.id,
      isPass: true,
    });
    this.events.push({ type: 'kick', power: 0.45 });
  }

  executeShot(shooter, aimX, aimY, charge = 0.7, curve = 0) {
    const isHome = shooter.team === 'home';
    const goalX = isHome ? PITCH.right : PITCH.left;
    let dx = aimX;
    let dy = aimY;
    if (Math.hypot(dx, dy) < 0.15) {
      dx = goalX - shooter.x;
      dy = PITCH.centerY - shooter.y;
    }
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    // Gentle goal assist so angled shots bend cleanly inside the posts
    const toGoalX = goalX - shooter.x;
    const toGoalY = PITCH.centerY - shooter.y;
    const toGoalLen = Math.hypot(toGoalX, toGoalY) || 1;
    if ((dx * toGoalX + dy * toGoalY) / toGoalLen > 0.55) {
      dx = dx * 0.78 + (toGoalX / toGoalLen) * 0.22;
      dy = dy * 0.78 + (toGoalY / toGoalLen) * 0.22;
      const n = Math.hypot(dx, dy) || 1;
      dx /= n;
      dy /= n;
    }

    const clampedCharge = Math.max(0.15, Math.min(1, charge));
    const speed = PHYSICS.minShotSpeed + clampedCharge * (PHYSICS.maxShotSpeed - PHYSICS.minShotSpeed);
    const loft = 75 + clampedCharge * PHYSICS.maxShotLoft;
    const computedCurve = curve !== 0 ? curve : (shooter.y < PITCH.centerY ? -1 : 1) * (0.65 + clampedCharge * 0.9);

    shooter.facing = Math.atan2(dy, dx);
    shooter.pickupLock = 0.3;
    shooter.chargingShot = false;
    shooter.shotCharge = 0;

    this.stats.shots[shooter.team] += 1;
    const distToGoal = Math.hypot(goalX - shooter.x, PITCH.centerY - shooter.y);
    const shotXg = Math.max(0.04, Math.min(0.68, (1 - distToGoal / 560) * (0.45 + clampedCharge * 0.35)));
    this.stats.xg[shooter.team] += shotXg;
    this.lastShotKmh = Math.round(74 + clampedCharge * 48);

    const towardGoal = isHome ? dx > 0.35 : dx < -0.35;
    if (towardGoal) {
      this.stats.shotsOnTarget[shooter.team] += 1;
      this.crowdExcitement = Math.min(1, this.crowdExcitement + 0.35);
      this.screenShake = Math.max(this.screenShake, 3.5 + clampedCharge * 3.5);
    }

    // Spawn golden strike spark burst at the boot
    this.spawnParticles(this.ball.x, this.ball.y, 12, '#fde047', 165, 0.34, 'spark');

    kickBall(this.ball, {
      vx: dx * speed,
      vy: dy * speed,
      vz: loft,
      spin: computedCurve,
      team: shooter.team,
      playerId: shooter.id,
      isShot: true,
    });
    this.events.push({ type: 'kick', power: 0.7 + clampedCharge * 0.3 });
  }

  spawnParticles(x, y, count, color, speedMax, lifeMax, kind = 'turf') {
    for (let i = 0; i < count; i++) {
      const ang = this.rng() * Math.PI * 2;
      const spd = 25 + this.rng() * speedMax;
      this.particles.push({
        x: x + (this.rng() - 0.5) * 8,
        y: y + (this.rng() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: kind === 'spark' ? 2.5 + this.rng() * 3.5 : 2 + this.rng() * 3,
        color,
        life: lifeMax * (0.55 + this.rng() * 0.45),
        maxLife: lifeMax,
        kind,
      });
    }
    if (this.particles.length > 140) {
      this.particles.splice(0, this.particles.length - 140);
    }
  }

  triggerGoal(scoringTeam) {
    this.score[scoringTeam] += 1;
    this.phase = PHASE_GOAL;
    this.phaseTimer = 2.6;
    this.crowdExcitement = 1.0;
    this.screenShake = 11;

    const scorer =
      this.players.find((p) => p.id === this.ball.lastTouchPlayerId && p.team === scoringTeam) ??
      this.players.find((p) => p.team === scoringTeam && p.role === 'FWD');
    if (scorer) scorer.goals += 1;

    const minute = Math.min(90, Math.max(1, Math.round((this.matchClock / this.durationSeconds) * 90)));
    this.lastGoal = {
      team: scoringTeam,
      teamName: TEAMS[scoringTeam].name,
      scorerName: scorer ? `#${scorer.num} ${scorer.name}` : TEAMS[scoringTeam].name,
      minute,
      speedKmh: this.lastShotKmh || 108,
    };
    this.cameraZoom = 1.06;
    this.cameraFocusX = scoringTeam === 'home' ? PITCH.right - 220 : PITCH.left + 220;
    this.cameraFocusY = PITCH.centerY;

    // Spawn stadium celebration confetti
    const colors = scoringTeam === 'home' ? ['#f5b700', '#d92638', '#ffffff', '#fde047'] : ['#2563eb', '#60a5fa', '#ffffff', '#93c5fd'];
    const originX = scoringTeam === 'home' ? PITCH.right - 20 : PITCH.left + 20;
    for (let i = 0; i < 68; i++) {
      const ang = this.rng() * Math.PI * 2;
      const spd = 90 + this.rng() * 340;
      this.confetti.push({
        x: originX + (this.rng() - 0.5) * 80,
        y: PITCH.centerY + (this.rng() - 0.5) * 140,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 4 + this.rng() * 5,
        rot: this.rng() * Math.PI * 2,
        vrot: (this.rng() - 0.5) * 11,
        color: colors[i % colors.length],
        life: 1.6 + this.rng() * 1.1,
      });
    }

    this.events.push({ type: 'goal', team: scoringTeam });
  }

  step(dt, input) {
    this.events.length = 0;
    this.elapsed += dt;
    this.crowdExcitement = Math.max(0.18, this.crowdExcitement - dt * 0.22);
    this.screenShake = Math.max(0, this.screenShake - dt * 26);
    const targetZoom = this.phase === PHASE_GOAL ? 1.05 : this.ball.shotActive ? 1.02 : 1.0;
    this.cameraZoom += (targetZoom - this.cameraZoom) * Math.min(1, dt * 4.5);
    this.cameraFocusX += ((this.phase === PHASE_GOAL ? this.cameraFocusX : PITCH.centerX) - this.cameraFocusX) * Math.min(1, dt * 3.5);
    this.cameraFocusY += ((this.phase === PHASE_GOAL ? this.cameraFocusY : PITCH.centerY) - this.cameraFocusY) * Math.min(1, dt * 3.5);
    stepGoalNets(this.nets, dt);
    this.stepParticles(dt);
    this.stepConfetti(dt);

    if (this.phase === PHASE_TITLE || this.phase === PHASE_FULLTIME) {
      return this.events;
    }

    if (this.phase === PHASE_GOAL) {
      stepBallPhysics(this.ball, this.nets, dt * 0.35, this.events);
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        const concedeTeam = this.lastGoal?.team === 'home' ? 'away' : 'home';
        this.positionForKickoff(concedeTeam);
        this.phase = PHASE_PLAY;
        this.events.push({ type: 'whistle', long: false });
      }
      return this.events;
    }

    // Active play clock
    this.matchClock += dt;
    if (this.matchClock >= this.durationSeconds) {
      this.matchClock = this.durationSeconds;
      this.phase = PHASE_FULLTIME;
      this.events.push({ type: 'whistle', long: true });
      return this.events;
    }

    const diff = DIFFICULTIES[this.difficultyKey] ?? DIFFICULTIES.continental;
    const controlled = this.getControlledPlayer();

    // Update pass target indicator for HUD & pitch overlay
    if (controlled && this.ball.ownerId === controlled.id) {
      const target = findBestPassTarget(controlled, this.players, input.aimX, input.aimY);
      this.passTargetId = target ? target.id : null;
    } else {
      this.passTargetId = null;
    }

    // Update each player
    for (const p of this.players) {
      p.pickupLock = Math.max(0, p.pickupLock - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      p.diveTimer = Math.max(0, p.diveTimer - dt);
      if (this.ball.ownerId === p.id) p.aiHoldTimer += dt;
      else p.aiHoldTimer = 0;

      const isHuman = !this.demoMode && p.id === this.controlledId;
      let moveX = 0;
      let moveY = 0;
      let sprint = false;

      if (isHuman) {
        moveX = input.moveX;
        moveY = input.moveY;
        sprint = input.sprint;

        if (this.ball.ownerId === p.id) {
          if (input.passPressed) {
            this.executePass(p, null, input.aimX, input.aimY);
          } else if (input.shotHeld) {
            p.chargingShot = true;
            p.shotCharge = Math.min(1, p.shotCharge + dt * PHYSICS.shotChargeRate);
          } else if (p.chargingShot || input.shotReleased) {
            const curve = input.moveY * 1.25;
            this.executeShot(p, input.aimX, input.aimY, p.shotCharge || 0.45, curve);
          }
        } else {
          p.chargingShot = false;
          p.shotCharge = 0;
          if (input.passPressed) {
            this.switchControlledPlayer(false);
          } else if (input.tacklePressed && p.tackleCooldown <= 0 && p.stamina >= 18) {
            this.startSlideTackle(p, moveX, moveY);
          }
        }
      } else {
        const ai = computePlayerAI(p, this, diff);
        moveX = ai.moveX;
        moveY = ai.moveY;
        sprint = ai.sprint;
        if (ai.action) {
          if (ai.action.type === 'pass' && this.ball.ownerId === p.id) {
            this.executePass(p, ai.action.target);
          } else if (ai.action.type === 'shoot' && this.ball.ownerId === p.id) {
            this.executeShot(p, ai.action.aimX, ai.action.aimY, ai.action.power, ai.action.curve);
          } else if (ai.action.type === 'tackle' && p.tackleCooldown <= 0) {
            this.startSlideTackle(p, moveX, moveY);
          } else if (ai.action.type === 'dive') {
            p.diveTimer = 0.42;
            p.diveDirY = ai.action.dirY;
            p.vy = ai.action.dirY * 320 * diff.keeperReflex;
          }
        }
      }

      this.integratePlayerMotion(p, moveX, moveY, sprint, dt, isHuman ? 1 : diff.aiSpeed);
    }

    // Separate overlapping players gently
    this.resolvePlayerCollisions();

    // Ball ownership, interceptions, and keeper saves
    this.updateBallPossession(dt);

    // Step 3D ball physics and detect goal
    const scoredBy = stepBallPhysics(this.ball, this.nets, dt, this.events);
    if (scoredBy) {
      this.triggerGoal(scoredBy);
    }

    // Track possession ticks
    if (this.ball.ownerId) {
      const owner = this.players.find((p) => p.id === this.ball.ownerId);
      if (owner) this.stats.possessionTicks[owner.team] += 1;
    }

    return this.events;
  }

  startSlideTackle(p, moveX, moveY) {
    const len = Math.hypot(moveX, moveY);
    const dirX = len > 0.1 ? moveX / len : Math.cos(p.facing);
    const dirY = len > 0.1 ? moveY / len : Math.sin(p.facing);
    p.facing = Math.atan2(dirY, dirX);
    p.vx = dirX * PHYSICS.tackleSpeed;
    p.vy = dirY * PHYSICS.tackleSpeed;
    p.tackleTimer = PHYSICS.tackleDuration;
    p.tackleCooldown = PHYSICS.tackleCooldown;
    p.stamina = Math.max(0, p.stamina - PHYSICS.staminaDrainTackle);
    this.spawnParticles(p.x, p.y + 8, 10, '#86efac', 95, 0.36, 'turf');
  }

  integratePlayerMotion(p, moveX, moveY, sprint, dt, speedScale) {
    if (p.tackleTimer > 0) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.4 * dt);
      p.vy *= Math.exp(-3.4 * dt);
    } else if (p.diveTimer > 0) {
      p.y += p.vy * dt;
      p.vy *= Math.exp(-3.0 * dt);
    } else {
      const mag = Math.hypot(moveX, moveY);
      const nx = mag > 1 ? moveX / mag : moveX;
      const ny = mag > 1 ? moveY / mag : moveY;
      const moving = mag > 0.08;
      const hasBall = this.ball.ownerId === p.id;
      const canSprint = sprint && moving && p.stamina > 6;

      if (canSprint) {
        p.stamina = Math.max(0, p.stamina - PHYSICS.staminaDrainSprint * dt);
        if (this.rng() < 0.22) {
          this.spawnParticles(p.x, p.y + 10, 1, '#a7f3d0', 42, 0.28, 'turf');
        }
      } else {
        const rate = moving ? PHYSICS.staminaRecover : PHYSICS.staminaRecoverIdle;
        p.stamina = Math.min(100, p.stamina + rate * dt);
      }

      const fatigue = 0.72 + 0.28 * (p.stamina / 100);
      let topSpeed = hasBall ? PHYSICS.dribbleSpeed : PHYSICS.baseMoveSpeed;
      if (canSprint) topSpeed = hasBall ? PHYSICS.sprintSpeed * 0.92 : PHYSICS.sprintSpeed;
      topSpeed *= fatigue * speedScale;

      const targetVx = nx * topSpeed;
      const targetVy = ny * topSpeed;
      const accel = 1 - Math.exp(-13 * dt);
      p.vx += (targetVx - p.vx) * accel;
      p.vy += (targetVy - p.vy) * accel;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (moving) {
        p.facing = Math.atan2(ny, nx);
        p.stridePhase += Math.hypot(p.vx, p.vy) * dt * 0.065;
      }
    }

    // Clamp to playable touchlines
    const margin = PHYSICS.playerRadius + 2;
    p.x = Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, p.x));
    p.y = Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, p.y));
  }

  resolvePlayerCollisions() {
    const minDist = PHYSICS.playerRadius * 2;
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < minDist) {
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }
  }

  updateBallPossession() {
    const ball = this.ball;
    const owner = ball.ownerId ? this.players.find((p) => p.id === ball.ownerId) : null;

    if (owner) {
      // Keep ball neatly cushioned in front of carrier's boots
      const offset = PHYSICS.playerRadius + PHYSICS.ballRadius + 2;
      ball.x = owner.x + Math.cos(owner.facing) * offset;
      ball.y = owner.y + Math.sin(owner.facing) * offset;
      ball.z = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.vz = 0;
      ball.rollAngle += Math.hypot(owner.vx, owner.vy) * 0.0012;

      // Check tackles & dispossessions
      for (const opp of this.players) {
        if (opp.team === owner.team || opp.pickupLock > 0) continue;
        const reach = opp.tackleTimer > 0 ? 32 : 24;
        if (Math.hypot(opp.x - ball.x, opp.y - ball.y) < reach) {
          owner.pickupLock = 0.45;
          owner.chargingShot = false;
          owner.shotCharge = 0;
          ball.ownerId = opp.id;
          ball.lastTouchTeam = opp.team;
          ball.lastTouchPlayerId = opp.id;
          this.stats.tacklesWon[opp.team] += 1;
          if (opp.team === 'home' && opp.role !== 'GK') this.controlledId = opp.id;
          this.events.push({ type: 'kick', power: 0.3 });
          break;
        }
      }
      return;
    }

    // Free ball pickup or goalkeeper save
    for (const p of this.players) {
      if (p.pickupLock > 0) continue;
      const maxReachZ = p.role === 'GK' ? 40 : 22;
      if (ball.z > maxReachZ) continue;
      const reach = p.role === 'GK' ? (p.diveTimer > 0 ? 38 : 28) : 23;
      const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (dist < reach) {
        // Count completed pass if teammate receives a pass
        if (ball.passActive && ball.passOriginTeam === p.team && ball.passOriginId !== p.id) {
          this.stats.passesCompleted[p.team] += 1;
        }
        // Goalkeeper parry on scorching shots
        const speed = Math.hypot(ball.vx, ball.vy);
        if (p.role === 'GK' && ball.shotActive && speed > 580) {
          const deflectX = p.team === 'home' ? 1 : -1;
          ball.vx = deflectX * 260;
          ball.vy = (p.y < PITCH.centerY ? -1 : 1) * 190;
          ball.vz = 95;
          ball.shotActive = false;
          p.pickupLock = 0.25;
          this.crowdExcitement = Math.min(1, this.crowdExcitement + 0.4);
          this.events.push({ type: 'kick', power: 0.65 });
          return;
        }

        ball.ownerId = p.id;
        ball.lastTouchTeam = p.team;
        ball.lastTouchPlayerId = p.id;
        ball.shotActive = false;
        ball.passActive = false;
        if (p.team === 'home' && p.role !== 'GK') {
          this.controlledId = p.id;
        }
        return;
      }
    }
  }

  stepParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-4.2 * dt);
      pt.vy *= Math.exp(-4.2 * dt);
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  stepConfetti(dt) {
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 240 * dt;
      c.vx *= 0.985;
      c.rot += c.vrot * dt;
      c.life -= dt;
      if (c.life <= 0) this.confetti.splice(i, 1);
    }
  }

  getPossessionPercent() {
    const total = this.stats.possessionTicks.home + this.stats.possessionTicks.away;
    const home = Math.round((this.stats.possessionTicks.home / (total || 1)) * 100);
    return { home, away: 100 - home };
  }

  getFormattedClock() {
    const virtualMinutes = (this.matchClock / this.durationSeconds) * 90;
    const mins = Math.min(90, Math.floor(virtualMinutes));
    const secs = mins === 90 ? 0 : Math.floor((virtualMinutes - mins) * 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
}
