// surface.js — a rover expedition: the ground, the samples on it, the hazard
// clock that runs while you stay, and the cargo you bring back.

import { TUNE, mulberry32, clamp } from './config.js';

export const FIELD_W = 3600;          // the length of the ground in px
const ROVER_SPEED = 170;               // px/s on flat ground
const PICKUP_RANGE = 48;               // how close the rover must be
const CLICK_RANGE = 44;                // how close a click must land
const ANCHOR_SPACING = 150;            // px between terrain anchors

// How long each hazard lets you stay, and how fast it eats the hull.
const HAZARDS = {
  storm: { clock: 40, drain: 1.6, label: 'STORM' },
  radiation: { clock: 55, drain: 0.9, label: 'RADIATION' },
  debris: { clock: 65, drain: 0.5, label: 'DEBRIS' },
};

// Land on a site: build the expedition's ground from the seed.
export function land(site, seed, ship) {
  const rng = mulberry32(seed * 977 + Math.round(site.x));

  // the terrain profile: anchor heights, smoothed into a rolling ground
  const anchors = [];
  for (let x = 0; x <= FIELD_W; x += ANCHOR_SPACING) {
    const base = 455 + Math.sin(x * 0.0038 + site.x) * 34 + Math.sin(x * 0.011) * 14;
    anchors.push(base + (rng() - 0.5) * 62);
  }

  // stones lying on the ground, so the plain is not a bare sheet
  const stones = [];
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * FIELD_W;
    stones.push({ x, s: 2 + rng() * 7, tone: rng() });
  }

  // the ore crystals scattered along the ground
  const crystals = [];
  const count = Math.min(7, Math.max(2, Math.round((site.ore || 8) / 6)));
  for (let i = 0; i < count; i += 1) {
    // the first crystal sits close to the landing site, the rest spread out
    const x = i === 0
      ? 430 + rng() * 260
      : 900 + rng() * (FIELD_W - 1300);
    crystals.push({
      x,
      y: groundY(anchors, x),
      size: 16 + rng() * 14,
      taken: false,
      bob: rng() * 6,
    });
  }

  // the shard beacon, if this site still holds one
  let beacon = null;
  if (site.shards > 0) {
    const x = 1500 + rng() * (FIELD_W - 1900);
    beacon = { x, y: groundY(anchors, x), taken: false };
  }

  const hazard = HAZARDS[site.hazard] || null;
  return {
    site,
    anchors,
    crystals,
    beacon,
    stones,
    rover: { x: 220, vx: 0, dir: 1 },
    dust: Array.from({ length: 46 }, () => ({
      x: rng() * 1280,
      y: rng() * 520,
      s: 0.6 + rng() * 1.9,
      v: 8 + rng() * 26,
    })),
    hazardT: hazard ? hazard.clock : 0,   // seconds of safe exposure left
    hazardDrain: hazard ? hazard.drain : 0,
    hazardLabel: hazard ? hazard.label : 'CLEAR',
    ore: 0,          // ore collected on this expedition
    shard: 0,        // the shard recovered on this expedition
    fuel: 0,         // helium-3 siphoned from a seep
    holdFull: false,
    elapsed: 0,
  };
}

// The height of the ground at a point along the field.
export function groundY(anchors, x) {
  const n = anchors.length - 1;
  const t = clamp(x / FIELD_W, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(t));
  const f = t - i;
  const s = f * f * (3 - 2 * f);
  return anchors[i] * (1 - s) + anchors[i + 1] * s;
}

// The slope of the ground at a point: the rover works harder uphill.
export function groundSlope(anchors, x) {
  return (groundY(anchors, x + 10) - groundY(anchors, x - 10)) / 20;
}

// How far the rover can see down the field: the camera follows it.
export function cameraX(exp) {
  return clamp(exp.rover.x - 640, 0, FIELD_W - 1280);
}

// One fixed step of the expedition. Returns the events for the log.
export function stepSurface(exp, input, dt, ship) {
  const events = [];
  exp.elapsed += dt;

  driveRover(exp, input, dt);
  collectByClick(exp, input, ship, events);
  collectByDriving(exp, ship, events);
  runHazard(exp, dt, ship, events);

  // A full hold forces the lift-off: the rover cannot hold any more.
  if (ship.hold >= TUNE.holdMax && !exp.holdFull) {
    exp.holdFull = true;
    events.push({ tag: 'ALERT', text: 'Hold full — lifting off with what we have.' });
    events.push({ tag: 'LIFT', text: '' });
  }
  return events;
}

