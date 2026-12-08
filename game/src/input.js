// FLOODLIGHT CUP — Keyboard, tactical mentality hotkeys (1/2/3), and perspective-aware mouse controller.
import { unprojectScreen } from './camera.js';
import { STAGE } from './config.js';

export class InputController {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
    this.keys = new Set();
    this.passQueued = false;
    this.tackleQueued = false;
    this.shotReleasedQueued = false;
    this.mentalityQueued = null;
    this.mouseActive = false;
    this.mouseHeldRight = false;
    this.mouseScreenX = STAGE.width * 0.5;
    this.mouseScreenY = STAGE.height * 0.5;
    this.lastAimX = 1;
    this.lastAimY = 0;

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'Space' || code === 'KeyZ') this.passQueued = true;
        if (code === 'KeyC') this.tackleQueued = true;
        if (code === 'Digit1') this.mentalityQueued = 'press';
        if (code === 'Digit2') this.mentalityQueued = 'balanced';
        if (code === 'Digit3') this.mentalityQueued = 'counter';
      }
      this.keys.add(code);
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        this.mouseActive = false;
      }
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      if (code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.shotReleasedQueued = true;
      }
      this.keys.delete(code);
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreenX = ((e.clientX - rect.left) / (rect.width || 1)) * STAGE.width;
      this.mouseScreenY = ((e.clientY - rect.top) / (rect.height || 1)) * STAGE.height;
      this.mouseActive = true;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.passQueued = true;
      } else if (e.button === 2) {
        this.mouseHeldRight = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2 && this.mouseHeldRight) {
        this.mouseHeldRight = false;
        this.shotReleasedQueued = true;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseHeldRight = false;
      this.passQueued = false;
      this.tackleQueued = false;
      this.shotReleasedQueued = false;
    });
  }

  sample(controlledPlayer) {
    let moveX = 0;
    let moveY = 0;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    if (moveX === 0 && moveY === 0 && this.mouseActive && controlledPlayer) {
      const worldTarget = unprojectScreen(this.camera, this.mouseScreenX, this.mouseScreenY);
      const dx = worldTarget.x - controlledPlayer.x;
      const dy = worldTarget.y - controlledPlayer.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 18) {
        moveX = (dx / dist) * Math.min(1, (dist - 14) / 72);
        moveY = (dy / dist) * Math.min(1, (dist - 14) / 72);
      }
    }

    const mag = Math.hypot(moveX, moveY);
    if (mag > 0.15) {
      this.lastAimX = moveX / mag;
      this.lastAimY = moveY / mag;
    }

    const shotHeld =
      this.keys.has('KeyX') ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.mouseHeldRight;

    const snapshot = {
      moveX,
      moveY,
      aimX: this.lastAimX,
      aimY: this.lastAimY,
      sprint: this.keys.has('KeyC'),
      passPressed: this.passQueued,
      tacklePressed: this.tackleQueued,
      shotHeld,
      shotReleased: this.shotReleasedQueued,
      mentality: this.mentalityQueued,
    };

    this.passQueued = false;
    this.tackleQueued = false;
    this.shotReleasedQueued = false;
    this.mentalityQueued = null;
    return snapshot;
  }
}
