// Starfall Survey — screenshot scenes. ?shot=cover|scan|deep|debrief stages
// the real game state (same state, same renderer, no special-case drawing)
// and freezes it, so the capture is one deterministic frame of the game.
import { CONFIG } from './config.js';
import { addFloater, showBanner } from './hud.js';
import { addLog, recordDiscovery, endMission } from './mission.js';
import { cometPosition } from './system.js';

// Shot mode freezes game.time at 12 after staging; park the comet where
// it will be drawn at that frozen moment.
function stageComet(game) {
  const cp = cometPosition(12);
  game.system.comet.x = cp.x;
  game.system.comet.y = cp.y;
  game.system.comet.vx = cp.vx;
  game.system.comet.vy = cp.vy;
}

function stageEvent(game, target, units) {
  target.surveyed = true;
  game.mission.cargo[target.resource] = (game.mission.cargo[target.resource] || 0) + units;
  game.mission.credits += units * target.value;
  recordDiscovery(game.mission, {
    kind: 'event',
    name: target.name,
    detail: `${target.resource} ×${units}`,
    points: units * target.value,
  });
}

// Log one line stamped at its own mission moment (S-10): addLog stamps
// from mission.elapsed, so each entry gets its narrative time here and the
// caller restores the stage's elapsed afterwards.
function logAt(mission, elapsed, text) {
  mission.elapsed = elapsed;
  addLog(mission, text);
}

function stageSurveyed(game, planetId, resource, units, value) {
  const planet = game.system.planets.find((p) => p.id === planetId);
  planet.surveyed = true;
  game.system.surveyedCount += 1;
  game.mission.cargo[resource] = (game.mission.cargo[resource] || 0) + units;
  game.mission.credits += units * value;
  recordDiscovery(game.mission, {
    kind: 'planet',
    name: planet.name,
    detail: `${resource} ×${units}`,
    points: units * value,
  });
}

