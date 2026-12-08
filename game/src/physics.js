// FLOODLIGHT CUP — 3D soccer ball physics (elevation, Magnus curve, posts, crossbar, rippling net).
import { PHYSICS, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    rollAngle: 0,
    ownerId: null,
    lastTouchTeam: null,
    lastTouchPlayerId: null,
    shotActive: false,
    passActive: false,
    trail: [],
  };
}

export function resetBallToCenter(ball) {
  ball.x = PITCH.centerX;
  ball.y = PITCH.centerY;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.ownerId = null;
  ball.shotActive = false;
  ball.passActive = false;
  ball.trail.length = 0;
}

export function kickBall(ball, { vx, vy, vz = 0, spin = 0, team, playerId, isShot = false, isPass = false }) {
  ball.ownerId = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.spin = spin;
  ball.lastTouchTeam = team;
  ball.lastTouchPlayerId = playerId;
  ball.shotActive = isShot;
  ball.passActive = isPass;
}

export function createGoalNets() {
  const makeNet = () => ({
    ripple: 0,
    impactY: PITCH.centerY,
    velocity: 0,
  });
  return { left: makeNet(), right: makeNet() };
}

export function stepGoalNets(nets, dt) {
  for (const side of ['left', 'right']) {
    const net = nets[side];
    const spring = -42 * net.ripple - 5.2 * net.velocity;
    net.velocity += spring * dt;
    net.ripple += net.velocity * dt;
    if (Math.abs(net.ripple) < 0.002 && Math.abs(net.velocity) < 0.002) {
      net.ripple = 0;
      net.velocity = 0;
    }
  }
}

export function triggerNetRipple(nets, side, impactY, strength = 1) {
  const net = nets[side];
  net.impactY = Math.max(PITCH.goalTop + 14, Math.min(PITCH.goalBottom - 14, impactY));
  net.velocity += 7.5 * strength;
}

export function stepBallPhysics(ball, nets, dt, events) {
  const speed2d = Math.hypot(ball.vx, ball.vy);

  // Record smooth ribbon trail whenever the ball moves crisply or is airborne
  if (speed2d > 150 || ball.z > 4) {
    ball.trail.push({
      x: ball.x,
      y: ball.y,
      z: ball.z,
      shot: ball.shotActive,
      age: 0,
    });
    if (ball.trail.length > 26) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].age += dt;
    if (ball.trail[i].age > 0.42) ball.trail.splice(i, 1);
  }

  if (ball.ownerId !== null) return null;

  // Magnus lateral curve force when spinning in flight or on fast strikes
  if (Math.abs(ball.spin) > 0.05 && speed2d > 60) {
    const nx = -ball.vy / speed2d;
    const ny = ball.vx / speed2d;
    const curveAccel = ball.spin * PHYSICS.magnusFactor * Math.min(1.4, speed2d / 400);
    ball.vx += nx * curveAccel * dt * 60;
    ball.vy += ny * curveAccel * dt * 60;
    ball.spin *= Math.max(0, 1 - dt * 1.15);
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.rollAngle += speed2d * dt * 0.085;

  // Gravity & turf bounce
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= PHYSICS.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 48) {
        ball.vz = -ball.vz * PHYSICS.bounceRestitution;
        ball.vx *= 0.92;
        ball.vy *= 0.92;
      } else {
        ball.vz = 0;
      }
    }
  }

  // Ground vs air drag
  const drag = ball.z > 2 ? PHYSICS.airDrag : PHYSICS.groundDrag;
  const damping = Math.exp(-drag * dt);
  ball.vx *= damping;
  ball.vy *= damping;

  if (speed2d < 14 && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
    ball.shotActive = false;
    ball.passActive = false;
  }

  const r = PHYSICS.ballRadius;
  const inGoalMouthY = ball.y > PITCH.goalTop + r * 0.5 && ball.y < PITCH.goalBottom - r * 0.5;
  const underCrossbar = ball.z < PITCH.crossbarHeight;

  // Goalpost & crossbar collisions
  const posts = [
    { x: PITCH.left, y: PITCH.goalTop },
    { x: PITCH.left, y: PITCH.goalBottom },
    { x: PITCH.right, y: PITCH.goalTop },
    { x: PITCH.right, y: PITCH.goalBottom },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const minDist = r + 5;
    if (dist < minDist && dist > 0.001 && ball.z < PITCH.crossbarHeight + 8) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = post.x + nx * minDist;
      ball.y = post.y + ny * minDist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 1.85 * dot * nx) * 0.85;
        ball.vy = (ball.vy - 1.85 * dot * ny) * 0.85;
        events.push({ type: 'post', x: post.x, y: post.y });
      }
    }
  }

  // Check goal scored (ball crosses goal line inside mouth and under crossbar)
  if (inGoalMouthY && underCrossbar) {
    if (ball.x < PITCH.left - r * 0.4) {
      triggerNetRipple(nets, 'left', ball.y, Math.min(1.8, 0.7 + speed2d / 550));
      ball.vx *= 0.28;
      ball.vy *= 0.35;
      ball.x = Math.max(PITCH.left - PITCH.goalWidth + r + 3, ball.x);
      return 'away';
    }
    if (ball.x > PITCH.right + r * 0.4) {
      triggerNetRipple(nets, 'right', ball.y, Math.min(1.8, 0.7 + speed2d / 550));
      ball.vx *= 0.28;
      ball.vy *= 0.35;
      ball.x = Math.min(PITCH.right + PITCH.goalWidth - r - 3, ball.x);
      return 'home';
    }
  }

  // Crossbar deflection when high shot hits top bar at goal line
  if (inGoalMouthY && !underCrossbar && ball.z < PITCH.crossbarHeight + 12) {
    if ((ball.x < PITCH.left + r && ball.vx < 0) || (ball.x > PITCH.right - r && ball.vx > 0)) {
      ball.vx = -ball.vx * 0.55;
      ball.vz = Math.abs(ball.vz) * 0.5 + 80;
      events.push({ type: 'post', x: ball.x, y: ball.y });
    }
  }

  // Sideline and endline cushions (keep arcade tempo crisp & uninterrupted)
  if (ball.y < PITCH.top + r) {
    ball.y = PITCH.top + r;
    ball.vy = Math.abs(ball.vy) * 0.72;
  } else if (ball.y > PITCH.bottom - r) {
    ball.y = PITCH.bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }

  if (!inGoalMouthY || !underCrossbar) {
    if (ball.x < PITCH.left + r) {
      ball.x = PITCH.left + r;
      ball.vx = Math.abs(ball.vx) * 0.72;
    } else if (ball.x > PITCH.right - r) {
      ball.x = PITCH.right - r;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }

  return null;
}
