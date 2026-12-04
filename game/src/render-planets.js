// render-planets.js — draws the bodies of the sector: planets, rings, the Gate.

import { PAL, clamp } from './config.js';

// A site body: lit from the upper left, hard terminator, 2 px rim light,
// surface bands or craters, a soft atmosphere halo.
export function drawSiteBody(ctx, site, x, y, lit) {
  // atmosphere halo
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y, site.r * 0.86, x, y, site.r * 1.7);
  halo.addColorStop(0, withAlpha(site.colour, 0));
  halo.addColorStop(0.55, withAlpha(site.colour, lit ? 0.2 : 0.1));
  halo.addColorStop(1, withAlpha(site.colour, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(x - site.r * 1.8, y - site.r * 1.8, site.r * 3.6, site.r * 3.6);
  ctx.restore();

  // The body itself: the light comes from the upper left, so the terminator
  // is a hard edge running from the lower left to the upper right.
  const body = ctx.createRadialGradient(
    x - site.r * 0.5, y - site.r * 0.55, site.r * 0.02,
    x - site.r * 0.5, y - site.r * 0.55, site.r * 1.62,
  );
  body.addColorStop(0, shade(site.colour, lit ? 1.25 : 0.82));
  body.addColorStop(0.3, shade(site.colour, lit ? 1.0 : 0.66));
  body.addColorStop(0.52, shade(site.colour, lit ? 0.72 : 0.46));
  body.addColorStop(0.66, shade(site.colour, lit ? 0.42 : 0.27));
  body.addColorStop(0.76, shade(site.colour, lit ? 0.16 : 0.11));
  body.addColorStop(0.84, shade(site.colour, 0.05));
  body.addColorStop(1, PAL.space);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, site.r, 0, Math.PI * 2);
  ctx.fill();

  // surface detail, clipped to the disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, site.r, 0, Math.PI * 2);
  ctx.clip();
  if (site.kind === 'ringed-giant' || site.kind === 'storm-world') {
    drawBands(ctx, site, x, y);
  } else {
    drawCraters(ctx, site, x, y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // The rim light: a bright 2 px edge on the lit limb, drawn over the body
  // so it reads as atmosphere rather than a line under the paint.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = PAL.rim;
  ctx.globalAlpha = lit ? 0.9 : 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, site.r - 1, Math.PI * 0.68, Math.PI * 1.5);
  ctx.stroke();
  // a softer atmospheric glow just inside the limb
  ctx.globalAlpha = lit ? 0.35 : 0.16;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, site.r - 3, Math.PI * 0.74, Math.PI * 1.44);
  ctx.stroke();
  ctx.restore();
}

function drawBands(ctx, site, x, y) {
  // The bands curve with the sphere: each one is a shallow arc whose ends
  // fall away towards the limb.
  for (let i = 0; i < 5; i += 1) {
    ctx.globalAlpha = 0.16 + (i % 2) * 0.08;
    ctx.fillStyle = i % 2 ? shade(site.colour, 0.6) : shade(site.colour, 1.32);
    const by = y - site.r + (i + 0.5) * (site.r * 2 / 5);
    const half = site.r * Math.sqrt(Math.max(0, 1 - Math.pow((by - y) / site.r, 2)));
    ctx.beginPath();
    ctx.ellipse(x, by, half, site.r * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (site.kind === 'storm-world') {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#ffe3c4';
    ctx.beginPath();
    ctx.ellipse(x - site.r * 0.3, y - site.r * 0.18, site.r * 0.34, site.r * 0.12, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCraters(ctx, site, x, y) {
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = shade(site.colour, 0.55);
  const craters = site.r > 70 ? 5 : 3;
  for (let i = 0; i < craters; i += 1) {
    const a = i * 2.39 + site.x * 0.01;
    const rr = site.r * 0.46;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, site.r * 0.11 + i * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (site.kind === 'ice-moon') {
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = PAL.ice;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x - site.r * 0.2, y - site.r * 0.3 + i * site.r * 0.4, site.r * 0.6, site.r * 0.1, 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// The rings of a ringed giant: five ellipses with gaps. The far half is
// drawn behind the planet and the near half in front of it.
export function drawRingsBack(ctx, site, x, y) {
  drawRingHalf(ctx, site, x, y, true);
}

export function drawRingsFront(ctx, site, x, y) {
  drawRingHalf(ctx, site, x, y, false);
}

function drawRingHalf(ctx, site, x, y, back) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.3);
  // the ellipses are squashed, so the far half is the upper arc
  const start = back ? Math.PI : 0;
  const end = back ? Math.PI * 2 : Math.PI;
  for (let i = 0; i < 5; i += 1) {
    const rr = site.r * (1.34 + i * 0.17);
    ctx.strokeStyle = i % 2 ? 'rgba(200,132,60,0.55)' : 'rgba(223,233,255,0.38)';
    ctx.lineWidth = i % 2 ? 5 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rr, rr * 0.3, 0, start, end);
    ctx.stroke();
  }
  ctx.restore();
}

// A site just caught by a scan wavefront flares cyan.
export function drawSiteFlare(ctx, site, x, y, flare) {
  if (!flare || flare <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, flare * 2.4);
  ctx.strokeStyle = PAL.rim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, site.r + 10 + (0.4 - flare) * 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = Math.min(1, flare * 1.6);
  const g = ctx.createRadialGradient(x, y, site.r * 0.2, x, y, site.r * 1.5);
  g.addColorStop(0, withAlpha(PAL.rim, 0.22));
  g.addColorStop(1, withAlpha(PAL.rim, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - site.r * 1.6, y - site.r * 1.6, site.r * 3.2, site.r * 3.2);
  ctx.restore();
}

// Multiply a hex colour towards black or white.
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * k), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * k), 0, 255);
  const b = clamp(Math.round((n & 255) * k), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// A hex colour with an alpha channel.
export function withAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}