function stageCover(game) {
  const { ship, mission, particles } = game;
  stageComet(game);
  mission.phase = 'playing';
  mission.elapsed = 108;
  mission.clock = 252;
  // Close on TARN with the drive burning: the ringed giant fills the
  // right of the frame and the exhaust trail gives the still a direction.
  ship.x = 700;
  ship.y = -540;
  ship.vx = 120;
  ship.vy = -20;
  ship.angle = -0.35;
  ship.thrusting = true;
  ship.thrustPower = 1;
  ship.fuel = 83;
  ship.hull = 100;
  for (let i = 0; i < 16; i++) {
    const back = ship.angle + Math.PI;
    const d = 20 + i * 9;
    particles.push({
      x: ship.x + Math.cos(back) * d + (i % 3 - 1) * 3,
      y: ship.y + Math.sin(back) * d + ((i + 1) % 3 - 1) * 3,
      vx: 0,
      vy: 0,
      life: 1,
      age: i / 22,
      color: i % 3 === 0 ? '#7ec8ff' : '#ffb35c',
      size: 1.8 + (i % 4) * 0.7,
    });
  }
  // Two belt rocks at the frame edges for depth, and a sparkle of ice
  // crystals off TARN's rings.
  const coverSpots = [[215, -330], [1155, -255]];
  game.system.asteroids.slice(3, 5).forEach((rock, i) => {
    rock.x = coverSpots[i][0];
    rock.y = coverSpots[i][1];
  });
  for (let i = 0; i < 8; i++) {
    const a = -0.5 + i * 0.22;
    particles.push({
      x: 980 + Math.cos(a) * 185,
      y: -520 + Math.sin(a) * 52,
      vx: 0,
      vy: 0,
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
}

function stageScan(game) {
  const { ship, mission, scan, particles } = game;
  stageComet(game);
  mission.phase = 'playing';
  mission.elapsed = 175;
  mission.clock = 185;
  stageSurveyed(game, 'VESK', 'Ferrite', 18, 6);
  stageSurveyed(game, 'TARN', 'Helium-3', 22, 12);
  const ilya = game.system.planets.find((p) => p.id === 'ILYA');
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
  // Sparkle motes riding the scan ring, so the beam reads as energy.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.3;
    const rr = ilya.radius + 26;
    particles.push({
      x: ilya.x + Math.cos(a) * rr,
      y: ilya.y + Math.sin(a) * rr,
      vx: 0,
      vy: 0,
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
  addFloater(game.floaters, ship.x - 40, ship.y - 60, '+12 Water Ice', '#7ee2a0');
}

function stageDeep(game) {
  const { ship, mission, system, particles } = game;
  stageComet(game);
  mission.phase = 'playing';
  mission.elapsed = 252;
  mission.clock = 108;
  stageSurveyed(game, 'VESK', 'Ferrite', 18, 6);
  stageSurveyed(game, 'TARN', 'Helium-3', 22, 12);
  stageSurveyed(game, 'ILYA', 'Water Ice', 12, 8);
  stageSurveyed(game, 'KORVAX', 'Obsidian Glass', 20, 14);
  system.wreck.revealed = true;
  // Inside the ion storm: the violet cloud fills the frame, the nexus
  // crystal burns at centre and the ship rides the edge of the swirl.
  const storm = system.storm;
  ship.x = storm.x - 170;
  ship.y = storm.y + 90;
  ship.vx = 60;
  ship.vy = -30;
  ship.angle = -0.4;
  ship.thrusting = true;
  ship.thrustPower = 0.8;
  ship.fuel = 31;
  ship.hull = 64;
  game.cameraOverride = { x: storm.x - 640, y: storm.y - 400 };
  // Drag three belt rocks into the storm frame for scale and debris.
  const spots = [
    [storm.x - 430, storm.y - 260],
    [storm.x + 380, storm.y + 240],
    [storm.x + 300, storm.y - 330],
  ];
  system.asteroids.slice(0, 3).forEach((rock, i) => {
    rock.x = spots[i][0];
    rock.y = spots[i][1];
  });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    particles.push({
      x: storm.x + Math.cos(a) * 60,
      y: storm.y + Math.sin(a) * 60,
      vx: Math.cos(a) * 90,
      vy: Math.sin(a) * 90,
      life: 1.1,
      age: 0.4,
      color: i % 2 ? '#b18cff' : '#7ec8ff',
      size: 2.5,
    });
  }
  logAt(mission, 150, 'Surveyed KORVAX — Obsidian Glass ×20');
  logAt(mission, 210, 'Wreck signal triangulated');
  logAt(mission, 252, 'Ion storm — hull taking charge damage');
  mission.elapsed = 252;
  showBanner(game.banner, 'ION STORM', 'Hull draining — harvest fast or fly out', 0, 9999);
}

function stageDebrief(game) {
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
    kind: 'relic',
    name: 'SS MERIDIAN WRECK',
    detail: 'Relic Shards ×1',
    points: CONFIG.relicBonus,
  });
  stageEvent(game, game.system.comet, 16);
  mission.hullIntact = false;
  mission.fuelLeft = 40;
  logAt(mission, 12, 'Departed Meridian Station.');
  logAt(mission, 64, 'Surveyed VESK — Ferrite ×18');
  logAt(mission, 108, 'Surveyed TARN — Helium-3 ×22');
  logAt(mission, 150, 'Surveyed ILYA — Water Ice ×12');
  logAt(mission, 210, 'Surveyed KORVAX — Obsidian Glass ×20');
  logAt(mission, 250, 'Surveyed THRENODY — Bio Spores ×15');
  logAt(mission, 290, 'Salvaged Relic Shards from SS Meridian Wreck');
  logAt(mission, 330, 'HALLEY-KESTREL — Comet Ice ×16');
  mission.elapsed = 360;
  endMission(mission, 'time up');
}

export function applyShot(game, name) {
  const shots = {
    cover: stageCover,
    scan: stageScan,
    deep: stageDeep,
    debrief: stageDebrief,
  };
  const stage = shots[name];
  if (!stage) return false;
  stage(game);
  return true;
}
