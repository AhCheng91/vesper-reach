// sector.js — the Tessaly Deep: nine sites, what they hold, their lore, their links.
// Positions are world coordinates; the frame is 1280x720 and the camera follows the ship.

export const SITES = [
  {
    id: 'kepler', name: 'Kepler-9b', code: 'KEPLER-9B', kind: 'ringed-giant',
    x: 2060, y: 330, r: 250, colour: '#c8843c',
    holds: 'ORE VEINS', ore: 34, shards: 1, hazard: null,
    lore: 'A ringed ochre giant whose shepherd moons grind whole mountains to dust.',
    links: ['vesta', 'cygnus', 'marrow'],
  },
  {
    id: 'vesta', name: 'Vesta Relay', code: 'VESTA', kind: 'derelict',
    x: 1300, y: 470, r: 40, colour: '#8fa6c4',
    holds: 'DERELICT CACHE', ore: 12, shards: 0, credits: 220, hazard: null,
    lore: 'A relay station silent since the first survey; its vault was never opened.',
    links: ['kepler', 'nacre', 'orison'],
  },
  {
    id: 'nacre', name: 'Nacre', code: 'NACRE', kind: 'ice-moon',
    x: 520, y: 250, r: 62, colour: '#9fd8ff',
    holds: 'ICE DEPOSIT', ore: 18, shards: 0, hazard: null,
    lore: 'An ice moon veined with frozen air; it sings when the tide turns.',
    links: ['vesta', 'orison', 'halcyon'],
  },
  {
    id: 'orison', name: 'Orison Waystation', code: 'ORISON', kind: 'trade',
    x: 880, y: 780, r: 48, colour: '#ffb347',
    holds: 'TRADE · REFUEL', ore: 0, shards: 0, hazard: null,
    lore: 'The last lit dock in the Deep. Ore in, fuel out, no questions asked.',
    links: ['nacre', 'vesta', 'cygnus', 'solace'],
  },
  {
    id: 'cygnus', name: 'Cygnus Drift', code: 'CYGNUS', kind: 'belt',
    x: 1660, y: 830, r: 120, colour: '#7f93ad',
    holds: 'ORE VEINS', ore: 26, shards: 0, hazard: 'debris',
    lore: 'A slow river of broken stone where a tenth planet almost was.',
    links: ['kepler', 'orison', 'solace'],
  },
  {
    id: 'halcyon', name: 'Halcyon Ruins', code: 'HALCYON', kind: 'relic',
    x: 330, y: 940, r: 52, colour: '#58ffd0',
    holds: 'RELIC SHARD', ore: 6, shards: 1, hazard: 'radiation',
    lore: 'A shattered citadel older than the gate it once kept watch over.',
    links: ['nacre', 'solace'],
  },
  {
    id: 'marrow', name: 'Marrow', code: 'MARROW', kind: 'storm-world',
    x: 2260, y: 1040, r: 88, colour: '#ff6b6b',
    holds: 'RELIC SHARD', ore: 20, shards: 1, hazard: 'storm',
    lore: 'A storm world; lightning walks its plains like a herder.',
    links: ['kepler', 'gate'],
  },
  {
    id: 'solace', name: 'Solace Deep', code: 'SOLACE', kind: 'seep',
    x: 1120, y: 1010, r: 66, colour: '#5ff0ff',
    holds: 'HE-3 SEEP', ore: 10, shards: 1, fuel: 40, hazard: null,
    lore: 'A cold seep of helium-3 breathing up from a buried sea.',
    links: ['orison', 'cygnus', 'halcyon', 'gate'],
  },
  {
    id: 'gate', name: 'The Gate', code: 'GATE', kind: 'gate',
    x: 1900, y: 1400, r: 96, labelR: 208, colour: '#dfe9ff',
    holds: 'THE ENDING', ore: 0, shards: 0, hazard: null,
    lore: 'A colossal broken ring. Four shards will make it remember.',
    links: ['marrow', 'solace'],
  },
];

export function siteById(id) {
  return SITES.find((site) => site.id === id) || null;
}

// The site whose disc contains the point, nearest first.
export function siteAt(wx, wy, slack = 1) {
  let best = null;
  let bestDist = Infinity;
  for (const site of SITES) {
    const d = Math.hypot(site.x - wx, site.y - wy);
    if (d < site.r * slack && d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}

// The nearest site to a point, for click targeting: small bodies get a
// generous pick radius so a derelict is still easy to hit.
export function siteNear(wx, wy, pickRadius = 60) {
  let best = null;
  let bestDist = Infinity;
  for (const site of SITES) {
    const d = Math.hypot(site.x - wx, site.y - wy);
    const reach = Math.max(site.r, pickRadius);
    if (d < reach && d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}

// One-line description of what a site holds, for the log and the chart.
export function describeHolding(site) {
  const parts = [site.holds.toLowerCase()];
  if (site.ore) parts.push(`ore ~${site.ore}`);
  if (site.credits) parts.push(`cache ${site.credits} cr`);
  if (site.fuel) parts.push(`he-3 +${site.fuel}`);
  if (site.shards) parts.push('shard signature');
  if (site.hazard) parts.push(`hazard: ${site.hazard}`);
  return parts.join(', ');
}
