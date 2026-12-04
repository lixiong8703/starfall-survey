// Starfall Survey — screenshot scenes. ?shot=cover|scan|deep|debrief stages
// the real game state (same state, same renderer, no special-case drawing)
// and freezes it, so the capture is one deterministic frame of the game.
import { CONFIG } from './config.js';
import { addFloater, showBanner } from './hud.js';
import { addLog, recordDiscovery, endMission } from './mission.js';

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
  const { ship, mission } = game;
  mission.phase = 'playing';
  mission.elapsed = 108;
  mission.clock = 252;
  ship.x = 820;
  ship.y = -560;
  ship.vx = 40;
  ship.vy = 18;
  ship.angle = -0.4;
  ship.fuel = 100;
  ship.hull = 100;
  stageSurveyed(game, 'VESK', 'Ferrite', 18, 6);
  stageSurveyed(game, 'TARN', 'Helium-3', 22, 12);
  logAt(mission, 12, 'Departed Meridian Station.');
  logAt(mission, 64, 'Surveyed VESK — Ferrite ×18');
  logAt(mission, 108, 'Surveyed TARN — Helium-3 ×22');
  mission.elapsed = 108;
}

function stageScan(game) {
  const { ship, mission, scan } = game;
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
  logAt(mission, 12, 'Departed Meridian Station.');
  logAt(mission, 64, 'Surveyed VESK — Ferrite ×18');
  logAt(mission, 108, 'Surveyed TARN — Helium-3 ×22');
  logAt(mission, 175, 'Scanning ILYA…');
  mission.elapsed = 175;
  addFloater(game.floaters, ship.x - 40, ship.y - 60, '+12 Water Ice', '#7ee2a0');
}

function stageDeep(game) {
  const { ship, mission, system, particles } = game;
  mission.phase = 'playing';
  mission.elapsed = 252;
  mission.clock = 108;
  stageSurveyed(game, 'VESK', 'Ferrite', 18, 6);
  stageSurveyed(game, 'TARN', 'Helium-3', 22, 12);
  stageSurveyed(game, 'ILYA', 'Water Ice', 12, 8);
  stageSurveyed(game, 'KORVAX', 'Obsidian Glass', 20, 14);
  system.wreck.revealed = true;
  // Belt point on the wreck's bearing, so ship, belt and wreck share a frame.
  ship.x = 1138;
  ship.y = 900;
  ship.vx = -60;
  ship.vy = 40;
  ship.angle = 2.5;
  ship.fuel = 31;
  ship.hull = 76;
  game.cameraOverride = { x: 879, y: 800 };
  let nearest = null;
  let nearestDist = Infinity;
  for (const rock of system.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = rock;
    }
  }
  const rock = nearest;
  rock.alive = false;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    particles.push({
      x: rock.x + Math.cos(a) * 12,
      y: rock.y + Math.sin(a) * 12,
      vx: Math.cos(a) * 90,
      vy: Math.sin(a) * 90,
      life: 1.1,
      age: 0.4,
      color: i % 2 ? '#ff9a3d' : '#8d8578',
      size: 2.5,
    });
  }
  logAt(mission, 150, 'Surveyed KORVAX — Obsidian Glass ×20');
  logAt(mission, 210, 'Asteroid hit — hull −12');
  logAt(mission, 252, 'Wreck signal triangulated');
  logAt(mission, 290, 'Fuel low — refuel at Meridian.');
  mission.elapsed = 252;
  showBanner(game.banner, 'LOW FUEL', 'Meridian Station refuels free', 0, 9999);
}

function stageDebrief(game) {
  const { mission } = game;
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
  mission.hullIntact = false;
  mission.fuelLeft = 40;
  logAt(mission, 12, 'Departed Meridian Station.');
  logAt(mission, 64, 'Surveyed VESK — Ferrite ×18');
  logAt(mission, 108, 'Surveyed TARN — Helium-3 ×22');
  logAt(mission, 150, 'Surveyed ILYA — Water Ice ×12');
  logAt(mission, 210, 'Surveyed KORVAX — Obsidian Glass ×20');
  logAt(mission, 250, 'Surveyed THRENODY — Bio Spores ×15');
  logAt(mission, 290, 'Salvaged Relic Shards from SS Meridian Wreck');
  logAt(mission, 330, 'Wreck signal triangulated');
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
