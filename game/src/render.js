// Ember Drift — all canvas drawing.
// One job: turn a world into a picture. It reads state, never changes it.

import { WORLD, SHIP, GOAL, BODIES } from './config.js';

function bodyAt(world, id) {
  return BODIES.find((b) => b.id === id);
}

function drawStars(ctx, world, cam, w, h) {
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, w, h);
  const nebulae = [
    [0.22, 0.24, 420, 'rgba(88, 40, 140, 0.20)'],
    [0.78, 0.68, 480, 'rgba(20, 90, 110, 0.18)'],
    [0.55, 0.12, 360, 'rgba(160, 60, 30, 0.12)'],
  ];
  for (const [fx, fy, r, color] of nebulae) {
    const gx = fx * w - cam.x;
    const gy = fy * h - cam.y;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
  }
  for (const star of world.stars) {
    const sx = star.x - cam.x;
    const sy = star.y - cam.y;
    if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * star.twinkle + star.phase);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.warm ? '#ffd9a0' : '#cfe4ff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSolara(ctx, cam, w, h) {
  const x = WORLD.starX - cam.x;
  const y = WORLD.starY - cam.y;
  if (x < -700 || x > w + 700 || y < -700 || y > h + 700) return;
  const glow = ctx.createRadialGradient(x, y, WORLD.starRadius * 0.4, x, y, WORLD.heatRadius);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
  glow.addColorStop(0.45, 'rgba(255, 110, 40, 0.22)');
  glow.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, WORLD.heatRadius, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(x - 30, y - 30, 10, x, y, WORLD.starRadius);
  core.addColorStop(0, '#fff3c0');
  core.addColorStop(0.5, '#ffb347');
  core.addColorStop(1, '#e85d04');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, WORLD.starRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOLARA', x, y + WORLD.starRadius + 20);
}

