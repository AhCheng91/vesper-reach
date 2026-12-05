// render-flight.js — draws the things that move: the plotted route, the scan
// wavefront and the ship itself with its engine plume.

import { PAL, TUNE } from './config.js';
import { siteById } from './sector.js';

// The route to the target: a glowing dashed curve, an arrowhead and a
// slowly turning reticle around the target.
export function drawRoute(ctx, state, cam, time) {
  const target = siteById(state.ship.target);
  if (!target) return;
  const sx = state.ship.x - cam.x;
  const sy = state.ship.y - cam.y;
  const tx = target.x - cam.x;
  const ty = target.y - cam.y;
  const mx = (sx + tx) / 2 - (ty - sy) * 0.18;
  const my = (sy + ty) / 2 + (tx - sx) * 0.18;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = PAL.rim;
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = -time * 34;
  // the glow underneath
  ctx.globalAlpha = 0.13;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(mx, my, tx, ty);
  ctx.stroke();
  // the dashed line itself
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(mx, my, tx, ty);
  ctx.stroke();

  // an arrowhead 60% along the curve, pointing along the curve's tangent
  const u = 0.6;
  const px = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * mx + u * u * tx;
  const py = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * my + u * u * ty;
  const tangentX = 2 * (1 - u) * (mx - sx) + 2 * u * (tx - mx);
  const tangentY = 2 * (1 - u) * (my - sy) + 2 * u * (ty - my);
  const angle = Math.atan2(tangentY, tangentX);
  ctx.setLineDash([]);
  ctx.fillStyle = PAL.rim;
  ctx.beginPath();
  ctx.moveTo(px + Math.cos(angle) * 11, py + Math.sin(angle) * 11);
  ctx.lineTo(px + Math.cos(angle + 2.6) * 8, py + Math.sin(angle + 2.6) * 8);
  ctx.lineTo(px + Math.cos(angle - 2.6) * 8, py + Math.sin(angle - 2.6) * 8);
  ctx.closePath();
  ctx.fill();

  // the target reticle: a faint ring the four brackets turn on
  const rr = target.r + 26;
  const spin = time * 0.5;
  ctx.strokeStyle = PAL.rim;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 11]);
  ctx.beginPath();
  ctx.arc(tx, ty, rr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.92;
  for (let i = 0; i < 4; i += 1) {
    const a = spin + i * Math.PI / 2;
    const cx = tx + Math.cos(a) * rr;
    const cy = ty + Math.sin(a) * rr;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a + 2.9) * 15, cy + Math.sin(a + 2.9) * 15);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - 2.9) * 15, cy + Math.sin(a - 2.9) * 15);
    ctx.stroke();
  }
  ctx.restore();
}

