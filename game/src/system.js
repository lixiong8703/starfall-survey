// system.js — 星系模型。
// 负责用固定种子把整个 Kestrel 星系生成出来：星野、小行星带、
// 行星副本、燃料舱、失事船、彗星、探测器和风暴区。
// 生成过程完全确定性：同一种子，两次加载得到同一个宇宙。

import {
  CONFIG,
  STAR,
  STATION,
  PLANETS,
  ASTEROID_BELT,
  WRECK,
  FUEL_CELLS,
  NEBULAE,
  STARFIELD_COUNT,
  COMET,
  PROBE,
  STORM,
} from './config.js';

// splitmix32：计数器型伪随机发生器，返回一个不断吐出 [0,1) 的函数。
export function splitmix32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x9e3779b9) >>> 0;
    let z = a;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return ((z ^ (z >>> 15)) >>> 0) / 4294967296;
  };
}

// 两点距离，全游戏统一走这一份实现。
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// 按 id 查行星，查不到返回 null。
export function planetById(system, id) {
  for (const planet of system.planets) {
    if (planet.id === id) return planet;
  }
  return null;
}

// 风暴半径是任务时间 elapsed 的纯函数：t=0 时 baseRadius，
// t=missionSeconds 时 maxRadius，中间线性扩张。不引入新的随机源。
export function stormRadiusAt(elapsed) {
  const t = Math.max(0, Math.min(elapsed, CONFIG.missionSeconds));
  return STORM.baseRadius
    + (STORM.maxRadius - STORM.baseRadius) * t / CONFIG.missionSeconds;
}

// 下一颗将被风暴吞没的行星：6 颗行星中未勘测、未被吞没、
// 且中心距 < maxRadius 的，取被吞没时刻最早的一颗。
// secondsLeft = 被吞没时刻 − elapsed；最早那颗已过吞没时刻则返回 null。
export function nextStormTarget(system, elapsed) {
  let best = null;
  let bestTime = Infinity;
  for (const planet of system.planets) {
    if (planet.surveyed || planet.swallowed) continue;
    const dist = distance(planet.x, planet.y, system.storm.x, system.storm.y);
    if (dist >= STORM.maxRadius) continue;
    const swallowAt = (dist - STORM.baseRadius)
      / (STORM.maxRadius - STORM.baseRadius) * CONFIG.missionSeconds;
    if (swallowAt < bestTime) {
      bestTime = swallowAt;
      best = planet;
    }
  }
  if (!best) return null;
  const secondsLeft = bestTime - elapsed;
  if (secondsLeft < 0) return null;
  return { planet: best, secondsLeft };
}

// 生成星野：三档大小，最亮的一档带十字闪。
function buildStarfield(rand) {
  const palette = ['#ffffff', '#ffffff', '#cfe4ff', '#ffe9c4', '#ffc4b0'];
  const stars = [];
  for (let i = 0; i < STARFIELD_COUNT; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * (CONFIG.worldRadius + 400);
    const tier = rand();
    let radius = 1;
    if (tier >= 0.9) radius = 2.4;
    else if (tier >= 0.6) radius = 1.6;
    stars.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius,
      alpha: 0.35 + rand() * 0.6,
      twinkle: rand() * Math.PI * 2,
      color: palette[Math.floor(rand() * 5)],
      sparkle: tier >= 0.9,
    });
  }
  return stars;
}

// 生成小行星带：弧段内撒点，每块带自转角速度。
function buildAsteroids(rand) {
  const belt = ASTEROID_BELT;
  const rocks = [];
  for (let i = 0; i < belt.count; i += 1) {
    const angle = belt.arcStart + rand() * (belt.arcEnd - belt.arcStart);
    const dist = belt.radiusMin + rand() * (belt.radiusMax - belt.radiusMin);
    rocks.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: 12 + rand() * 16,
      rot: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.4,
      alive: true,
      cooldown: 0,
    });
  }
  return rocks;
}

// 组装一个全新的星系状态。配置表里的对象全部复制一份再挂状态位，
// 这样重开一局不会把上一局的 surveyed/taken 标记带进来。
export function createSystem() {
  const rand = splitmix32(CONFIG.seed);
  const stars = buildStarfield(rand);
  const asteroids = buildAsteroids(rand);
  return {
    star: STAR,
    station: STATION,
    stars,
    nebulae: NEBULAE,
    asteroids,
    fuelCells: FUEL_CELLS.map((cell) => ({ ...cell, taken: false })),
    planets: PLANETS.map((planet) => ({ ...planet, surveyed: false, swallowed: false })),
    wreck: { ...WRECK, revealed: false, surveyed: false },
    comet: { ...COMET, surveyed: false, x: 0, y: 0, vx: 0, vy: 0 },
    probe: { ...PROBE, surveyed: false },
    storm: { ...STORM, radius: stormRadiusAt(0), surveyed: false, warned: false, warnTarget: null },
    surveyedCount: 0,
  };
}

// 彗星在任务时间 t 的位置与速度方向。
// 先在未倾斜的椭圆上取点，再把位置和切向一起按 tilt 旋转。
export function cometPosition(t) {
  const a = COMET.phase + (t / COMET.period) * Math.PI * 2;
  const ex = Math.cos(a) * COMET.semiMajor;
  const ey = Math.sin(a) * COMET.semiMinor;
  const dx = -Math.sin(a) * COMET.semiMajor;
  const dy = Math.cos(a) * COMET.semiMinor;
  const cosT = Math.cos(COMET.tilt);
  const sinT = Math.sin(COMET.tilt);
  return {
    x: ex * cosT - ey * sinT,
    y: ex * sinT + ey * cosT,
    vx: dx * cosT - dy * sinT,
    vy: dx * sinT + dy * cosT,
  };
}

// 勘测满两颗行星后，失事船信号被三角定位揭示。只触发一次。
export function maybeRevealWreck(system, log) {
  if (system.wreck.revealed) return false;
  if (system.surveyedCount < 2) return false;
  system.wreck.revealed = true;
  if (typeof log === 'function') log('Wreck signal triangulated');
  return true;
}
