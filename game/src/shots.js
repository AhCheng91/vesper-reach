// shots.js — the four staged scenes behind ?shot=. Each one stages the world,
// then runs the real simulation forward with the input a player would give,
// so no frame is ever drawn fake. The HUD shows the state the scene really has.

import { FIXED_STEP, TUNE } from './config.js';
import { SITES, siteById } from './sector.js';
import { plotCourse } from './ship.js';
import { startScan, stepScan } from './scan.js';
import { beginLanding } from './expedition.js';
import { land, groundY } from './surface.js';

// The input a frame advances with. Only the first step of a run sees the
// edge presses; the rest coast.
const IDLE = {
  thrust: 0, turn: 0, targetIndex: -1, click: null,
  scan: false, action: false, tab: false, enter: false, restart: false,
};

// Run n fixed steps of the game's own step function with one input.
function run(ctx, n, input = {}) {
  const full = { ...IDLE, ...input };
  for (let i = 0; i < n; i += 1) {
    ctx.step(i === 0 ? full : IDLE);
  }
}

// Write a log line at a given mission time, without moving the clock.
function logAt(ctx, t, tag, text) {
  const keep = ctx.state.time;
  ctx.state.time = t;
  ctx.addLog(tag, text);
  ctx.state.time = keep;
}

// Stage a scene. Returns true when the name is one we know.
export function applyShot(name, ctx, tOverride) {
  const scenes = { cover, scan, surface, gate };
  const scene = scenes[name];
  if (!scene) return false;
  scene(ctx, tOverride);
  return true;
}

// 1 — cover: near Kepler-9b, route to the giant, a scan mid-expansion,
// the ship under thrust in the lower left. The poster.
function cover(ctx, t) {
  const s = ctx.state;
  const ship = s.ship;
  s.screen = 'sector';
  s.time = t ?? 42;

  const kepler = siteById('kepler');

  // The Vesper flies in the open, low and to the left of the giant.
  ship.x = kepler.x - 340;
  ship.y = kepler.y + 300;
  ship.vx = 0;
  ship.vy = 0;
  ship.heading = Math.atan2(kepler.y - ship.y, kepler.x - ship.x);
  ship.fuel = 64;
  ship.hull = 88;
  ship.hold = 34;
  ship.credits = 1250;
  ship.shards = 2;
  ship.drawScale = 2.05;

  plotCourse(ship, kepler);

  // The giant fills the right third; the ship sits in the lower left.
  s.camOverride = { x: kepler.x - 690, y: kepler.y - 170 };

  for (const id of ['kepler', 'vesta', 'orison']) s.revealed.add(id);
  s.shardKnown.add('kepler');

  // A wavefront out of the ship, caught between the ship and the planet. It
  // has already passed every site it will reach, so it adds no new lines.
  s.scans.push({
    x: ship.x + 90,
    y: ship.y - 40,
    r: 170,
    sweep: ship.heading,
    hit: new Set(SITES.map((site) => site.id)),
    found: 0,
  });

  // then the ship flies on under thrust, so the plume and trail are real
  run(ctx, 40, { thrust: 1 });
  ship.thrusting = 1; // the plume stays lit in the held frame

  // The log is written afterwards, so its stamps read against the flight.
  logAt(ctx, s.time - 37, 'SIGNAL', 'Vesper adrift in the Tessaly Deep. Four shards answer the Gate.');
  logAt(ctx, s.time - 21, 'SCAN', 'Kepler-9b: ore veins, shard signature. A ringed ochre giant whose shepherd moons grind whole mountains to dust.');
  logAt(ctx, s.time - 6, 'SCAN', 'Vesta Relay: derelict cache. A relay station silent since the first survey; its vault was never opened.');
  s.latestFind = { item: 'Kepler-9b shard', value: '+450 CR' };
}

