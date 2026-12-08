// FLOODLIGHT CUP 3D — Compact docked bottom-HUD tactical radar minimap.
import { PITCH, TEAMS } from './config.js';

export function renderDockedMinimap(ctx, width, height, match) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0c2718';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1;
  ctx.strokeRect(2, 2, width - 4, height - 4);
  ctx.beginPath();
  ctx.moveTo(width / 2, 2);
  ctx.lineTo(width / 2, height - 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, 6, 0, Math.PI * 2);
  ctx.stroke();

  const mapX = (px) => 3 + ((px - PITCH.left) / PITCH.width) * (width - 6);
  const mapY = (py) => 3 + ((py - PITCH.top) / PITCH.height) * (height - 6);

  for (const p of match.players) {
    ctx.fillStyle = p.team === 'home' ? TEAMS.home.jersey : TEAMS.away.jersey;
    ctx.beginPath();
    ctx.arc(mapX(p.x), mapY(p.y), p.id === match.controlledId ? 3.2 : 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX(match.ball.x), mapY(match.ball.y), 2.1, 0, Math.PI * 2);
  ctx.fill();
}
