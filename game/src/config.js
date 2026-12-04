// Every tuning number, colour and place in one place. The world is a
// fixed 4800x3200 star map; the renderer shows a 1280x720 window of it
// through a camera that follows the ship, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 4800, height: 3200 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  turnSpeed: 3.4,
  thrust: 340,
  brake: 3.0,
  maxSpeed: 420,
  fuelBurn: 5.2,
  fuelTank: 100,
  hullMax: 100,
  scanRange: 260,
  collectRange: 34,
  dockRange: 150,
};

export const START = { x: 700, y: 1600, angle: -Math.PI / 2 };

/** Fuel, hull and time pressure: thrust is the only thing that burns fuel. */
export const FUEL = { burnPerSecond: 5.2, scanCost: 2, rescueCost: 25 };

/** What a full survey pays, in credits, on top of cargo sold. */
export const SCORE = { chartBonus: 25, surveyBonus: 150, timeBonusPerMinute: 0 };

/** The three mission objectives. Completing all three ends the survey. */
export const OBJECTIVES = [
  { id: 'chart', text: 'Chart 3 planets', target: 3 },
  { id: 'cargo', text: 'Collect 60 cargo', target: 60 },
  { id: 'credits', text: 'Bank 150 credits', target: 150 },
];

// Planets and sites of the Ember Belt. x/y are world coordinates,
// radius is drawn size, resource is what a scan finds there, and
// yield is how many cargo units its nodes hold in total.
export const PLANETS = [
  { id: 'thessa', name: 'Thessa', kind: 'ice', x: 1150, y: 700, radius: 86, color: '#9fd8ef', dark: '#5d8fa8', resource: 'Xenocrystal', yield: 34, blurb: 'Frozen methane seas hide crystal veins.' },
  { id: 'varkesh', name: 'Varkesh', kind: 'desert', x: 2150, y: 520, radius: 104, color: '#e0a458', dark: '#9c6b2f', resource: 'Titanium', yield: 30, blurb: 'Dune seas, rich in buried ore.' },
  { id: 'mirell', name: 'Mirell', kind: 'ocean', x: 3300, y: 900, radius: 96, color: '#4f9fd8', dark: '#2c5f8a', resource: 'Helium-3', yield: 30, blurb: 'Storm oceans skimmed for light gas.' },
  { id: 'korvath', name: 'Korvath', kind: 'volcanic', x: 3950, y: 2050, radius: 78, color: '#d85a3c', dark: '#7e2f1c', resource: 'Titanium', yield: 26, blurb: 'Lava flows crack open fresh ore.' },
  { id: 'lumen', name: 'Lumen Station', kind: 'station', x: 2700, y: 1750, radius: 62, color: '#c9d4e0', dark: '#6d7d8f', resource: 'Data cores', yield: 22, blurb: 'A derelict relay, its cores intact.' },
  { id: 'nyx', name: 'Nyx', kind: 'rogue', x: 800, y: 2600, radius: 70, color: '#8a7fd8', dark: '#4a3f8a', resource: 'Ancient artifact', yield: 18, blurb: 'Something old sleeps in the dark.' },
];

export const STAR = { x: 2400, y: 1600, radius: 170, heatRange: 420, heatDamage: 14 };
export const HAVEN = { x: 700, y: 1600, radius: 54 };

export const ASTEROIDS = { count: 46, beltX: 3000, beltY: 1450, beltRX: 900, beltRY: 260, minR: 10, maxR: 26 };

export const POOL_NODES = 96;
export const POOL_PARTICLES = 160;
export const POOL_ASTEROIDS = 64;

export const PALETTE = {
  backdrop: '#05070f',
  sky: '#0a0f22',
  panel: 'rgba(13, 20, 38, 0.82)',
  panelEdge: '#2c3a5e',
  text: '#e8eef7',
  muted: '#93a1bd',
  gold: '#f2c94c',
  cyan: '#4fc3f7',
  green: '#5fd68a',
  red: '#e5534b',
  fuel: '#ffb347',
  hull: '#5fd68a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey is kept between visits (this browser only). */
export const BEST_KEY = 'ember-drift.best';
