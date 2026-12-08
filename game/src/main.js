// FLOODLIGHT CUP — Fixed-timestep 60fps loop wiring 2.5D broadcast camera, input, audio, match engine, and renderers.
import { StadiumAudio } from './audio.js';
import { createBroadcastCamera, updateCamera } from './camera.js';
import { PHYSICS, STAGE, TOURNAMENT_ROUNDS } from './config.js';
import { renderDockedMinimap, renderEntities } from './entityRenderer.js';
import { MatchHud } from './hud.js';
import { InputController } from './input.js';
import { MatchEngine, PHASE_TITLE } from './match.js';
import { PitchRenderer } from './pitchRenderer.js';
import { readShotParam, stageScreenshot } from './shots.js';

const canvas = document.getElementById('pitch-canvas');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

const camera = createBroadcastCamera();
const audio = new StadiumAudio();
const pitchRenderer = new PitchRenderer();
const input = new InputController(canvas, camera);
const match = new MatchEngine(7);

const hud = new MatchHud({
  onConfigChange(cfg) {
    match.configure(cfg);
    if (match.phase === PHASE_TITLE) {
      match.setupRoster();
    }
    hud.sync(match);
  },
  onStartMatch(cfg) {
    audio.unlock();
    match.configure(cfg);
    if (match.cupMode) {
      const round = match.getCupRoundInfo();
      match.configure({ awayClubKey: round.opponentKey, difficultyKey: round.diff });
    }
    match.startMatch(Math.floor(Date.now() % 100000));
    hud.sync(match);
  },
  onNextMatch() {
    audio.unlock();
    if (match.cupMode && match.score.home > match.score.away && match.cupRound < TOURNAMENT_ROUNDS.length - 1) {
      const nextRound = match.cupRound + 1;
      const info = TOURNAMENT_ROUNDS[nextRound];
      match.configure({ cupRound: nextRound, awayClubKey: info.opponentKey, difficultyKey: info.diff });
    }
    match.startMatch(Math.floor(Date.now() % 100000));
    hud.sync(match);
  },
  onOpenMenu() {
    match.phase = PHASE_TITLE;
    hud.sync(match);
  },
  onToggleMute() {
    return audio.toggleMute();
  },
});

function handleMatchEvents(events) {
  for (const ev of events) {
    if (ev.type === 'kick') audio.playKick(ev.power);
    else if (ev.type === 'post') audio.playPostClang();
    else if (ev.type === 'whistle') audio.playWhistle(ev.long);
    else if (ev.type === 'goal') {
      audio.playWhistle(false);
      audio.playCrowdRoar(1.0);
    }
  }
}

function renderFrame() {
  ctx.save();
  ctx.clearRect(0, 0, STAGE.width, STAGE.height);

  if (camera.zoom > 1.001) {
    ctx.translate(STAGE.width * 0.5, STAGE.height * 0.5);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.focusX, -camera.focusY);
  }
  if (camera.shakeX !== 0 || camera.shakeY !== 0) {
    ctx.translate(camera.shakeX, camera.shakeY);
  }

  pitchRenderer.drawBackground(ctx, camera, match);
  pitchRenderer.drawGoalsBack(ctx, camera, match);
  renderEntities(ctx, camera, match);
  pitchRenderer.drawGoalsFrontAndFloodlights(ctx, camera, match);
  ctx.restore();

  if (minimapCtx) {
    renderDockedMinimap(minimapCtx, minimapCanvas.width, minimapCanvas.height, match);
  }
}

// Check for deterministic screenshot mode (?shot=action|goal|title|fulltime)
const { shot, seed } = readShotParam();
if (shot) {
  stageScreenshot(shot, match, seed);
  hud.sync(match);
  renderFrame();
} else {
  hud.sync(match);
  renderFrame();

  let lastTime = performance.now();
  let accumulator = 0;
  let hudTimer = 0;
  let prevStateKey = '';

  function frame(now) {
    try {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      accumulator += dt;
      hudTimer += dt;

      let steps = 0;
      while (accumulator >= PHYSICS.step && steps < 2) {
        const sampled = input.sample(match.getControlledPlayer());
        const events = match.step(PHYSICS.step, sampled);
        handleMatchEvents(events);
        updateCamera(camera, match, PHYSICS.step);
        accumulator -= PHYSICS.step;
        steps += 1;
      }
      if (accumulator > PHYSICS.step * 2) accumulator = 0;

      const stateKey = `${match.phase}|${match.score.home}-${match.score.away}|${match.controlledId}|${match.mentalityKey}|${match.passChain.count}`;
      if (hudTimer >= 0.1 || stateKey !== prevStateKey) {
        hud.sync(match);
        hudTimer = 0;
        prevStateKey = stateKey;
      }

      renderFrame();
    } catch (err) {
      console.error('FLOODLIGHT CUP frame error:', err);
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
