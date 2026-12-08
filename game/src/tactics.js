// FLOODLIGHT CUP — Formations (1-2-1 Diamond, 2-1-1 Press, 1-1-2 Blitz), tactical mentalities, passing & pressing AI.
import { MENTALITIES, PITCH } from './config.js';

export const FORMATIONS = {
  diamond: [
    { role: 'GK', rx: 0.045, ry: 0.50 },
    { role: 'DEF', rx: 0.24, ry: 0.50 },
    { role: 'MID', rx: 0.43, ry: 0.26 },
    { role: 'WING', rx: 0.45, ry: 0.74 },
    { role: 'FWD', rx: 0.63, ry: 0.48 },
  ],
  press: [
    { role: 'GK', rx: 0.045, ry: 0.50 },
    { role: 'DEF', rx: 0.26, ry: 0.32 },
    { role: 'MID', rx: 0.28, ry: 0.68 },
    { role: 'WING', rx: 0.49, ry: 0.48 },
    { role: 'FWD', rx: 0.67, ry: 0.44 },
  ],
  blitz: [
    { role: 'GK', rx: 0.045, ry: 0.50 },
    { role: 'DEF', rx: 0.22, ry: 0.50 },
    { role: 'MID', rx: 0.44, ry: 0.50 },
    { role: 'WING', rx: 0.62, ry: 0.27 },
    { role: 'FWD', rx: 0.64, ry: 0.72 },
  ],
  '3v3': [
    { role: 'GK', rx: 0.05, ry: 0.50 },
    { role: 'MID', rx: 0.36, ry: 0.34 },
    { role: 'FWD', rx: 0.58, ry: 0.64 },
  ],
};

export function formationPosition(team, slot, format, ball, formationKey = 'diamond', mentalityKey = 'balanced') {
  const layout = format === '3v3' ? FORMATIONS['3v3'] : (FORMATIONS[formationKey] ?? FORMATIONS.diamond);
  const anchor = layout[slot] ?? layout[layout.length - 1];
  const isHome = team === 'home';

  if (anchor.role === 'GK') {
    const goalX = isHome ? PITCH.left + 28 : PITCH.right - 28;
    const clampY = Math.max(PITCH.goalTop + 20, Math.min(PITCH.goalBottom - 20, ball.y));
    const trackY = PITCH.centerY + (clampY - PITCH.centerY) * 0.78;
    return { x: goalX, y: trackY };
  }

  const mentality = MENTALITIES[mentalityKey] ?? MENTALITIES.balanced;
  const lineShift = isHome ? mentality.lineShift : 0;
  const ballFracX = (ball.x - PITCH.left) / PITCH.width;
  const ballFracY = (ball.y - PITCH.top) / PITCH.height;
  const shiftX = (ballFracX - 0.5) * 0.28;
  const shiftY = (ballFracY - 0.5) * 0.22;

  const rxRaw = isHome ? anchor.rx + shiftX + lineShift : 1 - anchor.rx + shiftX;
  const rx = Math.max(0.12, Math.min(0.88, rxRaw));
  const ry = Math.max(0.12, Math.min(0.88, anchor.ry + shiftY));

  return {
    x: PITCH.left + rx * PITCH.width,
    y: PITCH.top + ry * PITCH.height,
  };
}

/** Find the best open teammate to pass to in the given aim direction. */
export function findBestPassTarget(passer, players, aimX, aimY) {
  const aimLen = Math.hypot(aimX, aimY);
  const dirX = aimLen > 0.1 ? aimX / aimLen : (passer.team === 'home' ? 1 : -1);
  const dirY = aimLen > 0.1 ? aimY / aimLen : 0;

  let best = null;
  let bestScore = -Infinity;

  for (const mate of players) {
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 42 || dist > 620) continue;

    const align = (dx * dirX + dy * dirY) / dist;
    if (align < -0.15) continue;

    let laneBlock = 0;
    for (const opp of players) {
      if (opp.team === passer.team) continue;
      const t = Math.max(0, Math.min(1, ((opp.x - passer.x) * dx + (opp.y - passer.y) * dy) / (dist * dist)));
      const px = passer.x + dx * t;
      const py = passer.y + dy * t;
      const clearance = Math.hypot(opp.x - px, opp.y - py);
      if (clearance < 36) laneBlock += (36 - clearance) * 0.04;
    }

    const attackBonus = passer.team === 'home' ? (dx / 450) * 0.35 : (-dx / 450) * 0.35;
    const rolePenalty = mate.role === 'GK' ? -0.45 : 0;
    const distScore = 1 - Math.abs(dist - 230) / 520;
    const score = align * 1.45 + distScore * 0.55 + attackBonus + rolePenalty - laneBlock;

    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Pick which defender of a team should press the ball carrier. */
export function selectPressingDefender(team, players, ball, excludeId = null) {
  let closest = null;
  let minDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK' || p.id === excludeId) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < minDist) {
      minDist = d;
      closest = p;
    }
  }
  return closest;
}

