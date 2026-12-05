// render-space.js — draws the sector backdrop and the sites: nebula, stars,
// orbit arcs, the asteroid belt, planets with rings, and the Gate.

import { PAL, STAGE, WORLD, TUNE, clamp } from './config.js';
import { SITES } from './sector.js';
import {
  drawSiteBody, drawRingsBack, drawRingsFront, drawSiteFlare, withAlpha,
} from './render-planets.js';
import { drawGateStructure, drawShardBeams } from './render-gate.js';
import { drawWaystation, drawDerelict } from './render-stations.js';

// Build the deterministic starfield, nebula and belt once per seed.
export function makeSpaceBackdrop(rng) {
  const layers = [];
  // ~420 stars in three parallax layers.
  const counts = [240, 150, 95];
  for (let l = 0; l < 3; l += 1) {
    const stars = [];
    for (let i = 0; i < counts[l]; i += 1) {
      stars.push({
        x: rng() * WORLD.W * 1.6,
        y: rng() * WORLD.H * 1.6,
        s: 0.6 + rng() * (l * 0.45 + 0.5),
        tw: rng() * Math.PI * 2,
        flare: l === 2 && rng() < 0.12,
      });
    }
    layers.push({ par: 0.12 + l * 0.2, stars });
  }

  const nebula = [];
  const cols = [PAL.nebulaViolet, PAL.nebulaTeal, PAL.nebulaViolet, PAL.nebulaTeal];
  for (let i = 0; i < 9; i += 1) {
    nebula.push({
      x: rng() * WORLD.W * 1.3,
      y: rng() * WORLD.H * 1.3,
      r: 380 + rng() * 440,
      c: cols[i % cols.length],
      a: 0.20 + rng() * 0.18,
    });
  }

  // The belt at Cygnus Drift: a swarm of rocks on wide, flat ellipses.
  const belt = SITES.find((s) => s.kind === 'belt');
  const rocks = [];
  for (let i = 0; i < 150; i += 1) {
    const a = rng() * Math.PI * 2;
    const ring = 0.5 + rng() * 0.62;
    rocks.push({
      x: belt.x + Math.cos(a) * belt.r * 1.55 * ring,
      y: belt.y + Math.sin(a) * belt.r * 0.72 * ring,
      s: 1.2 + rng() * 3.6,
      rot: rng() * Math.PI,
      tone: rng(),
    });
  }

  return { layers, nebula, rocks };
}

// The camera keeps the ship in frame, clamped to the world.
export function camera(ship, override) {
  if (override) return override;
  return {
    x: clamp(ship.x - STAGE.W / 2, 0, Math.max(0, WORLD.W - STAGE.W)),
    y: clamp(ship.y - STAGE.H / 2, 0, Math.max(0, WORLD.H - STAGE.H)),
  };
}

// Draw the deep space behind everything else.
export function drawBackdrop(ctx, backdrop, cam, time) {
  ctx.fillStyle = PAL.space;
  ctx.fillRect(0, 0, STAGE.W, STAGE.H);
  drawNebula(ctx, backdrop, cam);
  drawStars(ctx, backdrop, cam, time);
  drawOrbitArcs(ctx, cam);
  drawBelt(ctx, backdrop, cam);
}

// Draw every site that is near enough to be seen.
export function drawSites(ctx, state, cam, time) {
  for (const site of SITES) {
    const x = site.x - cam.x;
    const y = site.y - cam.y;
    const margin = site.r * 3.4 + 150;
    if (x < -margin || y < -margin || x > STAGE.W + margin || y > STAGE.H + margin) continue;
    drawSite(ctx, site, x, y, time, state, cam);
  }
}

