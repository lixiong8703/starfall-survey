// hud.js — 舰桥界面：状态条、时钟与货物、发现日志、小地图、
// 操作提示、行动按钮、目标箭头、飘字与横幅，以及标题屏和结算屏。
// HUD 全部贴边画，中央只留给短暂提示，不挡星图主角。

import { CONFIG, STATION, STORM } from './config.js';
import { distance, nextStormTarget } from './system.js';
import { findScanTarget } from './scan.js';
import * as Mission from './mission.js';
import * as Input from './input.js';

// 时钟格式优先用 mission.js 的 formatClock，缺失时本地补一份 mm:ss。
function clockText(seconds) {
  if (typeof Mission.formatClock === 'function') return Mission.formatClock(seconds);
  const total = Math.max(0, Math.ceil(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

// 按钮热区登记：优先用 input.js 的 registerButton，缺失时退回本地数组。
function registerBtn(input, id, x, y, w, h) {
  if (!input) return;
  if (typeof Input.registerButton === 'function') {
    Input.registerButton(input, id, x, y, w, h);
  } else {
    if (!Array.isArray(input.buttons)) input.buttons = [];
    input.buttons.push({ id, x, y, w, h });
  }
}

// 超宽文本逐字截断并加省略号，保证日志行永远不出面板。
export function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 0 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

// 日志条目的时间戳：兼容 {t}/{time} 的数字或字符串存法。
function entryStamp(entry) {
  const raw = entry && (entry.t !== undefined ? entry.t : entry.time);
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number') return `T+${clockText(raw)}`;
  return '';
}

function entryText(entry) {
  if (typeof entry === 'string') return entry;
  return (entry && (entry.text || entry.message)) || '';
}

// --- 飘字：世界坐标里向上飘的得分提示 ---
export function createFloaters() {
  return [];
}

export function addFloater(floaters, x, y, text, color) {
  floaters.push({ x, y, text, color, age: 0, life: 1.6 });
}

export function updateFloaters(floaters, dt) {
  for (let i = floaters.length - 1; i >= 0; i -= 1) {
    const f = floaters[i];
    f.age += dt;
    f.y -= 24 * dt;
    if (f.age >= f.life) floaters.splice(i, 1);
  }
}

// --- 横幅：屏幕上方的大字发现提示，按 until 时间戳自动消失 ---
export function createBanner() {
  return { text: '', sub: '', until: 0 };
}

export function showBanner(banner, text, sub, now, seconds = 1.8) {
  banner.text = text;
  banner.sub = sub || '';
  banner.until = now + seconds;
}

// --- 基础面板与条 ---
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(2,8,18,0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(140,180,220,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function bar(ctx, x, y, w, h, frac, color, lowColor) {
  const clamped = Math.max(0, Math.min(1, frac));
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = clamped < 0.25 ? lowColor : color;
  ctx.fillRect(x + 1, y + 1, (w - 2) * clamped, h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function text(ctx, str, x, y, font, color, align = 'left') {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

// --- 左上双条 + 中央低量警告 ---
function drawBars(ctx, game, time) {
  const { ship } = game;
  text(ctx, 'FUEL', 20, 17, 'bold 12px system-ui, sans-serif', '#9fc4e8');
  let fuelColor = '#4fc3f7';
  if (ship.fuel < 25 && Math.floor(time * 2) % 2 === 0) fuelColor = '#ff9a3d';
  bar(ctx, 70, 10, 220, 14, ship.fuel / CONFIG.fuelMax, fuelColor, '#ff9a3d');
  text(ctx, String(Math.round(ship.fuel)), 298, 17, 'bold 12px ui-monospace, monospace', '#dbe7f2');

  text(ctx, 'HULL', 20, 41, 'bold 12px system-ui, sans-serif', '#9fc4e8');
  bar(ctx, 70, 34, 220, 14, ship.hull / CONFIG.hullMax, '#7ee2a0', '#ff5a46');
  text(ctx, String(Math.round(ship.hull)), 298, 41, 'bold 12px ui-monospace, monospace', '#dbe7f2');

  if (ship.fuel < 25) text(ctx, 'LOW FUEL', 640, 66, 'bold 15px system-ui, sans-serif', '#ffb347', 'center');
  if (ship.hull < 30) text(ctx, 'HULL CRITICAL', 640, 88, 'bold 15px system-ui, sans-serif', '#ff5a46', 'center');
}

// --- 右上时钟/信用点/货物；返回日志面板的起始 y ---
function drawClockAndCargo(ctx, game) {
  const { mission, system } = game;
  const rows = Object.entries(mission.cargo || {});
  const bottom = 142 + rows.length * 20 + 24;
  ctx.fillStyle = 'rgba(2,8,18,0.6)';
  ctx.fillRect(968, 8, 300, bottom - 12);

  text(ctx, 'MISSION CLOCK', 1260, 20, 'bold 11px system-ui, sans-serif', '#9fc4e8', 'right');
  const clockColor = mission.clock < 60 ? '#ff9a3d' : '#e8eef5';
  text(ctx, clockText(mission.clock), 1260, 50, 'bold 30px ui-monospace, monospace', clockColor, 'right');
  text(ctx, 'CREDITS', 1260, 74, 'bold 11px system-ui, sans-serif', '#9fc4e8', 'right');
  text(ctx, `${mission.credits} cr`, 1260, 100, 'bold 26px ui-monospace, monospace', '#ffd76a', 'right');

  // 风暴倒计时行：下一颗将被吞没的行星 + 剩余时间；无目标时显示 STORM SPENT。
  const next = nextStormTarget(system, mission.elapsed);
  if (next) {
    const stormColor = next.secondsLeft > 60 ? '#d9c8ff' : '#ff9a3d';
    text(ctx, `STORM → ${next.planet.name} ${clockText(next.secondsLeft)}`, 1260, 118, 'bold 13px system-ui, sans-serif', stormColor, 'right');
  } else {
    text(ctx, 'STORM SPENT', 1260, 118, 'bold 13px system-ui, sans-serif', '#8ba3b8', 'right');
  }

  rows.forEach(([name, count], i) => {
    const y = 142 + i * 20;
    text(ctx, name, 980, y, 'bold 13px ui-monospace, monospace', '#dbe7f2');
    text(ctx, `×${count}`, 1260, y, 'bold 13px ui-monospace, monospace', '#dbe7f2', 'right');
  });

  const surveyed = system.planets.filter((p) => p.surveyed).length;
  text(ctx, `SURVEYED ${surveyed}/6`, 1260, 142 + rows.length * 20 + 4, 'bold 12px system-ui, sans-serif', '#7ee2a0', 'right');
  return bottom;
}

// --- 右侧发现日志（最近 5 条） ---
function drawLog(ctx, mission, topY) {
  const entries = (mission.log || []).slice(-5);
  panel(ctx, 960, topY, 300, 28 + entries.length * 20);
  text(ctx, 'DISCOVERY LOG', 970, topY + 18, 'bold 12px system-ui, sans-serif', '#9fc4e8');
  if (entries.length === 0) {
    text(ctx, 'No discoveries yet.', 970, topY + 40, '11px system-ui, sans-serif', '#8ba3b8');
  }
  entries.forEach((entry, i) => {
    const y = topY + 40 + i * 20;
    ctx.font = '11px ui-monospace, monospace';
    text(ctx, entryStamp(entry), 970, y, '11px ui-monospace, monospace', '#7ee2a0');
    text(ctx, fitText(ctx, entryText(entry), 216), 1032, y, '11px system-ui, sans-serif', '#dbe7f2');
  });
}

// --- 左下小地图：整个星系缩进一框 ---
function drawMinimap(ctx, game) {
  const { system, ship } = game;
  const x = 20;
  const y = 624;
  const w = 216;
  const h = 156;
  panel(ctx, x, y, w, h);
  text(ctx, 'KESTREL SYSTEM', x + 8, y + 16, 'bold 11px system-ui, sans-serif', '#9fc4e8');
  const scale = 216 / (CONFIG.worldRadius * 2 + 400);
  const cx = x + 108;
  const cy = y + 26 + 65;
  const px = (wx) => cx + wx * scale;
  const py = (wy) => cy + wy * scale;
  const dot = (wx, wy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px(wx), py(wy), r, 0, Math.PI * 2);
    ctx.fill();
  };

  dot(0, 0, 4, '#ffb347');
  for (const planet of system.planets) {
    dot(planet.x, planet.y, 3, planet.surveyed ? '#7ee2a0' : planet.swallowed ? '#5a4a8a' : planet.color);
  }
  dot(STATION.x, STATION.y, 3, '#c7d5e2');

  if (system.wreck.revealed) {
    const qx = Math.max(x + 10, Math.min(x + w - 10, px(system.wreck.x)));
    const qy = Math.max(y + 32, Math.min(y + h - 12, py(system.wreck.y)));
    text(ctx, '?', qx, qy, 'bold 12px system-ui, sans-serif', '#ffd76a', 'center');
  }
  if (!system.comet.surveyed) dot(system.comet.x, system.comet.y, 3, '#aee2ff');
  if (!system.probe.surveyed) {
    ctx.save();
    ctx.translate(px(system.probe.x), py(system.probe.y));
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  if (!system.storm.surveyed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(177,140,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px(system.storm.x), py(system.storm.y), Math.max(4, system.storm.radius * scale), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  dot(ship.x, ship.y, 3, '#ffffff');
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px(ship.x), py(ship.y));
  ctx.lineTo(px(ship.x) + Math.cos(ship.angle) * 8, py(ship.y) + Math.sin(ship.angle) * 8);
  ctx.stroke();
}

// --- 底部操作提示条 ---
function drawHints(ctx) {
  const msg = 'WASD / Arrows — thrust    E — scan    Enter — return to station    P — pause    M — mute    R — restart';
  ctx.font = '12px system-ui, sans-serif';
  const w = ctx.measureText(msg).width + 24;
  ctx.fillStyle = 'rgba(2,8,18,0.72)';
  ctx.fillRect(640 - w / 2, 766, w, 24);
  text(ctx, msg, 640, 783, '12px system-ui, sans-serif', '#b8c9d8', 'center');
}

// --- 上下文行动按钮（鼠标通道） ---
function drawActionButtons(ctx, game, input) {
  const { ship, system, scan } = game;
  const found = findScanTarget(ship, system);
  if (found && !scan.active) {
    const name = found.ref.name || found.ref.id || '';
    ctx.fillStyle = '#1d5c33';
    ctx.fillRect(565, 700, 150, 40);
    ctx.strokeStyle = '#7ee2a0';
    ctx.lineWidth = 2;
    ctx.strokeRect(565, 700, 150, 40);
    text(ctx, `SCAN ${name}`, 640, 720, 'bold 16px system-ui, sans-serif', '#d8ffe8', 'center');
    registerBtn(input, 'scan-btn', 565, 700, 150, 40);
  }
  if (distance(ship.x, ship.y, STATION.x, STATION.y) < STATION.radius + 120) {
    ctx.fillStyle = '#5c4a1d';
    ctx.fillRect(545, 700, 190, 40);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.strokeRect(545, 700, 190, 40);
    text(ctx, 'RETURN  (Enter)', 640, 720, 'bold 16px system-ui, sans-serif', '#ffedb8', 'center');
    registerBtn(input, 'return-btn', 545, 700, 190, 40);
  }
}

// --- 目标指向：屏内脉冲菱形，屏外金色边缘箭头 ---
function drawObjectiveArrow(ctx, game, time) {
  const { system, ship, camera } = game;
  const candidates = [];
  for (const planet of system.planets) if (!planet.surveyed && !planet.swallowed) candidates.push(planet);
  if (system.wreck.revealed && !system.wreck.surveyed) candidates.push(system.wreck);
  if (!system.comet.surveyed) candidates.push(system.comet);
  if (!system.probe.surveyed) candidates.push(system.probe);
  if (!system.storm.surveyed) candidates.push(system.storm);
  if (candidates.length === 0) return;

  let target = candidates[0];
  let bestDist = distance(ship.x, ship.y, target.x, target.y);
  for (const c of candidates.slice(1)) {
    const d = distance(ship.x, ship.y, c.x, c.y);
    if (d < bestDist) {
      bestDist = d;
      target = c;
    }
  }

  const sx = target.x - camera.x;
  const sy = target.y - camera.y;
  const lift = (target.nexusRadius || target.radius || 30) + 26;
  ctx.save();
  if (sx >= 30 && sx <= 1250 && sy >= 30 && sy <= 770) {
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 3.2);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(sx, sy - lift - 8);
    ctx.lineTo(sx + 6, sy - lift);
    ctx.lineTo(sx, sy - lift + 8);
    ctx.lineTo(sx - 6, sy - lift);
    ctx.closePath();
    ctx.fill();
  } else {
    let ex = Math.max(46, Math.min(1234, sx));
    let ey = Math.max(46, Math.min(754, sy));
    if (ex > 920 && ey < 258) ey = 258;
    // 右列时名称/距离两行（ey+26、ey+40）别撞上发现日志面板：
    // 面板纵向范围与 drawClockAndCargo/drawLog 同口径（货物行下移 20 后
    // 面板底缘下压，曾把这行标盖住一半，故在此补一道避让）。
    if (ex > 920) {
      const cargoRows = Object.entries(game.mission.cargo || {}).length;
      const logTop = 142 + cargoRows * 20 + 24;
      const logCount = Math.min(5, (game.mission.log || []).length);
      const logBottom = logTop + 28 + logCount * 20;
      if (ey + 46 > logTop - 6 && ey + 20 < logBottom + 6) ey = logBottom - 20;
    }
    const angle = Math.atan2(sy - 400, sx - 640);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, target.name || target.id || '', ex, ey + 26, 'bold 11px system-ui, sans-serif', '#ffd76a', 'center');
    text(ctx, `${Math.round(bestDist / 10)} km`, ex, ey + 40, '11px system-ui, sans-serif', '#dbe7f2', 'center');
  }
  ctx.restore();
}

// HUD 主入口，绘制顺序固定。
export function drawHUD(ctx, game, time) {
  const { ship, mission, camera } = game;
  drawBars(ctx, game, time);
  drawObjectiveArrow(ctx, game, time);
  const topY = drawClockAndCargo(ctx, game);
  drawLog(ctx, mission, topY);
  drawMinimap(ctx, game);
  drawHints(ctx);

  if (ship.thrustLocked) {
    text(ctx, 'THRUST LOCKED — RECHARGING', 640, 110, 'bold 15px system-ui, sans-serif', '#ffb347', 'center');
  }
  if (distance(ship.x, ship.y, STATION.x, STATION.y) < STATION.radius + 60 && ship.fuel < CONFIG.fuelMax) {
    text(ctx, 'REFUELING…', 640, 752, 'bold 13px system-ui, sans-serif', '#7ee2a0', 'center');
  }

  drawActionButtons(ctx, game, game.input);

  for (const f of game.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    const fx = f.x - camera.x;
    const fy = f.y - camera.y;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
    ctx.restore();
  }

  const banner = game.banner;
  if (banner && banner.text && time < banner.until) {
    ctx.save();
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    ctx.strokeText(banner.text, 640, 150);
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(banner.text, 640, 150);
    ctx.restore();
    if (banner.sub) text(ctx, banner.sub, 640, 176, '15px system-ui, sans-serif', '#e8eef5', 'center');
  }

  if (mission.paused) {
    ctx.fillStyle = 'rgba(2,6,14,0.6)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    text(ctx, 'PAUSED', 640, 400, 'bold 40px system-ui, sans-serif', '#e8eef5', 'center');
    text(ctx, 'Press P to resume', 640, 434, '16px system-ui, sans-serif', '#b8c9d8', 'center');
  }
}

// --- 标题屏 ---
export function drawTitle(ctx, game, input, time) {
  const { system } = game;
  ctx.fillStyle = 'rgba(2,6,14,0.72)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  text(ctx, 'STARFALL SURVEY', 640, 150, 'bold 58px system-ui, sans-serif', '#ffd76a', 'center');
  text(ctx, 'Chart the Kestrel system. Bring back what matters.', 640, 192, '22px system-ui, sans-serif', '#dbe7f2', 'center');

  // 口袋星图：整个星系缩成一枚徽章。
  const scale = 0.055;
  ctx.save();
  ctx.strokeStyle = 'rgba(140,180,220,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(640, 400, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(640, 400, 10, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of system.planets) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(640 + planet.x * scale, 400 + planet.y * scale, Math.max(4, planet.radius * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c7d5e2';
  ctx.beginPath();
  ctx.arc(640 + STATION.x * scale, 400 + STATION.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  // 口袋星图里的风暴圈：以初始半径画，示意风暴正在逼近外环。
  ctx.strokeStyle = 'rgba(177,140,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(640 + STORM.x * scale, 400 + STORM.y * scale, Math.max(4, STORM.baseRadius * scale), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  text(ctx, 'VESK · TARN · ILYA · KORVAX · THRENODY · HALCYON  +  COMET · ANCIENT PROBE · ION NEXUS', 640, 580, '13px system-ui, sans-serif', '#e8eef5', 'center');
  text(ctx, 'WASD / Arrows — thrust      E — scan a planet      Enter — return early', 640, 620, '16px system-ui, sans-serif', '#b8c9d8', 'center');
  text(ctx, '6:00 on the clock. Fuel is a decision. The storm swallows the outer ring — survey HALCYON before T+03:30.', 640, 646, '16px system-ui, sans-serif', '#b8c9d8', 'center');

  ctx.fillStyle = '#c98f2e';
  ctx.fillRect(510, 680, 260, 54);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.strokeRect(510, 680, 260, 54);
  text(ctx, 'LAUNCH SURVEY', 640, 715, 'bold 20px system-ui, sans-serif', '#1a1206', 'center');
  registerBtn(input, 'launch', 510, 680, 260, 54);

  text(ctx, 'Click or press Enter to depart', 640, 760, '14px system-ui, sans-serif', '#8ba3b8', 'center');
}

// --- 结算屏 ---
export function drawDebrief(ctx, game, input) {
  const { mission } = game;
  ctx.fillStyle = 'rgba(2,6,14,0.78)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  text(ctx, 'SURVEY COMPLETE', 640, 84, 'bold 34px system-ui, sans-serif', '#e8eef5', 'center');

  let reasonLine = 'Returned to Meridian Station early';
  if (mission.endReason === 'time up') reasonLine = 'Mission clock reached zero';
  else if (mission.endReason === 'hull lost') reasonLine = 'Hull lost — towed back to Meridian Station';
  text(ctx, reasonLine, 640, 112, '16px system-ui, sans-serif', '#9fc4e8', 'center');

  panel(ctx, 340, 140, 600, 300);
  const score = mission.score || {
    credits: mission.credits || 0,
    surveyBonus: 0,
    salvageBonus: 0,
    hullBonus: 0,
    fuelBonus: 0,
    timeBonus: 0,
    total: mission.credits || 0,
    grade: 'C',
  };
  text(ctx, String(score.total), 380, 200, 'bold 44px ui-monospace, monospace', '#ffd76a');
  text(ctx, `GRADE ${score.grade}`, 760, 200, 'bold 30px system-ui, sans-serif', '#e8eef5');

  const rows = [
    ['Survey credits', score.credits],
    ['Survey bonus', score.surveyBonus],
    ['Salvage bonus', score.salvageBonus],
    ['Hull intact bonus', score.hullBonus],
    ['Fuel remaining', score.fuelBonus],
    ['Time remaining', score.timeBonus],
  ];
  rows.forEach(([labelStr, value], i) => {
    const y = 244 + i * 30;
    text(ctx, labelStr, 380, y, '16px ui-monospace, monospace', '#b8c9d8');
    text(ctx, String(value), 900, y, '16px ui-monospace, monospace', '#e8eef5', 'right');
  });

  const discoveries = mission.discoveries || [];
  text(ctx, 'DISCOVERIES', 380, 470, 'bold 14px system-ui, sans-serif', '#9fc4e8');
  discoveries.forEach((d, i) => {
    const y = 494 + i * 20;
    text(ctx, `${d.name} — ${d.detail}`, 380, y, '14px ui-monospace, monospace', '#dbe7f2');
    text(ctx, `+${d.points}`, 900, y, '14px ui-monospace, monospace', '#ffd76a', 'right');
  });

  const logTop = 494 + discoveries.length * 20 + 14;
  text(ctx, 'DISCOVERY LOG', 380, logTop, 'bold 14px system-ui, sans-serif', '#9fc4e8');
  const entries = (mission.log || []).slice(-8);
  entries.forEach((entry, i) => {
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    const lx = col === 0 ? 380 : 656;
    const y = logTop + 24 + row * 18;
    ctx.font = '12px ui-monospace, monospace';
    text(ctx, entryStamp(entry), lx, y, '12px ui-monospace, monospace', '#7ee2a0');
    text(ctx, fitText(ctx, entryText(entry), col === 0 ? 208 : 192), lx + 56, y, '12px system-ui, sans-serif', '#dbe7f2');
  });

  ctx.fillStyle = '#c98f2e';
  ctx.fillRect(510, 736, 260, 50);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.strokeRect(510, 736, 260, 50);
  text(ctx, 'FLY AGAIN  (R)', 640, 769, 'bold 19px system-ui, sans-serif', '#1a1206', 'center');
  registerBtn(input, 'again', 510, 736, 260, 50);
}
