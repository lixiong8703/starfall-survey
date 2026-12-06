// Starfall Survey — the Kestrel system model: starfield, nebulae, asteroid
// belt, drifting fuel cells and the hidden wreck. Everything is built from
// one fixed seed, so the system is identical on every load.
import {
  CONFIG, STAR, STATION, PLANETS, ASTEROID_BELT, WRECK, FUEL_CELLS,
  NEBULAE, STARFIELD_COUNT, COMET, PROBE, STORM,
} from './config.js';

// splitmix32: small deterministic PRNG. Same seed, same system, every run.
// (Stateless counter + two xor-multiply finalizer rounds; no shared state
// between calls beyond the counter, so two runs from one seed agree.)
export function splitmix32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x9e3779b9) >>> 0;
    let z = a;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    z = (z ^ (z >>> 15)) >>> 0;
    return z / 4294967296;
  };
}

export function createSystem() {
  const rand = splitmix32(CONFIG.seed);

  const starColors = ['#ffffff', '#ffffff', '#cfe4ff', '#ffe9c4', '#ffc4b0'];
  const stars = [];
  for (let i = 0; i < STARFIELD_COUNT; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * (CONFIG.worldRadius + 400);
    const tier = rand();
    stars.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: tier < 0.6 ? 1 : tier < 0.9 ? 1.6 : 2.4,
      alpha: 0.35 + rand() * 0.6,
      twinkle: rand() * Math.PI * 2,
      color: starColors[Math.floor(rand() * starColors.length)],
      // Near-layer stars are the bright few that carry a cross sparkle.
      sparkle: tier >= 0.9,
    });
  }

  const asteroids = [];
  for (let i = 0; i < ASTEROID_BELT.count; i++) {
    const angle = ASTEROID_BELT.arcStart
      + rand() * (ASTEROID_BELT.arcEnd - ASTEROID_BELT.arcStart);
    const dist = ASTEROID_BELT.radiusMin
      + rand() * (ASTEROID_BELT.radiusMax - ASTEROID_BELT.radiusMin);
    asteroids.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: 12 + rand() * 16,
      rot: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.4,
      alive: true,
      cooldown: 0,
    });
  }

  const fuelCells = FUEL_CELLS.map((cell) => ({ ...cell, taken: false }));

  return {
    star: STAR,
    station: STATION,
    planets: PLANETS.map((p) => ({ ...p, surveyed: false })),
    asteroids,
    fuelCells,
    wreck: { ...WRECK, revealed: false, surveyed: false },
    comet: { ...COMET, surveyed: false, x: 0, y: 0, vx: 0, vy: 0 },
    probe: { ...PROBE, surveyed: false },
    storm: { ...STORM, surveyed: false, warned: false },
    stars,
    nebulae: NEBULAE,
    surveyedCount: 0,
  };
}

// The comet's position on its ellipse at mission time t (seconds), with
// the velocity direction the tail streams away from. Pure function of t.
export function cometPosition(t) {
  const a = COMET.phase + (t / COMET.period) * Math.PI * 2;
  const ex = Math.cos(a) * COMET.semiMajor;
  const ey = Math.sin(a) * COMET.semiMinor;
  const dx = -Math.sin(a) * COMET.semiMajor;
  const dy = Math.cos(a) * COMET.semiMinor;
  const cos = Math.cos(COMET.tilt);
  const sin = Math.sin(COMET.tilt);
  return {
    x: ex * cos - ey * sin,
    y: ex * sin + ey * cos,
    vx: dx * cos - dy * sin,
    vy: dx * sin + dy * cos,
  };
}

// The wreck signal is triangulated once any two planets have been surveyed.
export function maybeRevealWreck(system, log) {
  if (!system.wreck.revealed && system.surveyedCount >= 2) {
    system.wreck.revealed = true;
    if (log) log('Wreck signal triangulated');
    return true;
  }
  return false;
}

export function planetById(system, id) {
  return system.planets.find((p) => p.id === id);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
