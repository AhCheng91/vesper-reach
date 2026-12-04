// expedition.js — the landing: putting the rover down on a site, running the
// hazard clock while it is there, and bringing the cargo back up.

import { TUNE } from './config.js';
import { land, stepSurface, liftOff } from './surface.js';

// Put the rover down on a site. Returns the banner to show.
export function beginLanding(site, seed, ship) {
  return land(site, seed, ship);
}

// One fixed step of the expedition on the surface. Returns the events for
// the log; a LIFT event means the hold filled and the rover must go home.
export function runExpedition(exp, input, dt, ship) {
  return stepSurface(exp, input, dt, ship);
}

// The cargo the rover brings back: ore, a shard, and any helium-3.
export function collectCargo(exp) {
  return liftOff(exp);
}

// The clock line in the corner: the hazard counting down, or the surface
// name when the site is quiet.
export function surfaceClock(exp) {
  if (exp.hazardLabel === 'CLEAR') return `SURFACE · ${exp.site.name.toUpperCase()}`;
  if (exp.hazardT > 0) {
    const s = Math.max(0, Math.ceil(exp.hazardT));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${exp.hazardLabel} ${mm}:${ss}`;
  }
  return `${exp.hazardLabel} · HULL DRAINING`;
}

// Fold the cargo into the ship when the rover lifts off. Returns the lines
// the log should gain.
export function unloadCargo(cargo, ship) {
  const lines = [];
  if (cargo.ore > 0) {
    lines.push({ tag: 'LANDING', text: `Lift-off from ${cargo.site.name}: +${cargo.ore} ore in the hold.` });
  }
  if (cargo.fuel) {
    const gained = Math.min(TUNE.fuelMax - ship.fuel, cargo.fuel);
    ship.fuel += gained;
    lines.push({ tag: 'SAMPLE', text: `${cargo.site.name}: siphoned ${gained} of helium-3.` });
  }
  return lines;
}
