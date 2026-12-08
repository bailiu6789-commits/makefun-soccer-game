// FLOODLIGHT CUP 3D — Fixed-timestep 60fps loop wiring Three.js 3D stadium, input, audio, shop, and HUD.
import { StadiumAudio } from './audio.js';
import { PHYSICS, TOURNAMENT_ROUNDS } from './config.js';
import { MatchHud } from './hud.js';
import { InputController } from './input.js';
import { MatchEngine, PHASE_TITLE } from './match.js';
import { renderDockedMinimap } from './minimap.js';
import { StadiumRenderer3D } from './renderer3d.js';
import { awardMatchRewards, getActiveCosmetics, getUpgradeBonuses, loadLockerState } from './shop.js';
import { readShotParam, stageScreenshot } from './shots.js';

const canvas = document.getElementById('pitch-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

const renderer3d = new StadiumRenderer3D(canvas);
const audio = new StadiumAudio();
const input = new InputController(canvas, (sx, sy) => renderer3d.unprojectScreen(sx, sy));
const locker = loadLockerState();
const match = new MatchEngine(7);
match.goalFx = getActiveCosmetics(locker).fx;
match.homeBonuses = getUpgradeBonuses(locker);

const hud = new MatchHud({
  locker,
  onConfigChange(cfg) {
    match.configure(cfg);
    if (match.phase === PHASE_TITLE) {
      match.setupRoster();
    }
    hud.sync(match);
  },
  onCosmeticsChange() {
    match.goalFx = getActiveCosmetics(locker).fx;
    match.homeBonuses = getUpgradeBonuses(locker);
    hud.sync(match);
    renderFrame(0.016);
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
    } else if (ev.type === 'fulltime' && !match.rewardPaid) {
      match.rewardPaid = true;
      awardMatchRewards(locker, match);
    }
  }
}

function renderFrame(dt = 1 / 60) {
  const cosmetics = getActiveCosmetics(locker);
  renderer3d.render(match, cosmetics, dt);
  if (minimapCtx) {
    renderDockedMinimap(minimapCtx, minimapCanvas.width, minimapCanvas.height, match);
  }
}

const { shot, seed } = readShotParam();
if (shot) {
  locker.equipped = { ball: 'classic', kit: 'club', stadium: 'night', fx: 'confetti' };
  match.goalFx = getActiveCosmetics(locker).fx;
  match.homeBonuses = { paceMult: 1, shotMult: 1, staminaDrainMult: 1, staminaRecMult: 1, passSpeedMult: 1 };
  stageScreenshot(shot, match, seed);
  hud.sync(match);
  hud.syncShopButtons();
  // Set camera smoothly for screenshot framing (keep both goals framed on goal shot too!)
  renderer3d.camPos.set(0, 69, 108);
  renderer3d.camLook.set(0, -1, -2);
  renderFrame(0);
} else {
  hud.sync(match);
  hud.syncShopButtons();
  renderFrame(0.016);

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

      renderFrame(dt);
    } catch (err) {
      console.error('FLOODLIGHT CUP 3D frame error:', err);
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
