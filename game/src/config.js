// Starfall Survey — every tunable constant in one place.
// One star system, fixed layout, zero randomness at runtime: the starfield
// and the asteroid belt come from a fixed seed so every run looks the same.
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
  // Hysteresis lock (S-9): once the tank hits empty, thrust stays locked
  // until solar has banked this much fuel again — fuel 0 means drift only.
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

export const STAR = {
  name: 'KESTREL',
  x: 0,
  y: 0,
  radius: 150,
};

export const STATION = {
  name: 'MERIDIAN STATION',
  x: 420,
  y: 0,
  radius: 46,
};

// Planets: position, radius, palette, resource, credit value, richness stars.
// Units on a successful scan: round(base 8..14 * (0.5 + 0.5 * stars)).
export const PLANETS = [
  { id: 'VESK', name: 'VESK', kind: 'desert', x: -620, y: 380, radius: 64,
    color: '#c98f4e', dark: '#8a5a28', resource: 'Ferrite', value: 6, stars: 2 },
  { id: 'TARN', name: 'TARN', kind: 'ringed', x: 980, y: -520, radius: 110,
    color: '#d8b25e', dark: '#a67c2e', resource: 'Helium-3', value: 12, stars: 3 },
  { id: 'ILYA', name: 'ILYA', kind: 'ice', x: -1450, y: -900, radius: 72,
    color: '#bcd8e8', dark: '#6f9ab5', resource: 'Water Ice', value: 8, stars: 2 },
  { id: 'KORVAX', name: 'KORVAX', kind: 'volcano', x: 1750, y: 700, radius: 68,
    color: '#c65a3a', dark: '#7e2f1c', resource: 'Obsidian Glass', value: 14, stars: 3 },
  { id: 'THRENODY', name: 'THRENODY', kind: 'ocean', x: -2100, y: 900, radius: 80,
    color: '#3f7fb5', dark: '#1f4d73', resource: 'Bio Spores', value: 10, stars: 2 },
  { id: 'HALCYON', name: 'HALCYON', kind: 'garden', x: 2300, y: -1100, radius: 76,
    color: '#6fae5e', dark: '#3d7038', resource: 'Xenon Gas', value: 16, stars: 3 },
];

export const ASTEROID_BELT = {
  radiusMin: 1300,
  radiusMax: 1600,
  arcStart: -0.9,
  arcEnd: 1.4,
  count: 26,
};

export const WRECK = {
  name: 'SS MERIDIAN WRECK',
  x: 1900,
  y: 1500,
  radius: 40,
};

export const FUEL_CELLS = [
  { x: -900, y: -1400 },
  { x: 1400, y: 1300 },
];

export const NEBULAE = [
  { x: -1200, y: -600, radius: 700, color: '168,120,220' },
  { x: 1400, y: 900, radius: 620, color: '90,180,200' },
  { x: 300, y: -1800, radius: 560, color: '220,150,90' },
];

export const STARFIELD_COUNT = 460;

// The comet: an elliptical circuit of the star, period in seconds. Its
// position is a pure function of mission time, so every run agrees.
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

// The ancient probe: a dead machine in the far corner, one rich scan.
export const PROBE = {
  name: 'ANCIENT PROBE',
  x: -1980,
  y: -1580,
  radius: 30,
  resource: 'Ancient Data',
  value: 22,
  stars: 3,
};

// The ion storm: a charged cloud in the deep outer system. Its nexus
// harvests rich, but the cloud itself eats hull while you sit in it.
export const STORM = {
  name: 'ION NEXUS',
  x: 1550,
  y: -1500,
  radius: 430,
  nexusRadius: 34,
  resource: 'Storm Crystals',
  value: 18,
  stars: 3,
  hullDrainPerSecond: 3,
};
