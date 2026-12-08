// FLOODLIGHT CUP — Broadcast scoreboard HUD, Flow momentum badge, Mentality switcher, Shot Map & Cup progression.
import { MENTALITIES, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './match.js';

const MENTALITY_ORDER = ['press', 'balanced', 'counter'];

export class MatchHud {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.el = {
      competition: document.getElementById('hud-competition'),
      modeLabel: document.getElementById('hud-mode-label'),
      xgLabel: document.getElementById('hud-xg-label'),
      flowBadge: document.getElementById('hud-flow-badge'),
      btnMentality: document.getElementById('btn-mentality'),
      shotSpeed: document.getElementById('hud-shot-speed'),
      homeCode: document.getElementById('hud-home-code'),
      homeName: document.getElementById('hud-home-name'),
      awayCode: document.getElementById('hud-away-code'),
      awayName: document.getElementById('hud-away-name'),
      homeSwatch: document.getElementById('hud-home-swatch'),
      awaySwatch: document.getElementById('hud-away-swatch'),
      homeScore: document.getElementById('hud-home-score'),
      awayScore: document.getElementById('hud-away-score'),
      clock: document.getElementById('hud-clock'),
      half: document.getElementById('hud-half'),
      playerNum: document.getElementById('hud-player-num'),
      playerName: document.getElementById('hud-player-name'),
      playerRole: document.getElementById('hud-player-role'),
      staminaFill: document.getElementById('hud-stamina-fill'),
      squadStamina: document.getElementById('squad-stamina'),
      roarPct: document.getElementById('hud-roar-pct'),
      roarFill: document.getElementById('hud-roar-fill'),
      possHome: document.getElementById('hud-poss-home'),
      possAway: document.getElementById('hud-poss-away'),
      possBar: document.getElementById('hud-poss-bar'),
      goalBanner: document.getElementById('goal-banner'),
      goalCamPill: document.getElementById('goal-cam-pill'),
      goalTeam: document.getElementById('goal-team-label'),
      goalScorer: document.getElementById('goal-scorer-label'),
      titleOverlay: document.getElementById('title-overlay'),
      fulltimeOverlay: document.getElementById('fulltime-overlay'),
      ftTitle: document.getElementById('ft-result-title'),
      ftBracket: document.getElementById('ft-bracket-pill'),
      ftHomeName: document.getElementById('ft-home-name'),
      ftAwayName: document.getElementById('ft-away-name'),
      ftHomeScore: document.getElementById('ft-home-score'),
      ftAwayScore: document.getElementById('ft-away-score'),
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
      shotMapCanvas: document.getElementById('shotmap-canvas'),
      ftMvp: document.getElementById('ft-mvp-line'),
      btnMute: document.getElementById('btn-mute'),
      btnMenu: document.getElementById('btn-menu'),
      btnKickoff: document.getElementById('btn-kickoff'),
      btnSpectate: document.getElementById('btn-spectate'),
      btnRematch: document.getElementById('btn-rematch'),
      btnBackMenu: document.getElementById('btn-back-menu'),
    };

    this.selectedClub = 'solaris';
    this.selectedFormation = 'diamond';
    this.selectedCup = true;
    this.selectedFormat = '5v5';
    this.selectedDiff = 'continental';
    this.currentMentality = 'press';

    this.bindControls();
  }

  bindControls() {
    this.bindSegmented('club-selector', 'club', (val) => {
      this.selectedClub = val;
      this.callbacks.onConfigChange({ homeClubKey: val });
    });
    this.bindSegmented('formation-selector', 'form', (val) => {
      this.selectedFormation = val;
      this.callbacks.onConfigChange({ formationKey: val });
    });
    this.bindSegmented('cup-selector', 'cup', (val) => {
      this.selectedCup = val === 'cup';
      this.selectedFormat = val === 'quick3' ? '3v3' : '5v5';
      this.callbacks.onConfigChange({ cupMode: this.selectedCup, format: this.selectedFormat, cupRound: 0 });
    });
    this.bindSegmented('difficulty-selector', 'diff', (val) => {
      this.selectedDiff = val;
      this.callbacks.onConfigChange({ difficultyKey: val });
    });

    this.el.btnMentality.addEventListener('click', () => {
      const idx = (MENTALITY_ORDER.indexOf(this.currentMentality) + 1) % MENTALITY_ORDER.length;
      const next = MENTALITY_ORDER[idx];
      this.callbacks.onConfigChange({ mentalityKey: next });
    });

    this.el.btnKickoff.addEventListener('click', () => {
      this.callbacks.onStartMatch({
        homeClubKey: this.selectedClub,
        formationKey: this.selectedFormation,
        cupMode: this.selectedCup,
        cupRound: 0,
        format: this.selectedFormat,
        difficultyKey: this.selectedDiff,
        durationSeconds: 90,
        demoMode: false,
      });
    });

    this.el.btnSpectate.addEventListener('click', () => {
      this.callbacks.onStartMatch({
        homeClubKey: this.selectedClub,
        formationKey: this.selectedFormation,
        cupMode: this.selectedCup,
        cupRound: 0,
        format: this.selectedFormat,
        difficultyKey: this.selectedDiff,
        durationSeconds: 90,
        demoMode: true,
      });
    });

    this.el.btnRematch.addEventListener('click', () => this.callbacks.onNextMatch());
    this.el.btnBackMenu.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.el.btnMenu.addEventListener('click', () => this.callbacks.onOpenMenu());
    this.el.btnMute.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      this.el.btnMute.textContent = muted ? 'MUTE' : 'SFX';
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
    this.currentMentality = match.mentalityKey;
    const ment = MENTALITIES[match.mentalityKey] ?? MENTALITIES.balanced;

    this.el.competition.textContent = match.cupMode ? `CUP ${match.getCupRoundInfo().label}` : 'FLOODLIGHT CUP';
    this.el.modeLabel.textContent = match.format.toUpperCase();
    this.el.xgLabel.textContent = `xG ${match.stats.xg.home.toFixed(2)} - ${match.stats.xg.away.toFixed(2)}`;

    // Pass Flow momentum dots
    const flowCount = match.passChain?.team === 'home' ? Math.min(3, match.passChain.count) : 0;
    const dots = '●'.repeat(flowCount) + '○'.repeat(3 - flowCount);
    this.el.flowBadge.textContent = `FLOW ${dots}`;
    this.el.flowBadge.classList.toggle('active', flowCount >= 3);

    // Mentality badge with real stamina trade-off
    const stamTag = ment.staminaCost > 1.05 ? ' · STAM ×1.2' : ment.staminaCost < 0.95 ? ' · SAVE STAM' : '';
    this.el.btnMentality.textContent = `${ment.hotkey} ${ment.label}${stamTag}`;
    this.el.btnMentality.style.borderColor = ment.color;

    if (match.lastShotKmh > 0) {
      this.el.shotSpeed.textContent = `${match.lastShotKmh} KM/H`;
      this.el.shotSpeed.classList.remove('hidden');
    } else {
      this.el.shotSpeed.classList.add('hidden');
    }

    // Dynamic club badges & scores
    this.el.homeCode.textContent = TEAMS.home.code;
    this.el.homeName.textContent = TEAMS.home.name;
    this.el.awayCode.textContent = TEAMS.away.code;
    this.el.awayName.textContent = TEAMS.away.name;
    this.el.homeSwatch.style.background = `linear-gradient(135deg, ${TEAMS.home.jersey} 55%, ${TEAMS.home.sash} 55%)`;
    this.el.awaySwatch.style.background = `linear-gradient(135deg, ${TEAMS.away.jersey} 55%, ${TEAMS.away.sash} 55%)`;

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

    // Whole-squad stamina strip
    if (this.el.squadStamina) {
      const homeSquad = match.players.filter((p) => p.team === 'home');
      this.el.squadStamina.innerHTML = homeSquad
        .map((p) => {
          const pct = Math.round(p.stamina);
          const col = pct > 50 ? '#22c55e' : pct > 25 ? '#f59e0b' : '#ef4444';
          const cls = p.id === match.controlledId ? 'sq-item active' : 'sq-item';
          return `<div class="${cls}"><span class="sq-num">#${p.num}</span><div class="sq-bar"><div class="sq-fill" style="width:${pct}%;background:${col}"></div></div></div>`;
        })
        .join('');
    }

    // Crowd roar meter
    const roarPct = Math.round(Math.max(15, Math.min(100, match.crowdExcitement * 100)));
    if (this.el.roarPct) this.el.roarPct.textContent = `${roarPct}%`;
    if (this.el.roarFill) this.el.roarFill.style.width = `${roarPct}%`;

    const poss = match.getPossessionPercent();
    this.el.possHome.textContent = `${TEAMS.home.code} ${poss.home}%`;
    this.el.possAway.textContent = `${poss.away}% ${TEAMS.away.code}`;
    this.el.possBar.style.width = `${poss.home}%`;
    this.el.possBar.style.background = TEAMS.home.jersey;

    if (match.phase === PHASE_GOAL && match.lastGoal) {
      this.el.goalTeam.textContent = `${match.lastGoal.teamName} SCORES!`;
      const chainPrefix = match.passChain && match.passChain.count >= 3 ? `${match.passChain.count}-PASS MOVE • ` : '';
      this.el.goalScorer.textContent = `${match.lastGoal.scorerName} • ${match.lastGoal.minute}' • ${chainPrefix}${match.lastGoal.speedKmh} KM/H TOP CORNER`;
      this.el.goalBanner.classList.remove('hidden');
      if (this.el.goalCamPill) this.el.goalCamPill.classList.remove('hidden');
    } else {
      this.el.goalBanner.classList.add('hidden');
      if (this.el.goalCamPill) this.el.goalCamPill.classList.add('hidden');
    }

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
      h > a ? `${TEAMS.home.name} VICTORY` : a > h ? `${TEAMS.away.name} VICTORY` : 'HARD-FOUGHT DRAW';
    this.el.ftHomeName.textContent = TEAMS.home.name;
    this.el.ftAwayName.textContent = TEAMS.away.name;
    this.el.ftHomeScore.textContent = String(h);
    this.el.ftAwayScore.textContent = String(a);

    this.el.statPossHome.textContent = `${poss.home}%`;
    this.el.statPossAway.textContent = `${poss.away}%`;
    this.el.statShotsHome.textContent = `${match.stats.shots.home} (${match.stats.shotsOnTarget.home})`;
    this.el.statShotsAway.textContent = `${match.stats.shots.away} (${match.stats.shotsOnTarget.away})`;

    const homePassPct = match.stats.passesAttempted.home
      ? Math.round((match.stats.passesCompleted.home / match.stats.passesAttempted.home) * 100)
      : 84;
    const awayPassPct = match.stats.passesAttempted.away
      ? Math.round((match.stats.passesCompleted.away / match.stats.passesAttempted.away) * 100)
      : 76;

    this.el.statPassHome.textContent = `${homePassPct}%`;
    this.el.statPassAway.textContent = `${awayPassPct}%`;
    this.el.statXgHome.textContent = match.stats.xg.home.toFixed(2);
    this.el.statXgAway.textContent = match.stats.xg.away.toFixed(2);
    this.el.statTacklesHome.textContent = String(match.stats.tacklesWon.home);
    this.el.statTacklesAway.textContent = String(match.stats.tacklesWon.away);

    const mvp = [...match.players].sort((x, y) => y.goals - x.goals || (x.team === 'home' ? -1 : 1))[0];
    const goalText = mvp && mvp.goals > 0 ? `${mvp.goals} GOAL${mvp.goals > 1 ? 'S' : ''}` : 'PLAYMAKER';
    this.el.ftMvp.textContent = `MVP: #${mvp ? mvp.num : 9} ${mvp ? mvp.name : 'VARGA'} • ${goalText}`;

    if (match.cupMode && h > a && match.cupRound < 2) {
      this.el.ftBracket.textContent = match.cupRound === 0 ? 'QF ✓ → SEMIFINAL → FINAL' : 'QF ✓ → SF ✓ → CUP FINAL';
      this.el.btnRematch.textContent = match.cupRound === 0 ? 'ADVANCE TO SEMIFINAL' : 'PLAY CUP FINAL';
    } else {
      this.el.ftBracket.textContent = match.cupMode && h > a ? '🏆 FLOODLIGHT CUP CHAMPIONS' : 'CUP MATCH COMPLETE';
      this.el.btnRematch.textContent = 'PLAY REMATCH';
    }

    this.drawShotMap(match);
  }

  drawShotMap(match) {
    const canvas = this.el.shotMapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect((i * w) / 8, 0, w / 8, h);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.beginPath();
    ctx.moveTo(w / 2, 6);
    ctx.lineTo(w / 2, h - 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(6, h * 0.24, 28, h * 0.52);
    ctx.strokeRect(w - 34, h * 0.24, 28, h * 0.52);

    const shots = match.stats.shotMap ?? [];
    for (const s of shots) {
      const sx = 6 + s.x * (w - 12);
      const sy = 6 + s.y * (h - 12);
      const color = s.team === 'home' ? TEAMS.home.jersey : '#60a5fa';
      if (s.scored) {
        ctx.fillStyle = color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 6.5 : 2.8;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const px = sx + Math.cos(a) * r;
          const py = sy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(15,23,42,0.75)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}
