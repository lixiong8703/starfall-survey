import { CONFIG, STORM } from './config.js';
import { createSystem, distance, cometPosition, stormRadiusAt, nextStormTarget } from './system.js';
import { createShip, updateShip } from './ship.js';
import { createScan, tryStartScan, updateScan, cancelScan } from './scan.js';
import {
  createMission,
  addLog,
  addCargo,
  recordDiscovery,
  missionTick,
  endMission,
  resetMission,
  formatClock,
} from './mission.js';
import {
  createInput,
  attachInput,
  thrustVector,
  takePressed,
  clickedButton,
  resetButtons,
} from './input.js';
import {
  createAudio,
  unlockAudio,
  playScanPulse,
  playCollect,
  playThud,
  playDiscoveryHorn,
  playTick,
  setEngine,
} from './audio.js';
import {
  drawWorld,
  createCamera,
  updateCamera,
  createParticles,
  spawnBurst,
  updateParticles,
} from './render.js';
import {
  drawHUD,
  drawTitle,
  drawDebrief,
  createFloaters,
  addFloater,
  updateFloaters,
  createBanner,
  showBanner,
} from './hud.js';
import { applyShot } from './shots.js';

const STEP = 1 / 60;

export function createGame(canvas) {
  const system = createSystem();
  const cp = cometPosition(0);
  system.comet.x = cp.x;
  system.comet.y = cp.y;
  system.comet.vx = cp.vx;
  system.comet.vy = cp.vy;
  const input = createInput();
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    system,
    ship: createShip(),
    scan: createScan(),
    mission: createMission(),
    camera: createCamera(),
    particles: createParticles(),
    floaters: createFloaters(),
    banner: createBanner(),
    input,
    audio: createAudio(),
    time: 0,
    shotMode: null,
    lastTickSecond: -1,
  };
  attachInput(input, canvas);
  return game;
}

export function resetGame(game) {
  game.system = createSystem();
  const cp = cometPosition(0);
  game.system.comet.x = cp.x;
  game.system.comet.y = cp.y;
  game.system.comet.vx = cp.vx;
  game.system.comet.vy = cp.vy;
  game.ship = createShip();
  game.scan = createScan();
  resetMission(game.mission);
  game.particles = createParticles();
  game.floaters = createFloaters();
  game.banner.text = '';
  game.time = 0;
  game.lastTickSecond = -1;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  syncMissionDerived(game);
}

export function startMission(game) {
  game.mission.phase = 'playing';
  addLog(game.mission, 'Departed Meridian Station.');
  addLog(game.mission, 'Survey arrow online — follow the gold marker.');
}

export function syncMissionDerived(game) {
  game.mission.hullIntact = game.ship.hull >= 100;
  game.mission.fuelLeft = game.ship.fuel;
}

