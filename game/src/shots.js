// shots.js — 截图场景模式。
// 读 ?shot=cover|scan|deep|debrief，把任务摆到指定的确定性场景：
// 飞船位置、已勘测进度、货物、日志时间戳、粒子全部手工布景，
// 保证同一场景每次打开都长得一模一样，截图可逐张复现。

import { cometPosition, planetById, stormRadiusAt } from './system.js';
import { addFloater, showBanner } from './hud.js';
import * as Mission from './mission.js';

// mission.js 的日志/发现/结算按规格名优先，缺失时本地等价兜底。
function addLog(mission, logText) {
  if (typeof Mission.addLog === 'function') { Mission.addLog(mission, logText); return; }
  if (!Array.isArray(mission.log)) mission.log = [];
  mission.log.push({ t: mission.elapsed, time: mission.elapsed, text: logText });
}

function recordDiscovery(mission, entry) {
  if (typeof Mission.recordDiscovery === 'function') { Mission.recordDiscovery(mission, entry); return; }
  if (!Array.isArray(mission.discoveries)) mission.discoveries = [];
  mission.discoveries.push(entry);
}

function endMission(mission, reason) {
  if (typeof Mission.endMission === 'function') { Mission.endMission(mission, reason); return; }
  mission.reason = reason;
  mission.phase = 'debrief';
}

// 在指定任务时刻写一条日志：先拨 elapsed 再写，时间戳自然对位。
function logAt(mission, elapsed, text) {
  mission.elapsed = elapsed;
  addLog(mission, text);
}

// 把一颗行星摆成"已勘测"：状态位、计数、货物、信用点、发现条目一起补齐。
function stageSurveyed(game, planetId, resource, units, value) {
  const planet = planetById(game.system, planetId);
  if (!planet) return;
  planet.surveyed = true;
  game.system.surveyedCount += 1;
  const mission = game.mission;
  if (!mission.cargo) mission.cargo = {};
  mission.cargo[resource] = (mission.cargo[resource] || 0) + units;
  mission.credits = (mission.credits || 0) + units * value;
  recordDiscovery(mission, {
    kind: 'planet', name: planet.name,
    detail: `${resource} ×${units}`, points: units * value,
  });
}

// 事件目标（彗星等）的已完成布景，口径同 stageSurveyed。
function stageEvent(game, target, units) {
  target.surveyed = true;
  const mission = game.mission;
  if (!mission.cargo) mission.cargo = {};
  mission.cargo[target.resource] = (mission.cargo[target.resource] || 0) + units;
  mission.credits = (mission.credits || 0) + units * target.value;
  recordDiscovery(mission, {
    kind: 'event', name: target.name,
    detail: `${target.resource} ×${units}`, points: units * target.value,
  });
}

// 截图模式冻结在 time=12，彗星先摆到那一刻的位置。
function stageComet(game) {
  const pos = cometPosition(12);
  game.system.comet.x = pos.x;
  game.system.comet.y = pos.y;
  game.system.comet.vx = pos.vx;
  game.system.comet.vy = pos.vy;
}

function particle(game, fields) {
  game.particles.push({ vx: 0, vy: 0, age: 0, ...fields });
}

