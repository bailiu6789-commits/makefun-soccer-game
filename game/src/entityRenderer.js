// FLOODLIGHT CUP — Players, kits, stamina rings, passing lane arc, shot gauge, 3D ball, and confetti.
import { PHYSICS, TEAMS } from './config.js';

export function renderEntities(ctx, match) {
  drawTacticalIndicators(ctx, match);
  drawBallTrail(ctx, match.ball);

  // Depth-sort players by Y coordinate so lower players overlap upper players naturally
  const sortedPlayers = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sortedPlayers) {
    drawPlayer(ctx, p, match);
  }

  drawBall(ctx, match.ball);
  drawConfetti(ctx, match.confetti);
}

function drawTacticalIndicators(ctx, match) {
  const controlled = match.getControlledPlayer();
  if (!controlled) return;

  ctx.save();

  // Pass lane dashed arc & target diamond when controlled player holds the ball
  if (match.ball.ownerId === controlled.id && match.passTargetId) {
    const target = match.players.find((p) => p.id === match.passTargetId);
    if (target) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.moveTo(controlled.x, controlled.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target lock ring & floating chevron
      const pulse = 1 + Math.sin(match.elapsed * 8) * 0.1;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(target.x, target.y, 21 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(target.x, target.y - 26);
      ctx.lineTo(target.x - 6, target.y - 34);
      ctx.lineTo(target.x + 6, target.y - 34);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Active player selection ring & directional aim chevron
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(controlled.x, controlled.y + 3, 21, 0, Math.PI * 2);
  ctx.stroke();

  const aimX = controlled.x + Math.cos(controlled.facing) * 28;
  const aimY = controlled.y + 3 + Math.sin(controlled.facing) * 28;
  ctx.fillStyle = '#fde047';
  ctx.save();
  ctx.translate(aimX, aimY);
  ctx.rotate(controlled.facing);
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Curved shot-power gauge when charging a rising shot
  if (controlled.chargingShot && controlled.shotCharge > 0.02) {
    const startAng = -Math.PI * 0.75;
    const sweep = Math.PI * 1.5 * controlled.shotCharge;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(controlled.x, controlled.y + 3, 28, startAng, startAng + Math.PI * 1.5);
    ctx.stroke();

    const color =
      controlled.shotCharge > 0.78 ? '#ef4444' : controlled.shotCharge > 0.45 ? '#f59e0b' : '#22c55e';
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(controlled.x, controlled.y + 3, 28, startAng, startAng + sweep);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPlayer(ctx, p, match) {
  const team = TEAMS[p.team];
  const isKeeper = p.role === 'GK';
  const kitColor = isKeeper ? team.keeper : team.jersey;
  const speed = Math.hypot(p.vx, p.vy);
  const stride = speed > 18 ? Math.sin(p.stridePhase) * 4.5 : 0;

  ctx.save();
  ctx.translate(p.x, p.y);

  // Soft stadium ground shadow
  ctx.fillStyle = 'rgba(4, 14, 10, 0.42)';
  ctx.beginPath();
  ctx.ellipse(2, 11, p.diveTimer > 0 ? 22 : 14, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle stamina arc under feet for active & sprinting players
  if (p.id === match.controlledId || p.stamina < 85) {
    const frac = Math.max(0, p.stamina / 100);
    const barColor = frac > 0.5 ? '#22c55e' : frac > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 3, 18, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();

    ctx.strokeStyle = barColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 3, 18, Math.PI * 0.18, Math.PI * 0.18 + Math.PI * 0.64 * frac);
    ctx.stroke();
  }

  // Rotate body slightly when diving or slide-tackling
  if (p.diveTimer > 0) {
    ctx.rotate(p.diveDirY * 0.72);
  } else if (p.tackleTimer > 0) {
    ctx.rotate(p.facing * 0.25);
  }

  // Animated boots / legs
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(-4 + stride, 10, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.ellipse(4 - stride, 10, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shorts
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.roundRect(-8.5, 2, 17, 7, 3);
  ctx.fill();

  // Sculpted jersey torso
  ctx.fillStyle = kitColor;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-11.5, -10, 23, 15, 6);
  ctx.fill();
  ctx.stroke();

  // Diagonal sash / chest stripe for instant kit readability
  if (!isKeeper) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-11.5, -10, 23, 15, 6);
    ctx.clip();
    ctx.fillStyle = team.sash;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-4, -10);
    ctx.lineTo(12, 5);
    ctx.lineTo(4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Goalkeeper gloves outstretched when diving
  if (isKeeper) {
    ctx.fillStyle = '#fef08a';
    const stretch = p.diveTimer > 0 ? 18 : 13;
    ctx.beginPath();
    ctx.arc(-stretch, -3, 3.8, 0, Math.PI * 2);
    ctx.arc(stretch, -3, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head & hair
  ctx.fillStyle = '#f1c27d';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -14, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.team === 'home' ? '#1e293b' : '#334155';
  ctx.beginPath();
  ctx.arc(0, -15.5, 6.0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Crisp jersey number with high-contrast stroke for readability at any scale
  ctx.font = '900 10.5px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = isKeeper ? 'rgba(255,255,255,0.75)' : p.team === 'home' ? 'rgba(255,255,255,0.72)' : 'rgba(15,23,42,0.92)';
  ctx.strokeText(String(p.num), 0, -2.2);
  ctx.fillStyle = isKeeper ? '#0f172a' : team.numberColor;
  ctx.fillText(String(p.num), 0, -2.2);

  // Subtle name tag above the controlled player
  if (p.id === match.controlledId) {
    ctx.fillStyle = 'rgba(9, 17, 28, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-24, -33, 48, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = '800 8.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(p.name, 0, -26.3);
  }

  ctx.restore();
}

function drawBallTrail(ctx, ball) {
  if (ball.trail.length < 2) return;
  ctx.save();
  for (let i = 1; i < ball.trail.length; i++) {
    const prev = ball.trail[i - 1];
    const curr = ball.trail[i];
    const alpha = Math.max(0, (1 - curr.age / 0.42) * (curr.shot ? 0.82 : 0.48));
    const width = (curr.shot ? 11 : 6.5) * (i / ball.trail.length);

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
  const heightOffset = ball.z * 0.72;
  const scale = 1 + Math.min(0.42, ball.z / 120);
  const r = PHYSICS.ballRadius * scale;

  ctx.save();

  // Ground drop shadow (shrinks & softens as the shot rises!)
  const shadowScale = Math.max(0.55, 1 - ball.z / 180);
  const shadowAlpha = Math.max(0.18, 0.48 - ball.z / 220);
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 4, PHYSICS.ballRadius * shadowScale * 1.1, PHYSICS.ballRadius * shadowScale * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Elevated ball body
  const bx = ball.x;
  const by = ball.y - heightOffset;

  // Bright halo on fast rising shots so ball always reads at speed
  if (ball.shotActive || ball.z > 10) {
    const glow = ctx.createRadialGradient(bx, by, r * 0.3, bx, by, r * 2.2);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Classic high-contrast white & charcoal pentagon soccer ball
  const ballGrad = ctx.createRadialGradient(bx - r * 0.32, by - r * 0.32, 1, bx, by, r);
  ballGrad.addColorStop(0, '#ffffff');
  ballGrad.addColorStop(0.75, '#e2e8f0');
  ballGrad.addColorStop(1, '#94a3b8');

  ctx.fillStyle = ballGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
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
    const px = Math.cos(a) * r * 0.42;
    const py = Math.sin(a) * r * 0.42;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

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
