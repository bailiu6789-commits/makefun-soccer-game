// FLOODLIGHT CUP — 2.5D perspective night stadium, multi-tiered stands, reactive crowd, LED boards, 3D goals & volumetric floodlights.
import { projectPoint } from './camera.js';
import { PITCH, STAGE, TEAMS, createSeededRandom } from './config.js';
import { PHASE_GOAL } from './match.js';

export class PitchRenderer {
  constructor() {
    this.staticCache = null;
    this.floodlightCache = null;
    this.crowdCache = null;
    this.cachedStadiumId = null;
    this.lastCrowdDraw = -10;
    this.lastCrowdGoal = false;
    this.spectators = this.generateSpectators();
  }

  generateSpectators() {
    const rng = createSeededRandom(2026);
    const list = [];
    const skins = ['#f5cfa0', '#e0ac69', '#c68642', '#8d5524', '#f1c27d'];
    const neutrals = ['#e2e8f0', '#94a3b8', '#38bdf8', '#f97316', '#cbd5e1'];

    // Far north multi-tier stand (upper & lower bowls in true perspective)
    const northRows = [
      { y: 76, count: 68, scale: 0.78, xPad: 158 },
      { y: 92, count: 72, scale: 0.84, xPad: 148 },
      { y: 109, count: 76, scale: 0.9, xPad: 138 },
      { y: 127, count: 78, scale: 0.96, xPad: 128 },
    ];
    for (const row of northRows) {
      for (let i = 0; i < row.count; i++) {
        // Leave clean stair aisles every 14 seats
        if (i % 14 === 6 || rng() < 0.06) continue;
        const frac = i / (row.count - 1);
        const x = row.xPad + frac * (STAGE.width - row.xPad * 2) + (rng() - 0.5) * 3;
        const side = frac < 0.52 ? 'home' : 'away';
        list.push({
          x,
          y: row.y + (rng() - 0.5) * 2,
          scale: row.scale,
          side,
          shirtPick: rng(),
          neutral: neutrals[Math.floor(rng() * neutrals.length)],
          skin: skins[Math.floor(rng() * skins.length)],
          phase: rng() * Math.PI * 2,
          hasScarf: rng() < 0.34,
          hasFlag: rng() < 0.09,
        });
      }
    }

    // Angled West & East behind-goal stands
    for (const side of ['left', 'right']) {
      const teamSide = side === 'left' ? 'home' : 'away';
      for (let row = 0; row < 3; row++) {
        const seats = 22;
        for (let s = 0; s < seats; s++) {
          if (s % 8 === 4 || rng() < 0.07) continue;
          const v = 0.06 + (s / (seats - 1)) * 0.88;
          const wy = PITCH.top + v * PITCH.height;
          const wx = side === 'left' ? PITCH.left - 82 - row * 24 : PITCH.right + 82 + row * 24;
          list.push({
            wx,
            wy,
            scale: 0.78 + v * 0.28,
            side: teamSide,
            shirtPick: rng(),
            neutral: neutrals[Math.floor(rng() * neutrals.length)],
            skin: skins[Math.floor(rng() * skins.length)],
            phase: rng() * Math.PI * 2,
            hasScarf: rng() < 0.38,
            hasFlag: rng() < 0.12,
          });
        }
      }
    }

    return list;
  }

  buildStaticCache(cam, stadiumSkin) {
    const off = document.createElement('canvas');
    off.width = STAGE.width;
    off.height = STAGE.height;
    const ctx = off.getContext('2d');

    const sky = ctx.createLinearGradient(0, 0, 0, STAGE.height);
    sky.addColorStop(0, stadiumSkin.skyTop);
    sky.addColorStop(0.24, stadiumSkin.skyMid);
    sky.addColorStop(0.65, '#0b1826');
    sky.addColorStop(1, '#060d16');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);

    // Multi-tiered north stadium concrete stand + roof overhang shadow + stair aisles
    const tl = projectPoint(cam, PITCH.left - 62, PITCH.top - 22, 0);
    const tr = projectPoint(cam, PITCH.right + 62, PITCH.top - 22, 0);
    const bl = projectPoint(cam, PITCH.left - 78, PITCH.bottom + 42, 0);
    const br = projectPoint(cam, PITCH.right + 78, PITCH.bottom + 42, 0);