// --- 封面：满帧海报——大行星 + 大飞船 + 彗星斜穿 + 恒星辉光 + 母站同框 ---
function shotCover(game) {
  const { mission, ship } = game;
  stageComet(game);
  // 彗星截图冻结摆位（沿用 stageComet 后的手动覆盖先例）。
  game.system.comet.x = 235;
  game.system.comet.y = -610;
  game.system.comet.vx = 150;
  game.system.comet.vy = 95;
  mission.phase = 'playing';
  mission.elapsed = 108;
  mission.clock = 252;
  game.cameraOverride = { x: 140, y: -715 };

  ship.x = 350;
  ship.y = -420;
  ship.vx = 175;
  ship.vy = -62;
  ship.angle = -0.30;
  ship.thrusting = true;
  ship.thrustPower = 1;
  ship.fuel = 83;
  ship.hull = 100;

  game.system.nebulae[0].x = 430;
  game.system.nebulae[0].y = -480;

  const back = ship.angle + Math.PI;
  const perp = back + Math.PI / 2;
  for (let i = 0; i < 26; i += 1) {
    const d = 18 + i * 8;
    const jitter = ((i % 3) - 1) * 3;
    particle(game, {
      x: ship.x + Math.cos(back) * d + Math.cos(perp) * jitter,
      y: ship.y + Math.sin(back) * d + Math.sin(perp) * jitter,
      life: 1,
      age: (i / 26) * 0.8,
      color: i % 3 === 0 ? '#7ec8ff' : '#ffb35c',
      size: 1.8 + (i % 4) * 0.7,
    });
  }

  const stardustColors = ['#ffffff', '#cfe4ff', '#ffe9b0', '#ffffff'];
  for (let i = 0; i < 46; i += 1) {
    particle(game, {
      x: 60 + ((i * 271 + i * i * 53) % 1240),
      y: -720 + ((i * 389 + i * i * 97) % 700),
      life: 1,
      age: (i % 5) / 10,
      color: stardustColors[i % 4],
      size: 1 + (i % 3) * 0.6,
    });
  }

  const rocks = game.system.asteroids;
  if (rocks[3]) { rocks[3].x = 1230; rocks[3].y = -140; }
  if (rocks[4]) { rocks[4].x = 90; rocks[4].y = -180; }
  if (rocks[5]) { rocks[5].x = 1150; rocks[5].y = -700; }

  for (let i = 0; i < 12; i += 1) {
    const a = -0.5 + i * 0.22;
    particle(game, {
      x: 980 + Math.cos(a) * 185,
      y: -520 + Math.sin(a) * 52,
      life: 1,
      age: (i % 3) / 5,
      color: '#ffe9b0',
      size: 2,
    });
  }

  stageSurveyed(game, 'VESK', 'Ferrite', 18, 6);
  stageSurveyed(game, 'TARN', 'Helium-3', 22, 12);
  logAt(mission, 12, 'Departed Meridian Station.');
  logAt(mission, 64, 'Surveyed VESK — Ferrite ×18');
  logAt(mission, 108, 'Surveyed TARN — Helium-3 ×22');
  mission.elapsed = 108;
  game.system.storm.radius = stormRadiusAt(mission.elapsed);
  return true;
}

// --- 扫描图：ILYA 近旁，扫描环转到 65%，飘字刚跳出来 ---
function shotScan(game) {
  const { mission, ship, scan } = game;
  stageComet(game);
  mission.phase = 'playing';
  mission.elapsed = 175;
  mission.clock = 185;

  stageSurveyed(game, 'VESK', 'Ferrite', 18, 6);
  stageSurveyed(game, 'TARN', 'Helium-3', 22, 12);

  const ilya = planetById(game.system, 'ILYA');
  ship.x = ilya.x + ilya.radius + 60;
  ship.y = ilya.y + 30;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = Math.PI;

  scan.active = true;
  scan.target = ilya;
  scan.targetKind = 'planet';
  scan.progress = 0.65;
  scan.seconds = 0.78;

  const rr = ilya.radius + 26;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + 0.3;
    particle(game, {
      x: ilya.x + Math.cos(a) * rr,
      y: ilya.y + Math.sin(a) * rr,
      life: 1,
      age: (i % 4) / 6,
      color: i % 2 ? '#7ee2a0' : '#aee2ff',
      size: 2 + (i % 3),
    });
  }

  logAt(mission, 12, 'Departed Meridian Station.');
  logAt(mission, 64, 'Surveyed VESK — Ferrite ×18');
  logAt(mission, 108, 'Surveyed TARN — Helium-3 ×22');
  logAt(mission, 175, 'Scanning ILYA…');
  mission.elapsed = 175;
  game.system.storm.radius = stormRadiusAt(mission.elapsed);

  addFloater(game.floaters, ship.x - 40, ship.y - 60, '+12 Water Ice', '#7ee2a0');
  return true;
}