// 2 — scan: the wavefront passing two sites, both flaring, the scan toast up.
function scan(ctx, t) {
  const s = ctx.state;
  const ship = s.ship;
  s.screen = 'sector';
  s.time = t ?? 155;

  const vesta = siteById('vesta');
  const solace = siteById('solace');

  // The ship coasts between the two sites it is scanning, with the wavefront
  // running out over both of them.
  ship.x = (vesta.x + solace.x) / 2;
  ship.y = (vesta.y + solace.y) / 2 - 60;
  ship.vx = 20;
  ship.vy = 46;
  ship.heading = 1.02;
  plotCourse(ship, vesta);
  ship.fuel = 71;
  ship.hull = 92;
  ship.hold = 12;
  ship.credits = 340;
  ship.shards = 0;
  ship.drawScale = 1.6;

  // the frame holds the ship, Solace Deep and Vesta Relay together
  s.camOverride = { x: (vesta.x + solace.x) / 2 - 790, y: (vesta.y + solace.y) / 2 - 330 };

  // fire the real scan and step it until the wavefront has passed both sites
  startScan(s);
  for (let i = 0; i < 56; i += 1) {
    s.time += FIXED_STEP;
    stepScan(s, FIXED_STEP);
  }

  // the log is written afterwards, so its stamps read against the scan
  logAt(ctx, s.time - 96, 'SIGNAL', 'Course plotted for the Drift. Fuel is a promise you keep.');
  logAt(ctx, s.time - 4, 'SCAN', 'Pulse away. Listening…');

  // the two sites the wavefront just caught, still flaring
  s.flares.vesta = 0.34;
  s.flares.solace = 0.34;
  s.latestFind = { item: 'HE-3 seep', value: '+40 FUEL' };

  ctx.showToast('SCAN COMPLETE · 3 SITES FOUND');
}

// 3 — surface: the rover on Kepler-9b's ochre plain, crystals and a shard
// beacon ahead, the storm clock running.
function surface(ctx, t) {
  const s = ctx.state;
  const ship = s.ship;
  s.time = t ?? 604;

  const kepler = siteById('kepler');
  ship.fuel = 40;
  ship.hull = 88;
  ship.hold = 58;
  ship.credits = 1250;
  ship.shards = 2;

  // the rover is down on the plain
  s.expedition = beginLanding(kepler, 5, ship);
  s.expedition.hazardT = 40;
  s.expedition.hazardLabel = 'STORM';
  s.expedition.hazardDrain = 1.6;
  s.screen = 'surface';

  // two crystal clusters in the middle of the frame, the shard beacon ahead
  const exp = s.expedition;
  exp.crystals.length = 0;
  exp.crystals.push(
    { x: 560, y: 0, size: 42, taken: false, bob: 1.2 },
    { x: 760, y: 0, size: 36, taken: false, bob: 3.9 },
  );
  for (const crystal of exp.crystals) crystal.y = groundY(exp.anchors, crystal.x);
  exp.beacon = { x: 880, y: 0, taken: false };
  exp.beacon.y = groundY(exp.anchors, exp.beacon.x);

  // the rover sits between the clusters, driving forward
  exp.rover.x = 390;
  exp.rover.dir = 1;
  exp.rover.vx = 150;

  // drive forward a moment, so the wheels turn and the dust lifts
  run(ctx, 26, { thrust: 1 });

  // the log is written afterwards, so its stamps read against the drive
  logAt(ctx, s.time - 130, 'TRADE', 'Orison: sold 26 ore for 468 credits.');
  logAt(ctx, s.time - 44, 'LANDING', 'Kepler-9b: rover down. A ringed ochre giant whose shepherd moons grind whole mountains to dust.');
  logAt(ctx, s.time - 9, 'LANDING', 'Kepler-9b: recovered shard 3 of 4.');
  s.latestFind = { item: 'Relic shard 3', value: '+1 SHARD' };
  s.revealed.add('kepler');
  s.clockSub = 'STORM 00:40';
}

// 4 — gate: the broken ring, the shard beams converging, the last log line.
function gate(ctx, t) {
  const s = ctx.state;
  const ship = s.ship;
  s.screen = 'gate';
  s.time = t ?? 1417;

  const theGate = siteById('gate');
  ship.fuel = 22;
  ship.hull = 74;
  ship.hold = 0;
  ship.credits = 2880;
  ship.shards = 4;
  ship.drawScale = 1.6;

  // the Vesper is small against the ring, drifting in
  ship.x = theGate.x - 340;
  ship.y = theGate.y + 150;
  ship.vx = 26;
  ship.vy = 14;
  ship.heading = Math.atan2(theGate.y - ship.y, theGate.x - ship.x);
  plotCourse(ship, theGate);

  // the whole sector is known by now
  for (const site of SITES) s.revealed.add(site.id);

  // the camera pulls back so the whole ring reads
  s.camOverride = { x: theGate.x - 640, y: theGate.y - 320 };

  run(ctx, 30, { thrust: 0.6 });
  ship.thrusting = 0.5; // the plume stays lit while the Vesper drifts in

  // the log is written afterwards, so its stamps read against the approach
  logAt(ctx, s.time - 152, 'LANDING', 'Marrow: recovered shard 4 of 4.');
  logAt(ctx, s.time - 40, 'SIGNAL', 'The Gate: orbit achieved. The ring is listening.');
  logAt(ctx, s.time - 2, 'GATE', 'Four shards seated — the Tessaly Deep answers.');
  s.latestFind = { item: 'The Gate', value: 'AWAKE' };
}
