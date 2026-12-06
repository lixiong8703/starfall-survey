// Starfall Survey — startup and the fixed-step main loop. Wires the system,
// ship, scanner, mission, renderer, HUD, audio and input together.
import { CONFIG } from './config.js';
import { createSystem, distance, cometPosition } from './system.js';
import { createShip, updateShip } from './ship.js';
import { createScan, tryStartScan, updateScan, cancelScan } from './scan.js';
import {
  createMission, addLog, addCargo, recordDiscovery, missionTick,
  endMission, resetMission,
} from './mission.js';
import {
  drawWorld, createCamera, updateCamera, createParticles,
  spawnBurst, updateParticles,
} from './render.js';
import {
  drawHUD, drawTitle, drawDebrief, createFloaters, addFloater,
  updateFloaters, createBanner, showBanner,
} from './hud.js';
import {
  createAudio, unlockAudio, playScanPulse, playCollect, playThud,
  playDiscoveryHorn, playTick, setEngine,
} from './audio.js';
import {
  createInput, attachInput, thrustVector, takePressed, clickedButton,
  resetButtons,
} from './input.js';
import { applyShot } from './shots.js';

const STEP = 1 / 60;

function createGame(canvas) {
  const system = createSystem();
  const cp0 = cometPosition(0);
  system.comet.x = cp0.x;
  system.comet.y = cp0.y;
  system.comet.vx = cp0.vx;
  system.comet.vy = cp0.vy;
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
    input: createInput(),
    audio: createAudio(),
    time: 0,
    shotMode: null,
    lastTickSecond: -1,
  };
  attachInput(game.input, canvas);
  return game;
}

function resetGame(game) {
  game.system = createSystem();
  game.ship = createShip();
  game.scan = createScan();
  resetMission(game.mission);
  game.particles.length = 0;
  game.floaters.length = 0;
  game.banner.text = '';
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
}

function startMission(game) {
  game.mission.phase = 'playing';
  addLog(game.mission, 'Departed Meridian Station.');
  addLog(game.mission, 'Survey arrow online — follow the gold marker.');
}

function syncMissionDerived(game) {
  game.mission.hullIntact = game.ship.hull >= CONFIG.hullMax;
  game.mission.fuelLeft = game.ship.fuel;
}

