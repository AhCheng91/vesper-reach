// hud.js — writes the DOM interface: panels, discovery log, toast, chips, chart.

import { PAL, TUNE, WORLD, formatClock, formatLogClock } from './config.js';
import { SITES, siteById } from './sector.js';
import { routeStats } from './ship.js';

const byId = (id) => document.getElementById(id);
let toastTimer = null;

// Build the parts that never change: the site chips and the shard pips.
export function initHud() {
  const chips = byId('site-chips');
  chips.textContent = '';
  SITES.forEach((site, i) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.id = `chip-${site.id}`;
    chip.textContent = `${i + 1} ${site.code}`;
    chips.appendChild(chip);
  });

  const pips = byId('shard-pips');
  pips.textContent = '';
  for (let i = 0; i < 4; i += 1) {
    const pip = document.createElement('span');
    pip.className = 'pip';
    pips.appendChild(pip);
  }
}

// Write every HUD field from the game state.
export function writeHud(state) {
  const ship = state.ship;
  const landed = state.screen === 'surface' && state.expedition;

  // the plotted course, or the site the rover is standing on
  const target = landed ? state.expedition.site : siteById(ship.target);
  byId('mission-name').textContent = target ? target.name.toUpperCase() : 'NO COURSE PLOTTED';
  if (landed) {
    byId('mission-range').textContent = `ROVER DEPLOYED · ${state.expedition.hazardLabel === 'CLEAR'
      ? 'NO HAZARD'
      : state.expedition.hazardLabel}`;
  } else {
    const stats = routeStats(ship, target);
    byId('mission-range').textContent = target && stats
      ? `RANGE ${stats.au.toFixed(1)} AU · FUEL COST ${stats.fuelCost}`
      : '';
  }

  // the mission clock
  byId('clock-time').textContent = formatClock(state.time);
  byId('clock-sub').textContent = state.clockSub || 'SECTOR CLEAR';

  // the ship bars
  setBar('fuel', ship.fuel, TUNE.fuelMax);
  setBar('hull', ship.hull, TUNE.hullMax);
  setBar('hold', ship.hold, TUNE.holdMax);
  byId('val-credits').textContent = ship.credits.toLocaleString('en-US');

  // the shard pips: filled ones are aboard, a known-but-unrecovered shard
  // shows as a dim outline so the player knows it is still out there
  const pips = byId('shard-pips').children;
  for (let i = 0; i < pips.length; i += 1) {
    pips[i].className = i < ship.shards ? 'pip full' : 'pip';
  }
  if (landed && state.expedition.beacon && !state.expedition.beacon.taken) {
    pips[Math.min(pips.length - 1, ship.shards)].className = 'pip near';
  }

  // the scan module cooldown
  const ready = 1 - (state.scanCd / TUNE.scanCooldown);
  byId('bar-scan').style.width = `${Math.max(0, Math.min(1, ready)) * 100}%`;
  byId('val-scan').textContent = state.scanCd <= 0 ? 'READY' : state.scanCd.toFixed(1);

  // the site chips: the current target is lit
  for (const site of SITES) {
    byId(`chip-${site.id}`).className = ship.target === site.id ? 'chip on' : 'chip';
  }

  // the hint line follows the screen the player is on
  byId('hintbar').querySelector('.keys').textContent = landed
    ? 'WASD DRIVE · CLICK SAMPLE · E LIFT OFF · R RESTART'
    : 'W/S THRUST · A/D TURN · SPACE SCAN · E LAND · 1-9 TARGET · TAB CHART';

  writeLog(state);
}

function setBar(name, value, max) {
  byId(`bar-${name}`).style.width = `${Math.max(0, Math.min(1, value / max)) * 100}%`;
  byId(`val-${name}`).textContent = `${Math.round(value)}/${max}`;
}

// The log lists the newest entries first; the count keeps the whole tally.
function writeLog(state) {
  byId('log-count').textContent = `${String(state.log.length).padStart(2, '0')} ENTRIES`;

  // The three newest entries fit the panel and stay readable at 768x480.
  const shown = state.log.slice(-3);
  const list = byId('log-list');
  list.textContent = '';
  for (let i = shown.length - 1; i >= 0; i -= 1) {
    const entry = shown[i];
    const div = document.createElement('div');
    div.className = i === shown.length - 1 ? 'log-entry newest' : 'log-entry';

    const time = document.createElement('span');
    time.className = 'lt';
    time.textContent = formatLogClock(entry.t);
    div.appendChild(time);

    const tag = document.createElement('span');
    tag.className = `tag ${entry.tag}`;
    tag.textContent = entry.tag;
    div.appendChild(tag);

    const text = document.createElement('div');
    text.className = 'txt';
    text.textContent = entry.text;
    div.appendChild(text);

    list.appendChild(div);
  }

  const find = state.latestFind;
  byId('latest-find-text').textContent = find ? `${find.item} · ${find.value}` : '—';
}

// A discovery banner that slides in and fades out again. A held shot frame
// keeps its banner up: the capture must not catch it half gone.
export function showToast(text, sticky = false) {
  const el = byId('toast');
  el.textContent = text;
  el.classList.add('show');
  if (toastTimer) window.clearTimeout(toastTimer);
  if (sticky) return;
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 2600);
}

export function toggleChart(show) {
  byId('chart').classList.toggle('hidden', !show);
}

// Draw the TAB sector chart: known sites, their holdings, dotted neighbour
// links and the ship's own position.
export function drawChart(state) {
  const cv = byId('chart-view');
  const ctx = cv.getContext('2d');
  const kx = cv.width / WORLD.W;
  const ky = cv.height / WORLD.H;
  ctx.clearRect(0, 0, cv.width, cv.height);

  // the neighbour links, drawn once per pair
  ctx.save();
  ctx.strokeStyle = PAL.edge;
  ctx.setLineDash([2, 6]);
  ctx.lineWidth = 1;
  const drawn = new Set();
  for (const site of SITES) {
    if (!state.revealed.has(site.id)) continue;
    for (const other of site.links) {
      const key = [site.id, other].sort().join('|');
      if (drawn.has(key)) continue;
      drawn.add(key);
      const neighbour = siteById(other);
      if (!state.revealed.has(neighbour.id)) continue;
      ctx.beginPath();
      ctx.moveTo(site.x * kx, site.y * ky);
      ctx.lineTo(neighbour.x * kx, neighbour.y * ky);
      ctx.stroke();
    }
  }
  ctx.restore();

  for (const site of SITES) {
    const known = state.revealed.has(site.id);
    const x = site.x * kx;
    const y = site.y * ky;
    ctx.globalAlpha = known ? 1 : 0.28;
    ctx.fillStyle = known ? site.colour : PAL.muted;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(5, site.r * kx * 0.55), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = known ? PAL.ink : PAL.muted;
    ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(known ? site.name.toUpperCase() : 'UNMAPPED', x + 12, y - 5);
    if (known) {
      ctx.fillStyle = PAL.crystal;
      ctx.font = '13px "Segoe UI", Arial, sans-serif';
      ctx.fillText(site.holds, x + 12, y + 12);
    }
    ctx.globalAlpha = 1;
  }

  // the ship's own marker
  const sx = state.ship.x * kx;
  const sy = state.ship.y * ky;
  ctx.fillStyle = PAL.rim;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(state.ship.heading);
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, -6);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PAL.rim;
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  ctx.fillText('VESPER', sx + 12, sy + 5);
}
