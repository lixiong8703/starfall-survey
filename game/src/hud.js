// Starfall Survey — the bridge HUD: fuel and hull bars, the mission clock,
// credits, cargo, the discovery log, the minimap, title and debrief screens,
// banners and floating score text. Nothing here covers the starfield's hero.
import { CONFIG } from './config.js';
import { formatClock } from './mission.js';
import { registerButton } from './input.js';
import { findScanTarget } from './scan.js';
import { distance } from './system.js';

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

function bar(ctx, x, y, w, h, frac, color, lowColor) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = frac < 0.25 ? lowColor : color;
  ctx.fillRect(x, y, Math.max(0, w * frac), h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(2, 8, 18, 0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

export function createFloaters() {
  return [];
}

export function addFloater(floaters, x, y, text, color = '#ffd76a') {
  floaters.push({ x, y, text, color, age: 0, life: 1.6 });
}

export function updateFloaters(floaters, dt) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    floaters[i].age += dt;
    floaters[i].y -= 24 * dt;
    if (floaters[i].age >= floaters[i].life) floaters.splice(i, 1);
  }
}

export function createBanner() {
  return { text: '', sub: '', until: 0 };
}

export function showBanner(banner, text, sub, now, seconds = 1.8) {
  banner.text = text;
  banner.sub = sub || '';
  banner.until = now + seconds;
}

function drawBars(ctx, ship, time) {
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#cfe0f0';
  ctx.fillText('FUEL', 20, 20);
  const lowFuel = ship.fuel < 25 && Math.floor(time * 2) % 2 === 0;
  bar(ctx, 70, 10, 220, 14, ship.fuel / CONFIG.fuelMax,
    lowFuel ? '#ff9a3d' : '#4fc3f7', '#ff9a3d');
  ctx.fillStyle = '#e8eef5';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(String(Math.round(ship.fuel)), 298, 21);

  ctx.fillStyle = '#cfe0f0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('HULL', 20, 44);
  bar(ctx, 70, 34, 220, 14, ship.hull / CONFIG.hullMax, '#7ee2a0', '#ff5a46');
  ctx.fillStyle = '#e8eef5';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(String(Math.round(ship.hull)), 298, 45);

  if (ship.fuel < 25) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL', 640, 66);
  }
  if (ship.hull < 30) {
    ctx.fillStyle = '#ff5a46';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HULL CRITICAL', 640, 88);
  }
}

function drawClockAndCargo(ctx, mission, system) {
  const resources = Object.keys(mission.cargo);
  const bottom = 122 + resources.length * 20 + 24;
  // Translucent backplate: background stars must not read as specks in text.
  ctx.fillStyle = 'rgba(2, 8, 18, 0.6)';
  ctx.fillRect(968, 8, 300, bottom - 12);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#cfe0f0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('MISSION CLOCK', 1260, 20);
  ctx.fillStyle = mission.clock < 60 ? '#ff9a3d' : '#e8eef5';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(formatClock(mission.clock), 1260, 50);

  ctx.fillStyle = '#cfe0f0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('CREDITS', 1260, 74);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`${mission.credits} cr`, 1260, 100);

  ctx.font = 'bold 13px monospace';
  resources.forEach((name, i) => {
    ctx.fillStyle = '#cfe0f0';
    ctx.textAlign = 'left';
    ctx.fillText(name.toUpperCase(), 980, 122 + i * 20);
    ctx.fillStyle = '#e8eef5';
    ctx.textAlign = 'right';
    ctx.fillText(`×${mission.cargo[name]}`, 1260, 122 + i * 20);
  });

  const surveyed = system.planets.filter((p) => p.surveyed).length;
  ctx.fillStyle = '#7ee2a0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`SURVEYED ${surveyed}/6`, 1260, 122 + resources.length * 20 + 4);
  return bottom;
}

