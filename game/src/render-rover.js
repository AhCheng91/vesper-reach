// render-rover.js — the things on the ground worth picking up: the ore
// crystals, the shard beacon and the rover itself.

import { PAL, STAGE } from './config.js';
import { groundY } from './surface.js';
import { withAlpha } from './render-planets.js';

// An ore crystal: a faceted teal polygon with an additive glow, standing on
// the ground it grew out of.
export function drawCrystal(ctx, crystal, cam, time) {
  const x = crystal.x - cam;
  if (x < -60 || x > STAGE.W + 60) return;
  const bob = Math.sin(time * 2 + crystal.bob) * 2.5;
  // the base of the crystal rests on the ground; only the tip bobs
  const base = crystal.y - 2;
  const y = base - crystal.size + bob;
  const halfHeight = crystal.size;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y + halfHeight * 0.4, 0, x, y + halfHeight * 0.4, crystal.size * 2.8);
  glow.addColorStop(0, withAlpha(PAL.crystal, 0.28));
  glow.addColorStop(1, withAlpha(PAL.crystal, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - crystal.size * 3, y - crystal.size, crystal.size * 6, crystal.size * 4);
  ctx.restore();

  // the facets
  ctx.fillStyle = PAL.crystal;
  ctx.beginPath();
  ctx.moveTo(x, y - halfHeight);
  ctx.lineTo(x + crystal.size * 0.6, y - halfHeight * 0.28);
  ctx.lineTo(x + crystal.size * 0.36, y + halfHeight * 0.52);
  ctx.lineTo(x - crystal.size * 0.36, y + halfHeight * 0.52);
  ctx.lineTo(x - crystal.size * 0.6, y - halfHeight * 0.28);
  ctx.closePath();
  ctx.fill();

  // the bright edge that catches the light
  ctx.fillStyle = '#e8f2ff';
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(x, y - halfHeight);
  ctx.lineTo(x + crystal.size * 0.26, y - halfHeight * 0.3);
  ctx.lineTo(x - crystal.size * 0.2, y - halfHeight * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // the shadow the crystal casts on the ground
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 3, base, crystal.size * 0.62, crystal.size * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The shard beacon: a beam of light standing over the shard.
export function drawBeacon(ctx, beacon, cam, time) {
  const x = beacon.x - cam;
  if (x < -80 || x > STAGE.W + 80) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  const y = beacon.y;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(0, y - 150, 0, y);
  beam.addColorStop(0, withAlpha(PAL.crystal, 0));
  beam.addColorStop(1, withAlpha(PAL.crystal, 0.8));
  ctx.globalAlpha = 0.5 + pulse * 0.35;
  ctx.fillStyle = beam;
  ctx.fillRect(x - 3, y - 150, 6, 150);
  ctx.globalAlpha = 0.2 + pulse * 0.18;
  ctx.fillRect(x - 9, y - 150, 18, 150);

  const halo = ctx.createRadialGradient(x, y - 10, 0, x, y - 10, 56);
  halo.addColorStop(0, withAlpha(PAL.crystal, 0.45));
  halo.addColorStop(1, withAlpha(PAL.crystal, 0));
  ctx.globalAlpha = 1;
  ctx.fillStyle = halo;
  ctx.fillRect(x - 56, y - 66, 112, 112);
  ctx.restore();

  // the faceted diamond at the foot of the beam
  ctx.save();
  ctx.translate(x, y - 13);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PAL.crystal;
  ctx.fillRect(-9, -9, 18, 18);
  ctx.strokeStyle = '#e8f2ff';
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-9, -9);
  ctx.lineTo(9, 9);
  ctx.moveTo(9, -9);
  ctx.lineTo(-9, 9);
  ctx.stroke();
  ctx.restore();

  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = PAL.ink;
  ctx.globalAlpha = 0.92;
  ctx.textAlign = 'center';
  ctx.fillText('SHARD BEACON', x, y - 162);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

// The track the rover left on the ground: pairs of short dashes fading out
// behind it, each lying flat on the local slope.
function drawTreads(ctx, exp, cam) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 15, 0.38)';
  const dir = exp.rover.dir >= 0 ? 1 : -1;
  for (let i = 0; i < 16; i += 1) {
    const back = 40 + i * 17;
    const wx = exp.rover.x - back * dir;
    if (wx < 0 || wx > 3600) continue;
    const wy = groundY(exp.anchors, wx);
    const local = Math.atan2(
      groundY(exp.anchors, wx + 12) - groundY(exp.anchors, wx - 12), 24,
    );
    ctx.globalAlpha = 0.5 - (i / 15) * 0.4;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(wx - cam + side * 26, wy + 2);
      ctx.rotate(local);
      ctx.beginPath();
      ctx.roundRect(-6, -2, 12, 4, 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// The rover: two headlight cones, a hull, six wheels and a spinning dish.
// It is the foreground subject, so it is drawn large.
export function drawRover(ctx, exp, cam, time) {
  const x = exp.rover.x - cam;
  const y = groundY(exp.anchors, exp.rover.x);
  const raw = Math.atan2(
    groundY(exp.anchors, exp.rover.x + 26) - groundY(exp.anchors, exp.rover.x - 26), 52,
  );
  // the rover keeps its wheels on the ground: it leans, but never tips over
  const slope = Math.max(-0.34, Math.min(0.34, raw));

  // the treads it left behind on the ground
  drawTreads(ctx, exp, cam);

  ctx.save();
  // the wheels rest on the ground, so the body sits one wheel radius above it
  ctx.translate(x, y - 13);
  ctx.rotate(slope);

  // the headlight cones, thrown along the drive direction
  const dir = exp.rover.dir >= 0 ? 1 : -1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const h of [-12, 12]) {
    const cone = ctx.createLinearGradient(0, 0, dir * 260, 0);
    cone.addColorStop(0, 'rgba(232,242,255,0.55)');
    cone.addColorStop(1, 'rgba(232,242,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(dir * 28, h - 4);
    ctx.lineTo(dir * 260, h - 40);
    ctx.lineTo(dir * 260, h + 48);
    ctx.lineTo(dir * 28, h + 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // the wheels
  for (const wx of [-40, 0, 40]) {
    ctx.fillStyle = '#0d1826';
    ctx.beginPath();
    ctx.arc(wx, 12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PAL.muted;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(wx, 12, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PAL.edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wx, 12);
    ctx.lineTo(wx + 9 * Math.cos(time * 4), 12 + 9 * Math.sin(time * 4));
    ctx.stroke();
  }

  // the hull
  ctx.fillStyle = PAL.starlight;
  ctx.beginPath();
  ctx.moveTo(-60, 4);
  ctx.lineTo(-45, -27);
  ctx.lineTo(24, -30);
  ctx.lineTo(55, -10);
  ctx.lineTo(60, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PAL.edge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#0d1826';
  ctx.fillRect(6, -25, 20, 12);
  ctx.fillStyle = PAL.amber;
  ctx.fillRect(-56, -10, 6, 6);

  // the mast and the radar dish
  ctx.strokeStyle = PAL.rim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-21, -29);
  ctx.lineTo(-21, -50);
  ctx.stroke();
  ctx.save();
  ctx.translate(-21, -54);
  ctx.rotate(Math.sin(time * 2.4) * 0.9);
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 7, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
