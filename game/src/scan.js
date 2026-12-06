// Starfall Survey — scanning and harvesting: get close, hold the beam, and
// the planet gives up its cargo. Each target scans once; the wreck pays a
// salvage bonus instead of cargo.
import { CONFIG } from './config.js';
import { distance, maybeRevealWreck } from './system.js';

export function createScan() {
  return {
    active: false,
    target: null,
    targetKind: 'planet',
    progress: 0,
    seconds: 0,
  };
}

function scanYield(planet, randValue) {
  // base 8..14, scaled by richness: 2 stars -> x1.5, 3 stars -> x2.
  const base = 8 + Math.floor(randValue * 7);
  return Math.round(base * (0.5 + 0.5 * planet.stars));
}

// Nearest scannable target within range, or null. Beyond the planets and
// the wreck: the comet (position read off the system, kept current by the
// main loop), the ancient probe and the ion nexus are one-shot events.
export function findScanTarget(ship, system) {
  let best = null;
  let bestDist = CONFIG.scanRange;
  const consider = (kind, ref, radius) => {
    const d = distance(ship.x, ship.y, ref.x, ref.y)
      - radius - CONFIG.shipRadius;
    if (d < bestDist) {
      bestDist = d;
      best = { kind, ref };
    }
  };
  for (const planet of system.planets) {
    if (planet.surveyed) continue;
    consider('planet', planet, planet.radius);
  }
  if (system.wreck.revealed && !system.wreck.surveyed) {
    consider('wreck', system.wreck, system.wreck.radius);
  }
  if (!system.comet.surveyed) consider('comet', system.comet, system.comet.radius);
  if (!system.probe.surveyed) consider('probe', system.probe, system.probe.radius);
  if (!system.storm.surveyed) consider('storm', system.storm, system.storm.nexusRadius);
  return best;
}

export function tryStartScan(scan, ship, system) {
  if (scan.active) return false;
  if (ship.fuel < CONFIG.scanFuelCost) return false;
  const target = findScanTarget(ship, system);
  if (!target) return false;
  scan.active = true;
  scan.target = target.ref;
  scan.targetKind = target.kind;
  scan.progress = 0;
  scan.seconds = 0;
  ship.fuel = Math.max(0, ship.fuel - CONFIG.scanFuelCost);
  return true;
}

// Advance an active scan. onHit fires once when the ring completes.
// randValue in [0,1) decides the yield; shots pass a fixed one.
export function updateScan(scan, ship, system, dt, randValue, hooks) {
  if (!scan.active || !scan.target) return;
  scan.seconds += dt;
  scan.progress = Math.min(1, scan.seconds / CONFIG.scanSeconds);
  if (scan.progress >= 1) {
    const target = scan.target;
    const kind = scan.targetKind;
    scan.active = false;
    scan.target = null;
    scan.progress = 0;
    if (kind === 'planet') {
      const units = scanYield(target, randValue);
      target.surveyed = true;
      system.surveyedCount += 1;
      if (hooks.onSurveyed) hooks.onSurveyed(target, units);
      maybeRevealWreck(system, hooks.log);
    } else if (kind === 'wreck') {
      target.surveyed = true;
      if (hooks.onSalvage) hooks.onSalvage(target);
    } else {
      // comet / probe / storm: one-shot event targets, same yield shape.
      const units = scanYield(target, randValue);
      target.surveyed = true;
      if (hooks.onEvent) hooks.onEvent(target, kind, units);
    }
  }
}

export function cancelScan(scan) {
  scan.active = false;
  scan.target = null;
  scan.progress = 0;
  scan.seconds = 0;
}
