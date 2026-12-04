// Starfall Survey — the Kestrel system model: starfield, nebulae, asteroid
// belt, drifting fuel cells and the hidden wreck. Everything is built from
// one fixed seed, so the system is identical on every load.
import {
  CONFIG, STAR, STATION, PLANETS, ASTEROID_BELT, WRECK, FUEL_CELLS,
  NEBULAE, STARFIELD_COUNT,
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
    stars,
    nebulae: NEBULAE,
    surveyedCount: 0,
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