// --- 深空图：风暴满帧，HALCYON 已被吞没，TARN 正在倒计时 ---
function shotDeep(game) {
  const { mission, ship } = game;
  stageComet(game);
  mission.phase = 'playing';
  mission.elapsed = 300;
  mission.clock = 60;

  stageSurveyed(game, 'VESK', 'Ferrite', 18, 6);
  stageSurveyed(game, 'ILYA', 'Water Ice', 12, 8);
  stageSurveyed(game, 'KORVAX', 'Obsidian Glass', 20, 14);
  game.system.wreck.revealed = true;

  // HALCYON 已在 T+03:30 被风暴吞没，下一颗是 TARN。
  const storm = game.system.storm;
  planetById(game.system, 'HALCYON').swallowed = true;
  storm.warnTarget = 'TARN';

  // 船摆到风暴边缘、HALCYON 外侧；相机让风暴中心、HALCYON 与船同框。
  ship.x = 2494;
  ship.y = -997;
  ship.vx = 60;
  ship.vy = -30;
  ship.angle = -0.4;
  ship.thrusting = true;
  ship.thrustPower = 0.8;
  ship.fuel = 31;
  ship.hull = 64;
  game.cameraOverride = { x: 1285, y: -1700 };

  const rocks = game.system.asteroids;
  const spots = [
    [storm.x - 430, storm.y - 260],
    [storm.x + 380, storm.y + 240],
    [storm.x + 300, storm.y - 330],
  ];
  spots.forEach(([rx, ry], i) => {
    if (rocks[i]) { rocks[i].x = rx; rocks[i].y = ry; }
  });

  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2;
    particle(game, {
      x: storm.x + Math.cos(a) * 60,
      y: storm.y + Math.sin(a) * 60,
      life: 1.1,
      age: 0.4,
      color: i % 2 ? '#b18cff' : '#7ec8ff',
      size: 2.5,
    });
  }

  logAt(mission, 150, 'Surveyed KORVAX — Obsidian Glass ×20');
  logAt(mission, 210, 'Storm swallowed HALCYON — too late to survey');
  logAt(mission, 300, 'Storm closing on TARN — 00:52 left');
  mission.elapsed = 300;
  game.system.storm.radius = stormRadiusAt(mission.elapsed);

  showBanner(game.banner, 'OUTER RING FALLING', 'HALCYON swallowed — TARN in 00:52', 0, 9999);
  return true;
}

// --- 结算图：一整轮的账：五行星 + 打捞 + 彗星，时钟归零 ---
function shotDebrief(game) {
  const { mission } = game;
  stageComet(game);
  mission.elapsed = 360;
  mission.clock = 0;

  stageSurveyed(game, 'VESK', 'Ferrite', 18, 6);
  stageSurveyed(game, 'TARN', 'Helium-3', 22, 12);
  stageSurveyed(game, 'ILYA', 'Water Ice', 12, 8);
  stageSurveyed(game, 'KORVAX', 'Obsidian Glass', 20, 14);
  stageSurveyed(game, 'THRENODY', 'Bio Spores', 15, 10);

  mission.relic = true;
  recordDiscovery(mission, {
    kind: 'relic', name: 'SS MERIDIAN WRECK',
    detail: 'Relic Shards ×1', points: 150,
  });
  stageEvent(game, game.system.comet, 16);

  mission.hullIntact = false;
  mission.fuelLeft = 40;

  // 终局：HALCYON 与 TARN 均已被风暴吞没。
  planetById(game.system, 'HALCYON').swallowed = true;
  planetById(game.system, 'TARN').swallowed = true;
  game.system.storm.warnTarget = 'TARN';

  logAt(mission, 12, 'Departed Meridian Station.');
  logAt(mission, 64, 'Surveyed VESK — Ferrite ×18');
  logAt(mission, 108, 'Surveyed TARN — Helium-3 ×22');
  logAt(mission, 150, 'Surveyed ILYA — Water Ice ×12');
  logAt(mission, 210, 'Surveyed KORVAX — Obsidian Glass ×20');
  logAt(mission, 210, 'Storm swallowed HALCYON — too late to survey');
  logAt(mission, 250, 'Surveyed THRENODY — Bio Spores ×15');
  logAt(mission, 290, 'Salvaged Relic Shards from SS Meridian Wreck');
  logAt(mission, 330, 'HALLEY-KESTREL — Comet Ice ×16');
  mission.elapsed = 360;
  game.system.storm.radius = stormRadiusAt(mission.elapsed);

  endMission(mission, 'time up');
  return true;
}

const SCENES = {
  cover: shotCover,
  scan: shotScan,
  deep: shotDeep,
  debrief: shotDebrief,
};

// 场景分发入口：未知场景名返回 false，什么都不动。
export function applyShot(game, name) {
  const scene = SCENES[name];
  if (!scene) return false;
  return scene(game);
}
