// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from
// a fresh world for a fixed number of steps, steered by a simple autopilot (turn toward the goal,
// thrust when lined up, scan when in range, dock when the tank runs low), so the frame is what a
// short game really looks like and the same seed always gives the same frame. The end scene flies
// straight at the star Solara instead, as a hurried player might, and the hull cooks until the
// survey fails.
import { HAVEN, SHIP, STAR, STEP } from './config.js';
import { EVENT_COMPLETE, EVENT_OVER } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 40;
const END_LIMIT_SECONDS = 150;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Thrust and steering toward a world point, as the world's own autopilot does it. */
function steer(state, goalX, goalY) {
  const ship = state.ship;
  const dx = goalX - ship.x;
  const dy = goalY - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  const diff = angleDiff(want, ship.angle);
  return {
    thrust: Math.abs(diff) < 0.6 && dist > 60,
    turn: diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0,
    brake: false,
    scan: false,
    rescue: false,
    target: null,
  };
}

/** One step of the screenshot pilot: scan, collect, dock, in that order of need. */
function autopilot(state) {
  const ship = state.ship;
  const havenD = Math.hypot(ship.x - HAVEN.x, ship.y - HAVEN.y);
  const docked = { thrust: false, turn: 0, brake: true, scan: true, rescue: false, target: null };
  // Hold still while a scan runs.
  if (state.scan) return { thrust: false, turn: 0, brake: true, scan: false, rescue: false, target: null };
  // Low tank: go home, dock, refuel.
  if (ship.fuel < 28) {
    if (havenD < HAVEN.radius + SHIP.dockRange) return docked;
    return steer(state, HAVEN.x, HAVEN.y);
  }
  // The nearest planet not charted yet.
  let planet = null;
  let best = Infinity;
  for (const p of state.planets) {
    if (p.charted) continue;
    const d = Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius;
    if (d < best) { best = d; planet = p; }
  }
  if (planet) {
    if (best <= SHIP.scanRange) return { thrust: false, turn: 0, brake: true, scan: true, rescue: false, target: null };
    const dx = ship.x - planet.x;
    const dy = ship.y - planet.y;
    const len = Math.hypot(dx, dy) || 1;
    return steer(state, planet.x + (dx / len) * (planet.radius + 110), planet.y + (dy / len) * (planet.radius + 110));
  }
  // The nearest resource node a scan has revealed.
  let node = null;
  best = Infinity;
  for (const n of state.nodes) {
    if (!n.active || !n.visible) continue;
    const d = Math.hypot(ship.x - n.x, ship.y - n.y);
    if (d < best) { best = d; node = n; }
  }
  if (node) return steer(state, node.x, node.y);
  // Nothing left to do out here: dock and bank the cargo.
  if (havenD < HAVEN.radius + SHIP.dockRange) return docked;
  return steer(state, HAVEN.x, HAVEN.y);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, autopilot(world.state));
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const input = name === 'end' ? steer(world.state, STAR.x, STAR.y) : autopilot(world.state);
    const events = world.step(STEP, input);
    if (events & (EVENT_OVER | EVENT_COMPLETE)) break;
  }
  if (world.state.over) return { screen: SCREEN_OVER, best: world.state.credits };
  if (world.state.complete) return { screen: SCREEN_COMPLETE, best: world.state.credits };
  return { screen: SCREEN_PLAY, best: world.state.credits };
}
