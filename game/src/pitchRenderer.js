// FLOODLIGHT CUP — Stadium stands, reacting crowd, mowed turf pitch, chalk lines, floodlights, and rippling 3D goals.
import { PITCH, STAGE, createSeededRandom } from './config.js';

export class PitchRenderer {
  constructor() {
    this.pitchCache = null;
    this.spectators = this.generateSpectators();
    this.cameraFlashes = [];
  }

  generateSpectators() {
    const rng = createSeededRandom(9612);
    const list = [];
    const palette = [
      '#f5b700', '#d92638', '#facc15', '#ffffff', '#2563eb',
      '#60a5fa', '#e2e8f0', '#94a3b8', '#f97316', '#38bdf8',
    ];

    const addSection = (x0, x1, y0, y1, rows, cols, teamBias) => {
      for (let r = 0; r < rows; r++) {
        const y = y0 + ((r + 0.5) / rows) * (y1 - y0);
        for (let c = 0; c < cols; c++) {
          if (rng() < 0.08) continue;
          const x = x0 + ((c + 0.5) / cols) * (x1 - x0) + (rng() - 0.5) * 4;
          let color = palette[Math.floor(rng() * palette.length)];
          if (teamBias === 'home' && rng() < 0.52) color = rng() < 0.65 ? '#f5b700' : '#d92638';
          if (teamBias === 'away' && rng() < 0.52) color = rng() < 0.65 ? '#2563eb' : '#f8fafc';
          list.push({
            x,
            y,
            color,
            phase: rng() * Math.PI * 2,
            scarf: rng() < 0.24,
            scarfColor: teamBias === 'away' ? '#60a5fa' : '#facc15',
          });
        }
      }
    };

    // North stand (cleanly above north LED boards)
    addSection(96, 632, 65, 102, 3, 44, 'home');
    addSection(648, 1184, 65, 102, 3, 44, 'away');
    // South stand (cleanly below south LED boards)
    addSection(96, 632, 709, 740, 3, 44, 'home');
    addSection(648, 1184, 709, 740, 3, 44, 'away');
    // West end (behind home goal)
    addSection(14, 58, 128, 682, 30, 3, 'home');
    // East end (behind away goal)
    addSection(1222, 1266, 128, 682, 30, 3, 'away');

    return list;
  }

