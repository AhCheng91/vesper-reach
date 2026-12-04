// render-gate.js — the Gate: the colossal broken ring that ends the survey.

import { PAL } from './config.js';
import { withAlpha } from './render-planets.js';

// The ring: a broken circle, amber on its outer face, cyan on its inner one,
// with jagged stubs at the break and dock ticks turning slowly along it.
export function drawGateStructure(ctx, x, y, time) {
  const R = 190;
  const gapCentre = 0.9;
  const gapHalf = 0.32;
  const spin = time * 0.05;

  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';

  // the light the gate throws into the dust around it
  const halo = ctx.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 1.4);
  halo.addColorStop(0, withAlpha(PAL.rim, 0.05));
  halo.addColorStop(0.8, withAlpha(PAL.amber, 0.07));
  halo.addColorStop(1, withAlpha(PAL.amber, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);

  // the amber outer face
  ctx.strokeStyle = PAL.amber;
  ctx.lineWidth = 14;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, R, gapCentre + gapHalf, gapCentre - gapHalf + Math.PI * 2);
  ctx.stroke();

  // the cyan inner face
  ctx.strokeStyle = PAL.rim;
  ctx.lineWidth = 6;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, R - 18, gapCentre + gapHalf * 1.2, gapCentre - gapHalf * 1.2 + Math.PI * 2);
  ctx.stroke();

  // the jagged stubs where the ring was broken
  for (const end of [gapCentre - gapHalf, gapCentre + gapHalf]) {
    ctx.save();
    ctx.rotate(end);
    ctx.strokeStyle = PAL.amber;
    ctx.lineWidth = 8;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(R - 26, -10);
    ctx.lineTo(R + 14, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(R - 20, 12);
    ctx.lineTo(R + 8, 18);
    ctx.stroke();
    ctx.restore();
  }

  // the dock ticks, turning slowly along the inner face
  ctx.strokeStyle = PAL.rim;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 24; i += 1) {
    const a = spin + (i / 24) * Math.PI * 2;
    const d = Math.abs(((a - gapCentre + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d > Math.PI - gapHalf - 0.15) continue;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (R - 34), Math.sin(a) * (R - 34));
    ctx.lineTo(Math.cos(a) * (R - 48), Math.sin(a) * (R - 48));
    ctx.stroke();
  }
  ctx.restore();
}

// The four shard beams converging on the heart of the ring.
export function drawShardBeams(ctx, sx, sy, x, y) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i += 1) {
    const off = (i - 1.5) * 9;
    const dx = x - sx;
    const dy = y - sy;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len * off;
    const py = dx / len * off;
    const g = ctx.createLinearGradient(sx + px, sy + py, x, y);
    g.addColorStop(0, withAlpha(PAL.crystal, 0.95));
    g.addColorStop(0.6, withAlpha(PAL.crystal, 0.5));
    g.addColorStop(1, withAlpha(PAL.crystal, 0.9));
    ctx.strokeStyle = g;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx + px, sy + py);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  // the shard seated at the heart of the ring
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PAL.crystal;
  ctx.fillRect(-9, -9, 18, 18);
  ctx.strokeStyle = '#e8f2ff';
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-9, -9, 18, 18);
  ctx.restore();
  ctx.restore();
}