function drawLog(ctx, mission, topY) {
  const x = 960;
  const w = 300;
  const entries = mission.log.slice(-5);
  const h = 28 + entries.length * 20;
  panel(ctx, x, topY, w, h);
  ctx.fillStyle = '#9fc4e8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x + 10, topY + 18);
  ctx.font = '11px system-ui, sans-serif';
  entries.forEach((entry, i) => {
    ctx.fillStyle = '#7ee2a0';
    ctx.fillText(entry.t, x + 10, topY + 40 + i * 20);
    ctx.fillStyle = '#dbe7f2';
    ctx.fillText(fitText(ctx, entry.text, w - 84), x + 72, topY + 40 + i * 20);
  });
  if (entries.length === 0) {
    ctx.fillStyle = '#8ba3b8';
    ctx.fillText('No discoveries yet. Fly to a planet and scan.', x + 10, topY + 40);
  }
}

function drawMinimap(ctx, system, ship) {
  const x = 20;
  const y = 800 - 176;
  const w = 216;
  const h = 156;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#9fc4e8';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KESTREL SYSTEM', x + 8, y + 16);
  const scale = w / (CONFIG.worldRadius * 2 + 400);
  const cx = x + w / 2;
  const cy = y + 26 + (h - 26) / 2;
  const px = (wx) => cx + wx * scale;
  const py = (wy) => cy + wy * scale;

  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(px(system.star.x), py(system.star.y), 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of system.planets) {
    ctx.fillStyle = planet.surveyed ? '#7ee2a0' : planet.color;
    ctx.beginPath();
    ctx.arc(px(planet.x), py(planet.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c7d5e2';
  ctx.beginPath();
  ctx.arc(px(system.station.x), py(system.station.y), 3, 0, Math.PI * 2);
  ctx.fill();
  if (system.wreck.revealed) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    // Clamp inside the panel: the wreck sits near the map's bottom edge.
    const qx = Math.max(x + 10, Math.min(x + w - 10, px(system.wreck.x)));
    const qy = Math.max(y + 32, Math.min(y + h - 12, py(system.wreck.y)));
    ctx.fillText('?', qx, qy + 4);
  }
  // Comet (ice-blue dot), probe (gold diamond) and the storm (violet ring).
  if (!system.comet.surveyed) {
    ctx.fillStyle = '#aee2ff';
    ctx.beginPath();
    ctx.arc(px(system.comet.x), py(system.comet.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!system.probe.surveyed) {
    ctx.save();
    ctx.translate(px(system.probe.x), py(system.probe.y));
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  if (!system.storm.surveyed) {
    ctx.strokeStyle = 'rgba(177, 140, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px(system.storm.x), py(system.storm.y), Math.max(4, system.storm.radius * scale), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(ship.x), py(ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.moveTo(px(ship.x), py(ship.y));
  ctx.lineTo(px(ship.x) + Math.cos(ship.angle) * 8, py(ship.y) + Math.sin(ship.angle) * 8);
  ctx.stroke();
}

function drawHints(ctx, mission) {
  const text = 'WASD / Arrows — thrust    E — scan    Enter — return to station    P — pause    M — mute    R — restart';
  ctx.font = '12px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 24;
  ctx.fillStyle = 'rgba(2, 8, 18, 0.72)';
  ctx.fillRect(640 - w / 2, 800 - 34, w, 24);
  ctx.fillStyle = '#b8c9d8';
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, 800 - 17);
}

// Clickable action buttons: SCAN when a target is in range, RETURN near home.
function drawActionButtons(ctx, game, input) {
  const { ship, system } = game;
  const target = findScanTarget(ship, system);
  if (target && !game.scan.active) {
    const bw = 150;
    const bh = 40;
    const bx = 640 - bw / 2;
    const by = 700;
    ctx.fillStyle = '#1d5c33';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#7ee2a0';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#d8ffe8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCAN ${target.ref.name}`, 640, by + 27);
    registerButton(input, 'scan-btn', bx, by, bw, bh);
  }
  const nearStation = distance(ship.x, ship.y, system.station.x, system.station.y)
    < system.station.radius + 120;
  if (nearStation) {
    const bw = 190;
    const bh = 40;
    const bx = 640 - bw / 2;
    const by = 700;
    ctx.fillStyle = '#5c4a1d';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#ffedb8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RETURN  (Enter)', 640, by + 27);
    registerButton(input, 'return-btn', bx, by, bw, bh);
  }
}

// The survey arrow: the nearest unsurveyed target, always. On screen it
// gets a pulsing diamond over the body; off screen it becomes a gold
// arrow on the screen edge with the range, so the first minute of a run
// is never spent hunting for where to go.
function drawObjectiveArrow(ctx, game, time) {
  const { ship, system, camera } = game;
  const candidates = [];
  for (const p of system.planets) if (!p.surveyed) candidates.push(p);
  if (system.wreck.revealed && !system.wreck.surveyed) candidates.push(system.wreck);
  if (!system.comet.surveyed) candidates.push(system.comet);
  if (!system.probe.surveyed) candidates.push(system.probe);
  if (!system.storm.surveyed) candidates.push(system.storm);
  if (!candidates.length) return;
  let target = null;
  let best = Infinity;
  for (const c of candidates) {
    const d = distance(ship.x, ship.y, c.x, c.y);
    if (d < best) {
      best = d;
      target = c;
    }
  }
  const sx = target.x - camera.x;
  const sy = target.y - camera.y;
  const pulse = 0.7 + 0.3 * Math.sin(time * 3.2);
  ctx.save();
  if (sx >= 30 && sx <= 1250 && sy >= 30 && sy <= 770) {
    // On screen: a breathing diamond above the body.
    ctx.translate(sx, sy - (target.nexusRadius || target.radius || 30) - 26);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    // Off screen: clamp to the frame edge and point outward.
    const cx = 640;
    const cy = 400;
    const ang = Math.atan2(sy - cy, sx - cx);
    const ex = Math.max(46, Math.min(1234, sx));
    let ey = Math.max(46, Math.min(754, sy));
    // The clock/cargo stack owns the top-right; drop the arrow below it.
    if (ex > 920 && ey < 258) ey = 258;
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-ang);
    ctx.globalAlpha = 1;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(target.name, 0, 26);
    ctx.fillStyle = '#dbe7f2';
    ctx.fillText(`${Math.round(best / 10)} km`, 0, 40);
  }
  ctx.restore();
}

export function drawHUD(ctx, game, time) {
  const { ship, mission, system, floaters, banner, camera } = game;
  drawBars(ctx, ship, time);
  drawObjectiveArrow(ctx, game, time);
  const logTop = drawClockAndCargo(ctx, mission, system);
  drawLog(ctx, mission, logTop);
  drawMinimap(ctx, system, ship);
  drawHints(ctx, mission);
  // S-9 thrust-lock indicator: below the bars, only while the lock holds
  // (fuel hit 0 and solar/cells have not yet banked thrustResumeFuel).
  // y=110 clears LOW FUEL (66), HULL CRITICAL (88) and the RETURN button
  // (700) — the bottom placement was hidden behind the button near station.
  if (ship.thrustLocked) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THRUST LOCKED — RECHARGING', 640, 110);
  }
  // Station refuel indicator: above the hints bar, only while topping up.
  const nearStation = distance(ship.x, ship.y, system.station.x, system.station.y)
    < system.station.radius + 60;
  if (nearStation && ship.fuel < CONFIG.fuelMax) {
    ctx.fillStyle = '#7ee2a0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REFUELING…', 640, 800 - 48);
  }
  drawActionButtons(ctx, game, game.input);

  for (const f of floaters) {
    const sx = f.x - camera.x;
    const sy = f.y - camera.y;
    ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.strokeText(f.text, sx, sy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
    ctx.globalAlpha = 1;
  }

  if (banner.text && time < banner.until) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.strokeText(banner.text, 640, 150);
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(banner.text, 640, 150);
    if (banner.sub) {
      ctx.font = '15px system-ui, sans-serif';
      ctx.strokeText(banner.sub, 640, 176);
      ctx.fillStyle = '#e8eef5';
      ctx.fillText(banner.sub, 640, 176);
    }
  }

  if (mission.paused) {
    ctx.fillStyle = 'rgba(2, 6, 14, 0.6)';
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#e8eef5';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 400);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P to resume', 640, 434);
  }
}

export function drawTitle(ctx, game, input, time) {
  const { system } = game;
  ctx.fillStyle = 'rgba(2, 6, 14, 0.72)';
  ctx.fillRect(0, 0, 1280, 800);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('STARFALL SURVEY', 640, 150);
  ctx.fillStyle = '#dbe7f2';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Chart the Kestrel system. Bring back what matters.', 640, 192);

  // A pocket map of the system on the title screen.
  const scale = 0.055;
  const cx = 640;
  const cy = 400;
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.3)';
  ctx.beginPath();
  ctx.arc(cx, cy, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of system.planets) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(cx + planet.x * scale, cy + planet.y * scale, Math.max(4, planet.radius * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c7d5e2';
  ctx.beginPath();
  ctx.arc(cx + system.station.x * scale, cy + system.station.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8eef5';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('VESK · TARN · ILYA · KORVAX · THRENODY · HALCYON  +  COMET · ANCIENT PROBE · ION NEXUS', 640, 580);

  ctx.fillStyle = '#b8c9d8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — thrust      E — scan a planet      Enter — return early', 640, 620);
  ctx.fillText('6:00 on the clock. Fuel is a decision. The outer ring pays best.', 640, 646);

  const bw = 260;
  const bh = 54;
  const bx = 640 - bw / 2;
  const by = 680;
  ctx.fillStyle = '#c98f2e';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('LAUNCH SURVEY', 640, by + 35);
  registerButton(input, 'launch', bx, by, bw, bh);

  ctx.fillStyle = '#8ba3b8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to depart', 640, 760);
}

export function drawDebrief(ctx, game, input) {
  const { mission } = game;
  const s = mission.score;
  ctx.fillStyle = 'rgba(2, 6, 14, 0.78)';
  ctx.fillRect(0, 0, 1280, 800);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8eef5';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('SURVEY COMPLETE', 640, 84);
  ctx.fillStyle = '#9fc4e8';
  ctx.font = '16px system-ui, sans-serif';
  const reason = mission.endReason === 'time up'
    ? 'Mission clock reached zero'
    : mission.endReason === 'hull lost'
      ? 'Hull lost — towed back to Meridian Station'
      : 'Returned to Meridian Station early';
  ctx.fillText(reason, 640, 112);

  panel(ctx, 340, 140, 600, 300);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(`${s.total}`, 380, 200);
  ctx.fillStyle = '#e8eef5';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`GRADE ${s.grade}`, 760, 200);

  const rows = [
    ['Survey credits', s.credits],
    ['Survey bonus', s.surveyBonus],
    ['Salvage bonus', s.salvageBonus],
    ['Hull intact bonus', s.hullBonus],
    ['Fuel remaining', s.fuelBonus],
    ['Time remaining', s.timeBonus],
  ];
  ctx.font = '16px monospace';
  rows.forEach(([label, value], i) => {
    const y = 244 + i * 30;
    ctx.fillStyle = '#b8c9d8';
    ctx.fillText(label, 380, y);
    ctx.fillStyle = '#e8eef5';
    ctx.textAlign = 'right';
    ctx.fillText(String(value), 900, y);
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = '#9fc4e8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('DISCOVERIES', 380, 470);
  ctx.font = '14px monospace';
  mission.discoveries.forEach((d, i) => {
    const y = 494 + i * 20;
    ctx.fillStyle = '#dbe7f2';
    ctx.fillText(`${d.name} — ${d.detail}`, 380, y);
    ctx.fillStyle = '#ffd76a';
    ctx.textAlign = 'right';
    ctx.fillText(`+${d.points}`, 900, y);
    ctx.textAlign = 'left';
  });

  // Full discovery log, two columns of four: all 8 entries fit above the
  // FLY AGAIN button (last row 726 < 736) instead of clipping to the last 4.
  const logEntries = mission.log.slice(-8);
  const logTop = 494 + mission.discoveries.length * 20 + 14;
  ctx.fillStyle = '#9fc4e8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG', 380, logTop);
  ctx.font = '12px system-ui, sans-serif';
  logEntries.forEach((entry, i) => {
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    const x = col === 0 ? 380 : 656;
    const y = logTop + 24 + row * 18;
    ctx.fillStyle = '#7ee2a0';
    ctx.fillText(entry.t, x, y);
    ctx.fillStyle = '#dbe7f2';
    ctx.fillText(fitText(ctx, entry.text, col === 0 ? 208 : 192), x + 56, y);
  });

  const bw = 260;
  const bh = 50;
  const bx = 640 - bw / 2;
  const by = 736;
  ctx.fillStyle = '#c98f2e';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLY AGAIN  (R)', 640, by + 33);
  registerButton(input, 'again', bx, by, bw, bh);
}
