// Ember Drift — world state and the simulation step.
// One job: own the ship, the bodies, the belt and the cargo nodes, and
// advance them one tick at a time. No drawing and no sound in here.

import { WORLD, SHIP, GOAL, ECONOMY, BODIES, SCAN_RANGE, DOCK_RANGE, NODE_RADIUS, NODE_PICKUP } from './config.js';
import { mulberry32, range, makeRockShape, makeStars } from './random.js';

export function createWorld() {
  const rng = mulberry32(WORLD.seed);
  const rocks = [];
  for (let i = 0; i < WORLD.beltRocks; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, WORLD.beltInner, WORLD.beltOuter);
    rocks.push({
      x: WORLD.starX + Math.cos(angle) * dist,
      y: WORLD.starY + Math.sin(angle) * dist,
      r: range(rng, 12, 34),
      spin: range(rng, -0.5, 0.5),
      rot: rng() * Math.PI * 2,
      shape: makeRockShape(rng, 1),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
    });
  }
  const haven = BODIES.find((b) => b.id === 'haven');
  return {
    time: 0,
    screen: 'title',
    ship: {
      x: haven.x, y: haven.y - 130, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, heat: 0,
      cargo: 0, credits: ECONOMY.startCredits, thrusting: false,
    },
    charted: new Set(),
    nodes: [],
    rocks,
    stars: makeStars(rng, 320, WORLD.width, WORLD.height),
    log: ['Survey ship SV Kestrel clear of Haven Station.',
      'Chart 3 worlds, haul 60 cargo and bank 150 credits.'],
    message: '',
    messageUntil: 0,
    scanPulse: 0,
    scanTarget: null,
    won: false,
    over: false,
    stats: { scanned: 0, collected: 0, docked: 0, rescued: 0 },
  };
}

function clampToWorld(world) {
  const s = world.ship;
  const m = 60;
  if (s.x < m) { s.x = m; s.vx = Math.abs(s.vx) * 0.4; }
  if (s.x > WORLD.width - m) { s.x = WORLD.width - m; s.vx = -Math.abs(s.vx) * 0.4; }
  if (s.y < m) { s.y = m; s.vy = Math.abs(s.vy) * 0.4; }
  if (s.y > WORLD.height - m) { s.y = WORLD.height - m; s.vy = -Math.abs(s.vy) * 0.4; }
}

function nearBody(world, x, y, rangePx) {
  let best = null;
  let bestDist = Infinity;
  for (const b of BODIES) {
    const d = Math.hypot(b.x - x, b.y - y) - b.r;
    if (d < rangePx && d < bestDist) { best = b; bestDist = d; }
  }
  return best;
}

export function nearestScannable(world) {
  const s = world.ship;
  const b = nearBody(world, s.x, s.y, SCAN_RANGE);
  if (!b || b.kind === 'station') return null;
  return b;
}

export function nearestDock(world) {
  const s = world.ship;
  const haven = BODIES.find((b) => b.id === 'haven');
  const d = Math.hypot(haven.x - s.x, haven.y - s.y) - haven.r;
  return d < DOCK_RANGE ? haven : null;
}

function say(world, text) {
  world.log.push(text);
  if (world.log.length > 6) world.log.shift();
}

function flash(world, text) {
  world.message = text;
  world.messageUntil = world.time + 2.4;
}

function dropNodes(world, body) {
  const rng = mulberry32(WORLD.seed + body.x + body.y);
  const left = body.yield;
  const count = 3 + Math.floor(rng() * 2);
  const each = Math.max(2, Math.round(left / count));
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rng();
    const dist = body.r + 70 + rng() * 90;
    world.nodes.push({
      x: body.x + Math.cos(angle) * dist,
      y: body.y + Math.sin(angle) * dist,
      amount: each,
      born: world.time,
      seed: rng(),
    });
  }
}

