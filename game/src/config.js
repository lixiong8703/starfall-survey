// config.js — Starfall Survey 的全部可调常量。
// 这里只放数据，不放逻辑：星系长什么样、船能飞多快、一次扫描值多少，
// 全部在这一处定死，其他模块只读不改，保证每次加载的宇宙都一模一样。

export const CONFIG = {
  seed: 20261204,
  canvasWidth: 1280,
  canvasHeight: 800,
  worldRadius: 2600,
  missionSeconds: 360,
  shipRadius: 14,
  thrustAccel: 420,
  maxSpeed: 300,
  damping: 0.995,
  fuelMax: 100,
  fuelBurnPerSecond: 3.5,
  // 推进迟滞锁：油烧到底后锁死推进，必须先靠太阳能攒回这么多才解锁。
  thrustResumeFuel: 10,
  stationRefuelPerSecond: 25,
  solarPerSecond: 1.5,
  solarNearStarPerSecond: 3.0,
  solarNearStarRange: 900,
  scanFuelCost: 5,
  scanRange: 150,
  scanSeconds: 1.2,
  hullMax: 100,
  asteroidDamage: 12,
  asteroidCooldownSeconds: 0.5,
  asteroidFerrite: 2,
  fuelCellBonus: 30,
  relicBonus: 150,
  surveyBonusPerPlanet: 25,
  hullIntactBonus: 50,
  timeBonusPerTenSeconds: 5,
  gradeS: 1500,
  gradeA: 1000,
  gradeB: 600,
};

// 中央恒星：只有位置、半径和名字，本身不可抵达。
export const STAR = {
  name: 'KESTREL',
  x: 0,
  y: 0,
  radius: 150,
};

// 母站：出发点、唯一免费加油点、提前返航的结算点。
export const STATION = {
  name: 'MERIDIAN STATION',
  x: 420,
  y: 0,
  radius: 46,
};

// 六颗可勘测行星。stars 是富集度（1–3 星），value 是每单位资源的信用点。
export const PLANETS = [
  { id: 'VESK', name: 'VESK', kind: 'desert', x: -620, y: 380, radius: 64, color: '#c98f4e', dark: '#8a5a28', resource: 'Ferrite', value: 6, stars: 2 },
  { id: 'TARN', name: 'TARN', kind: 'ringed', x: 980, y: -520, radius: 110, color: '#d8b25e', dark: '#a67c2e', resource: 'Helium-3', value: 12, stars: 3 },
  { id: 'ILYA', name: 'ILYA', kind: 'ice', x: -1450, y: -900, radius: 72, color: '#bcd8e8', dark: '#6f9ab5', resource: 'Water Ice', value: 8, stars: 2 },
  { id: 'KORVAX', name: 'KORVAX', kind: 'volcano', x: 1750, y: 700, radius: 68, color: '#c65a3a', dark: '#7e2f1c', resource: 'Obsidian Glass', value: 14, stars: 3 },
  { id: 'THRENODY', name: 'THRENODY', kind: 'ocean', x: -2100, y: 900, radius: 80, color: '#3f7fb5', dark: '#1f4d73', resource: 'Bio Spores', value: 10, stars: 2 },
  { id: 'HALCYON', name: 'HALCYON', kind: 'garden', x: 2300, y: -1100, radius: 76, color: '#6fae5e', dark: '#3d7038', resource: 'Xenon Gas', value: 16, stars: 3 },
];

// 小行星带：世界半径 1300–1600 的一段弧，撞一颗得 Ferrite，也撞掉船体。
export const ASTEROID_BELT = {
  radiusMin: 1300,
  radiusMax: 1600,
  arcStart: -0.9,
  arcEnd: 1.4,
  count: 26,
};

// 失事飞船：开局隐藏，勘测满两颗行星后才被三角定位揭示。
export const WRECK = {
  name: 'SS MERIDIAN WRECK',
  x: 1900,
  y: 1500,
  radius: 40,
};

// 漂流燃料舱的位置（碰到即 +30 燃料）。
export const FUEL_CELLS = [
  { x: -900, y: -1400 },
  { x: 1400, y: 1300 },
];

// 三片星云：位置、半径、'r,g,b' 颜色串（渲染时拼 alpha）。
export const NEBULAE = [
  { x: -1200, y: -600, radius: 700, color: '168,120,220' },
  { x: 1400, y: 900, radius: 620, color: '90,180,200' },
  { x: 300, y: -1800, radius: 560, color: '220,150,90' },
];

export const STARFIELD_COUNT = 460;

// 彗星：沿倾斜椭圆轨道运行，位置是任务时间的纯函数，不存状态。
export const COMET = {
  name: 'HALLEY-KESTREL',
  semiMajor: 2050,
  semiMinor: 1180,
  period: 230,
  phase: 2.2,
  tilt: -0.45,
  radius: 24,
  resource: 'Comet Ice',
  value: 20,
  stars: 3,
};

// 远古探测器：深空角落里的固定事件目标。
export const PROBE = {
  name: 'ANCIENT PROBE',
  x: -1980,
  y: -1580,
  radius: 30,
  resource: 'Ancient Data',
  value: 22,
  stars: 3,
};

// 离子风暴：云团里有可采集的晶体核心，但在云内会持续掉船体。
// 半径随任务时间扩张：baseRadius（t=0）→ maxRadius（t=missionSeconds），
// 逐个吞没外环行星；warnSeconds 是吞没前的预警提前量。
export const STORM = {
  name: 'ION NEXUS',
  x: 1550,
  y: -1500,
  radius: 430,
  baseRadius: 430,
  maxRadius: 1150,
  warnSeconds: 60,
  nexusRadius: 34,
  resource: 'Storm Crystals',
  value: 18,
  stars: 3,
  hullDrainPerSecond: 3,
};
