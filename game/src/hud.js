// FLOODLIGHT CUP — Broadcast scoreboard HUD, goal celebration banner, title and full-time overlays.
import { DIFFICULTIES, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './match.js';

export class MatchHud {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.el = {
      competition: document.getElementById('hud-competition'),
      modeLabel: document.getElementById('hud-mode-label'),
      xgLabel: document.getElementById('hud-xg-label'),
      shotSpeed: document.getElementById('hud-shot-speed'),
      diffLabel: document.getElementById('hud-difficulty-label'),
      homeScore: document.getElementById('hud-home-score'),
      awayScore: document.getElementById('hud-away-score'),
      clock: document.getElementById('hud-clock'),
      half: document.getElementById('hud-half'),
      playerNum: document.getElementById('hud-player-num'),
      playerName: document.getElementById('hud-player-name'),
      playerRole: document.getElementById('hud-player-role'),
      staminaFill: document.getElementById('hud-stamina-fill'),
      possHome: document.getElementById('hud-poss-home'),
      possAway: document.getElementById('hud-poss-away'),
      possBar: document.getElementById('hud-poss-bar'),
      goalBanner: document.getElementById('goal-banner'),
      goalTeam: document.getElementById('goal-team-label'),
      goalScorer: document.getElementById('goal-scorer-label'),
      titleOverlay: document.getElementById('title-overlay'),
      fulltimeOverlay: document.getElementById('fulltime-overlay'),
      ftTitle: document.getElementById('ft-result-title'),
      ftHome: document.getElementById('ft-home-score'),
      ftAway: document.getElementById('ft-away-score'),
      statPossHome: document.getElementById('stat-poss-home'),
      statPossAway: document.getElementById('stat-poss-away'),
      statShotsHome: document.getElementById('stat-shots-home'),
      statShotsAway: document.getElementById('stat-shots-away'),
      statPassHome: document.getElementById('stat-pass-home'),
      statPassAway: document.getElementById('stat-pass-away'),
      statXgHome: document.getElementById('stat-xg-home'),
      statXgAway: document.getElementById('stat-xg-away'),
      statTacklesHome: document.getElementById('stat-tackles-home'),
      statTacklesAway: document.getElementById('stat-tackles-away'),
      ftMvp: document.getElementById('ft-mvp-line'),
      btnMute: document.getElementById('btn-mute'),
      btnMenu: document.getElementById('btn-menu'),
      btnKickoff: document.getElementById('btn-kickoff'),
      btnSpectate: document.getElementById('btn-spectate'),
      btnRematch: document.getElementById('btn-rematch'),
      btnBackMenu: document.getElementById('btn-back-menu'),
    };

    this.selectedCup = true;
    this.selectedFormat = '5v5';
    this.selectedDiff = 'continental';
    this.selectedLen = 90;

    this.bindControls();
  }

  bindControls() {
    this.bindSegmented('cup-selector', 'cup', (val) => {
      this.selectedCup = val === 'cup';
      this.callbacks.onConfigChange({ cupMode: this.selectedCup, cupRound: 0 });
    });
    this.bindSegmented('format-selector', 'format', (val) => {
      this.selectedFormat = val;
      this.callbacks.onConfigChange({ format: val });
    });
    this.bindSegmented('difficulty-selector', 'diff', (val) => {
      this.selectedDiff = val;
      this.callbacks.onConfigChange({ difficultyKey: val });
    });

    this.el.btnKickoff.addEventListener('click', () => {
      this.callbacks.onStartMatch({
        cupMode: this.selectedCup,
        cupRound: 0,
        format: this.selectedFormat,
        difficultyKey: this.selectedDiff,
        durationSeconds: this.selectedLen,
        demoMode: false,
      });
    });

    this.el.btnSpectate.addEventListener('click', () => {
      this.callbacks.onStartMatch({
        cupMode: this.selectedCup,
        cupRound: 0,
        format: this.selectedFormat,
        difficultyKey: this.selectedDiff,
        durationSeconds: this.selectedLen,
        demoMode: true,
      });
    });

    this.el.btnRematch.addEventListener('click', () => {
      this.callbacks.onNextMatch();
    });

    this.el.btnBackMenu.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.el.btnMenu.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.el.btnMute.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      this.el.btnMute.textContent = muted ? 'SFX OFF' : 'SFX ON';
    });
  }

  bindSegmented(containerId, attr, onSelect) {
    const root = document.getElementById(containerId);
    if (!root) return;
    root.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        onSelect(btn.dataset[attr]);
      });
    });
  }

  sync(match) {
    this.el.competition.textContent = match.cupMode ? `CUP ${match.getCupRoundInfo().label}` : 'FLOODLIGHT CUP';
    this.el.modeLabel.textContent = match.format.toUpperCase();
    this.el.xgLabel.textContent = `xG ${match.stats.xg.home.toFixed(2)} - ${match.stats.xg.away.toFixed(2)}`;
    if (match.lastShotKmh > 0) {
      this.el.shotSpeed.textContent = `${match.lastShotKmh} KM/H`;
      this.el.shotSpeed.classList.remove('hidden');
    } else {
      this.el.shotSpeed.classList.add('hidden');
    }
    this.el.diffLabel.textContent = (DIFFICULTIES[match.difficultyKey] ?? DIFFICULTIES.continental).label;
    this.el.homeScore.textContent = String(match.score.home);
    this.el.awayScore.textContent = String(match.score.away);
    this.el.clock.textContent = match.getFormattedClock();

    const ratio = match.matchClock / (match.durationSeconds || 1);
    this.el.half.textContent = match.phase === PHASE_FULLTIME ? 'FT' : ratio >= 0.5 ? '2ND' : '1ST';

    const active = match.getControlledPlayer();
    if (active) {
      this.el.playerNum.textContent = String(active.num);
      this.el.playerName.textContent = active.name;
      this.el.playerRole.textContent = active.role;
      this.el.staminaFill.style.width = `${Math.round(active.stamina)}%`;
      this.el.staminaFill.style.background =
        active.stamina > 50
          ? 'linear-gradient(90deg, #22c55e, #86efac)'
          : active.stamina > 25
            ? 'linear-gradient(90deg, #f59e0b, #fde047)'
            : 'linear-gradient(90deg, #ef4444, #fca5a5)';
    }

    const poss = match.getPossessionPercent();
    this.el.possHome.textContent = `${TEAMS.home.code} ${poss.home}%`;
    this.el.possAway.textContent = `${poss.away}% ${TEAMS.away.code}`;
    this.el.possBar.style.width = `${poss.home}%`;

    // Goal celebration lower-third broadcast bar
    if (match.phase === PHASE_GOAL && match.lastGoal) {
      this.el.goalTeam.textContent = `${match.lastGoal.teamName} SCORES!`;
      this.el.goalScorer.textContent = `${match.lastGoal.scorerName} • ${match.lastGoal.minute}' • ${match.lastGoal.speedKmh} KM/H TOP CORNER`;
      this.el.goalBanner.classList.remove('hidden');
    } else {
      this.el.goalBanner.classList.add('hidden');
    }

    // Overlays
    this.el.titleOverlay.classList.toggle('hidden', match.phase !== PHASE_TITLE);
    this.el.fulltimeOverlay.classList.toggle('hidden', match.phase !== PHASE_FULLTIME);

    if (match.phase === PHASE_FULLTIME) {
      this.syncFulltimeStats(match, poss);
    }
  }

  syncFulltimeStats(match, poss) {
    const h = match.score.home;
    const a = match.score.away;
    this.el.ftTitle.textContent =
      h > a ? 'SOLARIS FC VICTORY' : a > h ? 'IRONPORT SC VICTORY' : 'HARD-FOUGHT DRAW';
    this.el.ftHome.textContent = String(h);
    this.el.ftAway.textContent = String(a);

    this.el.statPossHome.textContent = `${poss.home}%`;
    this.el.statPossAway.textContent = `${poss.away}%`;
    this.el.statShotsHome.textContent = `${match.stats.shots.home} (${match.stats.shotsOnTarget.home})`;
    this.el.statShotsAway.textContent = `${match.stats.shots.away} (${match.stats.shotsOnTarget.away})`;

    const homePassPct = match.stats.passesAttempted.home
      ? Math.round((match.stats.passesCompleted.home / match.stats.passesAttempted.home) * 100)
      : 82;
    const awayPassPct = match.stats.passesAttempted.away
      ? Math.round((match.stats.passesCompleted.away / match.stats.passesAttempted.away) * 100)
      : 74;

    this.el.statPassHome.textContent = `${homePassPct}%`;
    this.el.statPassAway.textContent = `${awayPassPct}%`;
    this.el.statXgHome.textContent = match.stats.xg.home.toFixed(2);
    this.el.statXgAway.textContent = match.stats.xg.away.toFixed(2);
    this.el.statTacklesHome.textContent = String(match.stats.tacklesWon.home);
    this.el.statTacklesAway.textContent = String(match.stats.tacklesWon.away);

    if (match.cupMode && h > a && match.cupRound < 2) {
      this.el.btnRematch.textContent = match.cupRound === 0 ? 'ADVANCE TO SEMIFINAL' : 'PLAY CUP FINAL';
    } else {
      this.el.btnRematch.textContent = 'PLAY REMATCH';
    }

    const mvp = [...match.players].sort((x, y) => y.goals - x.goals || (x.team === 'home' ? -1 : 1))[0];
    const teamLabel = mvp ? TEAMS[mvp.team].name : 'SOLARIS FC';
    const goalText = mvp && mvp.goals > 0 ? `${mvp.goals} GOAL${mvp.goals > 1 ? 'S' : ''}` : 'PLAYMAKER';
    this.el.ftMvp.textContent = `MAN OF THE MATCH: #${mvp ? mvp.num : 9} ${mvp ? mvp.name : 'VARGA'} (${teamLabel}) — ${goalText}`;
  }
}