    // North tiered stand structure
    ctx.fillStyle = '#132236';
    ctx.beginPath();
    ctx.moveTo(118, 60);
    ctx.lineTo(STAGE.width - 118, 60);
    ctx.lineTo(tr.x + 28, tl.y - 6);
    ctx.lineTo(tl.x - 28, tl.y - 6);
    ctx.closePath();
    ctx.fill();

    // Concrete step risers & roof shadow
    for (let r = 0; r < 5; r++) {
      const ry = 68 + r * 17;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(124 - r * 4, ry);
      ctx.lineTo(STAGE.width - 124 + r * 4, ry);
      ctx.stroke();
    }

    const roofShadow = ctx.createLinearGradient(0, 56, 0, 102);
    roofShadow.addColorStop(0, 'rgba(3, 8, 16, 0.72)');
    roofShadow.addColorStop(1, 'rgba(3, 8, 16, 0)');
    ctx.fillStyle = roofShadow;
    ctx.fillRect(100, 56, STAGE.width - 200, 48);

    // Angled West & East stand bowls
    ctx.fillStyle = '#101e30';
    ctx.beginPath();
    ctx.moveTo(0, 145);
    ctx.lineTo(tl.x - 16, tl.y - 8);
    ctx.lineTo(bl.x - 10, bl.y + 8);
    ctx.lineTo(0, STAGE.height - 60);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(STAGE.width, 145);
    ctx.lineTo(tr.x + 16, tr.y - 8);
    ctx.lineTo(br.x + 10, br.y + 8);
    ctx.lineTo(STAGE.width, STAGE.height - 60);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = stadiumSkin.apron;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();

    const stripes = 14;
    const stripeW = PITCH.width / stripes;
    for (let i = 0; i < stripes; i++) {
      const x0 = PITCH.left + i * stripeW;
      const x1 = x0 + stripeW + 0.5;
      const p0 = projectPoint(cam, x0, PITCH.top, 0);
      const p1 = projectPoint(cam, x1, PITCH.top, 0);
      const p2 = projectPoint(cam, x1, PITCH.bottom, 0);
      const p3 = projectPoint(cam, x0, PITCH.bottom, 0);

      ctx.fillStyle = i % 2 === 0 ? stadiumSkin.turfA : stadiumSkin.turfB;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle horizontal cross-cut checkerboard sheen
    const bands = 6;
    const bandH = PITCH.height / bands;
    for (let j = 0; j < bands; j += 2) {
      const y0 = PITCH.top + j * bandH;
      const y1 = y0 + bandH;
      const p0 = projectPoint(cam, PITCH.left, y0, 0);
      const p1 = projectPoint(cam, PITCH.right, y0, 0);
      const p2 = projectPoint(cam, PITCH.right, y1, 0);
      const p3 = projectPoint(cam, PITCH.left, y1, 0);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
    }

    // Fine procedural micro-grass grain across the perspective pitch
    const rng = createSeededRandom(8842);
    for (let i = 0; i < 3400; i++) {
      const wx = PITCH.left + rng() * PITCH.width;
      const wy = PITCH.top + rng() * PITCH.height;
      const sp = projectPoint(cam, wx, wy, 0);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.038)';
      ctx.fillRect(sp.x, sp.y, 2, 1.5);
    }

    // Authentic worn turf in front of both goalmouths
    for (const gx of [PITCH.left + 20, PITCH.right - 20]) {
      const gp = projectPoint(cam, gx, PITCH.centerY, 0);
      const wear = ctx.createRadialGradient(gp.x, gp.y, 4, gp.x, gp.y, 48);
      wear.addColorStop(0, 'rgba(148, 122, 76, 0.3)');
      wear.addColorStop(0.6, 'rgba(120, 108, 66, 0.12)');
      wear.addColorStop(1, 'rgba(120, 108, 66, 0)');
      ctx.fillStyle = wear;
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, 28, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp perspective chalk pitch markings
    this.drawPerspectiveChalk(ctx, cam);

    // Team dugouts along the far touchline apron
    this.drawDugouts(ctx, cam);

    this.staticCache = off;
  }

