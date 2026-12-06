// ship.js — 勘测船的状态、物理更新与本体绘制。
// 物理是街机手感：推力加速、惯性滑行、阻尼封顶；
// 燃料一边烧一边靠太阳能慢慢回，烧到底会锁推进直到攒够解锁线。

import { CONFIG } from './config.js';
import { distance } from './system.js';

// 出生点在母站旁边，船头朝上。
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
    hitCooldown: 0,
    spawnX: 600,
    spawnY: 150,
  };
}

// 把角度差归一化到 [-π, π]，转向时永远走近路。
function shortestAngleDiff(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

// 推进、太阳能回充、漂移、转向，以及小行星碰撞和燃料舱拾取。
// 撞击/拾取/船毁不直接改任务状态，全部通过 events 回调报给 main。
export function updateShip(ship, input, dt, system, events) {
  if (!ship.alive) return;

  if (ship.fuel <= 0) ship.thrustLocked = true;
  if (ship.hitCooldown > 0) ship.hitCooldown -= dt;

  // --- 推进与耗油 ---
  const mag = Math.hypot(input.ax, input.ay);
  ship.thrusting = mag > 0.1 && ship.fuel > 0 && !ship.thrustLocked;
  if (ship.thrusting) {
    const dirX = input.ax / mag;
    const dirY = input.ay / mag;
    ship.vx += dirX * CONFIG.thrustAccel * dt;
    ship.vy += dirY * CONFIG.thrustAccel * dt;
    ship.thrustPower = Math.min(1, mag);
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt);
    if (ship.fuel <= 0) ship.thrustLocked = true;
  } else {
    ship.thrustPower = 0;
  }

  // --- 太阳能回充：靠近恒星充得快 ---
  const starDist = Math.hypot(ship.x, ship.y);
  const solarRate = starDist < CONFIG.solarNearStarRange
    ? CONFIG.solarNearStarPerSecond
    : CONFIG.solarPerSecond;
  ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + solarRate * dt);

  // --- 阻尼、限速、位移 ---
  const dampFactor = Math.pow(CONFIG.damping, dt * 60);
  ship.vx *= dampFactor;
  ship.vy *= dampFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    const scale = CONFIG.maxSpeed / speed;
    ship.vx *= scale;
    ship.vy *= scale;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // --- 船头平滑追向速度方向 ---
  if (speed > 20) {
    const targetAngle = Math.atan2(ship.vy, ship.vx);
    const diff = shortestAngleDiff(ship.angle, targetAngle);
    const maxTurn = 3.2 * dt;
    const turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
    ship.angle += turn;
  }

  // --- 小行星碰撞：岩石碎掉、船被弹开、船体扣血 ---
  for (const rock of system.asteroids) {
    if (rock.cooldown > 0) rock.cooldown -= dt;
    if (!rock.alive) continue;
    const gap = distance(ship.x, ship.y, rock.x, rock.y);
    if (gap >= rock.radius + CONFIG.shipRadius) continue;
    if (ship.hitCooldown > 0 || rock.cooldown > 0) continue;
    rock.alive = false;
    rock.cooldown = CONFIG.asteroidCooldownSeconds;
    ship.hitCooldown = CONFIG.asteroidCooldownSeconds;
    ship.hull = Math.max(0, ship.hull - CONFIG.asteroidDamage);
    let nx = ship.x - rock.x;
    let ny = ship.y - rock.y;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    ship.vx = nx * 220;
    ship.vy = ny * 220;
    if (events && typeof events.onAsteroidHit === 'function') {
      events.onAsteroidHit(rock, nx, ny);
    }
    if (ship.hull <= 0) {
      ship.alive = false;
      if (events && typeof events.onHullLost === 'function') events.onHullLost();
      return;
    }
  }

  // --- 燃料舱拾取 ---
  for (const cell of system.fuelCells) {
    if (cell.taken) continue;
    if (distance(ship.x, ship.y, cell.x, cell.y) < CONFIG.shipRadius + 22) {
      cell.taken = true;
      ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.fuelCellBonus);
      if (events && typeof events.onFuelCell === 'function') events.onFuelCell(cell);
    }
  }

  // --- 迟滞锁释放：攒够解锁线才恢复推进 ---
  if (ship.thrustLocked && ship.fuel >= CONFIG.thrustResumeFuel) {
    ship.thrustLocked = false;
  }
}

// 画船：引擎辉光晕打底，楔形船体，推进时拖一条渐变尾焰，
// 左右舷导航灯红绿交替闪。
export function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);

  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 44);
  glow.addColorStop(0, 'rgba(140,200,255,0.20)');
  glow.addColorStop(1, 'rgba(140,200,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-44, -44, 88, 88);

  ctx.rotate(ship.angle);
  ctx.scale(1.35, 1.35);

  if (ship.thrusting) {
    const flameLen = 16 + ship.thrustPower * 22 + Math.sin(time * 40) * 3;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flameLen, 0);
    flame.addColorStop(0, 'rgba(255,210,120,0.95)');
    flame.addColorStop(0.5, 'rgba(255,140,60,0.8)');
    flame.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flameLen, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fillStyle = '#dfe6ee';
  ctx.fill();
  ctx.strokeStyle = '#7d8ea3';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fillStyle = '#2c4a6b';
  ctx.fill();

  ctx.fillStyle = '#ffd76a';
  for (const wy of [-3.5, 3.5]) {
    ctx.beginPath();
    ctx.arc(4, wy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const blink = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(255,90,80,${0.35 + blink * 0.65})`;
  ctx.beginPath();
  ctx.arc(-11, -10, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(110,255,160,${0.35 + (1 - blink) * 0.65})`;
  ctx.beginPath();
  ctx.arc(-11, 10, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
