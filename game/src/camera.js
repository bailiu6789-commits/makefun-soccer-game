// FLOODLIGHT CUP — Broadcast 2.5D stadium perspective projection camera.
import { PITCH, STAGE } from './config.js';

/**
 * Create a TV broadcast perspective camera (~34° pitch angle).
 * Maps world pitch coordinates (wx, wy, wz) onto the 1280x800 viewport so the far
 * touchline foreshortens (~80% width) while the near touchline spans ~95% width,
 * keeping both 3D goals, all 10 athletes, and stadium tiers framed simultaneously.
 */
export function createBroadcastCamera() {
  return {
    centerX: STAGE.width * 0.5,
    topY: 176,
    bottomY: 694,
    topHalfWidth: 446,
    bottomHalfWidth: 558,
    heightScale: 1.05,
    zoom: 1.0,
    focusX: STAGE.width * 0.5,
    focusY: STAGE.height * 0.52,
    shakeX: 0,
    shakeY: 0,
  };
}

/** Update subtle broadcast camera zoom and goal-impact shake. */
export function updateCamera(cam, match, dt) {
  const targetZoom = match.phase === 'goal' ? 1.035 : match.ball.shotActive ? 1.015 : 1.0;
  const targetFocusX =
    match.phase === 'goal'
      ? (match.lastGoal?.team === 'home' ? STAGE.width * 0.56 : STAGE.width * 0.44)
      : STAGE.width * 0.5;
  const targetFocusY = match.phase === 'goal' ? STAGE.height * 0.49 : STAGE.height * 0.52;

  const rate = Math.min(1, dt * 4.5);
  cam.zoom += (targetZoom - cam.zoom) * rate;
  cam.focusX += (targetFocusX - cam.focusX) * rate;
  cam.focusY += (targetFocusY - cam.focusY) * rate;

  if (match.screenShake > 0.15) {
    cam.shakeX = Math.sin(match.elapsed * 68) * match.screenShake * 0.45;
    cam.shakeY = Math.cos(match.elapsed * 59) * match.screenShake * 0.45;
  } else {
    cam.shakeX = 0;
    cam.shakeY = 0;
  }
}

/**
 * Project a 3D world point (wx, wy, wz) into 2D screen space { x, y, scale, depth }.
 * Ground points have wz = 0; positive wz lifts upward in screen Y.
 */
export function projectPoint(cam, wx, wy, wz = 0) {
  const u = (wx - PITCH.centerX) / (PITCH.width * 0.5);
  const vRaw = (wy - PITCH.top) / PITCH.height;
  // Perspective non-linear depth curve (far rows compress slightly more than near rows)
  const v = vRaw < 0
    ? vRaw * 0.86
    : vRaw > 1
      ? 1 + (vRaw - 1) * 1.12
      : Math.pow(vRaw, 1.08);

  const halfW = cam.topHalfWidth + (cam.bottomHalfWidth - cam.topHalfWidth) * v;
  const scale = halfW / (PITCH.width * 0.5);
  const syGround = cam.topY + (cam.bottomY - cam.topY) * v;
  const sx = cam.centerX + u * halfW;
  const sy = syGround - wz * scale * cam.heightScale;

  return { x: sx, y: sy, scale, depth: v };
}

/**
 * Invert screen coordinates (sx, sy) back to ground-plane world coordinates (wx, wy, wz = 0)
 * so mouse aiming and clicking stay 100% accurate on the angled broadcast pitch.
 */
export function unprojectScreen(cam, sx, sy) {
  const vClamped = Math.max(-0.2, Math.min(1.2, (sy - cam.topY) / (cam.bottomY - cam.topY)));
  const vRaw = vClamped <= 0 ? vClamped / 0.86 : Math.pow(vClamped, 1 / 1.08);
  const halfW = cam.topHalfWidth + (cam.bottomHalfWidth - cam.topHalfWidth) * vClamped;
  const u = (sx - cam.centerX) / (halfW || 1);

  return {
    x: PITCH.centerX + u * (PITCH.width * 0.5),
    y: PITCH.top + vRaw * PITCH.height,
  };
}