  buildPitchCache() {
    const off = document.createElement('canvas');
    off.width = STAGE.width;
    off.height = STAGE.height;
    const ctx = off.getContext('2d');

    // Outer stadium dark concrete deck
    const bgGrad = ctx.createRadialGradient(PITCH.centerX, PITCH.centerY, 180, PITCH.centerX, PITCH.centerY, 760);
    bgGrad.addColorStop(0, '#142638');
    bgGrad.addColorStop(1, '#08111b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);

    // Tiered stand decks
    ctx.fillStyle = '#0f1c2b';
    ctx.fillRect(62, 62, STAGE.width - 124, STAGE.height - 124);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      ctx.strokeRect(64 + i * 6, 64 + i * 6, STAGE.width - 128 - i * 12, STAGE.height - 128 - i * 12);
    }

    // Outer emerald turf apron
    ctx.fillStyle = '#175d31';
    ctx.fillRect(PITCH.left - 24, PITCH.top - 16, PITCH.width + 48, PITCH.height + 32);

    // Alternating vertical mowed emerald pitch stripes + subtle horizontal cross-cut sheen
    const stripes = 14;
    const stripeW = PITCH.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d783c' : '#248c47';
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 0.6, PITCH.height);
    }

    // Subtle horizontal cross-mow bands for rich stadium turf depth
    const hBands = 6;
    const bandH = PITCH.height / hBands;
    for (let j = 0; j < hBands; j++) {
      if (j % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.fillRect(PITCH.left, PITCH.top + j * bandH, PITCH.width, bandH);
      }
    }

    // Subtle penalty-area mowing highlight & authentic goalmouth turf wear
    const penTop = PITCH.centerY - PITCH.penaltyHeight / 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.fillRect(PITCH.left, penTop, PITCH.penaltyWidth, PITCH.penaltyHeight);
    ctx.fillRect(PITCH.right - PITCH.penaltyWidth, penTop, PITCH.penaltyWidth, PITCH.penaltyHeight);

    for (const gx of [PITCH.left + 18, PITCH.right - 18]) {
      const wear = ctx.createRadialGradient(gx, PITCH.centerY, 4, gx, PITCH.centerY, 44);
      wear.addColorStop(0, 'rgba(138, 114, 72, 0.28)');
      wear.addColorStop(0.6, 'rgba(120, 108, 66, 0.12)');
      wear.addColorStop(1, 'rgba(120, 108, 66, 0)');
      ctx.fillStyle = wear;
      ctx.beginPath();
      ctx.ellipse(gx, PITCH.centerY, 26, 48, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle procedural grass grain for tactile turf texture
    const rng = createSeededRandom(4242);
    for (let i = 0; i < 3600; i++) {
      const gx = PITCH.left + rng() * PITCH.width;
      const gy = PITCH.top + rng() * PITCH.height;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Pitch vignette for broadcast depth
    const turfVignette = ctx.createRadialGradient(
      PITCH.centerX, PITCH.centerY, 160,
      PITCH.centerX, PITCH.centerY, 640
    );
    turfVignette.addColorStop(0, 'rgba(255,255,255,0.05)');
    turfVignette.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = turfVignette;
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

    // Crisp white chalk pitch markings
    this.drawChalkMarkings(ctx);

    // Original stadium LED ad boards along north & south touchlines
    this.drawLedBoards(ctx);

    this.pitchCache = off;
  }

  drawChalkMarkings(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 2.6;

    // Outer boundary
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(PITCH.centerX, PITCH.top);
    ctx.lineTo(PITCH.centerX, PITCH.bottom);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, PITCH.centerRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Left & right penalty areas, 6-yard boxes, penalty spots, and D-arcs
    const penTop = PITCH.centerY - PITCH.penaltyHeight / 2;
    const goalAreaTop = PITCH.centerY - PITCH.goalAreaHeight / 2;

    // Left
    ctx.strokeRect(PITCH.left, penTop, PITCH.penaltyWidth, PITCH.penaltyHeight);
    ctx.strokeRect(PITCH.left, goalAreaTop, PITCH.goalAreaWidth, PITCH.goalAreaHeight);
    ctx.beginPath();
    ctx.arc(PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, 64, -0.76, 0.76);
    ctx.stroke();

    // Right
    ctx.strokeRect(PITCH.right - PITCH.penaltyWidth, penTop, PITCH.penaltyWidth, PITCH.penaltyHeight);
    ctx.strokeRect(PITCH.right - PITCH.goalAreaWidth, goalAreaTop, PITCH.goalAreaWidth, PITCH.goalAreaHeight);
    ctx.beginPath();
    ctx.arc(PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, 64, Math.PI - 0.76, Math.PI + 0.76);
    ctx.stroke();

    // Corner arcs
    const cr = 18;
    ctx.beginPath();
    ctx.arc(PITCH.left, PITCH.top, cr, 0, Math.PI * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.right, PITCH.top, cr, Math.PI * 0.5, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.right, PITCH.bottom, cr, Math.PI, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.left, PITCH.bottom, cr, Math.PI * 1.5, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  drawLedBoards(ctx) {
    const slogans = ['FLOODLIGHT CUP', 'SOLARIS ARENA', 'NIGHT DERBY', 'PLAY CLEAN', 'FLOODLIGHT CUP', 'IRONPORT DERBY'];
    const segW = PITCH.width / slogans.length;
    ctx.save();
    ctx.font = '800 9px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const y of [PITCH.top - 12, PITCH.bottom + 12]) {
      for (let i = 0; i < slogans.length; i++) {
        const x = PITCH.left + i * segW;
        ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#1e293b';
        ctx.fillRect(x + 1, y - 6, segW - 2, 12);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(245, 183, 0, 0.55)' : 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 1.5, y - 5.5, segW - 3, 11);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#e2e8f0';
        ctx.fillText(slogans[i], x + segW / 2, y + 0.5);
      }
    }
    ctx.restore();
  }

  drawBackground(ctx, match) {
    if (!this.pitchCache) this.buildPitchCache();
    ctx.drawImage(this.pitchCache, 0, 0);
    this.drawCrowd(ctx, match.elapsed, match.crowdExcitement);
    this.drawCornerFlags(ctx, match.elapsed);
  }

  drawCrowd(ctx, elapsed, excitement) {
    const waveSpeed = 3.2 + excitement * 7.5;
    const bounceAmp = 1.2 + excitement * 4.8;

    ctx.save();
    for (let i = 0; i < this.spectators.length; i++) {
      const s = this.spectators[i];
      const bob = Math.abs(Math.sin(elapsed * waveSpeed + s.phase)) * bounceAmp;
      const y = s.y - bob;

      // Spectator torso & head
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 224, 189, 0.9)';
      ctx.beginPath();
      ctx.arc(s.x, y - 2.4, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Waving supporter scarf when crowd is excited
      if (s.scarf && excitement > 0.45) {
        const sway = Math.sin(elapsed * 11 + s.phase) * 4;
        ctx.strokeStyle = s.scarfColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(s.x - 4, y - 4);
        ctx.lineTo(s.x + 4 + sway, y - 7);
        ctx.stroke();
      }
    }

    // Stadium camera flashes during goals & big shots
    if (excitement > 0.52) {
      const flashCount = Math.floor(excitement * 10);
      for (let i = 0; i < flashCount; i++) {
        const idx = Math.floor((Math.sin(elapsed * 17.3 + i * 31.7) * 0.5 + 0.5) * this.spectators.length);
        const s = this.spectators[idx % this.spectators.length];
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(s.x, s.y - 3, 2.5 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawCornerFlags(ctx, elapsed) {
    const corners = [
      { x: PITCH.left, y: PITCH.top },
      { x: PITCH.right, y: PITCH.top },
      { x: PITCH.left, y: PITCH.bottom },
      { x: PITCH.right, y: PITCH.bottom },
    ];
    ctx.save();
    for (const c of corners) {
      const wave = Math.sin(elapsed * 6.5 + c.x) * 3.0;
      // Pole ground shadow
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + 10, c.y + 6);
      ctx.stroke();

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x, c.y - 18);
      ctx.stroke();

      ctx.fillStyle = '#f5b700';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 18);
      ctx.lineTo(c.x + 12, c.y - 14.5 + wave);
      ctx.lineTo(c.x, c.y - 10.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawGoalsAndFloodlights(ctx, match) {
    this.drawGoal(ctx, 'left', match.nets.left);
    this.drawGoal(ctx, 'right', match.nets.right);
    this.drawFloodlightBeams(ctx, match.crowdExcitement);
  }

  drawGoal(ctx, side, net) {
    const isLeft = side === 'left';
    const lineX = isLeft ? PITCH.left : PITCH.right;
    const backX = isLeft ? PITCH.left - PITCH.goalWidth : PITCH.right + PITCH.goalWidth;
    const topY = PITCH.goalTop;
    const botY = PITCH.goalBottom;
    const bulgeDir = isLeft ? -1 : 1;

    ctx.save();

    // Goal interior turf shadow
    ctx.fillStyle = 'rgba(6, 20, 12, 0.42)';
    ctx.fillRect(Math.min(lineX, backX), topY, PITCH.goalWidth, PITCH.goalHeight);

    // Spring-animated rippling net mesh
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.56)';
    ctx.lineWidth = 1.15;

    const rows = 9;
    const cols = 4;
    for (let r = 0; r <= rows; r++) {
      const y = topY + (r / rows) * PITCH.goalHeight;
      const distFactor = Math.max(0, 1 - Math.abs(y - net.impactY) / 72);
      const bulge = net.ripple * 16 * distFactor * bulgeDir;
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.quadraticCurveTo((lineX + backX) * 0.5 + bulge * 0.6, y, backX + bulge, y);
      ctx.stroke();
    }

    for (let c = 1; c <= cols; c++) {
      const t = c / cols;
      const baseX = lineX + (backX - lineX) * t;
      ctx.beginPath();
      for (let r = 0; r <= rows; r++) {
        const y = topY + (r / rows) * PITCH.goalHeight;
        const distFactor = Math.max(0, 1 - Math.abs(y - net.impactY) / 72);
        const bulge = net.ripple * 16 * t * distFactor * bulgeDir;
        if (r === 0) ctx.moveTo(baseX + bulge, y);
        else ctx.lineTo(baseX + bulge, y);
      }
      ctx.stroke();
    }

    // Back stanchion frame
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lineX, topY);
    ctx.lineTo(backX, topY);
    ctx.lineTo(backX, botY);
    ctx.lineTo(lineX, botY);
    ctx.stroke();

    // 3D-shaded white goalposts & crossbar
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lineX, topY);
    ctx.lineTo(lineX, botY);
    ctx.stroke();

    // Post caps with metallic highlight
    for (const py of [topY, botY]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(lineX + 1.5, py + 1.5, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lineX, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawFloodlightBeams(ctx, excitement) {
    const towers = [
      { x: 24, y: 24, tx: 420, ty: 295 },
      { x: STAGE.width - 24, y: 24, tx: STAGE.width - 420, ty: 295 },
      { x: 24, y: STAGE.height - 24, tx: 420, ty: STAGE.height - 295 },
      { x: STAGE.width - 24, y: STAGE.height - 24, tx: STAGE.width - 420, ty: STAGE.height - 295 },
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const intensity = 0.095 + excitement * 0.05;
    for (const t of towers) {
      // Soft radial corner glow
      const grad = ctx.createRadialGradient(t.x, t.y, 12, t.x, t.y, 460);
      grad.addColorStop(0, `rgba(255, 252, 228, ${intensity * 2.1})`);
      grad.addColorStop(0.35, `rgba(196, 232, 255, ${intensity * 0.72})`);
      grad.addColorStop(1, 'rgba(196, 232, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, STAGE.width, STAGE.height);

      // Volumetric diagonal stadium light cone sweeping onto the pitch
      const dx = t.tx - t.x;
      const dy = t.ty - t.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = (-dy / len) * 95;
      const py = (dx / len) * 95;
      const beamGrad = ctx.createLinearGradient(t.x, t.y, t.tx, t.ty);
      beamGrad.addColorStop(0, `rgba(255, 250, 214, ${intensity * 1.15})`);
      beamGrad.addColorStop(0.55, `rgba(219, 238, 255, ${intensity * 0.42})`);
      beamGrad.addColorStop(1, 'rgba(219, 238, 255, 0)');

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.tx + px, t.ty + py);
      ctx.lineTo(t.tx - px, t.ty - py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Crisp stadium corner floodlight lamp banks
    ctx.save();
    for (const t of towers) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef9c3';
      for (const ox of [-4, 0, 4]) {
        for (const oy of [-3, 3]) {
          ctx.beginPath();
          ctx.arc(t.x + ox, t.y + oy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
}