export function doScan(world) {
  const body = nearestScannable(world);
  if (!body) { flash(world, 'Nothing in scan range — fly closer to a world.'); return; }
  if (world.charted.has(body.id)) {
    flash(world, `${body.name} is already charted.`);
    return;
  }
  world.charted.add(body.id);
  world.stats.scanned += 1;
  world.scanPulse = 1;
  world.scanTarget = body;
  dropNodes(world, body);
  say(world, `Charted ${body.name} — ${body.blurb}. ${body.yield} cargo loose nearby.`);
  flash(world, `${body.name} charted! ${world.charted.size} of ${GOAL.charted} worlds.`);
}

export function doDock(world) {
  const haven = nearestDock(world);
  if (!haven) { flash(world, 'Haven Station is out of dock range.'); return; }
  const s = world.ship;
  // Arriving at Haven with a full hold and a fat account completes the
  // survey — check before the cargo is sold off.
  checkWin(world);
  if (world.won) return;
  const lines = [];
  if (s.cargo > 0) {
    const pay = s.cargo * ECONOMY.pricePerCargo;
    s.credits += pay;
    lines.push(`sold ${s.cargo} cargo for ${pay} credits`);
    s.cargo = 0;
  }
  if (s.fuel < SHIP.fuelMax && s.credits >= ECONOMY.refuelCost) {
    s.credits -= ECONOMY.refuelCost;
    s.fuel = SHIP.fuelMax;
    lines.push('tanks refilled');
  } else if (s.fuel < SHIP.fuelMax) {
    lines.push('not enough credits to refuel');
  }
  if (s.hull < SHIP.hullMax && s.credits >= ECONOMY.repairCost) {
    s.credits -= ECONOMY.repairCost;
    s.hull = SHIP.hullMax;
    lines.push('hull patched');
  } else if (s.hull < SHIP.hullMax) {
    lines.push('not enough credits for repairs');
  }
  world.stats.docked += 1;
  say(world, lines.length ? `Docked at Haven: ${lines.join(', ')}.` : 'Docked at Haven — nothing to trade.');
  flash(world, 'Docked at Haven Station.');
  checkWin(world);
}

export function doRescue(world) {
  const s = world.ship;
  if (s.credits < SHIP.rescueCost) {
    flash(world, `Rescue costs ${SHIP.rescueCost} credits — you have ${s.credits}.`);
    return;
  }
  s.credits -= SHIP.rescueCost;
  const haven = BODIES.find((b) => b.id === 'haven');
  s.x = haven.x;
  s.y = haven.y - 130;
  s.vx = 0;
  s.vy = 0;
  s.angle = -Math.PI / 2;
  s.hull = SHIP.rescueHull;
  s.fuel = SHIP.rescueFuel;
  s.heat = 0;
  world.stats.rescued += 1;
  world.over = false;
  world.screen = 'playing';
  say(world, `Rescue tug hauled the Kestrel back to Haven (${SHIP.rescueCost} credits).`);
  flash(world, 'Rescued — back at Haven Station.');
}

function checkWin(world) {
  const s = world.ship;
  if (!world.won && world.charted.size >= GOAL.charted && s.cargo >= GOAL.cargo && s.credits >= GOAL.credits) {
    world.won = true;
    world.screen = 'won';
    say(world, 'Survey complete — the Ember Belt is charted and the hold is full.');
  }
}

