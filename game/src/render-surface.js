// render-surface.js — draws a site's surface: sky, ridges, ground, dust and
// the hazard veil. The things on the ground live in render-rover.js.

import { PAL, STAGE } from './config.js';
import { groundY, cameraX } from './surface.js';
import { shade, withAlpha } from './render-planets.js';
import { drawCrystal, drawBeacon, drawRover } from './render-rover.js';

const HORIZON = 500;

// Draw the whole surface frame.
export function drawSurface(ctx, exp, time) {
  const cam = cameraX(exp);
  drawSky(ctx, exp, time);
  drawRidges(ctx, exp, cam);
  drawGround(ctx, exp, cam);
  for (const crystal of exp.crystals) {
    if (!crystal.taken) drawCrystal(ctx, crystal, cam, time);
  }
  if (exp.beacon && !exp.beacon.taken) drawBeacon(ctx, exp.beacon, cam, time);
  drawRover(ctx, exp, cam, time);
  drawDust(ctx, exp, time);
  drawForegroundLedge(ctx, exp);
  drawHazardVeil(ctx, exp, time);
}

// The sky: deep violet at the zenith down to amber at the horizon, with a
// low sun and a lens band across it.
function drawSky(ctx, exp, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, PAL.space);
  sky.addColorStop(0.42, PAL.nebulaViolet);
  sky.addColorStop(0.78, '#7a4520');
  sky.addColorStop(1, '#ffc56b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE.W, HORIZON + 4);

  const sunX = 690;
  const sunY = 372;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 250);
  glow.addColorStop(0, 'rgba(255,196,120,0.95)');
  glow.addColorStop(0.22, 'rgba(255,179,71,0.28)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 250, sunY - 250, 500, 500);
  ctx.fillStyle = '#ffe9c9';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 27, 0, Math.PI * 2);
  ctx.fill();

  // the lens band the low sun throws across the sky
  const band = ctx.createLinearGradient(0, sunY - 3, STAGE.W, sunY + 3);
  band.addColorStop(0, 'rgba(255,179,71,0)');
  band.addColorStop(0.72, 'rgba(255,179,71,0.2)');
  band.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, sunY - 3, STAGE.W, 6);
  ctx.restore();
}

