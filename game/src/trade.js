// trade.js — the waystation at Orison: ore becomes credits, and credits buy
// fuel and hull repairs.

import { TUNE } from './config.js';

export const ORE_PRICE = 18;     // credits per unit of ore
export const FUEL_PRICE = 6;     // credits per unit of fuel
export const HULL_PRICE = 8;     // credits per point of hull

// Sell the hold, then bunker what the credits can pay for. Returns the log
// lines the trade made.
export function tradeAtWaystation(ship) {
  const lines = [];

  if (ship.hold > 0) {
    const ore = ship.hold;
    const credits = ore * ORE_PRICE;
    ship.credits += credits;
    ship.hold = 0;
    lines.push({ tag: 'TRADE', text: `Orison: sold ${ore} ore for ${credits} credits.`, credits });
  }

  const fuelBuy = Math.min(
    Math.floor(TUNE.fuelMax - ship.fuel),
    Math.floor(ship.credits / FUEL_PRICE),
  );
  if (fuelBuy > 0) {
    ship.fuel += fuelBuy;
    ship.credits -= fuelBuy * FUEL_PRICE;
  }

  const hullBuy = Math.min(
    Math.floor(TUNE.hullMax - ship.hull),
    Math.floor(ship.credits / HULL_PRICE),
  );
  if (hullBuy > 0) {
    ship.hull += hullBuy;
    ship.credits -= hullBuy * HULL_PRICE;
  }

  if (fuelBuy > 0 || hullBuy > 0) {
    lines.push({ tag: 'TRADE', text: `Orison: bunkered +${fuelBuy} fuel and +${hullBuy} hull.` });
  }
  return lines;
}
