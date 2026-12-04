// render-stations.js — the built places of the Deep: the lit waystation at
// Orison and the dead relay at Vesta. They are structures, not worlds.

import { PAL } from './config.js';
import { withAlpha } from './render-planets.js';

// Orison Waystation: a lit ring of modules with a docking lamp and a beacon.
export function drawWaystation(ctx, site, x, y, lit) {
  const r = site.r;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.4);
  glow.addColorStop(0, withAlpha(site.colour, lit ? 0.3 : 0.14));
  glow.addColorStop(1, withAlpha(site.colour, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5);
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);

  // the habitat ring
  ctx.strokeStyle = lit ? '#d8e4f5' : '#5c6a7d';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.95, r * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PAL.edge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.95, r * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();

  // the habitat modules around the ring
  for (let i = 0; i < 6; i += 1) {
    const a = i * Math.PI / 3 + 0.2;
    const mx = Math.cos(a) * r * 0.95;
    const my = Math.sin(a) * r * 0.34;
    ctx.fillStyle = lit ? '#c8d6e8' : '#4c5a7b';
    ctx.fillRect(mx - 5, my - 5, 10, 10);
  }

  // the spine and the docking lamps
  ctx.fillStyle = lit ? '#e8f2ff' : '#54627a';
  ctx.fillRect(-r * 0.22, -7, r * 0.44, 14);
  ctx.fillStyle = PAL.amber;
  ctx.globalAlpha = lit ? 1 : 0.4;
  ctx.fillRect(-r * 0.22, -7, 4, 14);
  ctx.fillStyle = PAL.rim;
  ctx.fillRect(r * 0.18, -7, 4, 14);
  ctx.globalAlpha = 1;

  // the beacon on the mast
  ctx.fillStyle = PAL.amber;
  ctx.fillRect(-2, -r * 0.72, 4, 12);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5 + 0.3 * Math.sin(x * 0.01);
  ctx.fillStyle = PAL.amber;
  ctx.beginPath();
  ctx.arc(0, -r * 0.74, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// Vesta Relay: a derelict station, dark and dead, one red lamp still burning.
export function drawDerelict(ctx, site, x, y, lit) {
  const r = site.r;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.2);
  glow.addColorStop(0, withAlpha(site.colour, lit ? 0.16 : 0.08));
  glow.addColorStop(1, withAlpha(site.colour, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 2.3, y - r * 2.3, r * 4.6, r * 4.6);
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.42);

  // the hull: a dark barrel
  ctx.fillStyle = lit ? '#7d8ba1' : '#48546a';
  ctx.fillRect(-r * 0.9, -r * 0.34, r * 1.8, r * 0.68);
  ctx.strokeStyle = PAL.edge;
  ctx.lineWidth = 2;
  ctx.strokeRect(-r * 0.9, -r * 0.34, r * 1.8, r * 0.68);
  ctx.fillStyle = lit ? '#a9b8cc' : '#5b6980';
  ctx.fillRect(-r * 0.9, -r * 0.34, r * 1.8, r * 0.1);

  // the dish, cracked in half
  ctx.strokeStyle = lit ? '#93a3ba' : '#4a566b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-r * 0.95, 0, r * 0.72, -Math.PI * 0.42, Math.PI * 0.3);
  ctx.stroke();
  ctx.strokeStyle = lit ? '#c8d6e8' : '#5d6b82';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, 0);
  ctx.lineTo(-r * 0.95, -r * 0.72);
  ctx.stroke();

  // the solar wings, one of them snapped
  ctx.fillStyle = lit ? '#3f5f74' : '#2c3a4a';
  ctx.fillRect(r * 0.2, -r * 0.9, r * 0.62, r * 0.3);
  ctx.fillRect(r * 0.2, r * 0.6, r * 0.38, r * 0.3);
  ctx.strokeStyle = PAL.edge;
  ctx.lineWidth = 1;
  ctx.strokeRect(r * 0.2, -r * 0.9, r * 0.62, r * 0.3);
  ctx.strokeRect(r * 0.2, r * 0.6, r * 0.38, r * 0.3);

  // the one lamp still burning
  ctx.fillStyle = PAL.alert;
  ctx.globalAlpha = lit ? 0.95 : 0.5;
  ctx.beginPath();
  ctx.arc(r * 0.66, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
