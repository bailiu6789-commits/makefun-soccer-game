// FLOODLIGHT CUP — Upright 3/4-view broadcast soccer athletes, tactical overlays, 3D ball trajectory, radar, and confetti.
import { projectPoint } from './camera.js';
import { PHYSICS, PITCH, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './match.js';

export function renderEntities(ctx, cam, match) {
  drawTacticalOverlays(ctx, cam, match);
  drawShockwaves(ctx, cam, match.shockwaves);
  drawParticles(ctx, cam, match.particles);
  drawBallTrail(ctx, cam, match.ball);

  // Depth-sort athletes & ball by world Y so foreground athletes overlap background ones cleanly
  const drawList = match.players.map((p) => ({ kind: 'player', y: p.y, obj: p }));
  drawList.push({ kind: 'ball', y: match.ball.y + 4, obj: match.ball });
  drawList.sort((a, b) => a.y - b.y);

  for (const item of drawList) {
    if (item.kind === 'player') drawAthlete(ctx, cam, item.obj, match);
    else drawBall3D(ctx, cam, item.obj);
  }

  drawConfetti(ctx, cam, match.confetti);
}

/** Render the compact tactical radar into its docked bottom-HUD canvas (keeping the pitch 100% unobstructed). */
export function renderDockedMinimap(radarCtx, width, height, match) {
  radarCtx.clearRect(0, 0, width, height);
  radarCtx.fillStyle = '#0c2718';
  radarCtx.fillRect(0, 0, width, height);

  radarCtx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  radarCtx.lineWidth = 1;
  radarCtx.strokeRect(2, 2, width - 4, height - 4);
  radarCtx.beginPath();
  radarCtx.moveTo(width / 2, 2);
  radarCtx.lineTo(width / 2, height - 2);
  radarCtx.stroke();
  radarCtx.beginPath();
  radarCtx.arc(width / 2, height / 2, 6, 0, Math.PI * 2);
  radarCtx.stroke();

  const mapX = (px) => 3 + ((px - PITCH.left) / PITCH.width) * (width - 6);
  const mapY = (py) => 3 + ((py - PITCH.top) / PITCH.height) * (height - 6);

  for (const p of match.players) {
    radarCtx.fillStyle = p.team === 'home' ? TEAMS.home.jersey : TEAMS.away.jersey;
    radarCtx.beginPath();
    radarCtx.arc(mapX(p.x), mapY(p.y), p.id === match.controlledId ? 3.2 : 2.3, 0, Math.PI * 2);
    radarCtx.fill();
  }

  radarCtx.fillStyle = '#ffffff';
  radarCtx.beginPath();
  radarCtx.arc(mapX(match.ball.x), mapY(match.ball.y), 2.1, 0, Math.PI * 2);
  radarCtx.fill();
}

function drawTacticalOverlays(ctx, cam, match) {
  const controlled = match.getControlledPlayer();
  if (!controlled) return;

  ctx.save();

  // Glowing Pass-Flow chain linking the last 2 pass anchors on the turf
  if (match.passHistory && match.passHistory.length >= 2 && match.phase === 'play') {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < match.passHistory.length; i++) {
      const pt = projectPoint(cam, match.passHistory[i].x, match.passHistory[i].y, 0);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    for (const anchor of match.passHistory) {
      const pt = projectPoint(cam, anchor.x, anchor.y, 0);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.8)';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, 6 * pt.scale, 3.5 * pt.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle attacking support triangle linking your 3 front home players
  const homeAttackers = match.players.filter((p) => p.team === 'home' && p.role !== 'GK' && p.role !== 'DEF');
  if (homeAttackers.length >= 3 && match.phase === 'play') {
    const pts = homeAttackers.slice(0, 3).map((p) => projectPoint(cam, p.x, p.y, 0));
    ctx.fillStyle = 'rgba(250, 204, 21, 0.055)';
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Luminous curved pass-preview arrow to open runner (during live play only)
  if (match.passTargetId && match.phase === 'play') {
    const target = match.players.find((p) => p.id === match.passTargetId);
    if (target) {
      const a = projectPoint(cam, controlled.x, controlled.y, 0);
      const b = projectPoint(cam, target.x, target.y, 0);
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5 - 16;

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 3.0;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pulsing target ellipse on the ground + overhead chevron
      const pulse = 1 + Math.sin(match.elapsed * 8) * 0.08;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, 24 * b.scale * pulse, 14 * b.scale * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      const headTop = projectPoint(cam, target.x, target.y, 52);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(headTop.x, headTop.y + 8);
      ctx.lineTo(headTop.x - 7, headTop.y - 3);
      ctx.lineTo(headTop.x + 7, headTop.y - 3);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Teal pressing lane indicator for AI teammate closing down an opponent
  if (match.pressingAllyId && match.phase === 'play') {
    const presser = match.players.find((p) => p.id === match.pressingAllyId);
    if (presser) {
      const pp = projectPoint(cam, presser.x, presser.y, 0);
      const bp = projectPoint(cam, match.ball.x, match.ball.y, 0);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(pp.x, pp.y);
      ctx.lineTo(bp.x, bp.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(pp.x, pp.y, 21 * pp.scale, 12 * pp.scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Active player glowing gold ring + high-contrast stamina arc + shot power gauge
  const cp = projectPoint(cam, controlled.x, controlled.y, 0);
  const rx = 26 * cp.scale;
  const ry = 15 * cp.scale;

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.3)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Thick, unmistakable Stamina Arc around the front half of the active ring
  const stamFrac = Math.max(0, controlled.stamina / 100);
  const stamColor = stamFrac > 0.5 ? '#22c55e' : stamFrac > 0.25 ? '#f59e0b' : '#ef4444';
  ctx.strokeStyle = 'rgba(9, 17, 28, 0.78)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y + 2, rx + 5, ry + 3, 0, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();

  ctx.strokeStyle = stamColor;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(cp.x, cp.y + 2, rx + 5, ry + 3, 0, Math.PI * 0.12, Math.PI * (0.12 + 0.76 * stamFrac));
  ctx.stroke();

  // Curved Shot Power & Curl Gauge beside player when charging
  if (controlled.chargingShot && controlled.shotCharge > 0.02) {
    const gx = cp.x + 28 * cp.scale;
    const gy = cp.y - 24 * cp.scale;
    const r = 18 * cp.scale;
    ctx.strokeStyle = 'rgba(9, 17, 28, 0.85)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(gx, gy, r, Math.PI * 0.65, Math.PI * 1.95);
    ctx.stroke();

    const pColor = controlled.shotCharge > 0.76 ? '#ef4444' : controlled.shotCharge > 0.45 ? '#f59e0b' : '#22c55e';
    ctx.strokeStyle = pColor;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(gx, gy, r, Math.PI * 0.65, Math.PI * (0.65 + 1.3 * controlled.shotCharge));
    ctx.stroke();
  }

  ctx.restore();
}

function drawAthlete(ctx, cam, p, match) {
  const foot = projectPoint(cam, p.x, p.y, 0);
  const sc = foot.scale * 1.16;
  const team = TEAMS[p.team];
  const isKeeper = p.role === 'GK';
  const kitColor = isKeeper ? team.keeper : team.jersey;
  const speed = Math.hypot(p.vx, p.vy);
  const stride = speed > 14 ? Math.sin(p.stridePhase) * 6.5 : 0;
  const armSwing = speed > 14 ? Math.cos(p.stridePhase) * 5.2 : 0;
  const lean = Math.cos(p.facing) * Math.min(3.5, speed * 0.015);
  const kickLift = p.kickAnim > 0 ? Math.sin((p.kickAnim / 0.32) * Math.PI) * 7 : 0;

  ctx.save();
  ctx.translate(foot.x, foot.y);

  // Anchored stadium ground shadow
  ctx.fillStyle = 'rgba(4, 14, 10, 0.46)';
  ctx.beginPath();
  ctx.ellipse(2 * sc, 2 * sc, (p.diveTimer > 0 ? 28 : 15) * sc, 7 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // Full-stretch horizontal airborne diving goalkeeper pose
  if (isKeeper && p.diveTimer > 0) {
    ctx.save();
    ctx.translate(0, -14 * sc);
    ctx.rotate(p.diveDirY * 1.25);

    // Legs trailing behind dive
    ctx.strokeStyle = team.socks;
    ctx.lineWidth = 4.2 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4 * sc, 10 * sc);
    ctx.lineTo(-7 * sc, 20 * sc);
    ctx.moveTo(4 * sc, 10 * sc);
    ctx.lineTo(6 * sc, 19 * sc);
    ctx.stroke();

    // Stretched torso
    ctx.fillStyle = kitColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-10 * sc, -12 * sc, 20 * sc, 22 * sc, 6 * sc);
    ctx.fill();
    ctx.stroke();

    // Outstretched diving arms + glowing gloves
    ctx.strokeStyle = kitColor;
    ctx.lineWidth = 4.5 * sc;
    ctx.beginPath();
    ctx.moveTo(-6 * sc, -10 * sc);
    ctx.lineTo(-8 * sc, -26 * sc);
    ctx.moveTo(6 * sc, -10 * sc);
    ctx.lineTo(8 * sc, -26 * sc);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-8 * sc, -27 * sc, 4.5 * sc, 0, Math.PI * 2);
    ctx.arc(8 * sc, -27 * sc, 4.5 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(0, -16 * sc, 6.2 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    return;
  }

  // Upright 3/4-view broadcast athlete (~38-48px tall!)
  ctx.save();
  if (p.tackleTimer > 0) {
    ctx.rotate(Math.cos(p.facing) >= 0 ? 0.55 : -0.55);
  }

  // Animated running legs, socks, and cleats with bold dark silhouette outline
  const lFootX = (-4.8 + stride * 0.72) * sc;
  const lFootY = (1 - Math.abs(stride) * 0.25) * sc;
  const rFootX = (4.8 - stride * 0.72 + kickLift * Math.sign(Math.cos(p.facing) || 1)) * sc;
  const rFootY = (1 - Math.abs(stride) * 0.25 - kickLift * 0.6) * sc;

  ctx.strokeStyle = '#09111c';
  ctx.lineWidth = 6.6 * sc;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4.5 * sc, -11 * sc);
  ctx.lineTo(lFootX, lFootY);
  ctx.moveTo(4.5 * sc, -11 * sc);
  ctx.lineTo(rFootX, rFootY);
  ctx.stroke();

  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 4.2 * sc;
  ctx.beginPath();
  ctx.moveTo(-4.5 * sc, -11 * sc);
  ctx.lineTo(lFootX, lFootY);
  ctx.moveTo(4.5 * sc, -11 * sc);
  ctx.lineTo(rFootX, rFootY);
  ctx.stroke();

  // Cleats / boots
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(lFootX + 1.5 * sc, lFootY + 1 * sc, 4.6 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
  ctx.ellipse(rFootX + 1.5 * sc, rFootY + 1 * sc, 4.6 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
  ctx.fill();

  // Athletic shorts
  ctx.fillStyle = team.shorts;
  ctx.strokeStyle = 'rgba(15,23,42,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-9.5 * sc + lean * 0.3, -17 * sc, 19 * sc, 8.5 * sc, 3 * sc);
  ctx.fill();
  ctx.stroke();

  // Swinging arms with bold dark silhouette outline
  ctx.strokeStyle = '#09111c';
  ctx.lineWidth = 6.0 * sc;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10.5 * sc + lean * 0.6, -29 * sc);
  ctx.lineTo((-14.5 - armSwing * 0.45) * sc + lean * 0.6, (-19 + armSwing * 0.5) * sc);
  ctx.moveTo(10.5 * sc + lean * 0.6, -29 * sc);
  ctx.lineTo((14.5 + armSwing * 0.45) * sc + lean * 0.6, (-19 - armSwing * 0.5) * sc);
  ctx.stroke();

  ctx.strokeStyle = p.skin;
  ctx.lineWidth = 3.6 * sc;
  ctx.beginPath();
  ctx.moveTo(-10.5 * sc + lean * 0.6, -29 * sc);
  ctx.lineTo((-14.5 - armSwing * 0.45) * sc + lean * 0.6, (-19 + armSwing * 0.5) * sc);
  ctx.moveTo(10.5 * sc + lean * 0.6, -29 * sc);
  ctx.lineTo((14.5 + armSwing * 0.45) * sc + lean * 0.6, (-19 - armSwing * 0.5) * sc);
  ctx.stroke();

  if (isKeeper) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-14.5 * sc, -19 * sc, 3.8 * sc, 0, Math.PI * 2);
    ctx.arc(14.5 * sc, -19 * sc, 3.8 * sc, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted jersey torso
  const tx = -11.8 * sc + lean * 0.6;
  const ty = -33 * sc;
  const tw = 23.6 * sc;
  const th = 18 * sc;

  ctx.fillStyle = kitColor;
  ctx.strokeStyle = '#09111c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 6 * sc);
  ctx.fill();
  ctx.stroke();

  // Bold diagonal kit sash / chest band
  if (!isKeeper) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, th, 6 * sc);
    ctx.clip();
    ctx.fillStyle = team.sash;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + tw * 0.36, ty);
    ctx.lineTo(tx + tw, ty + th);
    ctx.lineTo(tx + tw * 0.64, ty + th);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Head & varied hair
  const hx = lean * 0.85;
  const hy = -39.5 * sc;
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = '#09111c';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(hx, hy, 6.8 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(hx, hy - 1.5 * sc, 6.6 * sc, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();

  // Razor-sharp outlined jersey number
  ctx.font = `900 ${Math.round(11.5 * sc)}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = isKeeper
    ? 'rgba(255,255,255,0.85)'
    : p.team === 'home'
      ? 'rgba(255,255,255,0.82)'
      : 'rgba(15,23,42,0.95)';
  ctx.strokeText(String(p.num), lean * 0.6, -23.5 * sc);
  ctx.fillStyle = isKeeper ? '#0f172a' : team.numberColor;
  ctx.fillText(String(p.num), lean * 0.6, -23.5 * sc);

  // Subtle stamina micro-bar under fatigued AI players
  if (p.id !== match.controlledId && p.stamina < 80) {
    const frac = Math.max(0, p.stamina / 100);
    ctx.fillStyle = 'rgba(9, 17, 28, 0.65)';
    ctx.fillRect(-12 * sc, 5 * sc, 24 * sc, 3.2 * sc);
    ctx.fillStyle = frac > 0.5 ? '#22c55e' : frac > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(-12 * sc, 5 * sc, 24 * sc * frac, 3.2 * sc);
  }

  // Broadcast name plate above the active controlled player
  if (p.id === match.controlledId) {
    const tagY = -56 * sc;
    ctx.fillStyle = 'rgba(9, 17, 28, 0.88)';
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-29, tagY - 7, 58, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '800 9.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(p.name, 0, tagY + 1);
  }

  ctx.restore();
  ctx.restore();
}

function drawBallTrail(ctx, cam, ball) {
  if (ball.trail.length < 2) return;
  ctx.save();

  // Dashed ground-projection line under airborne passes & rising shots so 3D loft reads instantly!
  const hasElevation = ball.trail.some((pt) => pt.z > 6);
  if (hasElevation) {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    for (let i = 0; i < ball.trail.length; i++) {
      const gp = projectPoint(cam, ball.trail[i].x, ball.trail[i].y, 0);
      if (i === 0) ctx.moveTo(gp.x, gp.y);
      else ctx.lineTo(gp.x, gp.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Luminous 3D curved trajectory ribbon in the air
  for (let i = 1; i < ball.trail.length; i++) {
    const prev = projectPoint(cam, ball.trail[i - 1].x, ball.trail[i - 1].y, ball.trail[i - 1].z);
    const curr = projectPoint(cam, ball.trail[i].x, ball.trail[i].y, ball.trail[i].z);
    const t = i / ball.trail.length;
    const alpha = Math.max(0, (1 - ball.trail[i].age / 0.45) * (ball.trail[i].shot ? 0.92 : 0.72));
    const width = (ball.trail[i].shot ? 14 : 9) * t * curr.scale;

    ctx.strokeStyle = ball.trail[i].shot
      ? `rgba(253, 224, 71, ${alpha})`
      : `rgba(186, 230, 253, ${alpha})`;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBall3D(ctx, cam, ball) {
  const ground = projectPoint(cam, ball.x, ball.y, 0);
  const air = projectPoint(cam, ball.x, ball.y, ball.z);
  const r = Math.max(2, PHYSICS.ballRadius * air.scale * (1.22 + Math.min(0.4, ball.z / 130)));

  ctx.save();

  // Separate dark elliptical ground shadow anchored at wz = 0
  const shadowScale = Math.max(0.5, 1.1 - ball.z / 160) * ground.scale;
  const shadowAlpha = Math.max(0.24, 0.56 - ball.z / 210);
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(ground.x + 2, ground.y + 3, PHYSICS.ballRadius * shadowScale * 1.25, PHYSICS.ballRadius * shadowScale * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Luminous speed halo when ball is rising or moving fast
  if (ball.shotActive || ball.passActive || ball.z > 8) {
    const glow = ctx.createRadialGradient(air.x, air.y, r * 0.25, air.x, air.y, r * 2.5);
    glow.addColorStop(0, ball.shotActive ? 'rgba(254, 240, 138, 0.72)' : 'rgba(186, 230, 253, 0.52)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(air.x, air.y, r * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // High-contrast paneled soccer ball
  const ballGrad = ctx.createRadialGradient(air.x - r * 0.3, air.y - r * 0.3, 1, air.x, air.y, r);
  ballGrad.addColorStop(0, '#ffffff');
  ballGrad.addColorStop(0.75, '#f1f5f9');
  ballGrad.addColorStop(1, '#94a3b8');

  ctx.fillStyle = ballGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(air.x, air.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(air.x, air.y);
  ctx.rotate(ball.rollAngle);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r * 0.45;
    const py = Math.sin(a) * r * 0.45;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

function drawShockwaves(ctx, cam, shockwaves) {
  if (!shockwaves || shockwaves.length === 0) return;
  ctx.save();
  for (const sw of shockwaves) {
    const sp = projectPoint(cam, sw.x, sw.y, sw.z ?? 6);
    const alpha = Math.max(0, Math.min(1, sw.life / (sw.maxLife || 0.25)));
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 3.2 * alpha + 1;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, Math.max(0.5, sw.radius * sp.scale), Math.max(0.5, sw.radius * sp.scale * 0.62), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, cam, particles) {
  if (!particles || particles.length === 0) return;
  ctx.save();
  for (const pt of particles) {
    const sp = projectPoint(cam, pt.x, pt.y, pt.z ?? 2);
    const alpha = Math.max(0, Math.min(1, pt.life / (pt.maxLife || 0.3)));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    if (pt.kind === 'spark') {
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, pt.size * sp.scale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(sp.x - pt.size * 0.5, sp.y - pt.size * 0.5, pt.size, pt.size * 1.4);
    }
  }
  ctx.restore();
}

function drawConfetti(ctx, cam, confetti) {
  if (!confetti.length) return;
  ctx.save();
  for (const c of confetti) {
    const sp = projectPoint(cam, c.x, c.y, c.z ?? 24);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size * 0.32, c.size, c.size * 0.64);
    ctx.restore();
  }
  ctx.restore();
}