export function update(game, dt) {
  const { mission, input, audio, ship, system, scan } = game;

  // 1. Time, derived mission state, comet position.
  game.time += dt;
  syncMissionDerived(game);
  const cp = cometPosition(game.time);
  system.comet.x = cp.x;
  system.comet.y = cp.y;
  system.comet.vx = cp.vx;
  system.comet.vy = cp.vy;

  // 2. Mute toggle.
  if (takePressed(input, 'mute')) {
    audio.muted = !audio.muted;
    if (audio.muted) setEngine(audio, false, 0);
  }

  // 3. Restart.
  if (takePressed(input, 'restart')) {
    resetGame(game);
    return;
  }

  // 4. Mouse click (read once per frame).
  const clicked = clickedButton(input);

  // 5. Title phase.
  if (mission.phase === 'title') {
    if (takePressed(input, 'confirm') || clicked === 'launch') {
      unlockAudio(audio);
      startMission(game);
    }
    return;
  }

  // 6. Debrief phase.
  if (mission.phase === 'debrief') {
    takePressed(input, 'confirm');
    if (clicked === 'again') {
      resetGame(game);
    }
    return;
  }

  // 7. Pause.
  if (takePressed(input, 'pause')) {
    mission.paused = !mission.paused;
  }
  if (mission.paused) {
    takePressed(input, 'confirm');
    setEngine(audio, false, 0);
    return;
  }

  // 8. Mission clock.
  missionTick(mission, dt);
  if (mission.phase === 'debrief') return;

  // 9. Final-10-seconds tick sound.
  const ceilClock = Math.ceil(mission.clock);
  if (ceilClock !== game.lastTickSecond) {
    game.lastTickSecond = ceilClock;
    if (mission.clock <= 10) playTick(audio);
  }

  // 9b. Ion storm expansion: the radius grows with mission time and swallows
  // the outer ring planet by planet. One 60-second warning per planet.
  const stormState = system.storm;
  stormState.radius = stormRadiusAt(mission.elapsed);
  const next = nextStormTarget(system, mission.elapsed);
  if (next && next.secondsLeft <= STORM.warnSeconds && stormState.warnTarget !== next.planet.id) {
    stormState.warnTarget = next.planet.id;
    addLog(mission, `Storm closing on ${next.planet.name} — ${formatClock(next.secondsLeft)} left`);
    showBanner(game.banner, 'STORM CLOSING', `${next.planet.name} swallowed in ${formatClock(next.secondsLeft)}`, game.time);
  }
  for (const planet of system.planets) {
    if (planet.surveyed || planet.swallowed) continue;
    if (distance(planet.x, planet.y, stormState.x, stormState.y) < stormState.radius) {
      planet.swallowed = true;
      addLog(mission, `Storm swallowed ${planet.name} — too late to survey`);
      showBanner(game.banner, 'OUTER RING FALLING', `${planet.name} swallowed by the storm`, game.time);
      if (scan.active && scan.target === planet) {
        cancelScan(scan);
        addLog(mission, 'Scan lost — target swallowed by the storm');
      }
    }
  }

  // 10. Ship physics and events.
  const thrust = thrustVector(input);
  updateShip(ship, thrust, dt, system, {
    onAsteroidHit(rock) {
      spawnBurst(game.particles, rock.x, rock.y, '#ff9a3d', 16);
      playThud(audio);
      addLog(mission, 'Asteroid hit — hull −12');
      addCargo(mission, 'Ferrite', 2, 6);
      addFloater(game.floaters, ship.x, ship.y - 30, '−12 HULL  +2 Ferrite', '#ff9a6a');
    },
    onFuelCell() {
      playCollect(audio);
      addLog(mission, 'Fuel cell recovered — fuel +30');
      addFloater(game.floaters, ship.x, ship.y - 34, '+30 FUEL', '#7ee2a0');
    },
    onHullLost() {
      if (mission.phase === 'playing') {
        cancelScan(scan);
        syncMissionDerived(game);
        endMission(mission, 'hull lost');
      }
    },
  });
  if (mission.phase === 'debrief') return;

  // 11. Engine exhaust particles.
  if (ship.thrusting) {
    for (let i = 0; i < 2; i += 1) {
      const back = ship.angle + Math.PI;
      const dir = back + (Math.random() * 0.7 - 0.35);
      const speed = 130 + Math.random() * 70;
      game.particles.push({
        x: ship.x + Math.cos(back) * 16,
        y: ship.y + Math.sin(back) * 16,
        vx: Math.cos(dir) * speed + ship.vx * 0.4,
        vy: Math.sin(dir) * speed + ship.vy * 0.4,
        life: 0.45 + Math.random() * 0.3,
        age: 0,
        color: Math.random() < 0.4 ? '#7ec8ff' : '#ffb35c',
        size: 1.6 + Math.random() * 1.8,
      });
    }
  }

  // 12. Ion storm hull drain.
  const storm = system.storm;
  if (distance(ship.x, ship.y, storm.x, storm.y) < storm.radius) {
    if (!storm.warned) {
      storm.warned = true;
      addLog(mission, 'Ion storm — hull taking charge damage');
      showBanner(game.banner, 'ION STORM', 'Hull draining — harvest fast or fly out', game.time);
    }
    ship.hull = Math.max(0, ship.hull - 3 * dt);
    syncMissionDerived(game);
    if (ship.hull <= 0) {
      ship.alive = false;
      cancelScan(scan);
      endMission(mission, 'hull lost');
      return;
    }
  } else {
    storm.warned = false;
  }

  // 13. Station refuelling.
  const station = system.station;
  if (
    distance(ship.x, ship.y, station.x, station.y) < station.radius + 60 &&
    ship.fuel < CONFIG.fuelMax
  ) {
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.stationRefuelPerSecond * dt);
    syncMissionDerived(game);
  }

  // 14. Start scan.
  const scanPressed = takePressed(input, 'scan');
  if (scanPressed || clicked === 'scan-btn') {
    if (tryStartScan(scan, ship, system)) {
      playScanPulse(audio);
      addLog(mission, `Scanning ${scan.target.name || scan.target.id}…`);
    }
  }

  // 15. Scan progress and completion.
  updateScan(scan, ship, system, dt, Math.random(), {
    onSurveyed(planet, units) {
      addCargo(mission, planet.resource, units, planet.value);
      recordDiscovery(mission, {
        kind: 'planet',
        name: planet.name,
        detail: `${planet.resource} ×${units}`,
        points: units * planet.value,
      });
      addLog(mission, `Surveyed ${planet.name} — ${planet.resource} ×${units}`);
      addFloater(game.floaters, ship.x, ship.y - 34, `+${units} ${planet.resource}`, '#7ee2a0');
      showBanner(
        game.banner,
        'DISCOVERY',
        `${planet.name} surveyed — ${planet.resource} ×${units}`,
        game.time,
      );
      playCollect(audio);
      playDiscoveryHorn(audio);
    },
    onSalvage() {
      mission.relic = true;
      recordDiscovery(mission, {
        kind: 'relic',
        name: 'SS MERIDIAN WRECK',
        detail: 'Relic Shards ×1',
        points: CONFIG.relicBonus,
      });
      addLog(mission, 'Salvaged Relic Shards from SS Meridian Wreck');
      addFloater(game.floaters, ship.x, ship.y - 34, '+150 RELIC', '#ffd76a');
      showBanner(game.banner, 'SALVAGE', 'Relic Shards recovered — +150', game.time);
      playDiscoveryHorn(audio);
    },
    onEvent(target, kind, units) {
      addCargo(mission, target.resource, units, target.value);
      recordDiscovery(mission, {
        kind: 'event',
        name: target.name,
        detail: `${target.resource} ×${units}`,
        points: units * target.value,
      });
      addLog(mission, `${target.name} — ${target.resource} ×${units}`);
      addFloater(game.floaters, ship.x, ship.y - 34, `+${units} ${target.resource}`, '#ffd76a');
      const title =
        kind === 'comet'
          ? 'COMET SURVEYED'
          : kind === 'probe'
            ? 'ANCIENT PROBE'
            : kind === 'storm'
              ? 'STORM HARVEST'
              : 'DISCOVERY';
      showBanner(game.banner, title, `${target.name} — ${target.resource} ×${units}`, game.time);
      spawnBurst(game.particles, target.x, target.y, '#ffd76a', 22);
      playCollect(audio);
      playDiscoveryHorn(audio);
    },
    log(text) {
      addLog(mission, text);
    },
  });

  // 16. Early return to station.
  const confirmPressed = takePressed(input, 'confirm');
  if (distance(ship.x, ship.y, station.x, station.y) < station.radius + 120) {
    if (confirmPressed || clicked === 'return-btn') {
      syncMissionDerived(game);
      endMission(mission, 'returned early');
      return;
    }
  }

  // 17. Particles, floaters, camera, engine sound.
  updateParticles(game.particles, dt);
  updateFloaters(game.floaters, dt);
  updateCamera(game.camera, ship, CONFIG.canvasWidth, CONFIG.canvasHeight);
  setEngine(audio, ship.thrusting, ship.thrustPower);
}

