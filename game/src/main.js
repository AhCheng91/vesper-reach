// main.js — boot: the canvas, the fixed-step loop at 60 Hz, and the draw.

import { STAGE, FIXED_STEP, seedFromURL, mulberry32, clamp } from './config.js';
import { SITES } from './sector.js';
import { stepShip, plotCourse } from './ship.js';
import { initInput, readInput } from './input.js';
import { makeSpaceBackdrop, camera, drawBackdrop, drawSites } from './render-space.js';
import { drawRoute, drawScanRings, drawShip, drawNamePlate } from './render-flight.js';
import { drawSurface } from './render-surface.js';
import { initHud, writeHud, showToast, toggleChart, drawChart } from './hud.js';
import { state, step, addLog } from './game-state.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const seed = seedFromURL();
const backdrop = makeSpaceBackdrop(mulberry32(seed));
const query = new URLSearchParams(window.location.search);

// The HUD hooks the rules need: a banner, and the chart toggle.
const hooks = {
  onToast: (text) => showToast(text),
  onChartToggle: (show) => {
    toggleChart(show);
    if (show) drawChart(state);
  },
};

// ---- canvas sizing and the device pixel ratio ----

function fitCanvas() {
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  const width = Math.round(STAGE.W * dpr);
  const height = Math.round(STAGE.H * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// The stage is a fixed 1280x720 design; CSS scales it to the window.
function fitStage() {
  const stage = document.getElementById('stage');
  const k = Math.min(window.innerWidth / STAGE.W, window.innerHeight / STAGE.H);
  stage.style.transform = `translate(-50%, -50%) scale(${k})`;
}
window.addEventListener('resize', () => {
  fitStage();
  fitCanvas();
});

// ---- the loop: a fixed-step accumulator at 60 Hz ----

const IDLE = {
  thrust: 0, turn: 0, targetIndex: -1, click: null,
  scan: false, action: false, tab: false, enter: false, restart: false,
};
let accumulator = 0;
let last = performance.now();
let titleDrift = 0;
let frozen = false;        // a shot scene holds its frame

function frame(now) {
  accumulator += Math.min(0.25, (now - last) / 1000);
  last = now;

  // One readInput() per frame; the first step of the frame sees it.
  const input = readInput();
  if (!frozen) {
    let first = true;
    while (accumulator >= FIXED_STEP) {
      step(first ? input : IDLE, hooks);
      accumulator -= FIXED_STEP;
      first = false;
    }
  } else {
    accumulator = 0;
  }

  if (state.screen === 'title') {
    // the sector drifts slowly behind the title card, ringed giant in frame
    titleDrift += 0.016;
    const drift = Math.sin(titleDrift * 0.05) * 90;
    state.camOverride = {
      x: 1470 + drift,
      y: 170 + Math.cos(titleDrift * 0.04) * 70,
    };
  } else if (state.screen === 'gate' && !frozen) {
    // the ending pulls back so the whole ring reads, with the ship small.
    // A staged shot scene frames itself and keeps its own camera.
    const gate = SITES.find((site) => site.id === 'gate');
    state.camOverride = {
      x: gate.x - STAGE.W / 2,
      y: gate.y - STAGE.H / 2 + 50,
    };
  }

  const clock = state.screen === 'title' ? titleDrift : state.time;
  if (state.screen === 'surface' && state.expedition) {
    drawSurface(ctx, state.expedition, clock);
  } else {
    const cam = camera(state.ship, state.camOverride);
    drawBackdrop(ctx, backdrop, cam, clock);
    drawSites(ctx, state, cam, clock);
    if (state.ship.target) drawRoute(ctx, state, cam, clock);
    drawScanRings(ctx, state, cam);
    drawShip(ctx, state.ship, cam, clock);
    drawNamePlate(ctx);
  }

  writeHud(state);
  // the shot scene is ready once its frame has been drawn
  if (frozen && window.__shotReady !== true) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// ---- the hooks the tooling needs ----

window.__hud = () => ({
  screen: state.screen,
  fuel: Math.round(state.ship.fuel),
  hull: Math.round(state.ship.hull),
  hold: Math.round(state.ship.hold),
  credits: state.ship.credits,
  shards: state.ship.shards,
  target: state.ship.target,
  logCount: state.log.length,
  time: Math.round(state.time),
});

window.__selftest = () => {
  const errors = [];
  try {
    const input = { thrust: 1, turn: 0.5 };
    for (let i = 0; i < 120; i += 1) {
      state.time += FIXED_STEP;
      stepShip(state.ship, input, FIXED_STEP);
    }
    plotCourse(state.ship, SITES[0]);
    const cam = camera(state.ship, state.camOverride);
    drawBackdrop(ctx, backdrop, cam, state.time);
    drawSites(ctx, state, cam, state.time);
    writeHud(state);
  } catch (err) {
    errors.push(String((err && err.stack) || err));
  }
  return { ok: errors.length === 0, errors };
};

// ---- boot ----

// A shot scene stages the world itself: no title card, no input, a held
// frame. The HUD shows the state the scene really has.
const shotName = query.get('shot');
if (shotName) {
  const tOverride = query.has('t') ? parseFloat(query.get('t')) : undefined;
  // A staged frame holds its banner up: the capture must not catch it gone.
  const shotCtx = { state, addLog, showToast: (text) => showToast(text, true), step };
  document.getElementById('title').classList.add('hidden');
  document.getElementById('stage').classList.remove('title-mode');
  document.getElementById('stage').classList.add('shot-mode');
  if (applyShot(shotName, shotCtx, tOverride)) frozen = true;
} else {
  // On the title card the whole sector is lit up and the Vesper poses off the
  // giant's rings: the Deep is the poster.
  for (const site of SITES) state.revealed.add(site.id);
  state.ship.x = 1560;
  state.ship.y = 900;
  state.ship.heading = -0.62;
  state.ship.vx = 40;
  state.ship.vy = -28;
  document.getElementById('stage').classList.add('title-mode');
}

initInput(canvas);
initHud();
fitStage();
fitCanvas();
writeHud(state);
requestAnimationFrame(frame);
