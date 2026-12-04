// The game's rules and state, with no drawing and no browser in it:
// the ship, the star map, scanning, harvesting, fuel, hull, the
// discovery log and the mission objectives. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.

import { ASTEROIDS, FUEL, HAVEN, OBJECTIVES, PLANETS, POOL_ASTEROIDS, POOL_NODES, POOL_PARTICLES, SHIP, STAR, START, WORLD } from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_COLLECT = 2;
export const EVENT_HIT = 4;
export const EVENT_DOCK = 8;
export const EVENT_OVER = 16;
export const EVENT_COMPLETE = 32;
export const EVENT_RESCUE = 64;

export const CREDIT_VALUE = {
  'Helium-3': 3,
  Titanium: 2,
  Xenocrystal: 4,
  'Data cores': 5,
  'Ancient artifact': 8,
};

const SCAN_SECONDS = 1.2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createWorld(random) {
  const ship = { x: START.x, y: START.y, vx: 0, vy: 0, angle: START.angle, fuel: SHIP.fuelTank, hull: SHIP.hullMax, invulnerable: 0, thrusting: false };
  const planets = PLANETS.map((p) => ({ ...p, charted: false, scanned: false, cleared: false }));
  const nodes = [];
  for (let i = 0; i < POOL_NODES; i += 1) nodes.push({ active: false, visible: false, planet: 0, x: 0, y: 0, vx: 0, vy: 0, amount: 0, resource: '', radius: 7 });
  const asteroids = [];
  for (let i = 0; i < POOL_ASTEROIDS; i += 1) asteroids.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 0, angle: 0, spin: 0, verts: [] });
  const particles = [];
  for (let i = 0; i < POOL_PARTICLES; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#fff' });
  const log = [];
  const state = {
    ship, planets, nodes, asteroids, particles, log,
    credits: 0, cargo: 0, cargoByResource: {}, charted: 0, discoveries: 0,
    elapsed: 0, scan: null, target: null, docked: false,
    objectives: OBJECTIVES.map((o) => ({ ...o, done: false })),
    complete: false, over: false, stranded: false, rescued: 0,
  };

  function addLog(text) {
    const mins = Math.floor(state.elapsed / 60);
    const secs = Math.floor(state.elapsed % 60);
    log.unshift({ t: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, text });
    if (log.length > 9) log.pop();
  }

  function freeNode() {
    for (let i = 0; i < nodes.length; i += 1) if (!nodes[i].active) return nodes[i];
    return null;
  }

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (!p) return;
      const a = random() * Math.PI * 2;
      const s = speed * (0.4 + random() * 0.8);
      p.active = true; p.x = x; p.y = y;
      p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s;
      p.life = 0; p.max = 0.5 + random() * 0.5; p.size = 2 + random() * 2; p.color = color;
    }
  }

  function reset() {
    ship.x = START.x; ship.y = START.y; ship.vx = 0; ship.vy = 0; ship.angle = START.angle;
    ship.fuel = SHIP.fuelTank; ship.hull = SHIP.hullMax; ship.invulnerable = 0; ship.thrusting = false;
    for (const p of planets) { p.charted = false; p.scanned = false; p.cleared = false; }
    for (const n of nodes) n.active = false;
    for (const a of asteroids) a.active = false;
    for (const p of particles) p.active = false;
    log.length = 0;
    state.credits = 0; state.cargo = 0; state.cargoByResource = {};
    state.charted = 0; state.discoveries = 0; state.elapsed = 0;
    state.scan = null; state.target = null; state.docked = false;
    state.complete = false; state.over = false; state.stranded = false; state.rescued = 0;
    for (const o of state.objectives) o.done = false;
    // Resource nodes orbit their planets, hidden until the planet is scanned.
    let nodeIndex = 0;
    for (let pi = 0; pi < planets.length; pi += 1) {
      const planet = planets[pi];
      let left = planet.yield;
      while (left > 0 && nodeIndex < nodes.length) {
        const node = nodes[nodeIndex];
        nodeIndex += 1;
        const amount = Math.min(left, 2 + Math.floor(random() * 3));
        left -= amount;
        const a = random() * Math.PI * 2;
        const d = planet.radius + 46 + random() * 130;
        node.active = true; node.visible = false; node.planet = pi;
        node.x = planet.x + Math.cos(a) * d; node.y = planet.y + Math.sin(a) * d;
        node.vx = Math.cos(a + Math.PI / 2) * 6; node.vy = Math.sin(a + Math.PI / 2) * 6;
        node.amount = amount; node.resource = planet.resource; node.radius = 7;
      }
    }
    // The asteroid belt between Mirell and Korvath.
    for (let i = 0; i < ASTEROIDS.count; i += 1) {
      const a = asteroids[i];
      const ang = random() * Math.PI * 2;
      const rx = ASTEROIDS.beltRX * (0.75 + random() * 0.5);
      const ry = ASTEROIDS.beltRY * (0.75 + random() * 0.5);
      a.active = true;
      a.x = ASTEROIDS.beltX + Math.cos(ang) * rx;
      a.y = ASTEROIDS.beltY + Math.sin(ang) * ry;
      a.vx = -Math.sin(ang) * (8 + random() * 10);
      a.vy = Math.cos(ang) * (8 + random() * 10);
      a.radius = ASTEROIDS.minR + random() * (ASTEROIDS.maxR - ASTEROIDS.minR);
      a.angle = random() * Math.PI * 2;
      a.spin = (random() - 0.5) * 0.6;
      a.verts = [];
      const n = 7 + Math.floor(random() * 3);
      for (let v = 0; v < n; v += 1) a.verts.push(0.72 + random() * 0.45);
    }
    addLog('Survey launched from Haven Station.');
    addLog('Chart planets, harvest cargo, bank credits.');
  }

  function nearestPlanet(range) {
    let best = null;
    let bestD = range;
    for (let i = 0; i < planets.length; i += 1) {
      const p = planets[i];
      const dx = ship.x - p.x;
      const dy = ship.y - p.y;
      const d = Math.hypot(dx, dy) - p.radius;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function checkObjectives() {
    const values = { chart: state.charted, cargo: state.cargo, credits: state.credits };
    let changed = false;
    for (const o of state.objectives) {
      if (!o.done && values[o.id] >= o.target) {
        o.done = true;
        changed = true;
        addLog(`Objective complete: ${o.text}.`);
      }
    }
    if (changed && state.objectives.every((o) => o.done) && !state.complete) {
      state.complete = true;
      state.credits += 150;
      addLog('Survey complete! +150 credits bonus.');
      return EVENT_COMPLETE;
    }
    return 0;
  }

  function dock() {
    const dx = ship.x - HAVEN.x;
    const dy = ship.y - HAVEN.y;
    if (Math.hypot(dx, dy) > HAVEN.radius + SHIP.dockRange) return 0;
    let sold = 0;
    for (const [resource, amount] of Object.entries(state.cargoByResource)) {
      sold += amount * (CREDIT_VALUE[resource] || 2);
    }
    state.credits += sold;
    state.cargo = 0;
    state.cargoByResource = {};
    ship.fuel = SHIP.fuelTank;
    ship.hull = SHIP.hullMax;
    ship.vx = 0; ship.vy = 0;
    state.docked = true;
    addLog(sold > 0 ? `Docked at Haven: sold cargo for ${sold} credits. Fuel and hull restored.` : 'Docked at Haven: fuel and hull restored.');
    burst(ship.x, ship.y, '#5fd68a', 10, 60);
    return EVENT_DOCK | checkObjectives();
  }

  function rescue() {
    if (state.credits < FUEL.rescueCost) {
      state.over = true;
      state.stranded = true;
      addLog('Stranded: no fuel, no credits for rescue.');
      return EVENT_OVER;
    }
    state.credits -= FUEL.rescueCost;
    ship.fuel = SHIP.fuelTank * 0.5;
    state.rescued += 1;
    addLog(`Rescue tug refuelled you: -${FUEL.rescueCost} credits.`);
    return EVENT_RESCUE;
  }

  /**
   * One fixed step. input: { thrust, turn (-1/0/1), brake, scan, dock,
   * rescue, target } where scan/dock/rescue are one-shot presses.
   */
  function step(dt, input) {
    let events = 0;
    if (state.complete || state.over) return events;
    state.elapsed += dt;

    // Mouse autopilot: steer toward the clicked point, cancel on manual input.
    if (input.target) state.target = input.target;
    if (input.thrust || input.turn !== 0 || input.brake) state.target = null;
    let thrust = input.thrust;
    let turn = input.turn;
    if (state.target) {
      const dx = state.target.x - ship.x;
      const dy = state.target.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 48) {
        state.target = null;
      } else {
        const want = Math.atan2(dy, dx);
        const diff = angleDiff(want, ship.angle);
        turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
        thrust = Math.abs(diff) < 0.6 && dist > 60;
      }
    }

    if (turn !== 0) ship.angle += turn * SHIP.turnSpeed * dt;
    if (input.brake) {
      const damp = Math.max(0, 1 - SHIP.brake * dt);
      ship.vx *= damp; ship.vy *= damp;
    }
    ship.thrusting = false;
    if (thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - FUEL.burnPerSecond * dt);
      ship.thrusting = true;
      if (random() < 0.6) {
        const p = freeParticle();
        if (p) {
          const back = ship.angle + Math.PI;
          p.active = true;
          p.x = ship.x + Math.cos(back) * 18; p.y = ship.y + Math.sin(back) * 18;
          p.vx = Math.cos(back) * 90 + (random() - 0.5) * 30;
          p.vy = Math.sin(back) * 90 + (random() - 0.5) * 30;
          p.life = 0; p.max = 0.35; p.size = 2.5; p.color = '#ffb347';
        }
      }
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = clamp(ship.x + ship.vx * dt, 40, WORLD.width - 40);
    ship.y = clamp(ship.y + ship.vy * dt, 40, WORLD.height - 40);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // The star burns: drift too close and the hull cooks.
    const starD = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
    if (starD < STAR.radius + STAR.heatRange) {
      ship.hull -= STAR.heatDamage * dt;
      if (ship.invulnerable === 0 && random() < dt * 2) addLog('Warning: hull overheating near Solara!');
    }

    // Scan: hold E near an uncharted planet to chart it.
    if (input.scan) {
      const planet = nearestPlanet(SHIP.scanRange);
      const havenD = Math.hypot(ship.x - HAVEN.x, ship.y - HAVEN.y);
      if (planet && !planet.charted && !state.scan) {
        state.scan = { planet, t: 0 };
        addLog(`Scanning ${planet.name}...`);
      } else if (havenD < HAVEN.radius + SHIP.dockRange) {
        events |= dock();
      }
    }
    if (state.scan) {
      const planet = state.scan.planet;
      const dx = ship.x - planet.x;
      const dy = ship.y - planet.y;
      if (Math.hypot(dx, dy) - planet.radius > SHIP.scanRange + 40) {
        state.scan = null;
        addLog('Scan interrupted: out of range.');
      } else {
        state.scan.t += dt;
        ship.fuel = Math.max(0, ship.fuel - (FUEL.scanCost / SCAN_SECONDS) * dt);
        if (state.scan.t >= SCAN_SECONDS) {
          planet.charted = true;
          planet.scanned = true;
          state.charted += 1;
          state.discoveries += 1;
          for (const n of nodes) if (n.active && n.planet === planets.indexOf(planet)) n.visible = true;
          addLog(`Charted ${planet.name}: ${planet.resource} found. ${planet.blurb}`);
          burst(planet.x, planet.y, '#4fc3f7', 14, 120);
          state.scan = null;
          events |= EVENT_SCAN;
          events |= checkObjectives();
        }
      }
    }

    // Harvest visible resource nodes by flying through them.
    for (const n of nodes) {
      if (!n.active || !n.visible) continue;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      const dx = ship.x - n.x;
      const dy = ship.y - n.y;
      if (dx * dx + dy * dy < (SHIP.collectRange + n.radius) * (SHIP.collectRange + n.radius)) {
        n.active = false;
        n.visible = false;
        state.cargo += n.amount;
        state.cargoByResource[n.resource] = (state.cargoByResource[n.resource] || 0) + n.amount;
        burst(n.x, n.y, '#f2c94c', 8, 70);
        events |= EVENT_COLLECT;
        const planet = planets[n.planet];
        const left = nodes.some((m) => m.active && m.planet === n.planet);
        if (!left && !planet.cleared) {
          planet.cleared = true;
          addLog(`Cleared the ${planet.resource} field around ${planet.name}.`);
        }
        events |= checkObjectives();
      }
    }

    // Asteroids drift and hurt.
    for (const a of asteroids) {
      if (!a.active) continue;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.x < 0) a.x += WORLD.width;
      if (a.x > WORLD.width) a.x -= WORLD.width;
      if (a.y < 0) a.y += WORLD.height;
      if (a.y > WORLD.height) a.y -= WORLD.height;
      const dx = ship.x - a.x;
      const dy = ship.y - a.y;
      const rr = a.radius + SHIP.radius;
      if (dx * dx + dy * dy < rr * rr && ship.invulnerable === 0) {
        ship.hull -= 12;
        ship.invulnerable = 1.5;
        ship.vx = (dx / (Math.hypot(dx, dy) || 1)) * 180;
        ship.vy = (dy / (Math.hypot(dx, dy) || 1)) * 180;
        burst(ship.x, ship.y, '#e5534b', 12, 110);
        addLog('Hull hit by an asteroid! -12 hull.');
        events |= EVENT_HIT;
      }
    }

    // Particles fade.
    for (const p of particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.max) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    if (input.rescue && ship.fuel <= 0) events |= rescue();

    if (ship.hull <= 0) {
      ship.hull = 0;
      state.over = true;
      burst(ship.x, ship.y, '#e5534b', 24, 160);
      addLog('Hull breached. The Kestrel is lost.');
      events |= EVENT_OVER;
    }
    if (state.complete) events |= EVENT_COMPLETE;
    return events;
  }

  reset();
  return { state, reset, step, dock, rescue, nearestPlanet };
}
