// FLOODLIGHT CUP — Team formations, passing lane evaluator, pressing AI, and goalkeeper dive logic.
import { PITCH } from './config.js';

export const FORMATIONS = {
  '5v5': [
    { role: 'GK', rx: 0.045, ry: 0.50 },
    { role: 'DEF', rx: 0.24, ry: 0.50 },
    { role: 'MID', rx: 0.42, ry: 0.28 },
    { role: 'WING', rx: 0.46, ry: 0.72 },
    { role: 'FWD', rx: 0.62, ry: 0.48 },
  ],
  '3v3': [
    { role: 'GK', rx: 0.05, ry: 0.50 },
    { role: 'MID', rx: 0.36, ry: 0.34 },
    { role: 'FWD', rx: 0.56, ry: 0.64 },
  ],
};

export function formationPosition(team, slot, format, ball) {
  const layout = FORMATIONS[format] ?? FORMATIONS['5v5'];
  const anchor = layout[slot] ?? layout[layout.length - 1];
  const isHome = team === 'home';

  if (anchor.role === 'GK') {
    const goalX = isHome ? PITCH.left + 26 : PITCH.right - 26;
    const clampY = Math.max(PITCH.goalTop + 18, Math.min(PITCH.goalBottom - 18, ball.y));
    const trackY = PITCH.centerY + (clampY - PITCH.centerY) * 0.78;
    return { x: goalX, y: trackY };
  }

  const ballFracX = (ball.x - PITCH.left) / PITCH.width;
  const ballFracY = (ball.y - PITCH.top) / PITCH.height;
  const shiftX = (ballFracX - 0.5) * 0.28;
  const shiftY = (ballFracY - 0.5) * 0.22;

  const rxRaw = isHome ? anchor.rx + shiftX : 1 - anchor.rx + shiftX;
  const rx = Math.max(0.12, Math.min(0.88, rxRaw));
  const ry = Math.max(0.12, Math.min(0.88, anchor.ry + shiftY));

  return {
    x: PITCH.left + rx * PITCH.width,
    y: PITCH.top + ry * PITCH.height,
  };
}

/** Find the best teammate to pass to in the given aim direction (or best open teammate overall). */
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

    // Penalize defenders standing directly in the passing lane
    let laneBlock = 0;
    for (const opp of players) {
      if (opp.team === passer.team) continue;
      const t = Math.max(0, Math.min(1, ((opp.x - passer.x) * dx + (opp.y - passer.y) * dy) / (dist * dist)));
      const px = passer.x + dx * t;
      const py = passer.y + dy * t;
      const clearance = Math.hypot(opp.x - px, opp.y - py);
      if (clearance < 34) laneBlock += (34 - clearance) * 0.04;
    }

    const attackBonus = passer.team === 'home' ? (dx / 450) * 0.35 : (-dx / 450) * 0.35;
    const rolePenalty = mate.role === 'GK' ? -0.45 : 0;
    const distScore = 1 - Math.abs(dist - 220) / 520;
    const score = align * 1.45 + distScore * 0.55 + attackBonus + rolePenalty - laneBlock;

    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Pick which defender of a team should press the ball carrier. */
