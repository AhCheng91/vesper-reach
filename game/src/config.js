// config.js — palette, tuning numbers, layout constants, seeded PRNG, fixed step.

export const PAL = {
  space: '#05070f',
  nebulaViolet: '#2a1b4d',
  nebulaTeal: '#0d3b45',
  starlight: '#dfe9ff',
  ochre: '#c8843c',
  rim: '#5ff0ff',
  ice: '#9fd8ff',
  crystal: '#58ffd0',
  amber: '#ffb347',
  alert: '#ff6b6b',
  panel: '#0a1220cc',
  edge: '#2b4a66',
  ink: '#e8f2ff',
  muted: '#7f93ad',
};

// The stage is a fixed 1280x720 design; the page scales it to the window.
export const STAGE = { W: 1280, H: 720 };

// The Tessaly Deep is wider than the frame: the camera follows the ship.
export const WORLD = { W: 2600, H: 1600 };

export const TUNE = {
  thrust: 250,           // px/s^2 at full forward thrust
  reverseThrust: 130,    // px/s^2 at full reverse thrust
  drag: 0.20,            // velocity damping per second: drift survives, speed bleeds
  turnRate: 2.5,         // rad/s
  maxSpeed: 430,         // soft speed cap, px/s
  fuelMax: 100,
  fuelBurnThrust: 1.5,   // fuel per second at full thrust
  fuelBurnTurn: 0.22,    // fuel per second while turning
  fuelBurnIdle: 0.06,    // fuel per second while coasting (life support)
  fuelPerAU: 4.2,        // fuel the jump to a plotted site costs, per AU
  fuelPerTurn: 1.4,      // fuel the jump costs per radian of turn on arrival
  pxPerAU: 100,          // world px per astronomical unit
  hullMax: 100,
  holdMax: 60,
  orbitSlack: 1.30,      // site radius multiplier that counts as "in orbit"
  orbitMargin: 26,       // extra px of slack around a site
  scanCooldown: 6,       // seconds between scan pulses
  scanRadius: 900,       // px a wavefront travels
  scanSpeed: 430,        // px/s wavefront expansion
  trailLength: 90,       // remembered ship positions for the particle trail
};

// One simulation step: 60 Hz.
export const FIXED_STEP = 1 / 60;

// Seeded PRNG (mulberry32). Everything the world draws comes from one of these.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The seed comes from ?seed= so a run is reproducible; default 1.
export function seedFromURL() {
  const raw = new URLSearchParams(window.location.search).get('seed');
  const n = parseInt(raw ?? '1', 10);
  return Number.isFinite(n) ? n : 1;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Mission clock: seconds to "T+ 00:42:17".
export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `T+ ${hh}:${mm}:${ss}`;
}

// Log stamps are shorter: "T+03:40".
export function formatLogClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `T+${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
