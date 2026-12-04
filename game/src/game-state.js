// game-state.js — the rules of the run: what the state holds, and what one
// simulation step does to it. main.js owns the canvas and the loop.

import { FIXED_STEP } from './config.js';
import { SITES, siteById, siteNear } from './sector.js';
import { makeShip, stepShip, plotCourse, arriveLeg, inOrbit } from './ship.js';
import { camera } from './render-space.js';
import { startScan, stepScan, scanReport } from './scan.js';
import { beginLanding, runExpedition, collectCargo, unloadCargo, surfaceClock } from './expedition.js';
import { tradeAtWaystation } from './trade.js';

// The whole game state, in one place.
export const state = {
  screen: 'title',        // title | sector | surface | gate | over
  time: 0,
  ship: makeShip(),
  scans: [],              // scan wavefronts: { x, y, r, sweep, hit, found }
  flares: {},             // sites lit up by a passing wavefront
  revealed: new Set(),    // sites the survey has identified
  shardKnown: new Set(),  // sites whose shard signature has been read
  scanCd: 0,
  log: [],                // the discovery log
  latestFind: null,
  clockSub: 'SECTOR CLEAR',
  chartOpen: false,
  camOverride: null,      // shot scenes frame the world themselves
  expedition: null,       // the rover's field, while a landing is under way
  seed: 1,
};

// Write a line into the discovery log.
export function addLog(tag, text) {
  state.log.push({ t: state.time, tag, text });
  if (state.log.length > 40) state.log.shift();
}

export function startGame() {
  state.screen = 'sector';
  state.time = 0;
  state.camOverride = null;
  // the survey starts blind at the rim: the Deep must be scanned to be known
  state.ship = makeShip();
  state.revealed = new Set();
  state.shardKnown = new Set();
  state.flares = {};
  state.scans = [];
  state.scanCd = 0;
  state.expedition = null;
  document.getElementById('title').classList.add('hidden');
  document.getElementById('stage').classList.remove('title-mode');
  addLog('SIGNAL', 'Vesper adrift in the Tessaly Deep. Four shards answer the Gate.');
  return 'SURVEY 07 COMMENCED';
}

export function restart() {
  state.ship = makeShip();
  state.time = 0;
  state.scans = [];
  state.flares = {};
  state.revealed = new Set();
  state.shardKnown = new Set();
  state.scanCd = 0;
  state.log = [];
  state.latestFind = null;
  state.clockSub = 'SECTOR CLEAR';
  state.camOverride = null;
  state.screen = 'sector';
  state.chartOpen = false;
  state.expedition = null;
  addLog('SIGNAL', 'Survey reset. Vesper holds station at the rim of the Deep.');
  return 'SURVEY 07 RESET';
}

// E: on the ground it lifts off, in orbit it lands, trades, or answers the
// Gate. Returns the banner to show, or null when nothing happened.
export function tryAction() {
  if (state.screen === 'surface') return liftOffNow();
  if (state.screen !== 'sector') return null;

  const target = siteById(state.ship.target);
  if (!target || !inOrbit(state.ship, target)) return 'NO SITE IN RANGE';

  if (target.kind === 'gate') {
    if (state.ship.shards >= 4) {
      state.screen = 'gate';
      addLog('GATE', 'Four shards seated — the Tessaly Deep answers.');
      saveBest();
      return 'THE GATE WAKES';
    }
    const missing = 4 - state.ship.shards;
    addLog('GATE', `The Gate is silent. ${missing} shard${missing > 1 ? 's' : ''} still missing.`);
    return `THE GATE NEEDS ${missing} MORE SHARD${missing > 1 ? 'S' : ''}`;
  }

  if (target.kind === 'trade') {
    for (const line of tradeAtWaystation(state.ship)) {
      if (line.credits) state.latestFind = { item: 'Ore sold', value: `+${line.credits} CR` };
      addLog(line.tag, line.text);
    }
    return 'ORISON WAYSTATION · TRADED';
  }

  // Put the rover down on the site.
  state.expedition = beginLanding(target, state.seed, state.ship);
  state.screen = 'surface';
  addLog('LANDING', `${target.name}: rover down. ${target.lore}`);
  return `LANDING · ${target.name.toUpperCase()}`;
}

