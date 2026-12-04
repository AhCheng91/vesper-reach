// ship.js — the survey ship Vesper: thrust, inertia, fuel, hull, cargo.
// The ship keeps its momentum: thrust adds velocity, drag only bleeds it slowly.

import { TUNE, WORLD, clamp } from './config.js';

export function makeShip() {
  return {
    x: 520, y: 1190,          // world position: off the rim near Halcyon
    vx: 0, vy: 0,             // velocity, px/s
    heading: -0.62,           // nose angle in radians, 0 points along +x
    thrusting: 0,             // -1..1, drives the engine plume
    turning: 0,               // -1..1, drives the steering glow
    fuel: TUNE.fuelMax,
    hull: TUNE.hullMax,
    hold: 0,
    credits: 0,
    shards: 0,
    target: null,             // site id of the plotted course
    leg: null,                // { siteId, cost, paid } — the jump still owed
    trail: [],                // recent positions, for the particle trail
  };
}

// Plotting a course prices the jump: fuel in proportion to the distance.
// Plotting a course prices the jump: fuel in proportion to the distance,
// plus a little for the turn the ship has to make on arrival.
export function plotCourse(ship, site) {
  if (!site) return 0;
  const px = Math.hypot(site.x - ship.x, site.y - ship.y);
  const bearing = Math.atan2(site.y - ship.y, site.x - ship.x);
  const turn = Math.abs(wrapAngle(bearing - ship.heading));
  const cost = Math.ceil((px / TUNE.pxPerAU) * TUNE.fuelPerAU + turn * TUNE.fuelPerTurn);
  ship.target = site.id;
  ship.leg = { siteId: site.id, cost, paid: false };
  return cost;
}

// Wrap an angle into -pi..pi so a turn is never more than half a circle.
function wrapAngle(a) {
  let angle = a;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

// Reaching the plotted site pays for the jump, once. Returns the fuel spent.
export function arriveLeg(ship, site) {
  if (!ship.leg || ship.leg.siteId !== site.id || ship.leg.paid) return 0;
  ship.leg.paid = true;
  const paid = Math.min(ship.fuel, ship.leg.cost);
  ship.fuel -= paid;
  return paid;
}

// One fixed step of flight. input: { thrust: -1..1, turn: -1..1 }.
export function stepShip(ship, input, dt) {
  const thrust = input.thrust || 0;
  const turn = input.turn || 0;
  ship.turning = turn;

  // Steering needs fuel, and it costs a trickle of it.
  if (turn !== 0 && ship.fuel > 0) {
    ship.heading += turn * TUNE.turnRate * dt;
    ship.fuel = Math.max(0, ship.fuel - TUNE.fuelBurnTurn * Math.abs(turn) * dt);
  }

  // Thrust along the nose; the burn is proportional to the thrust applied.
  if (thrust !== 0 && ship.fuel > 0) {
    const power = thrust > 0 ? TUNE.thrust : TUNE.reverseThrust;
    ship.vx += Math.cos(ship.heading) * power * thrust * dt;
    ship.vy += Math.sin(ship.heading) * power * thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - TUNE.fuelBurnThrust * Math.abs(thrust) * dt);
    ship.thrusting = thrust;
  } else {
    ship.thrusting = 0;
    // Life support keeps drawing from the tanks even while coasting.
    ship.fuel = Math.max(0, ship.fuel - TUNE.fuelBurnIdle * dt);
  }

  // Drag: exponential damping, so the ship drifts on but never runs away.
  const damp = Math.exp(-TUNE.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;

  // Soft speed cap.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > TUNE.maxSpeed) {
    const k = TUNE.maxSpeed / speed;
    ship.vx *= k;
    ship.vy *= k;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft world bounds: the Deep pushes back.
  const margin = 40;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.x > WORLD.W - margin) { ship.x = WORLD.W - margin; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y > WORLD.H - margin) { ship.y = WORLD.H - margin; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Trail for the render layer, a fixed amount of memory.
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > TUNE.trailLength) ship.trail.shift();
}

// Display figures for the mission line: range in AU and what the jump costs.
// The cost is the same one the arrival will actually charge.
export function routeStats(ship, site) {
  if (!site) return null;
  const px = Math.hypot(site.x - ship.x, site.y - ship.y);
  const au = px / TUNE.pxPerAU;
  const bearing = Math.atan2(site.y - ship.y, site.x - ship.x);
  const turn = Math.abs(wrapAngle(bearing - ship.heading));
  return {
    au,
    fuelCost: Math.ceil(au * TUNE.fuelPerAU + turn * TUNE.fuelPerTurn),
    px,
  };
}

// Is the ship close enough to the site to land on it?
export function inOrbit(ship, site) {
  if (!site) return false;
  const d = Math.hypot(site.x - ship.x, site.y - ship.y);
  return d < site.r * TUNE.orbitSlack + TUNE.orbitMargin;
}

// Put ore in the hold, respecting its capacity. Returns how much fitted.
export function addCargo(ship, ore) {
  const space = TUNE.holdMax - ship.hold;
  const taken = clamp(ore, 0, Math.max(0, space));
  ship.hold += taken;
  return taken;
}

// Score of the run so far: credits plus a bounty on every shard.
export function scoreOf(ship) {
  return ship.credits + ship.shards * 250;
}
