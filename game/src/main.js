// FLOODLIGHT CUP — Fixed-timestep 60fps main loop wiring input, audio, simulation, and stadium renderers.
import { StadiumAudio } from './audio.js';
import { PHYSICS, STAGE } from './config.js';
import { renderEntities } from './entityRenderer.js';
import { MatchHud } from './hud.js';
import { InputController } from './input.js';
import { MatchEngine, PHASE_TITLE } from './match.js';
import { PitchRenderer } from './pitchRenderer.js';
import { readShotParam, stageScreenshot } from './shots.js';

const canvas = document.getElementById('pitch-canvas');
const ctx = canvas.getContext('2d');

const audio = new StadiumAudio();
const pitchRenderer = new PitchRenderer();
const input = new InputController(canvas);
const match = new MatchEngine(7);

const hud = new MatchHud({
  onConfigChange(cfg) {
    match.configure(cfg);
    if (match.phase === PHASE_TITLE) {
      match.setupRoster();
    }
  },
  onStartMatch(cfg) {
    audio.unlock();
    match.configure(cfg);
    match.startMatch(Math.floor(Date.now() % 100000));
    hud.sync(match);
  },
  onNextMatch() {
    audio.unlock();
    if (match.cupMode && match.score.home > match.score.away && match.cupRound < 2) {
      match.configure({ cupRound: match.cupRound + 1 });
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

  if (match.cameraZoom > 1.001) {
    ctx.translate(STAGE.width / 2, STAGE.height / 2);
    ctx.scale(match.cameraZoom, match.cameraZoom);
    ctx.translate(-match.cameraFocusX, -match.cameraFocusY);
  }

  if (match.screenShake > 0.2) {
    const sx = (Math.sin(match.elapsed * 65) * match.screenShake) * 0.45;
    const sy = (Math.cos(match.elapsed * 58) * match.screenShake) * 0.45;
    ctx.translate(sx, sy);
  }

  pitchRenderer.drawBackground(ctx, match);
  renderEntities(ctx, match);
  pitchRenderer.drawGoalsAndFloodlights(ctx, match);
  ctx.restore();
}

// Check for deterministic screenshot mode (?shot=action|goal|title|fulltime)
const { shot, seed } = readShotParam();
if (shot) {
  stageScreenshot(shot, match, seed);
  hud.sync(match);
  renderFrame();
} else {
  // Interactive live 60fps loop
  hud.sync(match);
  renderFrame();

  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += dt;

    while (accumulator >= PHYSICS.step) {
      const sampled = input.sample(match.getControlledPlayer());
      const events = match.step(PHYSICS.step, sampled);
      handleMatchEvents(events);
      accumulator -= PHYSICS.step;
    }

    hud.sync(match);
    renderFrame();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