// Lift the rover back into the ship, with whatever it brought up.
function liftOffNow() {
  const exp = state.expedition;
  if (!exp) return null;
  const cargo = collectCargo(exp);
  for (const line of unloadCargo(cargo, state.ship)) addLog(line.tag, line.text);
  if (cargo.shard) {
    state.latestFind = {
      item: `Relic shard ${state.ship.shards}`,
      value: cargo.site.name.toUpperCase(),
    };
  }
  state.expedition = null;
  state.screen = 'sector';
  return cargo.shard
    ? `SHARD RECOVERED · ${state.ship.shards} OF 4`
    : `LIFT-OFF · ${cargo.site.name.toUpperCase()}`;
}

// The best score survives in localStorage, where storage is allowed.
export function saveBest() {
  try {
    const score = state.ship.credits + state.ship.shards * 250;
    const best = parseInt(localStorage.getItem('vesper-best') || '0', 10);
    if (score > best) localStorage.setItem('vesper-best', String(score));
  } catch (err) {
    // storage can be blocked; the run still counts
  }
}

// One fixed simulation step. Returns a banner to show, or null.
export function step(input, hooks = {}) {
  const { onToast = () => {}, onChartToggle = () => {} } = hooks;

  if (state.screen === 'title') {
    if (input.enter) onToast(startGame());
    return null;
  }
  if (state.screen === 'gate' || state.screen === 'over') {
    if (input.enter || input.restart) {
      onToast(restart());
      onChartToggle(false);
    }
    return null;
  }
  if (input.restart) {
    onToast(restart());
    onChartToggle(false);
    return null;
  }

  state.time += FIXED_STEP;

  if (state.screen === 'surface') {
    stepTheSurface(input, onToast);
    return null;
  }

  // a digit or a click on a site plots a course
  if (input.targetIndex >= 0 && SITES[input.targetIndex]) {
    const site = SITES[input.targetIndex];
    plotCourse(state.ship, site);
    onToast(`COURSE PLOTTED · ${site.name.toUpperCase()}`);
  }
  if (input.click) {
    const cam = camera(state.ship, state.camOverride);
    const hit = siteNear(input.click.x + cam.x, input.click.y + cam.y);
    if (hit) {
      plotCourse(state.ship, hit);
      onToast(`COURSE PLOTTED · ${hit.name.toUpperCase()}`);
    }
  }

  // SPACE fires a scan pulse.
  if (input.scan) {
    if (startScan(state)) {
      addLog('SCAN', 'Pulse away. Listening…');
    } else {
      onToast(state.scanCd > 0 ? 'SCAN MODULE RECHARGING' : 'SCAN NEEDS FUEL');
    }
  }

  stepShip(state.ship, input, FIXED_STEP);
  for (const scan of stepScan(state, FIXED_STEP)) onToast(scanReport(state, scan));

  // arriving in orbit of the plotted site pays for the jump, once
  const target = siteById(state.ship.target);
  if (target && inOrbit(state.ship, target)) {
    const paid = arriveLeg(state.ship, target);
    if (paid > 0) {
      addLog('SIGNAL', `${target.name}: orbit achieved. Jump burn −${paid} fuel.`);
      state.latestFind = { item: `${target.name} reached`, value: 'ORBIT' };
    }
  }

  state.clockSub = state.ship.fuel < 15
    ? 'FUEL LOW · FIND A SEEP'
    : state.ship.hull < 30
      ? 'HULL FAILING · RETURN TO ORISON'
      : 'SECTOR CLEAR';

  if (input.tab) {
    state.chartOpen = !state.chartOpen;
    onChartToggle(state.chartOpen);
  }
  if (input.action) {
    const banner = tryAction();
    if (banner) onToast(banner);
  }
  return null;
}

// One fixed step of the rover expedition on the surface.
function stepTheSurface(input, onToast) {
  const exp = state.expedition;
  if (!exp) {
    state.screen = 'sector';
    return;
  }
  for (const event of runExpedition(exp, input, FIXED_STEP, state.ship)) {
    if (event.tag === 'LIFT') {
      const banner = tryAction();
      if (banner) onToast(banner);
      return;
    }
    addLog(event.tag, event.text);
    if (event.tag === 'STORM') onToast('HAZARD FRONT · HULL DRAINING');
    if (event.tag === 'ALERT') onToast('HOLD FULL · LIFTING OFF');
  }

  state.clockSub = surfaceClock(exp);

  if (input.action) {
    const banner = tryAction();
    if (banner) onToast(banner);
  }
  if (state.ship.hull <= 0) {
    state.screen = 'over';
    addLog('ALERT', 'Hull failure. The Deep keeps the Vesper.');
  }
}