export function render(game) {
  resetButtons(game.input);
  if (game.mission.phase === 'title') {
    drawWorld(game.ctx, game, game.time);
    drawTitle(game.ctx, game, game.input, game.time);
  } else if (game.mission.phase === 'debrief') {
    drawWorld(game.ctx, game, game.time);
    drawDebrief(game.ctx, game, game.input);
  } else {
    drawWorld(game.ctx, game, game.time);
    drawHUD(game.ctx, game, game.time);
  }
}

export function boot() {
  const canvas = document.getElementById('game');
  const game = createGame(canvas);

  const shot = new URLSearchParams(window.location.search).get('shot');
  if (shot) {
    game.shotMode = shot;
    applyShot(game, shot);
    game.time = 12;
    if (game.cameraOverride) {
      game.camera.x = game.cameraOverride.x;
      game.camera.y = game.cameraOverride.y;
    } else {
      game.camera.x = game.ship.x - 640;
      game.camera.y = game.ship.y - 400;
    }
  }

  window.__game = game;
  window.__step = (n) => {
    for (let i = 0; i < n; i += 1) update(game, STEP);
    render(game);
  };
  window.__render = () => render(game);

  let prev = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (game.shotMode) {
      render(game);
      return;
    }
    let elapsed = (now - prev) / 1000;
    prev = now;
    if (elapsed > 0.1) elapsed = 0.1;
    if (elapsed < 0) elapsed = 0;
    acc += elapsed;
    while (acc >= STEP) {
      update(game, STEP);
      acc -= STEP;
    }
    render(game);
  }

  render(game);
  requestAnimationFrame(frame);
}

boot();
