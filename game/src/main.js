// Ember Drift — boot and the main loop.
// One job: own the canvas, the screens and the tick; everything else
// lives in world.js (state), render.js (drawing), input.js and audio.js.

import { WORLD, SHIP } from './config.js';
import { createWorld, stepWorld, doScan, doDock, doRescue, nearestScannable, nearestDock } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { createSfx } from './audio.js';
import { poseShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = createWorld();
const input = createInput(canvas);
const sfx = createSfx();

const shotParam = new URLSearchParams(window.location.search).get('shot');
const shotMode = shotParam ? Number(shotParam) : 0;

function resize() {
  // Leave room for the help line under the canvas so the frame is never
  // clipped top or bottom when the viewport is exactly 1280x720.
  const scale = Math.min(window.innerWidth / 1280, (window.innerHeight - 56) / 720, 1.4);
  canvas.width = Math.round(1280 * scale);
  canvas.height = Math.round(720 * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}
window.addEventListener('resize', resize);
resize();

function camera() {
  return {
    x: Math.max(0, Math.min(WORLD.width - canvas.width, world.ship.x - canvas.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - canvas.height, world.ship.y - canvas.height / 2)),
  };
}

// Steer the ship toward the clicked point: turn to face it, thrust while
// the nose is roughly on target, and cut thrust when close.
function autopilot(keys) {
  const t = keys.target;
  if (!t) return;
  const cam = camera();
  const wx = t.x + cam.x;
  const wy = t.y + cam.y;
  const dx = wx - world.ship.x;
  const dy = wy - world.ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 46) {
    keys.target = null;
    keys.thrust = false;
    return;
  }
  const want = Math.atan2(dy, dx);
  let diff = want - world.ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  keys.left = diff < -0.08;
  keys.right = diff > 0.08;
  keys.thrust = Math.abs(diff) < 0.5 && world.ship.fuel > 0;
}

function handleActions() {
  const keys = input.keys;
  if (input.wasPressed('Enter')) {
    if (world.screen === 'title' || world.screen === 'won') {
      const fresh = createWorld();
      Object.assign(world, fresh);
      world.screen = 'playing';
    } else if (world.screen === 'lost') {
      const fresh = createWorld();
      Object.assign(world, fresh);
      world.screen = 'playing';
    }
  }
  if (input.wasPressed('KeyP')) {
    if (world.screen === 'playing') world.screen = 'paused';
    else if (world.screen === 'paused') world.screen = 'playing';
  }
  if (input.wasPressed('KeyM')) {
    const muted = sfx.toggleMute();
    document.getElementById('mute-state').textContent = muted ? 'muted' : 'sound on';
  }
  if (world.screen !== 'playing') return;
  if (input.wasPressed('KeyE')) {
    if (nearestDock(world)) {
      doDock(world);
      sfx.dock();
    } else if (nearestScannable(world)) {
      doScan(world);
      sfx.scan();
    }
  }
  if (input.wasPressed('KeyR')) {
    const stranded = world.ship.hull <= 0 || world.ship.fuel <= 0;
    if (stranded || world.screen === 'lost') {
      doRescue(world);
      sfx.rescue();
    }
  }
}

let last = performance.now();
let hullBefore = world.ship.hull;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleActions();
  if (world.screen === 'playing') {
    autopilot(input.keys);
    stepWorld(world, input.keys, dt);
    if (world.ship.hull < hullBefore) sfx.hit();
    hullBefore = world.ship.hull;
    sfx.setThrust(world.ship.thrusting);
    if (world.screen === 'won') sfx.win();
  } else {
    sfx.setThrust(false);
    world.time += dt;
  }
  render(ctx, world, canvas.width, canvas.height);
  input.clearPressed();
  requestAnimationFrame(frame);
}

if (shotMode >= 1 && shotMode <= 3) {
  // Screenshot pose: set the scene once and paint a single still frame.
  poseShot(world, shotMode);
  world.time = 6.5;
  render(ctx, world, canvas.width, canvas.height);
  document.title = `Ember Drift — shot ${shotMode}`;
} else {
  requestAnimationFrame(frame);
}
