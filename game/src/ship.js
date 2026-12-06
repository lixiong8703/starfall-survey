// Starfall Survey — the survey ship: arcade thrust physics, fuel, hull,
// asteroid collisions, fuel-cell pickups and the wedge silhouette.
import { CONFIG } from './config.js';
import { distance } from './system.js';

export function createShip() {
  return {
    x: 600,
    y: 150,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    thrusting: false,
    thrustLocked: false,
    thrustPower: 0,
    alive: true,
    spawnX: 600,
    spawnY: 150,
  };
}

// One fixed step (dt = 1/60). input: {ax, ay} thrust direction, -1..1.
// events: {onAsteroidHit, onFuelCell, onHullLost} callbacks the game wires up.
export function updateShip(ship, input, dt, system, events) {
  if (!ship.alive) return;

  // Hysteresis lock (S-9): once the tank hits empty, thrust stays off
  // until solar has banked thrustResumeFuel — fuel 0 means drift only,
  // no flicker-thrust on the solar trickle.
  if (ship.fuel <= 0) ship.thrustLocked = true;

  const mag = Math.hypot(input.ax, input.ay);
  ship.thrusting = mag > 0.1 && ship.fuel > 0 && !ship.thrustLocked;
  if (ship.thrusting) {
    const nx = input.ax / mag;
    const ny = input.ay / mag;
    ship.vx += nx * CONFIG.thrustAccel * dt;
    ship.vy += ny * CONFIG.thrustAccel * dt;
    ship.thrustPower = Math.min(1, mag);
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt);
    if (ship.fuel <= 0) ship.thrustLocked = true;
  } else {
    ship.thrustPower = 0;
  }

  // Solar trickle: stronger near the star, so an empty tank is never a dead end.
  const starDist = distance(ship.x, ship.y, system.star.x, system.star.y);
  const solar = starDist < CONFIG.solarNearStarRange
    ? CONFIG.solarNearStarPerSecond
    : CONFIG.solarPerSecond;
  ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + solar * dt);

  // Inertia: the ship keeps drifting with no thrust, gently damped.
  ship.vx *= Math.pow(CONFIG.damping, dt * 60);
  ship.vy *= Math.pow(CONFIG.damping, dt * 60);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The nose eases toward the velocity direction while moving.
  if (speed > 20) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-3.2 * dt, Math.min(3.2 * dt, diff));
  }

  // Asteroid belt: a hit costs hull, shatters the rock and bounces the ship.
  for (const rock of system.asteroids) {
    if (!rock.alive) continue;
    if (rock.cooldown > 0) rock.cooldown -= dt;
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + CONFIG.shipRadius && rock.cooldown <= 0) {
      rock.alive = false;
      rock.cooldown = CONFIG.asteroidCooldownSeconds;
      ship.hull = Math.max(0, ship.hull - CONFIG.asteroidDamage);
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.vx = nx * 220;
      ship.vy = ny * 220;
      if (events.onAsteroidHit) events.onAsteroidHit(rock, nx, ny);
      if (ship.hull <= 0) {
        ship.alive = false;
        if (events.onHullLost) events.onHullLost();
      }
    }
  }

  // Drifting fuel cells: touch one, +30 fuel.
  for (const cell of system.fuelCells) {
    if (cell.taken) continue;
    if (distance(ship.x, ship.y, cell.x, cell.y) < CONFIG.shipRadius + 22) {
      cell.taken = true;
      ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.fuelCellBonus);
      if (events.onFuelCell) events.onFuelCell(cell);
    }
  }

  // Solar trickle (and any fuel-cell pickup above) can bank enough to
  // release the thrust lock; station refuel in main.js tops up the same way.
  if (ship.thrustLocked && ship.fuel >= CONFIG.thrustResumeFuel) {
    ship.thrustLocked = false;
  }
}

// Wedge hull, lit portholes and an engine flame that grows with thrust.
// Drawn at 1.35x the collision radius so the ship holds its own on screen
// against the planets; physics still uses CONFIG.shipRadius.
export function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Engine glow halo: the ship carries its own light with it.
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  halo.addColorStop(0, 'rgba(140, 200, 255, 0.20)');
  halo.addColorStop(1, 'rgba(140, 200, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(ship.angle);
  ctx.scale(1.35, 1.35);

  if (ship.thrusting) {
    const len = 16 + ship.thrustPower * 22 + Math.sin(time * 40) * 3;
    const grad = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    grad.addColorStop(0, 'rgba(255, 210, 120, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    grad.addColorStop(1, 'rgba(255, 80, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - len, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#dfe6ee';
  ctx.strokeStyle = '#7d8ea3';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2c4a6b';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(4, -3.5, 1.8, 0, Math.PI * 2);
  ctx.arc(4, 3.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Blinking nav lights: red port, green starboard, so the wedge reads
  // as a crewed vessel even in a frozen frame.
  const blink = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(255, 90, 80, ${0.35 + blink * 0.65})`;
  ctx.beginPath();
  ctx.arc(-11, -10, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(110, 255, 160, ${0.35 + (1 - blink) * 0.65})`;
  ctx.beginPath();
  ctx.arc(-11, 10, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