// Three ridge layers behind the ground, each parallaxing at its own rate.
function drawRidges(ctx, exp, cam) {
  const layers = [
    { par: 0.22, base: 402, amp: 74, col: '#090d1a' },
    { par: 0.46, base: 438, amp: 58, col: PAL.nebulaViolet },
    { par: 0.72, base: 470, amp: 42, col: shade(exp.site.colour, 0.42) },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.col;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON + 8);
    for (let sx = 0; sx <= STAGE.W; sx += 12) {
      const wx = sx + cam * layer.par;
      const y = layer.base
        - Math.abs(Math.sin(wx * 0.0055 + layer.par * 9)) * layer.amp
        - Math.sin(wx * 0.016 + layer.par * 31) * layer.amp * 0.28;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(STAGE.W, HORIZON + 8);
    ctx.closePath();
    ctx.fill();

    // the low sun catches the crest of each ridge
    ctx.strokeStyle = layer.par < 0.3 ? '#ffb36b' : (layer.par < 0.6 ? '#c98a5a' : '#8a5a3c');
    ctx.globalAlpha = layer.par < 0.3 ? 0.5 : 0.32;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let sx = 0; sx <= STAGE.W; sx += 12) {
      const wx = sx + cam * layer.par;
      const y = layer.base
        - Math.abs(Math.sin(wx * 0.0055 + layer.par * 9)) * layer.amp
        - Math.sin(wx * 0.016 + layer.par * 31) * layer.amp * 0.28;
      if (sx === 0) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// The ground the rover drives on: a lit surface, a shadowed depth below it,
// and scattered stones so the plain reads as ground rather than a sheet.
function drawGround(ctx, exp, cam) {
  const top = groundY(exp.anchors, cam);
  const body = ctx.createLinearGradient(0, top - 20, 0, STAGE.H);
  body.addColorStop(0, shade(exp.site.colour, 0.78));
  body.addColorStop(0.18, shade(exp.site.colour, 0.5));
  body.addColorStop(0.6, shade(exp.site.colour, 0.26));
  body.addColorStop(1, shade(exp.site.colour, 0.12));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, STAGE.H);
  for (let sx = 0; sx <= STAGE.W; sx += 8) {
    ctx.lineTo(sx, groundY(exp.anchors, sx + cam));
  }
  ctx.lineTo(STAGE.W, STAGE.H);
  ctx.closePath();
  ctx.fill();

  // stones lying on the ground, drawn back to front
  for (const stone of exp.stones) {
    const sx = stone.x - cam * 0.86;
    if (sx < -20 || sx > STAGE.W + 20) continue;
    const sy = groundY(exp.anchors, stone.x);
    ctx.fillStyle = shade(exp.site.colour, stone.tone > 0.5 ? 0.34 : 0.2);
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.ellipse(sx, sy - stone.s * 0.35, stone.s * 1.1, stone.s * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(exp.site.colour, 0.66);
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.ellipse(sx - stone.s * 0.22, sy - stone.s * 0.7, stone.s * 0.66, stone.s * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // the lit edge along the top of the ground
  ctx.strokeStyle = shade(exp.site.colour, 1.25);
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  for (let sx = 0; sx <= STAGE.W; sx += 8) {
    const y = groundY(exp.anchors, sx + cam);
    if (sx === 0) ctx.moveTo(sx, y);
    else ctx.lineTo(sx, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // the wind-blown bands running across the plain
  for (let i = 0; i < 7; i += 1) {
    const depth = 26 + i * 34;
    ctx.globalAlpha = 0.07 - i * 0.007;
    ctx.fillStyle = i % 2 ? '#e8f2ff' : '#05070f';
    ctx.beginPath();
    ctx.moveTo(0, STAGE.H);
    for (let sx = 0; sx <= STAGE.W; sx += 16) {
      const wx = sx + cam * 0.9;
      const y = groundY(exp.anchors, wx) + depth + Math.sin(wx * 0.004 + i) * 9;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(STAGE.W, STAGE.H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalAlpha = 1;
}

// Dust motes drifting across the frame.
function drawDust(ctx, exp, time) {
  ctx.fillStyle = PAL.starlight;
  for (const mote of exp.dust) {
    const x = ((mote.x - time * mote.v) % STAGE.W + STAGE.W) % STAGE.W;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(x, mote.y + Math.sin(time * 0.7 + mote.x) * 5, mote.s, mote.s);
  }
  ctx.globalAlpha = 1;
}

// A near ledge of dark ground along the bottom, so the frame has a foreground.
function drawForegroundLedge(ctx, exp) {
  ctx.fillStyle = shade(exp.site.colour, 0.10);
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 636);
  ctx.lineTo(250, 604);
  ctx.lineTo(520, 686);
  ctx.lineTo(820, 650);
  ctx.lineTo(STAGE.W, 700);
  ctx.lineTo(STAGE.W, STAGE.H);
  ctx.lineTo(0, STAGE.H);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

// The hazard veil: heavy once the front closes in.
function drawHazardVeil(ctx, exp, time) {
  if (exp.hazardLabel === 'CLEAR') return;
  const closing = exp.hazardT <= 0;
  const col = exp.hazardLabel === 'STORM' ? PAL.alert : PAL.nebulaViolet;
  ctx.save();
  ctx.globalAlpha = closing ? 0.18 : 0.12;
  const veil = ctx.createLinearGradient(0, 0, STAGE.W, 0);
  veil.addColorStop(0, withAlpha(col, 0));
  veil.addColorStop(1, col);
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, STAGE.W, STAGE.H);
  if (closing) {
    // the front itself, drifting across the sky
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = col;
    const x = ((time * 90) % (STAGE.W + 600)) - 600;
    ctx.fillRect(x, 0, 260, HORIZON);
  }
  ctx.restore();
}