// The rover drives: keys or the last click set the direction, and the slope
// of the ground slows it down.
function driveRover(exp, input, dt) {
  const steer = (input.turn || 0) + (input.thrust || 0);
  const dir = steer !== 0 ? Math.sign(steer) : exp.rover.dir;
  if (steer !== 0) exp.rover.dir = dir;

  const slope = groundSlope(exp.anchors, exp.rover.x);
  const effort = clamp(1 - Math.abs(slope) * 0.9, 0.35, 1);
  const target = ROVER_SPEED * dir * effort;
  exp.rover.vx += (target - exp.rover.vx) * Math.min(1, 4 * dt);
  exp.rover.x = clamp(exp.rover.x + exp.rover.vx * dt, 70, FIELD_W - 70);
}

// Clicking a crystal or the beacon within range samples it.
function collectByClick(exp, input, ship, events) {
  if (!input.click) return;
  const cam = cameraX(exp);
  for (const crystal of exp.crystals) {
    if (crystal.taken) continue;
    const onScreen = crystal.x - cam;
    const near = Math.abs(crystal.x - exp.rover.x) < PICKUP_RANGE * 3;
    const onTarget = Math.hypot(input.click.x - onScreen, input.click.y - crystal.y) < CLICK_RANGE;
    if (near && onTarget) collectCrystal(exp, crystal, ship, events);
  }
  const beacon = exp.beacon;
  if (beacon && !beacon.taken) {
    const onScreen = beacon.x - cam;
    const near = Math.abs(beacon.x - exp.rover.x) < PICKUP_RANGE * 3;
    const onTarget = Math.hypot(input.click.x - onScreen, input.click.y - beacon.y) < CLICK_RANGE + 8;
    if (near && onTarget) takeShard(exp, ship, events);
  }
}

// Driving over a sample picks it up.
function collectByDriving(exp, ship, events) {
  for (const crystal of exp.crystals) {
    if (crystal.taken) continue;
    if (Math.abs(crystal.x - exp.rover.x) < PICKUP_RANGE) {
      collectCrystal(exp, crystal, ship, events);
    }
  }
  const beacon = exp.beacon;
  if (beacon && !beacon.taken && Math.abs(beacon.x - exp.rover.x) < PICKUP_RANGE) {
    takeShard(exp, ship, events);
  }
}

// An ore crystal goes into the hold, up to its capacity.
function collectCrystal(exp, crystal, ship, events) {
  const space = TUNE.holdMax - ship.hold;
  if (space <= 0) return;
  const amount = Math.min(space, 5 + Math.round(crystal.size / 2));
  crystal.taken = true;
  ship.hold += amount;
  exp.ore += amount;
  events.push({ tag: 'SAMPLE', text: `${exp.site.name}: ore crystal secured (+${amount}).` });
}

// The shard beacon: the reason for the whole expedition.
function takeShard(exp, ship, events) {
  exp.beacon.taken = true;
  exp.shard = 1;
  ship.shards = Math.min(4, ship.shards + 1);
  exp.site.shards -= 1;
  events.push({
    tag: 'SIGNAL',
    text: `${exp.site.name}: recovered shard ${ship.shards} of 4.`,
  });
}

// The hazard clock: safe at first, then it eats the hull.
function runHazard(exp, dt, ship, events) {
  if (!exp.hazardLabel || exp.hazardLabel === 'CLEAR') return;
  if (exp.hazardT > 0) {
    exp.hazardT -= dt;
    if (exp.hazardT <= 0) {
      events.push({
        tag: 'STORM',
        text: `${exp.site.name}: the ${exp.hazardLabel.toLowerCase()} front closes in.`,
      });
    }
    return;
  }
  ship.hull = Math.max(0, ship.hull - exp.hazardDrain * dt);
}

// Leave the surface: the cargo the rover brings back to the ship.
export function liftOff(exp) {
  return {
    ore: exp.ore,
    shard: exp.shard,
    fuel: exp.site.fuel || 0,
    site: exp.site,
  };
}