/** Compute tactical AI movement and action for a non-controlled player. */
export function computePlayerAI(player, match, diff) {
  const { ball, players, format, formationKey, mentalityKey } = match;
  const isHome = player.team === 'home';
  const targetGoalX = isHome ? PITCH.right : PITCH.left;
  const ownGoalX = isHome ? PITCH.left : PITCH.right;
  const mentality = isHome ? (MENTALITIES[mentalityKey] ?? MENTALITIES.balanced) : MENTALITIES.balanced;

  if (player.role === 'GK') {
    if (ball.ownerId === player.id) {
      const target = findBestPassTarget(player, players, isHome ? 1 : -1, 0);
      return {
        moveX: isHome ? 0.3 : -0.3,
        moveY: 0,
        sprint: false,
        action: player.aiHoldTimer > 0.35 ? { type: 'pass', target } : null,
      };
    }

    const approaching = isHome ? ball.vx < -140 : ball.vx > 140;
    if (approaching && Math.abs(ball.x - ownGoalX) < 380) {
      const t = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
      const predY = Math.max(PITCH.goalTop + 14, Math.min(PITCH.goalBottom - 14, ball.y + ball.vy * t));
      const dy = predY - player.y;
      if (Math.abs(dy) > 20 && t < 0.58 && player.diveTimer <= 0) {
        return {
          moveX: 0,
          moveY: Math.sign(dy),
          sprint: true,
          action: { type: 'dive', dirY: Math.sign(dy) },
        };
      }
      return {
        moveX: Math.sign(ownGoalX + (isHome ? 24 : -24) - player.x) * 0.6,
        moveY: Math.max(-1, Math.min(1, dy / 18)),
        sprint: true,
        action: null,
      };
    }

    const homePos = formationPosition(player.team, player.slot, format, ball, formationKey, mentalityKey);
    const dx = homePos.x - player.x;
    const dy = homePos.y - player.y;
    const dist = Math.hypot(dx, dy);
    return {
      moveX: dist > 4 ? (dx / dist) * Math.min(1, dist / 24) : 0,
      moveY: dist > 4 ? (dy / dist) * Math.min(1, dist / 24) : 0,
      sprint: false,
      action: null,
    };
  }

  // Outfield player WITH the ball
  if (ball.ownerId === player.id) {
    const distToGoal = Math.hypot(targetGoalX - player.x, PITCH.centerY - player.y);
    const goalDirX = (targetGoalX - player.x) / (distToGoal || 1);
    const goalDirY = (PITCH.centerY - player.y) / (distToGoal || 1);

    if (distToGoal < 320 && player.aiHoldTimer > 0.25) {
      const cornerOffset = (player.y < PITCH.centerY ? 1 : -1) * (36 + diff.shotSkill * 22);
      const aimX = targetGoalX - player.x;
      const aimY = PITCH.centerY + cornerOffset - player.y;
      const power = 0.64 + diff.shotSkill * 0.34;
      const curve = (player.y < PITCH.centerY ? -1 : 1) * 1.15;
      return {
        moveX: goalDirX,
        moveY: goalDirY,
        sprint: false,
        action: { type: 'shoot', aimX, aimY, power, curve },
      };
    }

    let nearestOpp = Infinity;
    for (const opp of players) {
      if (opp.team === player.team) continue;
      const d = Math.hypot(opp.x - player.x, opp.y - player.y);
      if (d < nearestOpp) nearestOpp = d;
    }

    if ((nearestOpp < 80 || player.aiHoldTimer > 1.2) && player.aiHoldTimer > 0.28) {
      const target = findBestPassTarget(player, players, goalDirX, goalDirY * 0.4);
      if (target) {
        const ahead = isHome ? target.x > player.x - 30 : target.x < player.x + 30;
        if (ahead || nearestOpp < 60) {
          return {
            moveX: goalDirX,
            moveY: goalDirY,
            sprint: false,
            action: { type: 'pass', target },
          };
        }
      }
    }

    const weaveY = Math.sin(match.elapsed * 2.2 + player.slot * 1.7) * 0.35;
    return {
      moveX: goalDirX,
      moveY: goalDirY * 0.5 + weaveY,
      sprint: player.stamina > 36 && distToGoal > 180,
      action: null,
    };
  }

  // Outfield player WITHOUT the ball
  const owner = players.find((p) => p.id === ball.ownerId);
  const teamHasBall = owner && owner.team === player.team;
  const presser = selectPressingDefender(player.team, players, ball);

  if (!teamHasBall && presser && presser.id === player.id) {
    const leadX = ball.x + ball.vx * 0.16;
    const leadY = ball.y + ball.vy * 0.16;
    const dx = leadX - player.x;
    const dy = leadY - player.y;
    const dist = Math.hypot(dx, dy);
    const shouldTackle =
      owner &&
      owner.team !== player.team &&
      dist < 58 &&
      dist > 22 &&
      player.tackleCooldown <= 0 &&
      player.stamina > 30 &&
      match.rng() < 0.036 * diff.aiReaction * mentality.pressBoost;

    return {
      moveX: dist > 4 ? dx / dist : 0,
      moveY: dist > 4 ? dy / dist : 0,
      sprint: dist > 42 && player.stamina > 26 && mentality.pressBoost >= 0.85,
      action: shouldTackle ? { type: 'tackle' } : null,
    };
  }

  const targetPos = formationPosition(player.team, player.slot, format, ball, formationKey, mentalityKey);
  if (teamHasBall) {
    const push = isHome ? 76 : -76;
    targetPos.x = Math.max(PITCH.left + 80, Math.min(PITCH.right - 80, targetPos.x + push));
  }

  const dx = targetPos.x - player.x;
  const dy = targetPos.y - player.y;
  const dist = Math.hypot(dx, dy);
  return {
    moveX: dist > 8 ? (dx / dist) * Math.min(1, dist / 32) : 0,
    moveY: dist > 8 ? (dy / dist) * Math.min(1, dist / 32) : 0,
    sprint: dist > 125 && player.stamina > 42,
    action: null,
  };
}
