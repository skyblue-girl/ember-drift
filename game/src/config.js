// Ember Drift — tuning constants and the survey map.
// One job: every number and named place the rest of the game reads.

export const WORLD = {
  width: 5200,
  height: 3400,
  starX: 2600,
  starY: 1700,
  starRadius: 220,
  heatRadius: 560,
  beltInner: 720,
  beltOuter: 1020,
  beltRocks: 72,
  seed: 20261204,
};

export const SHIP = {
  radius: 14,
  thrust: 300,
  turn: 3.4,
  brake: 3.2,
  maxSpeed: 330,
  drag: 0.35,
  fuelMax: 100,
  fuelBurn: 5.5,
  hullMax: 100,
  heatMax: 100,
  heatGain: 34,
  heatCool: 14,
  heatDamage: 9,
  rescueCost: 25,
  rescueHull: 60,
  rescueFuel: 60,
};

export const GOAL = {
  charted: 3,
  cargo: 60,
  credits: 150,
};

export const ECONOMY = {
  pricePerCargo: 3,
  refuelCost: 10,
  repairCost: 15,
  startCredits: 40,
};

// Planets and sites. `yield` is the cargo a scan shakes loose around the body.
export const BODIES = [
  { id: 'cinder', name: 'Cinder', kind: 'planet', x: 700, y: 700, r: 72, yield: 14,
    color: '#e0643a', deep: '#7a2a12', blurb: 'a scorched rock world, its canyons glittering with ore' },
  { id: 'mirell', name: 'Mirell', kind: 'planet', x: 1500, y: 2700, r: 96, yield: 18,
    color: '#2fb8a6', deep: '#0d4f4a', blurb: 'a teal ocean world under permanent storm cloud' },
  { id: 'voss', name: 'Voss', kind: 'planet', x: 4400, y: 600, r: 80, yield: 16,
    color: '#a8d8f0', deep: '#3d6a8a', blurb: 'an ice world, its glaciers hiding old supply caches' },
  { id: 'karth', name: 'Karth', kind: 'planet', x: 3800, y: 2600, r: 112, yield: 20,
    color: '#d9a45b', deep: '#7a5a22', blurb: 'a desert giant ringed by dust and derelict rigs' },
  { id: 'nyx', name: 'Nyx', kind: 'planet', x: 2600, y: 300, r: 60, yield: 12,
    color: '#9a6ee8', deep: '#3d2370', blurb: 'a violet twilight world that never sees Solara rise' },
  { id: 'ostra', name: 'Ostra', kind: 'planet', x: 900, y: 1850, r: 86, yield: 15,
    color: '#7fc24a', deep: '#2f5a1a', blurb: 'a green garden world, quiet and overgrown' },
  { id: 'haven', name: 'Haven Station', kind: 'station', x: 2600, y: 2950, r: 46, yield: 0,
    color: '#ffd166', deep: '#8a6a10', blurb: 'home base — sell cargo, refuel and repair here' },
  { id: 'vesper', name: 'Vesper Wreck', kind: 'wreck', x: 4550, y: 1700, r: 54, yield: 22,
    color: '#c8c8d8', deep: '#55556a', blurb: 'a derelict survey ship, its hold still sealed' },
];

export const SCAN_RANGE = 320;
export const DOCK_RANGE = 190;
export const NODE_RADIUS = 11;
export const NODE_PICKUP = 30;