function update(game, dt) {
  const { mission, ship, scan, input, audio } = game;
  game.time += dt;
  syncMissionDerived(game);

  // The comet rides its ellipse on mission time; keep its position and
  // heading current so the renderer, scanner and minimap all agree —
  // including on the title screen, before the mission starts.
  const cp = cometPosition(game.time);
  game.system.comet.x = cp.x;
  game.system.comet.y = cp.y;
  game.system.comet.vx = cp.vx;
  game.system.comet.vy = cp.vy;

  // Global one-shot keys, handled before the phase switch.
  if (takePressed(input, 'mute')) {
    audio.muted = !audio.muted;
    if (audio.muted) setEngine(audio, false, 0);
  }
  if (takePressed(input, 'restart')) {
    resetGame(game);
    return;
  }
  // One click per frame, read once against last frame's registered buttons.
  const clicked = clickedButton(input);

  if (mission.phase === 'title') {
    if (takePressed(input, 'confirm') || clicked === 'launch') {
      unlockAudio(audio);
      startMission(game);
    }
    return;
  }

  if (mission.phase === 'debrief') {
    // Confirm means nothing on the debrief screen; discard it so a stray
    // Enter mashed here cannot auto-launch the next mission after restart.
    takePressed(input, 'confirm');
    if (takePressed(input, 'restart') || clicked === 'again') {
      resetGame(game);
    }
    return;
  }

  if (takePressed(input, 'pause')) {
    mission.paused = !mission.paused;
  }
  if (mission.paused) {
    takePressed(input, 'confirm');
    setEngine(audio, false, 0);
    return;
  }

  missionTick(mission, dt);
  if (mission.phase === 'debrief') return;

  // Countdown tick in the last ten seconds.
  const whole = Math.ceil(mission.clock);
  if (mission.clock <= 10 && whole !== game.lastTickSecond) {
    game.lastTickSecond = whole;
    playTick(audio);
  }

  const thrust = thrustVector(input);
  updateShip(ship, thrust, dt, game.system, {
    onAsteroidHit: (rock) => {
      spawnBurst(game.particles, rock.x, rock.y, '#ff9a3d', 16);
      playThud(audio);
      addLog(mission, 'Asteroid hit — hull −12');
      addCargo(mission, 'Ferrite', CONFIG.asteroidFerrite, 6);
      addFloater(game.floaters, ship.x, ship.y - 30, '−12 HULL  +2 Ferrite', '#ff9a6a');
    },
    onFuelCell: (cell) => {
      playCollect(audio);
      addLog(mission, 'Fuel cell recovered — fuel +30');
      addFloater(game.floaters, ship.x, ship.y - 30, '+30 FUEL', '#7ee2a0');
    },
    // ship.js fires this after setting alive=false, so hull-zero settles here.
    onHullLost: () => {
      if (mission.phase !== 'playing') return;
      cancelScan(scan);
      syncMissionDerived(game);
      endMission(mission, 'hull lost');
    },
  });

  // A hull-zero settle inside updateShip ends the mission; nothing after
  // this point (scan, early return, particles) may run for a dead ship.
  if (mission.phase === 'debrief') return;

  // Engine exhaust: a short particle trail streams off the tail while the
  // drive burns, so thrust reads in motion and in stills alike.
  if (ship.thrusting) {
    const back = ship.angle + Math.PI;
    for (let i = 0; i < 2; i++) {
      const jitter = (Math.random() - 0.5) * 0.35;
      const dir = back + jitter;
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

  // The ion storm eats hull while the ship sits inside its cloud. One
  // warning per entry; the drain stops the moment you fly out.
  const storm = game.system.storm;
  const inStorm = distance(ship.x, ship.y, storm.x, storm.y) < storm.radius;
  if (inStorm) {
    if (!storm.warned) {
      storm.warned = true;
      addLog(mission, 'Ion storm — hull taking charge damage');
      showBanner(game.banner, 'ION STORM', 'Hull draining — harvest fast or fly out', game.time);
    }
    ship.hull = Math.max(0, ship.hull - storm.hullDrainPerSecond * dt);
    syncMissionDerived(game);
    if (ship.hull <= 0) {
      ship.alive = false;
      cancelScan(scan);
      endMission(mission, 'hull lost');
      return;
    }
  } else if (storm.warned) {
    storm.warned = false;
  }

  // Meridian Station refuels free: within station radius + 60, fuel tops up.
  const atStation = distance(ship.x, ship.y, game.system.station.x, game.system.station.y)
    < game.system.station.radius + 60;
  if (atStation && ship.fuel < CONFIG.fuelMax) {
    ship.fuel = Math.min(
      CONFIG.fuelMax,
      ship.fuel + CONFIG.stationRefuelPerSecond * dt,
    );
    syncMissionDerived(game);
  }

  if (takePressed(input, 'scan') || clicked === 'scan-btn') {
    if (tryStartScan(scan, ship, game.system)) {
      playScanPulse(audio);
      const t = scan.target;
      addLog(mission, `Scanning ${t.name || t.id}…`);
    }
  }

  updateScan(scan, ship, game.system, dt, Math.random(), {
    onSurveyed: (planet, units) => {
      addCargo(mission, planet.resource, units, planet.value);
      recordDiscovery(mission, {
        kind: 'planet',
        name: planet.name,
        detail: `${planet.resource} ×${units}`,
        points: units * planet.value,
      });
      addLog(mission, `Surveyed ${planet.name} — ${planet.resource} ×${units}`);
      addFloater(game.floaters, ship.x, ship.y - 34, `+${units} ${planet.resource}`, '#7ee2a0');
      showBanner(game.banner, 'DISCOVERY', `${planet.name} surveyed — ${planet.resource} ×${units}`, game.time);
      playCollect(audio);
      playDiscoveryHorn(audio);
    },
    onSalvage: () => {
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
    onEvent: (target, kind, units) => {
      addCargo(mission, target.resource, units, target.value);
      recordDiscovery(mission, {
        kind: 'event',
        name: target.name,
        detail: `${target.resource} ×${units}`,
        points: units * target.value,
      });
      const titles = {
        comet: 'COMET SURVEYED',
        probe: 'ANCIENT PROBE',
        storm: 'STORM HARVEST',
      };
      addLog(mission, `${target.name} — ${target.resource} ×${units}`);
      addFloater(game.floaters, ship.x, ship.y - 34, `+${units} ${target.resource}`, '#ffd76a');
      showBanner(game.banner, titles[kind] || 'DISCOVERY',
        `${target.name} — ${target.resource} ×${units}`, game.time);
      spawnBurst(game.particles, target.x, target.y, '#ffd76a', 22);
      playCollect(audio);
      playDiscoveryHorn(audio);
    },
    log: (text) => addLog(mission, text),
  });

  // Early return: hold Enter near the station to settle up now. A confirm
  // pressed anywhere else must not linger into a later visit, so discard it
  // unless the ship is in return range right now.
  const nearStation = distance(ship.x, ship.y, game.system.station.x, game.system.station.y)
    < game.system.station.radius + 120;
  if (!nearStation) takePressed(input, 'confirm');
  if (nearStation && (takePressed(input, 'confirm') || clicked === 'return-btn')) {
    syncMissionDerived(game);
    endMission(mission, 'returned early');
    return;
  }

  updateParticles(game.particles, dt);
  updateFloaters(game.floaters, dt);
  updateCamera(game.camera, ship, CONFIG.canvasWidth, CONFIG.canvasHeight);
  setEngine(audio, ship.thrusting, ship.thrustPower);
}

function render(game) {
  const { ctx } = game;
  resetButtons(game.input);
  if (game.mission.phase === 'title') {
    drawWorld(ctx, game, game.time);
    drawTitle(ctx, game, game.input, game.time);
  } else if (game.mission.phase === 'debrief') {
    drawWorld(ctx, game, game.time);
    drawDebrief(ctx, game, game.input);
  } else {
    drawWorld(ctx, game, game.time);
    drawHUD(ctx, game, game.time);
  }
}

function boot() {
  const canvas = document.getElementById('game');
  const game = createGame(canvas);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    game.shotMode = shot;
    applyShot(game, shot);
    game.time = 12;
    if (game.cameraOverride) {
      game.camera.x = game.cameraOverride.x;
      game.camera.y = game.cameraOverride.y;
    } else {
      game.camera.x = game.ship.x - CONFIG.canvasWidth / 2;
      game.camera.y = game.ship.y - CONFIG.canvasHeight / 2;
    }
  }

  // Headless walkthrough hooks: step the real update without rAF.
  window.__game = game;
  window.__step = (n) => {
    for (let i = 0; i < n; i++) update(game, STEP);
    render(game);
  };
  window.__render = () => render(game);

  let acc = 0;
  let last = performance.now();
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!game.shotMode) {
      acc += elapsed;
      while (acc >= STEP) {
        update(game, STEP);
        acc -= STEP;
      }
      render(game);
    } else {
      render(game);
    }
    requestAnimationFrame(frame);
  }
  render(game);
  requestAnimationFrame(frame);
}

boot();
