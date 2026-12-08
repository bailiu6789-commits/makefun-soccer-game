// FLOODLIGHT CUP — Articulated players, kits, stamina rings, particles, 3D ball, tactical radar, and confetti.
import { PHYSICS, PITCH, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './match.js';

export function renderEntities(ctx, match) {
  drawTacticalIndicators(ctx, match);
  drawParticles(ctx, match.particles);
  drawBallTrail(ctx, match.ball);

  // Depth-sort players by Y coordinate so lower players overlap upper players naturally
  const sortedPlayers = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sortedPlayers) {
    drawPlayer(ctx, p, match);
  }

  drawBall(ctx, match.ball);
  drawConfetti(ctx, match.confetti);

  if (match.phase !== PHASE_TITLE && match.phase !== PHASE_FULLTIME && match.phase !== PHASE_GOAL) {
    drawTacticalMinimap(ctx, match);
  }
}

function drawParticles(ctx, particles) {
  if (!particles || particles.length === 0) return;
  ctx.save();
  for (const pt of particles) {
    const alpha = Math.max(0, Math.min(1, pt.life / (pt.maxLife || 0.3)));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    if (pt.kind === 'spark') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size * 1.4);
    }
  }
  ctx.restore();
}

function drawTacticalIndicators(ctx, match) {
  const controlled = match.getControlledPlayer();
  if (!controlled) return;

  ctx.save();

  // Pass lane dashed arc & target diamond when controlled player holds the ball
  if (match.ball.ownerId === controlled.id && match.passTargetId) {
    const target = match.players.find((p) => p.id === match.passTargetId);
    if (target) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.moveTo(controlled.x, controlled.y + 4);
      ctx.lineTo(target.x, target.y + 4);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target lock ring & floating chevron
      const pulse = 1 + Math.sin(match.elapsed * 8) * 0.09;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(target.x, target.y + 5, 26 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(target.x, target.y - 34);
      ctx.lineTo(target.x - 7, target.y - 43);
      ctx.lineTo(target.x + 7, target.y - 43);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Active player glowing selection ring & directional aim chevron
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(controlled.x, controlled.y + 5, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(controlled.x, controlled.y + 5, 26, 0, Math.PI * 2);
  ctx.stroke();

  const aimX = controlled.x + Math.cos(controlled.facing) * 35;
  const aimY = controlled.y + 5 + Math.sin(controlled.facing) * 35;
  ctx.fillStyle = '#fde047';
  ctx.save();
  ctx.translate(aimX, aimY);
  ctx.rotate(controlled.facing);
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-5, -6);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Curved shot-power gauge when charging a rising shot
  if (controlled.chargingShot && controlled.shotCharge > 0.02) {
    const startAng = -Math.PI * 0.78;
    const sweep = Math.PI * 1.56 * controlled.shotCharge;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.arc(controlled.x, controlled.y + 5, 34, startAng, startAng + Math.PI * 1.56);
    ctx.stroke();

    const color =
      controlled.shotCharge > 0.78 ? '#ef4444' : controlled.shotCharge > 0.45 ? '#f59e0b' : '#22c55e';
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(controlled.x, controlled.y + 5, 34, startAng, startAng + sweep);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPlayer(ctx, p, match) {
  const team = TEAMS[p.team];
  const isKeeper = p.role === 'GK';
  const kitColor = isKeeper ? team.keeper : team.jersey;
  const speed = Math.hypot(p.vx, p.vy);
  const stride = speed > 14 ? Math.sin(p.stridePhase) * 6.5 : 0;
  const armSwing = speed > 14 ? Math.cos(p.stridePhase) * 4.5 : 0;

  ctx.save();
  ctx.translate(p.x, p.y);

  // Dynamic stadium ground shadow
  ctx.fillStyle = 'rgba(4, 14, 10, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 16, p.diveTimer > 0 ? 29 : 18, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stamina arc under feet for active & sprinting players
  if (p.id === match.controlledId || p.stamina < 85) {
    const frac = Math.max(0, p.stamina / 100);
    const barColor = frac > 0.5 ? '#22c55e' : frac > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 5, 22, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();

    ctx.strokeStyle = barColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 5, 22, Math.PI * 0.16, Math.PI * 0.16 + Math.PI * 0.68 * frac);
    ctx.stroke();
  }

  // Rotate body dynamically when diving or slide-tackling
  if (p.diveTimer > 0) {
    ctx.rotate(p.diveDirY * 0.78);
  } else if (p.tackleTimer > 0) {
    ctx.rotate(p.facing * 0.28);
  }

  // Articulated legs, socks, and cleats
  const leftLegY = 12 + stride * 0.42;
  const rightLegY = 12 - stride * 0.42;

  ctx.strokeStyle = kitColor;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5.5, 6);
  ctx.lineTo(-5.5 + stride * 0.45, leftLegY);
  ctx.moveTo(5.5, 6);
  ctx.lineTo(5.5 - stride * 0.45, rightLegY);
  ctx.stroke();

  // Boots / cleats
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(-5.5 + stride * 0.55, leftLegY + 3, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(5.5 - stride * 0.55, rightLegY + 3, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Athletic shorts with subtle side trim
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.roundRect(-11.5, 2, 23, 9.5, 4);
  ctx.fill();

  // Swinging arms & jersey sleeves
  const armReach = isKeeper && p.diveTimer > 0 ? 22 : 16;
  ctx.strokeStyle = p.skin ?? '#f1c27d';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(-armReach, -3 + armSwing);
  ctx.moveTo(12, -8);
  ctx.lineTo(armReach, -3 - armSwing);
  ctx.stroke();

  // Sculpted jersey torso (~35% larger than v1)
  ctx.fillStyle = kitColor;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-15, -13, 30, 19, 7.5);
  ctx.fill();
  ctx.stroke();

  // Kit diagonal sash + shoulder trim
  if (!isKeeper) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-15, -13, 30, 19, 7.5);
    ctx.clip();
    ctx.fillStyle = team.sash;
    ctx.beginPath();
    ctx.moveTo(-16, -13);
    ctx.lineTo(-5, -13);
    ctx.lineTo(16, 6);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Goalkeeper padded gloves
  if (isKeeper) {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-armReach - 1, -3 + armSwing, 4.8, 0, Math.PI * 2);
    ctx.arc(armReach + 1, -3 - armSwing, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head & varied hair
  ctx.fillStyle = p.skin ?? '#f1c27d';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -18.5, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hair ?? '#1e293b';
  ctx.beginPath();
  ctx.arc(0, -20.5, 7.8, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();

  // High-contrast outlined jersey number
  ctx.font = '900 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = isKeeper
    ? 'rgba(255,255,255,0.82)'
    : p.team === 'home'
      ? 'rgba(255,255,255,0.78)'
      : 'rgba(15,23,42,0.94)';
  ctx.strokeText(String(p.num), 0, -3.2);
  ctx.fillStyle = isKeeper ? '#0f172a' : team.numberColor;
  ctx.fillText(String(p.num), 0, -3.2);

  // Crisp broadcast name plate above the controlled player
  if (p.id === match.controlledId) {
    ctx.fillStyle = 'rgba(9, 17, 28, 0.85)';
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-28, -43, 56, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '800 9.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(p.name, 0, -35.2);
  }

  ctx.restore();
}

function drawBallTrail(ctx, ball) {
  if (ball.trail.length < 2) return;
  ctx.save();
  for (let i = 1; i < ball.trail.length; i++) {
    const prev = ball.trail[i - 1];
    const curr = ball.trail[i];
    const alpha = Math.max(0, (1 - curr.age / 0.42) * (curr.shot ? 0.88 : 0.54));
    const width = (curr.shot ? 13 : 7.5) * (i / ball.trail.length);

    ctx.strokeStyle = curr.shot
      ? `rgba(253, 224, 71, ${alpha})`
      : `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y - prev.z * 0.72);
    ctx.lineTo(curr.x, curr.y - curr.z * 0.72);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBall(ctx, ball) {
  const heightOffset = ball.z * 0.74;
  const scale = 1.12 + Math.min(0.45, ball.z / 115);
  const r = PHYSICS.ballRadius * scale;

  ctx.save();

  // Ground drop shadow (shrinks & separates as the shot rises)
  const shadowScale = Math.max(0.55, 1.08 - ball.z / 175);
  const shadowAlpha = Math.max(0.2, 0.5 - ball.z / 210);
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 5, PHYSICS.ballRadius * shadowScale * 1.15, PHYSICS.ballRadius * shadowScale * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  const bx = ball.x;
  const by = ball.y - heightOffset;

  // Bright halo on fast rising shots so ball reads effortlessly at speed
  if (ball.shotActive || ball.z > 10) {
    const glow = ctx.createRadialGradient(bx, by, r * 0.3, bx, by, r * 2.5);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, r * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Classic high-contrast white & charcoal pentagon soccer ball
  const ballGrad = ctx.createRadialGradient(bx - r * 0.32, by - r * 0.32, 1, bx, by, r);
  ballGrad.addColorStop(0, '#ffffff');
  ballGrad.addColorStop(0.75, '#e2e8f0');
  ballGrad.addColorStop(1, '#94a3b8');

  ctx.fillStyle = ballGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating pentagon panels
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ball.rollAngle);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r * 0.44;
    const py = Math.sin(a) * r * 0.44;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, r * 0.21, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

function drawTacticalMinimap(ctx, match) {
  const mw = 148;
  const mh = 60;
  const mx = PITCH.centerX - mw / 2;
  const my = PITCH.bottom - mh - 10;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 17, 28, 0.72)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 6);
  ctx.fill();
  ctx.stroke();

  // Mini pitch lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mx + mw / 2, my + 4);
  ctx.lineTo(mx + mw / 2, my + mh - 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx + mw / 2, my + mh / 2, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(mx + 4, my + mh * 0.26, 16, mh * 0.48);
  ctx.strokeRect(mx + mw - 20, my + mh * 0.26, 16, mh * 0.48);

  const mapX = (px) => mx + 5 + ((px - PITCH.left) / PITCH.width) * (mw - 10);
  const mapY = (py) => my + 5 + ((py - PITCH.top) / PITCH.height) * (mh - 10);

  for (const p of match.players) {
    ctx.fillStyle = p.team === 'home' ? '#f5b700' : '#3b82f6';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(mapX(p.x), mapY(p.y), p.id === match.controlledId ? 3.8 : 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Ball dot on radar
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX(match.ball.x), mapY(match.ball.y), 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawConfetti(ctx, confetti) {
  if (!confetti.length) return;
  ctx.save();
  for (const c of confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size * 0.32, c.size, c.size * 0.64);
    ctx.restore();
  }
  ctx.restore();
}
