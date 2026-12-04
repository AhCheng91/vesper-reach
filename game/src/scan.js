// scan.js — the scan pulse: the wavefront, what it reveals, and what it says.

import { TUNE } from './config.js';
import { SITES, describeHolding } from './sector.js';

const SCAN_FUEL_COST = 2;          // fuel a pulse costs
const SHARD_SNIFF_RANGE = 520;     // a site this close has its shard read too
const RING_SPACING = 140;          // px between the three rings of a wavefront

// Fire a scan if the module is ready and there is fuel to spend.
export function startScan(state) {
  if (state.scanCd > 0) return false;
  if (state.ship.fuel < SCAN_FUEL_COST) return false;
  state.ship.fuel -= SCAN_FUEL_COST;
  state.scanCd = TUNE.scanCooldown;
  state.scans.push({
    x: state.ship.x,
    y: state.ship.y,
    r: 0,
    sweep: state.ship.heading,
    hit: new Set(),
    found: 0,
  });
  return true;
}

// Advance every wavefront and let it reveal what it passes. Returns the
// wavefronts that reached the end of their reach this step.
export function stepScan(state, dt) {
  state.scanCd = Math.max(0, state.scanCd - dt);

  for (const scan of state.scans) {
    scan.r += TUNE.scanSpeed * dt;
    scan.sweep += 2.2 * dt;
    revealSites(state, scan);
  }

  // A wavefront that has reached its full radius reports and fades away.
  const spent = state.scans.filter((scan) => scan.r >= TUNE.scanRadius);
  state.scans = state.scans.filter((scan) => scan.r < TUNE.scanRadius);

  // The flares of sites the wavefront lit up fade on their own.
  for (const id of Object.keys(state.flares)) {
    state.flares[id] -= dt;
    if (state.flares[id] <= 0) delete state.flares[id];
  }
  return spent;
}

// Mark every site the leading ring has reached: known, flared, and logged
// with what it holds. Returns the number of newly found sites.
export function revealSites(state, scan) {
  for (const site of SITES) {
    if (scan.hit.has(site.id)) continue;
    const d = Math.hypot(site.x - scan.x, site.y - scan.y);
    if (d > scan.r + site.r * 0.5) continue;

    scan.hit.add(site.id);
    state.flares[site.id] = 0.4;

    if (state.revealed.has(site.id)) continue;
    state.revealed.add(site.id);
    scan.found += 1;

    state.log.push({
      t: state.time,
      tag: 'SCAN',
      text: `${site.name}: ${describeHolding(site)}. ${site.lore}`,
    });

    // A close pass reads the shard signature too.
    const fromShip = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (fromShip < SHARD_SNIFF_RANGE && site.shards > 0 && !state.shardKnown.has(site.id)) {
      state.shardKnown.add(site.id);
      state.log.push({
        t: state.time,
        tag: 'SIGNAL',
        text: `${site.name}: beacon shard signature confirmed.`,
      });
      state.latestFind = { item: `${site.name} shard`, value: 'SIGNATURE' };
    } else if (scan.found === 1) {
      state.latestFind = { item: site.holds, value: site.name };
    }
  }
  return scan.found;
}

// The answer the scan gives when its wavefront dies: what it found, or that
// it found nothing new.
export function scanReport(state, scan) {
  if (scan.found > 0) {
    return `SCAN COMPLETE · ${scan.found} SITE${scan.found > 1 ? 'S' : ''} FOUND`;
  }
  return 'SCAN COMPLETE · NO NEW SIGNATURES';
}

export { RING_SPACING };
