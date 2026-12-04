// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. A camera
// follows the ship across the 4800x3200 star map; the HUD, the discovery log and the minimap are
// drawn in screen space on top. Text that holds a number is rebuilt only when the number changes,
// so a frame allocates nothing but a few gradients.
import { FIELD, FONT, HAVEN, PALETTE, PLANETS, SHIP, STAR, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 132, line: 32, bottom: 72 };
const MAP = { width: 208, height: 139, margin: 16 };
const LOG_LINES = 6;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

// A fixed starfield, three parallax layers: the same seed always gives the same sky, and the
// layers drift at different speeds against the camera so the map feels deep.
function makeStars() {
  const random = createRandom(20261204);
  const layers = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 70 + layer * 50;
    const stars = [];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        r: 0.6 + random() * (0.8 + layer * 0.5),
        a: 0.35 + random() * 0.55,
      });
    }
    layers.push({ factor: 0.15 + layer * 0.25, stars });
  }
  return layers;
}

// Nebulae sit at fixed world spots, painted as soft colour washes behind everything.
const NEBULAE = [
  { x: 900, y: 800, r: 700, color: 'rgba(79, 120, 216, 0.10)' },
  { x: 3600, y: 2400, r: 800, color: 'rgba(138, 127, 216, 0.10)' },
  { x: 2100, y: 2600, r: 600, color: 'rgba(216, 90, 60, 0.07)' },
  { x: 4200, y: 700, r: 650, color: 'rgba(95, 214, 138, 0.07)' },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const camera = { x: 0, y: 0 };
  const stars = makeStars();
  const fonts = new Map();
  const creditsLabel = cachedLabel('Credits ');
  const cargoLabel = cachedLabel('Cargo ');
  const fuelLabel = cachedLabel('Fuel ');
  const hullLabel = cachedLabel('Hull ');
  const finalLabel = cachedLabel('Credits ');
  const bestLabel = cachedLabel('Best ');
  const chartedLabel = cachedLabel('Charted ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, fill, edge) {
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    context.fillRect(x, y, width, height);
    context.fillStyle = fill;
    context.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.min(1, Math.max(0, fraction))), height - 2);
    context.strokeStyle = edge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  }

  function drawStars() {
    for (const layer of stars) {
      for (const star of layer.stars) {
        let x = (star.x - camera.x * layer.factor) % FIELD.width;
        if (x < 0) x += FIELD.width;
        let y = (star.y - camera.y * layer.factor) % FIELD.height;
        if (y < 0) y += FIELD.height;
        context.globalAlpha = star.a;
        context.fillStyle = '#dfe8ff';
        context.fillRect(x, y, star.r, star.r);
      }
    }
    context.globalAlpha = 1;
  }

  function drawNebulae() {
    for (const nebula of NEBULAE) {
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = gradient;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
  }

  function drawStar() {
    const heat = context.createRadialGradient(STAR.x, STAR.y, STAR.radius * 0.4, STAR.x, STAR.y, STAR.radius + STAR.heatRange);
    heat.addColorStop(0, 'rgba(255, 190, 90, 0.30)');
    heat.addColorStop(0.35, 'rgba(255, 120, 50, 0.12)');
    heat.addColorStop(1, 'rgba(255, 120, 50, 0)');
    context.fillStyle = heat;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius + STAR.heatRange, 0, Math.PI * 2);
    context.fill();
    const core = context.createRadialGradient(STAR.x - 40, STAR.y - 40, 10, STAR.x, STAR.y, STAR.radius);
    core.addColorStop(0, '#fff3c4');
    core.addColorStop(0.5, '#ffb347');
    core.addColorStop(1, '#e5534b');
    context.fillStyle = core;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    context.fill();
    text('Solara', STAR.x, STAR.y + STAR.radius + 26, 18, PALETTE.muted, 'center');
  }

  function drawHaven(state) {
    const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 2);
    context.strokeStyle = '#5fd68a';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(HAVEN.x, HAVEN.y, HAVEN.radius, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(HAVEN.x, HAVEN.y, HAVEN.radius * 0.55, 0, Math.PI * 2);
    context.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + state.elapsed * 0.15;
      context.beginPath();
      context.moveTo(HAVEN.x + Math.cos(a) * HAVEN.radius * 0.55, HAVEN.y + Math.sin(a) * HAVEN.radius * 0.55);
      context.lineTo(HAVEN.x + Math.cos(a) * HAVEN.radius, HAVEN.y + Math.sin(a) * HAVEN.radius);
      context.stroke();
    }
    context.fillStyle = `rgba(95, 214, 138, ${pulse})`;
    context.beginPath();
    context.arc(HAVEN.x, HAVEN.y, 5, 0, Math.PI * 2);
    context.fill();
    text('Haven Station', HAVEN.x, HAVEN.y + HAVEN.radius + 26, 18, PALETTE.green, 'center');
    text('dock: sell cargo · refuel · repair', HAVEN.x, HAVEN.y + HAVEN.radius + 48, 14, PALETTE.muted, 'center');
  }

  function drawPlanet(planet, state, screen) {
    const gradient = context.createRadialGradient(
      planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.4, planet.radius * 0.1,
      planet.x, planet.y, planet.radius,
    );
    gradient.addColorStop(0, planet.color);
    gradient.addColorStop(1, planet.dark);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    context.lineWidth = 2;
    context.stroke();
    // Surface marks, one style per kind, so each world reads at a glance.
    context.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    context.fillStyle = 'rgba(0, 0, 0, 0.25)';
    context.lineWidth = 2;
    if (planet.kind === 'ice') {
      context.beginPath();
      context.moveTo(planet.x - planet.radius * 0.6, planet.y - planet.radius * 0.2);
      context.lineTo(planet.x - planet.radius * 0.1, planet.y + planet.radius * 0.1);
      context.lineTo(planet.x + planet.radius * 0.3, planet.y - planet.radius * 0.3);
      context.moveTo(planet.x - planet.radius * 0.2, planet.y + planet.radius * 0.5);
      context.lineTo(planet.x + planet.radius * 0.4, planet.y + planet.radius * 0.3);
      context.stroke();
    } else if (planet.kind === 'desert' || planet.kind === 'ocean') {
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(planet.x, planet.y + i * planet.radius * 0.35, planet.radius * 0.62, Math.PI * 1.15, Math.PI * 1.85);
        context.stroke();
      }
    } else if (planet.kind === 'volcanic') {
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + 0.6;
        context.beginPath();
        context.arc(planet.x + Math.cos(a) * planet.radius * 0.5, planet.y + Math.sin(a) * planet.radius * 0.5, 7, 0, Math.PI * 2);
        context.fillStyle = 'rgba(255, 120, 50, 0.55)';
        context.fill();
      }
    } else if (planet.kind === 'station') {
      context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      context.strokeRect(planet.x - planet.radius * 0.5, planet.y - planet.radius * 0.2, planet.radius, planet.radius * 0.4);
      context.beginPath();
      context.moveTo(planet.x - planet.radius, planet.y);
      context.lineTo(planet.x + planet.radius, planet.y);
      context.stroke();
    } else if (planet.kind === 'rogue') {
      context.fillStyle = 'rgba(216, 180, 255, 0.35)';
      context.beginPath();
      context.arc(planet.x - planet.radius * 0.3, planet.y - planet.radius * 0.3, 9, 0, Math.PI * 2);
      context.arc(planet.x + planet.radius * 0.25, planet.y + planet.radius * 0.35, 6, 0, Math.PI * 2);
      context.fill();
    }
    // On the title screen the banner already says what to do: keep the planet itself
    // visible and leave its labels off, so they never cross the banner's text.
    if (screen !== SCREEN_TITLE) {
      text(planet.name, planet.x, planet.y - planet.radius - 12, 20, planet.charted ? PALETTE.text : PALETTE.muted, 'center');
      if (planet.charted) {
        text(`${planet.resource} · ${planet.yield} units`, planet.x, planet.y - planet.radius - 36, 15, PALETTE.gold, 'center');
      } else {
        text('uncharted — fly close, press E', planet.x, planet.y - planet.radius - 36, 14, PALETTE.muted, 'center');
      }
    }
    if (state.scan && state.scan.planet === planet) {
      const progress = state.scan.t / 1.2;
      context.strokeStyle = PALETTE.cyan;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 16, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      context.stroke();
      text(`Scanning… ${Math.round(progress * 100)}%`, planet.x, planet.y + planet.radius + 26, 16, PALETTE.cyan, 'center');
    }
  }

  function drawNodes(state) {
    for (const node of state.nodes) {
      if (!node.active || !node.visible) continue;
      const pulse = 0.7 + 0.3 * Math.sin(state.elapsed * 5 + node.x * 0.01);
      context.globalAlpha = pulse;
      context.fillStyle = PALETTE.gold;
      context.save();
      context.translate(node.x, node.y);
      context.rotate(Math.PI / 4);
      context.fillRect(-node.radius, -node.radius, node.radius * 2, node.radius * 2);
      context.restore();
      context.globalAlpha = 1;
      text(String(node.amount), node.x, node.y - node.radius - 6, 13, PALETTE.gold, 'center');
    }
  }

  function drawAsteroids(state) {
    for (const asteroid of state.asteroids) {
      if (!asteroid.active) continue;
      context.fillStyle = '#6d6a63';
      context.strokeStyle = '#8d897e';
      context.lineWidth = 2;
      context.beginPath();
      for (let i = 0; i < asteroid.verts.length; i += 1) {
        const a = asteroid.angle + (i / asteroid.verts.length) * Math.PI * 2;
        const r = asteroid.radius * asteroid.verts[i];
        const x = asteroid.x + Math.cos(a) * r;
        const y = asteroid.y + Math.sin(a) * r;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      context.fill();
      context.stroke();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (ship.invulnerable !== 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 16 + 7 * Math.sin(state.elapsed * 42);
      const flame = context.createLinearGradient(-12, 0, -12 - flicker, 0);
      flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-12, -6);
      context.lineTo(-12 - flicker, 0);
      context.lineTo(-12, 6);
      context.closePath();
      context.fill();
    }
    context.fillStyle = '#dfe8ff';
    context.strokeStyle = '#5d7ea8';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-12, 11);
    context.lineTo(-6, 0);
    context.lineTo(-12, -11);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.arc(5, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (state.target) {
      context.strokeStyle = PALETTE.cyan;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(state.target.x, state.target.y, 10, 0, Math.PI * 2);
      context.moveTo(state.target.x - 15, state.target.y);
      context.lineTo(state.target.x + 15, state.target.y);
      context.moveTo(state.target.x, state.target.y - 15);
      context.lineTo(state.target.x, state.target.y + 15);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      context.globalAlpha = 1 - particle.life / particle.max;
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawWorld(state, screen) {
    camera.x = Math.min(Math.max(state.ship.x - FIELD.width / 2, 0), WORLD.width - FIELD.width);
    camera.y = Math.min(Math.max(state.ship.y - FIELD.height / 2, 0), WORLD.height - FIELD.height);
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawStars();
    context.save();
    context.translate(-camera.x, -camera.y);
    drawNebulae();
    drawStar();
    drawHaven(state);
    for (const planet of state.planets) drawPlanet(planet, state, screen);
    drawNodes(state);
    drawAsteroids(state);
    drawShip(state);
    drawParticles(state);
    context.restore();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    context.fillStyle = PALETTE.panel;
    context.fillRect(16, 14, 420, 140);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(16.5, 14.5, 419, 139);
    text(fuelLabel(Math.round(state.ship.fuel)), 28, 24, 18, PALETTE.fuel, 'left');
    bar(104, 26, 168, 14, state.ship.fuel / 100, PALETTE.fuel, PALETTE.panelEdge);
    text(hullLabel(Math.round(state.ship.hull)), 28, 50, 18, PALETTE.hull, 'left');
    bar(104, 52, 168, 14, state.ship.hull / 100, PALETTE.hull, PALETTE.panelEdge);
    text(creditsLabel(state.credits), 28, 76, 18, PALETTE.gold, 'left');
    text(cargoLabel(state.cargo), 28, 102, 18, PALETTE.text, 'left');
    const cargoText = Object.entries(state.cargoByResource).map(([name, amount]) => `${name} ${amount}`).join(' · ');
    if (cargoText) text(cargoText.length > 52 ? `${cargoText.slice(0, 51)}…` : cargoText, 28, 126, 14, PALETTE.muted, 'left');

    // Objectives, top right: what is left to do to finish the survey.
    const objectivesHeight = 54 + state.objectives.length * 24;
    context.fillStyle = PALETTE.panel;
    context.fillRect(FIELD.width - 300, 14, 284, objectivesHeight);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(FIELD.width - 299.5, 14.5, 283, objectivesHeight - 1);
    text('Survey objectives', FIELD.width - 284, 22, 17, PALETTE.text, 'left');
    state.objectives.forEach((objective, index) => {
      const y = 48 + index * 24;
      text(objective.done ? '✓' : '·', FIELD.width - 284, y, 17, objective.done ? PALETTE.green : PALETTE.muted, 'left');
      text(objective.text, FIELD.width - 264, y, 16, objective.done ? PALETTE.green : PALETTE.text, 'left');
    });
    text(chartedLabel(`${state.charted}/6`), FIELD.width - 284, 48 + state.objectives.length * 24, 14, PALETTE.muted, 'left');

    // Discovery log, bottom left: the newest find on top.
    const lines = state.log.slice(0, LOG_LINES);
    const logHeight = 26 + lines.length * 20;
    context.fillStyle = PALETTE.panel;
    context.fillRect(16, FIELD.height - 16 - logHeight, 460, logHeight);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(16.5, FIELD.height - 15.5 - logHeight, 459, logHeight - 1);
    text('Discovery log', 28, FIELD.height - 8 - logHeight, 15, PALETTE.cyan, 'left');
    lines.forEach((entry, index) => {
      text(`${entry.t}  ${entry.text}`, 28, FIELD.height - 8 - logHeight + 24 + index * 20, 14, index === 0 ? PALETTE.text : PALETTE.muted, 'left');
    });

    // Minimap, bottom right: the whole belt, the ship, and the camera window.
    const mapX = FIELD.width - MAP.margin - MAP.width;
    const mapY = FIELD.height - MAP.margin - MAP.height;
    const scaleX = MAP.width / WORLD.width;
    const scaleY = MAP.height / WORLD.height;
    context.fillStyle = 'rgba(5, 8, 18, 0.85)';
    context.fillRect(mapX, mapY, MAP.width, MAP.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(mapX + 0.5, mapY + 0.5, MAP.width - 1, MAP.height - 1);
    context.fillStyle = '#ffb347';
    context.beginPath();
    context.arc(mapX + STAR.x * scaleX, mapY + STAR.y * scaleY, 4, 0, Math.PI * 2);
    context.fill();
    for (const planet of state.planets) {
      context.fillStyle = planet.charted ? planet.color : '#5d6a80';
      context.beginPath();
      context.arc(mapX + planet.x * scaleX, mapY + planet.y * scaleY, planet.charted ? 4 : 3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.green;
    context.fillRect(mapX + HAVEN.x * scaleX - 3, mapY + HAVEN.y * scaleY - 3, 6, 6);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(mapX + state.ship.x * scaleX, mapY + state.ship.y * scaleY, 3, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.strokeRect(mapX + camera.x * scaleX, mapY + camera.y * scaleY, FIELD.width * scaleX, FIELD.height * scaleY);
  }

  function drawTitle(state, best) {
    // A banner across the top, not a centred box: the ship and the belt stay visible below it.
    context.fillStyle = 'rgba(13, 20, 38, 0.72)';
    context.fillRect(0, 36, FIELD.width, 284);
    context.textBaseline = 'alphabetic';
    text('EMBER DRIFT', FIELD.width / 2, 116, 56, PALETTE.text, 'center');
    text('Chart the Ember Belt: scan 6 planets, harvest their cargo,', FIELD.width / 2, 168, 20, PALETTE.muted, 'center');
    text('sell it at Haven Station and bank 150 credits.', FIELD.width / 2, 196, 20, PALETTE.muted, 'center');
    text('W / ↑ thrust · A D steer · S brake · E scan / dock · Click a spot to fly there', FIELD.width / 2, 238, 17, PALETTE.muted, 'center');
    text('R rescue when out of fuel · P pause · M mute', FIELD.width / 2, 264, 17, PALETTE.muted, 'center');
    text(bestLabel(best), FIELD.width / 2, 296, 17, PALETTE.muted, 'center');
    text('Press Space or click to launch', FIELD.width / 2, 352, 22, PALETTE.gold, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x + 0.5, y + 0.5, PANEL.width - 1, height - 1);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.gold, 'center');
  }

  const PAUSED_LINES = ['The belt will wait for you.'];
  const OVER_LINES = ['', ''];
  const COMPLETE_LINES = ['', '', ''];

  /** Paint one frame: the star map, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWorld(state, screen);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = state.stranded ? 'Stranded: out of fuel and out of credits.' : 'Hull breached. The Kestrel is lost.';
      OVER_LINES[1] = finalLabel(state.credits);
      drawPanel('Survey failed', OVER_LINES, 'Press Space or click to try again');
    } else if (screen === SCREEN_COMPLETE) {
      COMPLETE_LINES[0] = `Charted ${state.charted} planets · ${state.discoveries} discoveries`;
      COMPLETE_LINES[1] = finalLabel(state.credits);
      COMPLETE_LINES[2] = bestLabel(best);
      drawPanel('Survey complete!', COMPLETE_LINES, 'Press Space or click to fly again');
    }
  }

  /** Canvas CSS pixels in, world coordinates out (for click-to-fly). */
  function screenToWorld(cssX, cssY) {
    const logicalX = (cssX * view.ratio - view.x) / view.scale;
    const logicalY = (cssY * view.ratio - view.y) / view.scale;
    return { x: logicalX + camera.x, y: logicalY + camera.y };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, screenToWorld };
}