function drawBody(ctx, world, body, cam) {
  const x = body.x - cam.x;
  const y = body.y - cam.y;
  const charted = world.charted.has(body.id);
  if (body.kind === 'station') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(world.time * 0.25);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, body.r + 16, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.cos(a) * (body.r + 16) - 4, Math.sin(a) * (body.r + 16) - 4, 8, 8);
    }
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.kind === 'wreck') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    ctx.fillStyle = body.deep;
    ctx.fillRect(-body.r, -10, body.r * 2, 20);
    ctx.fillStyle = body.color;
    ctx.fillRect(-body.r * 0.6, -18, body.r * 0.7, 10);
    ctx.fillRect(body.r * 0.2, 8, body.r * 0.5, 8);
    ctx.restore();
  } else {
    const g = ctx.createRadialGradient(x - body.r * 0.35, y - body.r * 0.35, body.r * 0.1, x, y, body.r);
    g.addColorStop(0, body.color);
    g.addColorStop(1, body.deep);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.ellipse(x - body.r * 0.3, y - body.r * 0.45, body.r * 0.5, body.r * 0.28, -0.5, 0, Math.PI * 2);
    ctx.fill();
    if (body.id === 'karth') {
      ctx.strokeStyle = 'rgba(230, 200, 140, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, body.r * 1.35, body.r * 0.32, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = charted ? '#8affc1' : 'rgba(230, 235, 255, 0.92)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(body.name + (charted ? ' ✓' : ''), x, y - body.r - 12);
  if (body.kind !== 'station') {
    ctx.strokeStyle = 'rgba(160, 180, 220, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, body.r + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawRocks(ctx, world, cam, w, h) {
  for (const rock of world.rocks) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -60 || x > w + 60 || y < -60 || y > h + 60) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#6b6f7d';
    ctx.strokeStyle = '#3a3d47';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    rock.shape.forEach(([px, py], i) => {
      const vx = px * rock.r;
      const vy = py * rock.r;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(-rock.r * 0.25, -rock.r * 0.3, rock.r * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawNodes(ctx, world, cam, w, h) {
  for (const n of world.nodes) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -30 || x > w + 30 || y < -30 || y > h + 30) continue;
    const pulse = 1 + 0.18 * Math.sin(world.time * 3 + n.seed * 9);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffbf3f';
    ctx.shadowColor = '#ffbf3f';
    ctx.shadowBlur = 12;
    ctx.fillRect(-7 * pulse, -7 * pulse, 14 * pulse, 14 * pulse);
    ctx.restore();
    ctx.fillStyle = '#ffe1a0';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(n.amount), x, y - 16);
  }
}

function drawShip(ctx, world, cam) {
  const s = world.ship;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle);
  if (s.thrusting) {
    const flick = 14 + Math.random() * 10;
    const g = ctx.createLinearGradient(-14, 0, -14 - flick - 12, 0);
    g.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    g.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flick - 12, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8ecf5';
  ctx.strokeStyle = '#8b93a8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (world.scanPulse > 0 && world.scanTarget) {
    const t = world.scanTarget;
    const tx = t.x - cam.x;
    const ty = t.y - cam.y;
    const rr = t.r + 30 + (1 - world.scanPulse) * 260;
    ctx.strokeStyle = `rgba(90, 255, 170, ${world.scanPulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(tx, ty, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(10, 14, 26, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
  ctx.fillStyle = '#eef1ff';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 5);
}

export function drawHud(ctx, world, w, h) {
  const s = world.ship;
  ctx.fillStyle = 'rgba(6, 9, 18, 0.78)';
  ctx.fillRect(0, 0, w, 54);
  ctx.fillStyle = '#eef1ff';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER DRIFT', 14, 22);
  ctx.font = '500 12px system-ui, sans-serif';
  ctx.fillStyle = '#9aa5c0';
  ctx.fillText('SV Kestrel — survey the Ember Belt', 14, 40);
  const cx = w - 560;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'left';
  ctx.fillText(`◈ ${s.credits} credits`, cx, 22);
  ctx.fillStyle = '#ffbf3f';
  ctx.fillText(`▣ ${s.cargo} cargo`, cx + 130, 22);
  ctx.fillStyle = '#8affc1';
  ctx.fillText(`◎ ${world.charted.size}/${GOAL.charted} charted`, cx + 250, 22);
  bar(ctx, cx, 30, 150, 14, s.fuel / SHIP.fuelMax, '#57c8ff', `FUEL ${Math.round(s.fuel)}`);
  bar(ctx, cx + 165, 30, 150, 14, s.hull / SHIP.hullMax, s.hull < 30 ? '#ff5a5a' : '#7ee787', `HULL ${Math.round(s.hull)}`);
  bar(ctx, cx + 330, 30, 150, 14, s.heat / SHIP.heatMax, '#ff7a3c', `HEAT ${Math.round(s.heat)}`);
  // Objective line
  ctx.fillStyle = 'rgba(6, 9, 18, 0.6)';
  ctx.fillRect(0, 54, w, 22);
  ctx.fillStyle = '#c7d0e8';
  ctx.font = '500 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const need = [];
  if (world.charted.size < GOAL.charted) need.push(`chart ${GOAL.charted - world.charted.size} more world${GOAL.charted - world.charted.size > 1 ? 's' : ''}`);
  if (s.cargo < GOAL.cargo) need.push(`haul ${GOAL.cargo - s.cargo} more cargo`);
  if (s.credits < GOAL.credits) need.push(`bank ${GOAL.credits - s.credits} more credits`);
  ctx.fillText(world.won ? 'Survey complete!' : `Objective: ${need.length ? need.join(' · ') : 'all goals met — dock at Haven to finish'}`,
    14, 70);
  // Log
  ctx.font = '500 12px system-ui, sans-serif';
  world.log.slice(-5).forEach((line, i) => {
    ctx.globalAlpha = 0.55 + 0.09 * i;
    ctx.fillStyle = '#dfe6f7';
    ctx.fillText(line, 14, h - 74 + i * 16);
  });
  ctx.globalAlpha = 1;
  // Flash message
  if (world.message && world.time < world.messageUntil) {
    ctx.fillStyle = 'rgba(6, 9, 18, 0.72)';
    const tw = ctx.measureText(world.message).width + 28;
    ctx.fillRect((w - tw) / 2, 92, tw, 30);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, w / 2, 112);
  }
  drawMinimap(ctx, world, w, h);
}

function drawMinimap(ctx, world, w, h) {
  const mw = 190;
  const mh = 125;
  const mx = w - mw - 14;
  const my = h - mh - 14;
  ctx.fillStyle = 'rgba(6, 9, 18, 0.72)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(150, 170, 210, 0.5)';
  ctx.strokeRect(mx, my, mw, mh);
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(mx + WORLD.starX * sx, my + WORLD.starY * sy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const b of BODIES) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(mx + b.x * sx, my + b.y * sy, b.kind === 'station' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  const s = world.ship;
  ctx.beginPath();
  ctx.arc(mx + s.x * sx, my + s.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9aa5c0';
  ctx.font = '500 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER BELT', mx + 4, my + 12);
}

function drawOverlay(ctx, world, w, h, title, lines, hint) {
  ctx.fillStyle = 'rgba(4, 6, 14, 0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText(title, w / 2, h / 2 - 90);
  ctx.fillStyle = '#eef1ff';
  ctx.font = '500 16px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 - 48 + i * 26));
  ctx.fillStyle = '#9aa5c0';
  ctx.font = '500 14px system-ui, sans-serif';
  ctx.fillText(hint, w / 2, h / 2 + 60);
}

export function render(ctx, world, w, h) {
  const cam = {
    x: Math.max(0, Math.min(WORLD.width - w, world.ship.x - w / 2)),
    y: Math.max(0, Math.min(WORLD.height - h, world.ship.y - h / 2)),
  };
  drawStars(ctx, world, cam, w, h);
  drawSolara(ctx, cam, w, h);
  for (const b of BODIES) drawBody(ctx, world, b, cam);
  drawRocks(ctx, world, cam, w, h);
  drawNodes(ctx, world, cam, w, h);
  drawShip(ctx, world, cam);
  drawHud(ctx, world, w, h);
  if (world.screen === 'title') {
    drawOverlay(ctx, world, w, h, 'EMBER DRIFT', [
      'Pilot the survey ship SV Kestrel across the Ember Belt.',
      'Scan worlds, harvest their cargo, dodge the belt — and mind Solara’s heat.',
      'Chart 3 worlds · haul 60 cargo · bank 150 credits to complete the survey.',
    ], 'W / ↑ thrust · A D steer · S brake · E scan / dock · click to fly · R rescue · P pause · M mute — press Enter to launch');
  } else if (world.screen === 'paused') {
    drawOverlay(ctx, world, w, h, 'PAUSED', ['The Kestrel holds position.'], 'Press P to resume');
  } else if (world.screen === 'won') {
    const s = world.ship;
    drawOverlay(ctx, world, w, h, 'SURVEY COMPLETE', [
      `${world.charted.size} worlds charted · ${s.cargo} cargo hauled · ${s.credits} credits banked`,
      `Scans ${world.stats.scanned} · cargo runs ${world.stats.collected} · dockings ${world.stats.docked}`,
      'The Ember Belt is mapped. Haven Station throws a party in your honour.',
    ], 'Press Enter to fly again');
  } else if (world.screen === 'lost') {
    drawOverlay(ctx, world, w, h, 'HULL BREACH', [
      'The Kestrel is dead in the water.',
      world.ship.credits >= 25
        ? 'A rescue tug can haul you back to Haven for 25 credits.'
        : 'You cannot afford a rescue — the survey ends here.',
    ], world.ship.credits >= 25 ? 'Press R for rescue · Enter to restart' : 'Press Enter to restart');
  }
}