function stepShip(world, keys, dt) {
  const s = world.ship;
  if (keys.left) s.angle -= SHIP.turn * dt;
  if (keys.right) s.angle += SHIP.turn * dt;
  s.thrusting = false;
  if (keys.thrust && s.fuel > 0) {
    s.thrusting = true;
    s.vx += Math.cos(s.angle) * SHIP.thrust * dt;
    s.vy += Math.sin(s.angle) * SHIP.thrust * dt;
    s.fuel = Math.max(0, s.fuel - SHIP.fuelBurn * dt);
  }
  if (keys.brake) {
    s.vx -= s.vx * SHIP.brake * dt;
    s.vy -= s.vy * SHIP.brake * dt;
    if (s.fuel > 0) s.fuel = Math.max(0, s.fuel - SHIP.fuelBurn * 0.3 * dt);
  }
  const damp = Math.exp(-SHIP.drag * dt);
  s.vx *= damp;
  s.vy *= damp;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > SHIP.maxSpeed) {
    s.vx = (s.vx / speed) * SHIP.maxSpeed;
    s.vy = (s.vy / speed) * SHIP.maxSpeed;
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  clampToWorld(world);
}

function stepHeat(world, dt) {
  const s = world.ship;
  const d = Math.hypot(WORLD.starX - s.x, WORLD.starY - s.y);
  if (d < WORLD.heatRadius) {
    s.heat = Math.min(SHIP.heatMax, s.heat + SHIP.heatGain * (1 - d / WORLD.heatRadius) * dt);
  } else {
    s.heat = Math.max(0, s.heat - SHIP.heatCool * dt);
  }
  if (s.heat >= SHIP.heatMax) {
    s.hull -= SHIP.heatDamage * dt;
    if (world.time - (world.lastHeatWarn || 0) > 3) {
      world.lastHeatWarn = world.time;
      say(world, 'Warning — Solara is cooking the hull!');
    }
  }
}

function stepRocks(world, dt) {
  const s = world.ship;
  for (const rock of world.rocks) {
    rock.rot += rock.spin * dt;
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    const dx = rock.x - WORLD.starX;
    const dy = rock.y - WORLD.starY;
    const d = Math.hypot(dx, dy);
    if (d < WORLD.beltInner - 40 || d > WORLD.beltOuter + 40) {
      rock.vx = -rock.vx * 0.5;
      rock.vy = -rock.vy * 0.5;
      rock.x = WORLD.starX + (dx / d) * Math.min(Math.max(d, WORLD.beltInner), WORLD.beltOuter);
      rock.y = WORLD.starY + (dy / d) * Math.min(Math.max(d, WORLD.beltInner), WORLD.beltOuter);
    }
    const hit = Math.hypot(rock.x - s.x, rock.y - s.y);
    if (hit < rock.r + SHIP.radius) {
      const nx = (s.x - rock.x) / (hit || 1);
      const ny = (s.y - rock.y) / (hit || 1);
      s.vx = nx * 180 + s.vx * 0.2;
      s.vy = ny * 180 + s.vy * 0.2;
      s.x = rock.x + nx * (rock.r + SHIP.radius + 2);
      s.y = rock.y + ny * (rock.r + SHIP.radius + 2);
      s.hull -= 7;
      say(world, 'Hull strike — asteroid impact!');
      flash(world, 'Asteroid hit! Hull damaged.');
    }
  }
}

function stepNodes(world) {
  const s = world.ship;
  for (let i = world.nodes.length - 1; i >= 0; i--) {
    const n = world.nodes[i];
    if (Math.hypot(n.x - s.x, n.y - s.y) < NODE_PICKUP) {
      s.cargo += n.amount;
      world.stats.collected += 1;
      say(world, `Harvested ${n.amount} cargo. Hold: ${s.cargo}.`);
      world.nodes.splice(i, 1);
      checkWin(world);
    }
  }
}

export function stepWorld(world, keys, dt) {
  if (world.screen !== 'playing') return;
  world.time += dt;
  world.scanPulse = Math.max(0, world.scanPulse - dt * 0.8);
  stepShip(world, keys, dt);
  stepHeat(world, dt);
  stepRocks(world, dt);
  stepNodes(world);
  if (world.ship.hull <= 0 && !world.over) {
    world.ship.hull = 0;
    world.over = true;
    world.screen = 'lost';
    say(world, 'Hull breached — the Kestrel is dead in the water.');
  }
}