  drawPerspectiveChalk(ctx, cam) {
    const line = (x0, y0, x1, y1) => {
      const a = projectPoint(cam, x0, y0, 0);
      const b = projectPoint(cam, x1, y1, 0);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };

    const arc = (cx, cy, r, a0, a1, steps = 36) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const ang = a0 + ((a1 - a0) * i) / steps;
        const p = projectPoint(cam, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 0);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    };

    const rect = (x, y, w, h) => {
      const p0 = projectPoint(cam, x, y, 0);
      const p1 = projectPoint(cam, x + w, y, 0);
      const p2 = projectPoint(cam, x + w, y + h, 0);
      const p3 = projectPoint(cam, x, y + h, 0);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.stroke();
    };

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 2.6;

    // Outer touchlines & halfway line
    rect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    line(PITCH.centerX, PITCH.top, PITCH.centerX, PITCH.bottom);

    // Center circle & spot
    arc(PITCH.centerX, PITCH.centerY, PITCH.centerRadius, 0, Math.PI * 2, 48);
    const cp = projectPoint(cam, PITCH.centerX, PITCH.centerY, 0);
    ctx.beginPath();
    ctx.ellipse(cp.x, cp.y, 5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Penalty & 6-yard boxes, penalty spots, D-arcs
    const penTop = PITCH.centerY - PITCH.penaltyHeight / 2;
    const goalAreaTop = PITCH.centerY - PITCH.goalAreaHeight / 2;

    rect(PITCH.left, penTop, PITCH.penaltyWidth, PITCH.penaltyHeight);
    rect(PITCH.left, goalAreaTop, PITCH.goalAreaWidth, PITCH.goalAreaHeight);
    const lp = projectPoint(cam, PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, 0);
    ctx.beginPath();
    ctx.ellipse(lp.x, lp.y, 4, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    arc(PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, 64, -0.74, 0.74, 24);

    rect(PITCH.right - PITCH.penaltyWidth, penTop, PITCH.penaltyWidth, PITCH.penaltyHeight);
    rect(PITCH.right - PITCH.goalAreaWidth, goalAreaTop, PITCH.goalAreaWidth, PITCH.goalAreaHeight);
    const rp = projectPoint(cam, PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, 0);
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, 4, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    arc(PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, 64, Math.PI - 0.74, Math.PI + 0.74, 24);

    // Corner arcs
    arc(PITCH.left, PITCH.top, 20, 0, Math.PI * 0.5, 12);
    arc(PITCH.right, PITCH.top, 20, Math.PI * 0.5, Math.PI, 12);
    arc(PITCH.right, PITCH.bottom, 20, Math.PI, Math.PI * 1.5, 12);
    arc(PITCH.left, PITCH.bottom, 20, Math.PI * 1.5, Math.PI * 2, 12);

    ctx.restore();
  }

  drawDugouts(ctx, cam) {
    ctx.save();
    for (const dx of [PITCH.centerX - 185, PITCH.centerX + 95]) {
      const a = projectPoint(cam, dx, PITCH.top - 10, 0);
      const b = projectPoint(cam, dx + 90, PITCH.top - 10, 0);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(a.x, a.y - 16, b.x - a.x, 12, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBackground(ctx, cam, match, cosmetics) {
    const stadiumSkin = cosmetics.stadium;
    if (!this.staticCache || this.cachedStadiumId !== stadiumSkin.id) {
      this.cachedStadiumId = stadiumSkin.id;
      this.buildStaticCache(cam, stadiumSkin);
      this.buildFloodlightCache(stadiumSkin);
    }
    ctx.drawImage(this.staticCache, 0, 0);
    this.drawCrowd(ctx, cam, match);
    this.drawPerimeterLedBoards(ctx, cam, match);
    this.drawFlares(ctx, cam, match);
    this.drawCornerFlags(ctx, cam, match.elapsed);
  }

  drawCrowd(ctx, cam, match) {
    const isGoal = match.phase === PHASE_GOAL;
    const interval = isGoal ? 0.066 : 0.1;
    if (!this.crowdCache) {
      this.crowdCache = document.createElement('canvas');
      this.crowdCache.width = STAGE.width;
      this.crowdCache.height = STAGE.height;
    }

    const needsRedraw =
      this.lastCrowdDraw < 0 ||
      isGoal !== this.lastCrowdGoal ||
      Math.abs(match.elapsed - this.lastCrowdDraw) >= interval;

    if (needsRedraw) {
      this.lastCrowdDraw = match.elapsed;
      this.lastCrowdGoal = isGoal;
      const cctx = this.crowdCache.getContext('2d');
      cctx.clearRect(0, 0, STAGE.width, STAGE.height);

      const excitement = match.crowdExcitement;
      const waveSpeed = 3.5 + excitement * 8.5;
      const bounceAmp = isGoal ? 7.5 : 1.5 + excitement * 4.2;

      for (let i = 0; i < this.spectators.length; i++) {
        const s = this.spectators[i];
        let sx = s.x;
        let sy = s.y;
        if (s.wx !== undefined) {
          const p = projectPoint(cam, s.wx, s.wy, 0);
          sx = p.x;
          sy = p.y;
        }

        const club = s.side === 'home' ? TEAMS.home : TEAMS.away;
        const shirt =
          s.shirtPick < 0.45 ? club.crowdA : s.shirtPick < 0.72 ? club.crowdB : s.neutral;
        const celebrating = isGoal && (!match.lastGoal || match.lastGoal.team === s.side);
        const bob = Math.abs(Math.sin(match.elapsed * waveSpeed + s.phase + sx * 0.015)) * (celebrating ? bounceAmp : bounceAmp * 0.45);
        const y = sy - bob;
        const sc = s.scale;

        // Fast fillRect torso
        cctx.fillStyle = shirt;
        cctx.fillRect(sx - 4 * sc, y - 3 * sc, 8 * sc, 7.2 * sc);

        if (celebrating || (excitement > 0.55 && s.hasScarf)) {
          cctx.strokeStyle = shirt;
          cctx.lineWidth = 2 * sc;
          cctx.beginPath();
          cctx.moveTo(sx - 3.5 * sc, y - 1 * sc);
          cctx.lineTo(sx - 6.5 * sc, y - 8 * sc);
          cctx.moveTo(sx + 3.5 * sc, y - 1 * sc);
          cctx.lineTo(sx + 6.5 * sc, y - 8 * sc);
          cctx.stroke();
        }

        // Head
        cctx.fillStyle = s.skin;
        cctx.beginPath();
        cctx.arc(sx, y - 5.2 * sc, Math.max(1, 2.7 * sc), 0, Math.PI * 2);
        cctx.fill();

        if (s.hasScarf && (celebrating || excitement > 0.48)) {
          const sway = Math.sin(match.elapsed * 12 + s.phase) * 4.5 * sc;
          cctx.strokeStyle = club.crowdA;
          cctx.lineWidth = 2.2 * sc;
          cctx.beginPath();
          cctx.moveTo(sx - 6 * sc, y - 8.5 * sc);
          cctx.lineTo(sx + 6 * sc + sway, y - 11.5 * sc);
          cctx.stroke();
        }

        if (s.hasFlag && celebrating) {
          const wave = Math.sin(match.elapsed * 10 + s.phase) * 5 * sc;
          cctx.strokeStyle = '#f8fafc';
          cctx.lineWidth = 1.4;
          cctx.beginPath();
          cctx.moveTo(sx + 4 * sc, y - 2 * sc);
          cctx.lineTo(sx + 6 * sc, y - 22 * sc);
          cctx.stroke();

          cctx.fillStyle = i % 2 === 0 ? club.crowdA : club.crowdB;
          cctx.beginPath();
          cctx.moveTo(sx + 6 * sc, y - 22 * sc);
          cctx.lineTo(sx + 20 * sc, y - 18 * sc + wave);
          cctx.lineTo(sx + 6 * sc, y - 12 * sc);
          cctx.closePath();
          cctx.fill();
        }
      }

      // Fast bright translucent circles for camera flashes (zero per-frame gradient allocations!)
      if (excitement > 0.48 || isGoal) {
        const flashCount = isGoal ? 18 : Math.floor(excitement * 10);
        for (let i = 0; i < flashCount; i++) {
          const idx = Math.floor((Math.sin(match.elapsed * 17.3 + i * 29.1) * 0.5 + 0.5) * this.spectators.length);
          const s = this.spectators[idx % this.spectators.length];
          let fx = s.x;
          let fy = s.y;
          if (s.wx !== undefined) {
            const p = projectPoint(cam, s.wx, s.wy, 0);
            fx = p.x;
            fy = p.y;
          }
          const rad = isGoal ? 6 + (i % 3) * 2 : 4 + (i % 2);
          cctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
          cctx.beginPath();
          cctx.arc(fx, fy - 5, rad * 1.6, 0, Math.PI * 2);
          cctx.fill();
          cctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          cctx.beginPath();
          cctx.arc(fx, fy - 5, rad * 0.6, 0, Math.PI * 2);
          cctx.fill();
        }
      }
    }

    ctx.drawImage(this.crowdCache, 0, 0);
  }

  drawPerimeterLedBoards(ctx, cam, match) {
    const isGoal = match.phase === PHASE_GOAL;
    const segments = 6;
    const segW = PITCH.width / segments;
    const normalSlogans = ['FLOODLIGHT CUP', 'SOLARIS ARENA', 'NIGHT DERBY', 'PLAY CLEAN', 'FLOODLIGHT CUP', 'CUP SEMIFINAL'];
    const leftEdge = projectPoint(cam, PITCH.left, PITCH.top - 10, 0);
    const rightEdge = projectPoint(cam, PITCH.right, PITCH.top - 10, 0);
    const totalW = rightEdge.x - leftEdge.x;
    const wPerSeg = totalW / segments;
    const y = leftEdge.y - 12;

    ctx.save();
    ctx.font = '900 10px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < segments; i++) {
      const sx = leftEdge.x + i * wPerSeg;
      if (isGoal) {
        const pulse = Math.sin(match.elapsed * 18 + i) > 0;
        ctx.fillStyle = pulse ? '#f59e0b' : '#dc2626';
        ctx.fillRect(sx + 1, y, wPerSeg - 2, 16);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(sx + 1.5, y + 0.5, wPerSeg - 3, 15);
        ctx.fillStyle = pulse ? '#0f172a' : '#ffffff';
        ctx.fillText('>>> G O A L ! ! ! <<<', sx + wPerSeg * 0.5, y + 8.5);
      } else {
        ctx.fillStyle = i % 2 === 0 ? '#0b1422' : '#16253b';
        ctx.fillRect(sx + 1, y, wPerSeg - 2, 15);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(245, 183, 0, 0.6)' : 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(sx + 1.5, y + 0.5, wPerSeg - 3, 14);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#e2e8f0';
        ctx.fillText(normalSlogans[i], sx + wPerSeg * 0.5, y + 8);
      }
    }
    ctx.restore();
  }

  drawFlares(ctx, cam, match) {
    if (!match.flares || match.flares.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const f of match.flares) {
      const p = projectPoint(cam, f.x, f.y, 18);
      const pulse = 1 + Math.sin(match.elapsed * 9 + f.phase) * 0.16;
      const rad = 52 * pulse;
      const grad = ctx.createRadialGradient(p.x, p.y, 3, p.x, p.y, rad);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, f.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawCornerFlags(ctx, cam, elapsed) {
    const corners = [
      { x: PITCH.left, y: PITCH.top },
      { x: PITCH.right, y: PITCH.top },
      { x: PITCH.left, y: PITCH.bottom },
      { x: PITCH.right, y: PITCH.bottom },
    ];
    ctx.save();
    for (const c of corners) {
      const base = projectPoint(cam, c.x, c.y, 0);
      const top = projectPoint(cam, c.x, c.y, 26);
      const wave = Math.sin(elapsed * 7 + c.x) * 3.5;

      ctx.strokeStyle = 'rgba(0,0,0,0.34)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(base.x + 12, base.y + 5);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.stroke();

      ctx.fillStyle = '#f5b700';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(top.x + 14, top.y + 3.5 + wave);
      ctx.lineTo(top.x, top.y + 8.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /** Draw the back net & stanchions of both 3D goals (drawn before entities inside the goal). */
  drawGoalsBack(ctx, cam, match) {
    this.drawGoalLayer(ctx, cam, 'left', match.nets.left, 'back');
    this.drawGoalLayer(ctx, cam, 'right', match.nets.right, 'back');
  }

  /** Draw front goalposts, crossbar, and volumetric floodlight beams over entities. */
  drawGoalsFrontAndFloodlights(ctx, cam, match) {
    this.drawGoalLayer(ctx, cam, 'left', match.nets.left, 'front');
    this.drawGoalLayer(ctx, cam, 'right', match.nets.right, 'front');
    this.drawFloodlightBeams(ctx, match.crowdExcitement, match.phase === PHASE_GOAL);
  }

  drawGoalLayer(ctx, cam, side, net, layer) {
    const isLeft = side === 'left';
    const lineX = isLeft ? PITCH.left : PITCH.right;
    const backX = isLeft ? PITCH.left - PITCH.goalWidth : PITCH.right + PITCH.goalWidth;
    const bulgeDir = isLeft ? -1 : 1;
    const h = PITCH.crossbarHeight;

    const fTop0 = projectPoint(cam, lineX, PITCH.goalTop, 0);
    const fBot0 = projectPoint(cam, lineX, PITCH.goalBottom, 0);
    const fTopH = projectPoint(cam, lineX, PITCH.goalTop, h);
    const fBotH = projectPoint(cam, lineX, PITCH.goalBottom, h);

    const bTop0 = projectPoint(cam, backX, PITCH.goalTop, 0);
    const bBot0 = projectPoint(cam, backX, PITCH.goalBottom, 0);
    const bTopH = projectPoint(cam, backX, PITCH.goalTop, h * 0.86);
    const bBotH = projectPoint(cam, backX, PITCH.goalBottom, h * 0.86);

    ctx.save();

    if (layer === 'back') {
      // Goal interior turf shadow
      ctx.fillStyle = 'rgba(4, 18, 12, 0.36)';
      ctx.beginPath();
      ctx.moveTo(fTop0.x, fTop0.y);
      ctx.lineTo(bTop0.x, bTop0.y);
      ctx.lineTo(bBot0.x, bBot0.y);
      ctx.lineTo(fBot0.x, fBot0.y);
      ctx.closePath();
      ctx.fill();

      // 3D billowing back net mesh (horizontal & vertical spring-displaced cords)
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.62)';
      ctx.lineWidth = 1.2;

      const ySteps = 8;
      const zSteps = 5;
      for (let zi = 0; zi <= zSteps; zi++) {
        const z = (zi / zSteps) * h * 0.86;
        ctx.beginPath();
        for (let yi = 0; yi <= ySteps; yi++) {
          const wy = PITCH.goalTop + (yi / ySteps) * PITCH.goalHeight;
          const distF = Math.max(0, 1 - Math.abs(wy - net.impactY) / 76);
          const bulge = net.ripple * 24 * distF * bulgeDir * Math.sin((zi / zSteps) * Math.PI * 0.8 + 0.2);
          const pt = projectPoint(cam, backX + bulge, wy, z);
          if (yi === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }

      for (let yi = 0; yi <= ySteps; yi++) {
        const wy = PITCH.goalTop + (yi / ySteps) * PITCH.goalHeight;
        const distF = Math.max(0, 1 - Math.abs(wy - net.impactY) / 76);
        ctx.beginPath();
        for (let zi = 0; zi <= zSteps; zi++) {
          const z = (zi / zSteps) * h * 0.86;
          const bulge = net.ripple * 24 * distF * bulgeDir * Math.sin((zi / zSteps) * Math.PI * 0.8 + 0.2);
          const pt = projectPoint(cam, backX + bulge, wy, z);
          if (zi === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }

      // Top roof net & far side net
      for (let yi = 0; yi <= ySteps; yi++) {
        const wy = PITCH.goalTop + (yi / ySteps) * PITCH.goalHeight;
        const pFront = projectPoint(cam, lineX, wy, h);
        const pBack = projectPoint(cam, backX, wy, h * 0.86);
        ctx.beginPath();
        ctx.moveTo(pFront.x, pFront.y);
        ctx.lineTo(pBack.x, pBack.y);
        ctx.stroke();
      }

      // Back steel support stanchions
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(fTop0.x, fTop0.y);
      ctx.lineTo(bTop0.x, bTop0.y);
      ctx.lineTo(bTopH.x, bTopH.y);
      ctx.lineTo(fTopH.x, fTopH.y);
      ctx.moveTo(bTop0.x, bTop0.y);
      ctx.lineTo(bBot0.x, bBot0.y);
      ctx.lineTo(bBotH.x, bBotH.y);
      ctx.lineTo(bTopH.x, bTopH.y);
      ctx.stroke();
    } else {
      // Near side stanchion & 3D white goalposts + crossbar
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(fBot0.x, fBot0.y);
      ctx.lineTo(bBot0.x, bBot0.y);
      ctx.moveTo(fBotH.x, fBotH.y);
      ctx.lineTo(bBotH.x, bBotH.y);
      ctx.stroke();

      // Post dark outline for crisp broadcast pop
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(fTop0.x, fTop0.y);
      ctx.lineTo(fTopH.x, fTopH.y);
      ctx.lineTo(fBotH.x, fBotH.y);
      ctx.lineTo(fBot0.x, fBot0.y);
      ctx.stroke();

      // Bright white posts & crossbar
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(fTop0.x, fTop0.y);
      ctx.lineTo(fTopH.x, fTopH.y);
      ctx.lineTo(fBotH.x, fBotH.y);
      ctx.lineTo(fBot0.x, fBot0.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  buildFloodlightCache(stadiumSkin) {
    const off = document.createElement('canvas');
    off.width = STAGE.width;
    off.height = STAGE.height;
    const fctx = off.getContext('2d');
    const beamTint = stadiumSkin?.beam ?? 'rgba(255,250,210,';

    const towers = [
      { x: 52, y: 24, tx: 460, ty: 330 },
      { x: STAGE.width - 52, y: 24, tx: STAGE.width - 460, ty: 330 },
      { x: 26, y: STAGE.height - 26, tx: 410, ty: STAGE.height - 290 },
      { x: STAGE.width - 26, y: STAGE.height - 26, tx: STAGE.width - 410, ty: STAGE.height - 290 },
    ];

    for (const t of towers) {
      const grad = fctx.createRadialGradient(t.x, t.y, 10, t.x, t.y, 440);
      grad.addColorStop(0, `${beamTint}0.30)`);
      grad.addColorStop(0.32, `${beamTint}0.10)`);
      grad.addColorStop(1, `${beamTint}0)`);
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, STAGE.width, STAGE.height);

      const dx = t.tx - t.x;
      const dy = t.ty - t.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = (-dy / len) * 112;
      const py = (dx / len) * 112;
      const beam = fctx.createLinearGradient(t.x, t.y, t.tx, t.ty);
      beam.addColorStop(0, `${beamTint}0.18)`);
      beam.addColorStop(0.55, `${beamTint}0.06)`);
      beam.addColorStop(1, `${beamTint}0)`);

      fctx.fillStyle = beam;
      fctx.beginPath();
      fctx.moveTo(t.x, t.y);
      fctx.lineTo(t.tx + px, t.ty + py);
      fctx.lineTo(t.tx - px, t.ty - py);
      fctx.closePath();
      fctx.fill();
    }

    // Pre-bake stadium corner floodlight lamp banks
    for (const t of towers) {
      fctx.fillStyle = '#1e293b';
      fctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      fctx.lineWidth = 1.4;
      fctx.beginPath();
      fctx.roundRect(t.x - 14, t.y - 9, 28, 18, 4);
      fctx.fill();
      fctx.stroke();

      fctx.fillStyle = '#fef9c3';
      for (const ox of [-7, 0, 7]) {
        for (const oy of [-3, 3]) {
          fctx.beginPath();
          fctx.arc(t.x + ox, t.y + oy, 2.2, 0, Math.PI * 2);
          fctx.fill();
        }
      }
    }

    this.floodlightCache = off;
  }

  drawFloodlightBeams(ctx, excitement, isGoal) {
    if (!this.floodlightCache) this.buildFloodlightCache();
    ctx.save();
    ctx.globalAlpha = Math.min(1, (isGoal ? 0.96 : 0.72) + excitement * 0.24);
    ctx.drawImage(this.floodlightCache, 0, 0);
    ctx.restore();
  }
}
