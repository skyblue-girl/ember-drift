// Ember Drift — deterministic screenshot poses.
// One job: put the world into a photogenic state for ?shot=1, 2 or 3 so
// the screenshots are real renders of the game's own code.

import { BODIES } from './config.js';

function body(id) {
  return BODIES.find((b) => b.id === id);
}

function seedNodes(world, bodyId, amounts) {
  const b = BODIES.find((item) => item.id === bodyId);
  world.charted.add(bodyId);
  amounts.forEach((amount, i) => {
    const angle = (i / amounts.length) * Math.PI * 2 + 0.6;
    const dist = b.r + 80 + i * 26;
    world.nodes.push({
      x: b.x + Math.cos(angle) * dist,
      y: b.y + Math.sin(angle) * dist,
      amount,
      born: 0,
      seed: 0.2 + i * 0.3,
    });
  });
}

// Shot 1 — the title screen: the Kestrel lifting off Haven with the belt
// and Solara behind it.
function poseTitle(world) {
  world.screen = 'title';
  const haven = body('haven');
  world.ship.x = haven.x + 40;
  world.ship.y = haven.y - 220;
  world.ship.angle = -Math.PI / 2 + 0.35;
  world.ship.fuel = 100;
  world.ship.hull = 100;
  world.ship.credits = 40;
  world.ship.cargo = 0;
}

// Shot 2 — mid-survey: two worlds charted, cargo nodes glittering off
// Mirell, the belt in the distance.
function posePlay(world) {
  world.screen = 'playing';
  const mirell = body('mirell');
  world.ship.x = mirell.x + 260;
  world.ship.y = mirell.y - 190;
  world.ship.angle = Math.PI * 0.75;
  world.ship.vx = -28;
  world.ship.vy = 18;
  world.ship.fuel = 71;
  world.ship.hull = 88;
  world.ship.heat = 12;
  world.ship.cargo = 34;
  world.ship.credits = 86;
  world.ship.thrusting = true;
  world.charted.add('cinder');
  seedNodes(world, 'mirell', [6, 6, 6]);
  world.log.push('Charted Mirell — a teal ocean world under permanent storm cloud. 18 cargo loose nearby.');
  world.log.push('Harvested 6 cargo. Hold: 34.');
  if (world.log.length > 6) world.log.splice(0, world.log.length - 6);
}

// Shot 3 — the win screen: survey complete, hold full, credits banked.
function poseWin(world) {
  world.screen = 'won';
  world.won = true;
  const karth = body('karth');
  world.ship.x = karth.x + 300;
  world.ship.y = karth.y - 160;
  world.ship.angle = Math.PI * 0.6;
  world.ship.fuel = 54;
  world.ship.hull = 92;
  world.ship.heat = 0;
  world.ship.cargo = 62;
  world.ship.credits = 172;
  world.charted.add('cinder');
  world.charted.add('mirell');
  world.charted.add('karth');
  world.charted.add('voss');
  world.stats.scanned = 4;
  world.stats.collected = 9;
  world.stats.docked = 2;
  world.log.push('Survey complete — the Ember Belt is charted and the hold is full.');
  if (world.log.length > 6) world.log.splice(0, world.log.length - 6);
}

export function poseShot(world, n) {
  if (n === 1) poseTitle(world);
  else if (n === 2) posePlay(world);
  else poseWin(world);
}