export function selectPressingDefender(team, players, ball) {
  let closest = null;
  let minDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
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
  const { ball, players, format } = match;
  const isHome = player.team === 'home';
  const targetGoalX = isHome ? PITCH.right : PITCH.left;
  const ownGoalX = isHome ? PITCH.left : PITCH.right;

  // Goalkeeper AI: track angle, dive for incoming shots, distribute cleanly when holding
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

    // Detect shot heading toward own goal
    const approaching = isHome ? ball.vx < -140 : ball.vx > 140;
    if (approaching && Math.abs(ball.x - ownGoalX) < 360) {
      const t = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
      const predY = Math.max(PITCH.goalTop + 14, Math.min(PITCH.goalBottom - 14, ball.y + ball.vy * t));
      const dy = predY - player.y;
      if (Math.abs(dy) > 22 && t < 0.55 && player.diveTimer <= 0) {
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

    const homePos = formationPosition(player.team, player.slot, format, ball);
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

    // Shoot when inside striking range
    if (distToGoal < 310 && player.aiHoldTimer > 0.25) {
      const cornerOffset = (player.y < PITCH.centerY ? 1 : -1) * (36 + diff.shotSkill * 20);
      const aimX = targetGoalX - player.x;
      const aimY = PITCH.centerY + cornerOffset - player.y;
      const power = 0.62 + diff.shotSkill * 0.34;
      const curve = (player.y < PITCH.centerY ? -1 : 1) * 1.1;
      return {
        moveX: goalDirX,
        moveY: goalDirY,
        sprint: false,
        action: { type: 'shoot', aimX, aimY, power, curve },
      };
    }

    // Check if pressured by an opponent -> look for crisp pass
    let nearestOpp = Infinity;
    for (const opp of players) {
      if (opp.team === player.team) continue;
      const d = Math.hypot(opp.x - player.x, opp.y - player.y);
      if (d < nearestOpp) nearestOpp = d;
    }

    if ((nearestOpp < 76 || player.aiHoldTimer > 1.25) && player.aiHoldTimer > 0.3) {
      const target = findBestPassTarget(player, players, goalDirX, goalDirY * 0.4);
      if (target) {
        const ahead = isHome ? target.x > player.x - 30 : target.x < player.x + 30;
        if (ahead || nearestOpp < 58) {
          return {
            moveX: goalDirX,
            moveY: goalDirY,
            sprint: false,
            action: { type: 'pass', target },
          };
        }
      }
    }

    // Dribble toward attacking space
    const weaveY = Math.sin(match.elapsed * 2.2 + player.slot * 1.7) * 0.35;
    return {
      moveX: goalDirX,
      moveY: goalDirY * 0.5 + weaveY,
      sprint: player.stamina > 38 && distToGoal > 180,
      action: null,
    };
  }

  // Outfield player WITHOUT the ball
  const owner = players.find((p) => p.id === ball.ownerId);
  const teamHasBall = owner && owner.team === player.team;
  const presser = selectPressingDefender(player.team, players, ball);

  if (!teamHasBall && presser && presser.id === player.id) {
    // Press the ball or intercept
    const leadX = ball.x + ball.vx * 0.16;
    const leadY = ball.y + ball.vy * 0.16;
    const dx = leadX - player.x;
    const dy = leadY - player.y;
    const dist = Math.hypot(dx, dy);
    const shouldTackle =
      owner &&
      owner.team !== player.team &&
      dist < 56 &&
      dist > 22 &&
      player.tackleCooldown <= 0 &&
      player.stamina > 32 &&
      match.rng() < 0.035 * diff.aiReaction;

    return {
      moveX: dist > 4 ? dx / dist : 0,
      moveY: dist > 4 ? dy / dist : 0,
      sprint: dist > 45 && player.stamina > 28,
      action: shouldTackle ? { type: 'tackle' } : null,
    };
  }

  // Off-the-ball attacking support run or defensive formation shape
  const targetPos = formationPosition(player.team, player.slot, format, ball);
  if (teamHasBall) {
    const push = isHome ? 72 : -72;
    targetPos.x = Math.max(PITCH.left + 80, Math.min(PITCH.right - 80, targetPos.x + push));
  }

  const dx = targetPos.x - player.x;
  const dy = targetPos.y - player.y;
  const dist = Math.hypot(dx, dy);
  return {
    moveX: dist > 8 ? (dx / dist) * Math.min(1, dist / 32) : 0,
    moveY: dist > 8 ? (dy / dist) * Math.min(1, dist / 32) : 0,
    sprint: dist > 130 && player.stamina > 45,
    action: null,
  };
}
