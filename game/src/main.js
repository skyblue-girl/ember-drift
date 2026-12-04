// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, game over and survey complete.
//
// ?seed=N fixes the star map. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_COLLECT, EVENT_COMPLETE, EVENT_DOCK, EVENT_HIT, EVENT_OVER, EVENT_RESCUE, EVENT_SCAN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESCUE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // One-shot presses, read once a frame and spent on the first step of that frame.
  let queuedScan = false;
  let queuedRescue = false;
  let queuedClick = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    queuedScan = false;
    queuedRescue = false;
    queuedClick = null;
    screen = SCREEN_PLAY;
    announce('Playing. Chart 3 planets, collect 60 cargo, bank 150 credits.');
  }

  function endGame(failed) {
    screen = failed ? SCREEN_OVER : SCREEN_COMPLETE;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    announce(failed
      ? `Survey failed. ${world.state.credits} credits. Best ${best}.`
      : `Survey complete! ${world.state.credits} credits. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      announce(audio.toggleMute() ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_COMPLETE)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_SCAN) queuedScan = true;
    if (actions & ACTION_RESCUE) queuedRescue = true;
    const click = input.takeClick();
    if (click) queuedClick = renderer.screenToWorld(click.x, click.y);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { thrust: false, turn: 0, brake: false, scan: false, rescue: false, target: null });
      return;
    }
    const events = world.step(STEP, {
      thrust: input.thrusting(),
      turn: input.turn(),
      brake: input.braking(),
      scan: queuedScan,
      rescue: queuedRescue,
      target: queuedClick,
    });
    queuedScan = false;
    queuedRescue = false;
    queuedClick = null;
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_COLLECT) audio.collect();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Hull hit. ${Math.round(world.state.ship.hull)} hull left.`);
    }
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_RESCUE) announce('Rescue tug refuelled you: -25 credits.');
    if (events & EVENT_COMPLETE) {
      audio.complete();
      endGame(false);
    } else if (events & EVENT_OVER) {
      audio.over();
      endGame(true);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.setThrust(screen === SCREEN_PLAY && world.state.ship.thrusting);
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the hull cook unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