function drawNebula(ctx, backdrop, cam) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const n of backdrop.nebula) {
    const x = n.x - cam.x * 0.45;
    const y = n.y - cam.y * 0.45;
    const g = ctx.createRadialGradient(x, y, 0, x, y, n.r);
    g.addColorStop(0, withAlpha(n.c, n.a));
    g.addColorStop(0.55, withAlpha(n.c, n.a * 0.42));
    g.addColorStop(1, withAlpha(n.c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - n.r, y - n.r, n.r * 2, n.r * 2);
  }
  // a faint dust band across the sector
  const band = ctx.createLinearGradient(0, STAGE.H * 0.18, STAGE.W, STAGE.H * 0.86);
  band.addColorStop(0, 'rgba(42,27,77,0)');
  band.addColorStop(0.45, 'rgba(42,27,77,0.16)');
  band.addColorStop(0.72, 'rgba(13,59,69,0.13)');
  band.addColorStop(1, 'rgba(13,59,69,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, STAGE.W, STAGE.H);
  ctx.restore();
}

function drawStars(ctx, backdrop, cam, time) {
  for (const layer of backdrop.layers) {
    for (const star of layer.stars) {
      const x = star.x - cam.x * layer.par;
      const y = star.y - cam.y * layer.par;
      if (x < -8 || y < -8 || x > STAGE.W + 8 || y > STAGE.H + 8) continue;
      const twinkle = 0.5 + 0.5 * Math.sin(time * 1.5 + star.tw);
      ctx.globalAlpha = 0.3 + twinkle * 0.62;
      ctx.fillStyle = PAL.starlight;
      ctx.fillRect(x, y, star.s, star.s);
      if (star.flare) {
        ctx.globalAlpha *= 0.45;
        ctx.fillRect(x - star.s * 2.6, y + star.s / 2 - 0.5, star.s * 6.4, 1);
        ctx.fillRect(x + star.s / 2 - 0.5, y - star.s * 2.6, 1, star.s * 6.4);
      }
    }
  }
  ctx.globalAlpha = 1;
}

// Faint orbit circles around every site: the Deep reads as a chart.
function drawOrbitArcs(ctx, cam) {
  ctx.save();
  ctx.strokeStyle = PAL.edge;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 8]);
  ctx.globalAlpha = 0.55;
  for (const site of SITES) {
    const x = site.x - cam.x;
    const y = site.y - cam.y;
    const radius = site.r * TUNE.orbitSlack + TUNE.orbitMargin;
    if (x < -radius - 20 || y < -radius - 20 || x > STAGE.W + radius + 20 || y > STAGE.H + radius + 20) continue;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBelt(ctx, backdrop, cam) {
  for (const rock of backdrop.rocks) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -12 || y < -12 || x > STAGE.W + 12 || y > STAGE.H + 12) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.globalAlpha = 0.55 + rock.tone * 0.35;
    ctx.fillStyle = rock.tone > 0.72 ? '#9aa8bd' : '#5d6a7d';
    ctx.fillRect(-rock.s / 2, -rock.s / 2, rock.s, rock.s * 0.72);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#c3cede';
    ctx.fillRect(-rock.s / 2, -rock.s / 2, rock.s, 1);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---- one site, and the label that names it ----

function drawSite(ctx, site, x, y, time, state, cam) {
  if (site.kind === 'belt') return;      // the belt has its own pass
  const lit = state.revealed.has(site.id);

  if (site.kind === 'gate') {
    drawGateStructure(ctx, x, y, time);
    if (state.ship.shards >= 4) {
      drawShardBeams(ctx, state.ship.x - cam.x, state.ship.y - cam.y, x, y, time);
    }
  } else if (site.kind === 'trade') {
    drawWaystation(ctx, site, x, y, lit);
  } else if (site.kind === 'derelict') {
    drawDerelict(ctx, site, x, y, lit);
  } else {
    if (site.kind === 'ringed-giant') drawRingsBack(ctx, site, x, y);
    drawSiteBody(ctx, site, x, y, lit);
    if (site.kind === 'ringed-giant') drawRingsFront(ctx, site, x, y);
  }

  drawSiteFlare(ctx, site, x, y, state.flares[site.id]);
  drawSiteLabel(ctx, site, x, y, state);
}

// The label sits clear of the disc, in a spot the HUD panels do not cover.
const HUD_RECTS = [
  [16, 12, 230, 74],
  [460, 8, 360, 72],
  [1030, 10, 234, 62],
  [16, 88, 292, 280],
  [948, 88, 316, 450],
  [16, 624, 1248, 80],
];
const LABEL_W = 156;

function labelFits(bx, by, bh) {
  if (bx < 8 || by < 8 || bx + LABEL_W > 1272 || by + bh > 712) return false;
  for (const [rx, ry, rw, rh] of HUD_RECTS) {
    if (bx < rx + rw && bx + LABEL_W > rx && by < ry + rh && by + bh > ry) return false;
  }
  return true;
}

function drawSiteLabel(ctx, site, x, y, state) {
  const known = state.revealed.has(site.id);
  // an unknown site shows only as a blank patch of space: no name, no holding
  if (!known) return;
  const height = 36;
  const lr = site.labelR ?? site.r;
  const spots = [
    [x - lr * 0.8, y + lr + 15],
    [x - lr * 0.8, y - lr - 15 - height],
    [x + lr + 14, y - 10],
    [x - lr - 14 - LABEL_W, y - 10],
  ];
  let at = null;
  for (const spot of spots) {
    if (labelFits(spot[0], spot[1], height)) {
      at = spot;
      break;
    }
  }
  if (!at) return;

  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  const nameW = ctx.measureText(site.name.toUpperCase()).width;
  ctx.font = '13px "Segoe UI", Arial, sans-serif';
  const holdsW = ctx.measureText(site.holds).width;
  // a plate so the name never reads over a ring or a planet limb
  const plateW = Math.max(nameW, holdsW) + 14;
  ctx.fillStyle = 'rgba(5, 7, 15, 0.62)';
  ctx.beginPath();
  ctx.roundRect(at[0] - 7, at[1] - 4, plateW, height, 5);
  ctx.fill();

  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = PAL.ink;
  ctx.globalAlpha = 0.92;
  ctx.fillText(site.name.toUpperCase(), at[0], at[1] + 13);
  ctx.font = '13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = PAL.crystal;
  ctx.globalAlpha = 0.85;
  ctx.fillText(site.holds, at[0], at[1] + 30);
  ctx.globalAlpha = 1;
}