// The scan wavefront: three concentric rings with a bright leading edge and
// a sweep line.
export function drawScanRings(ctx, state, cam) {
  if (!state.scans || state.scans.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const scan of state.scans) {
    const x = scan.x - cam.x;
    const y = scan.y - cam.y;
    const fade = 1 - 0.45 * (scan.r / TUNE.scanRadius);
    // the area the wavefront has swept keeps a faint wash of light
    const wash = ctx.createRadialGradient(x, y, 0, x, y, scan.r);
    wash.addColorStop(0, 'rgba(95, 240, 255, 0.05)');
    wash.addColorStop(1, 'rgba(95, 240, 255, 0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(x, y, scan.r, 0, Math.PI * 2);
    ctx.fill();
    // the wavefront trails three rings behind its bright leading edge
    for (let i = 0; i < 3; i += 1) {
      const rr = scan.r - i * 58;
      if (rr <= 2) continue;
      ctx.strokeStyle = PAL.rim;
      ctx.globalAlpha = fade * (0.9 - i * 0.26);
      ctx.lineWidth = i === 0 ? 3.5 : 1.6;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    // the leading edge, glowing: a wide soft pass under the thin bright line
    ctx.strokeStyle = PAL.rim;
    ctx.globalAlpha = fade * 0.10;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(x, y, scan.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = fade * 0.22;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, scan.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e8f2ff';
    ctx.globalAlpha = fade * 0.9;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, scan.r, 0, Math.PI * 2);
    ctx.stroke();
    // the sweep line
    ctx.strokeStyle = PAL.rim;
    ctx.globalAlpha = fade * 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(scan.sweep) * scan.r, y + Math.sin(scan.sweep) * scan.r);
    ctx.stroke();
  }
  ctx.restore();
}

// The ship: a pale delta hull, dark cockpit glass, two cyan nozzles, an
// engine plume that scales with thrust and a faint particle trail.
export function drawShip(ctx, ship, cam, time) {
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;

  // the particle trail
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ship.trail.length; i += 1) {
    const point = ship.trail[i];
    ctx.globalAlpha = (i / ship.trail.length) * 0.2;
    ctx.fillStyle = PAL.rim;
    ctx.fillRect(point.x - cam.x - 1, point.y - cam.y - 1, 2, 2);
  }
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.heading);

  const k = ship.drawScale ?? 1;
  ctx.scale(k, k);

  drawPlume(ctx, ship, time);

  // the hull: a pale delta, 46 px long
  ctx.fillStyle = PAL.starlight;
  ctx.beginPath();
  ctx.moveTo(23, 0);
  ctx.lineTo(-14, -13);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-14, 13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PAL.edge;
  ctx.lineWidth = 1;
  ctx.stroke();

  // the cockpit glass
  ctx.fillStyle = '#0d1826';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(2, -4);
  ctx.lineTo(2, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PAL.rim;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // the two engine nozzles
  ctx.fillStyle = PAL.rim;
  ctx.fillRect(-15, -9, 3, 4);
  ctx.fillRect(-15, 5, 3, 4);

  // the steering glow when the nose swings
  if (ship.turning !== 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = PAL.rim;
    const side = ship.turning > 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(-6, 10 * side);
    ctx.lineTo(4, 17 * side);
    ctx.lineTo(8, 8 * side);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// The plume: white core, cyan body, amber tail, pointing backwards from the nose.
function drawPlume(ctx, ship, time) {
  const power = Math.abs(ship.thrusting);
  if (power <= 0.01) return;
  const flicker = 1 + Math.sin(time * 52) * 0.12;
  const len = (34 + 9 * Math.sin(time * 38)) * power * flicker;
  const back = ship.thrusting < 0 ? -1 : 1;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // the hot glow at the nozzle
  const heat = ctx.createRadialGradient(-14, 0, 0, -14, 0, 34 * power);
  heat.addColorStop(0, 'rgba(255,255,255,0.5)');
  heat.addColorStop(0.4, 'rgba(95,240,255,0.22)');
  heat.addColorStop(1, 'rgba(95,240,255,0)');
  ctx.fillStyle = heat;
  ctx.fillRect(-14 - 34 * power, -34 * power, 68 * power, 68 * power);

  // the amber tail, the longest and faintest layer
  ctx.fillStyle = PAL.amber;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(-14, -5.5 * back);
  ctx.lineTo(-14 - len * 1.8, 0);
  ctx.lineTo(-14, 5.5 * back);
  ctx.closePath();
  ctx.fill();
  // the cyan body of the flame
  ctx.fillStyle = PAL.rim;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(-14, -3.6 * back);
  ctx.lineTo(-14 - len, 0);
  ctx.lineTo(-14, 3.6 * back);
  ctx.closePath();
  ctx.fill();
  // the white core, the hottest and shortest
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(-14, -1.9 * back);
  ctx.lineTo(-14 - len * 0.55, 0);
  ctx.lineTo(-14, 1.9 * back);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The sector name plate, bottom left.
export function drawNamePlate(ctx) {
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = PAL.muted;
  ctx.globalAlpha = 0.85;
  ctx.fillText('TESSALY DEEP', 26, 572);
  ctx.fillStyle = PAL.rim;
  ctx.fillText('SECTOR 07', 26, 590);
  ctx.globalAlpha = 1;
}
