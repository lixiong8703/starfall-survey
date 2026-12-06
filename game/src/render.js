// render.js — 相机、粒子与世界渲染。
// 世界按固定顺序一层层画：背景 → 星云 → 星野 → 风暴 → 恒星 → 行星 →
// 彗星 → 探测器 → 母站 → 小行星 → 燃料舱 → 失事船 → 速度线 → 船 → 粒子 → 扫描环。
// 所有美术都是 Canvas 手绘矢量，没有任何外部图片。

import { CONFIG, STAR, STATION } from './config.js';
import { drawShip } from './ship.js';

// 相机左上角的世界坐标；出生时先给一个船附近的值，main 会再对准。
export function createCamera() {
  return { x: 600, y: 150 };
}

// 相机带一点速度前瞻地平滑追船。
export function updateCamera(camera, ship) {
  const lead = 0.18;
  const targetX = ship.x + ship.vx * lead - CONFIG.canvasWidth / 2;
  const targetY = ship.y + ship.vy * lead - CONFIG.canvasHeight / 2;
  camera.x += (targetX - camera.x) * 0.08;
  camera.y += (targetY - camera.y) * 0.08;
}

export function createParticles() {
  return [];
}

// 径向爆发：撞击火花、扫描完成庆祝都用它。
export function spawnBurst(particles, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 160;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.6 + Math.random() * 0.5,
      age: 0,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.age >= p.life) particles.splice(i, 1);
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// 居中标签的统一画法：粗体、指定颜色、画在 (x, y) 正中。
function label(ctx, text, x, y, color, size) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

// --- 离子风暴：三层云团 + 三道反向旋转的虚线环 + 中央晶体 ---
function drawStorm(ctx, storm, time) {
  ctx.save();
  ctx.translate(storm.x, storm.y);
  const layers = [
    { scale: 1, alpha: 0.13 },
    { scale: 0.66, alpha: 0.17 },
    { scale: 0.4, alpha: 0.20 },
  ];
  for (const layer of layers) {
    const r = storm.radius * layer.scale;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, `rgba(150,110,255,${layer.alpha})`);
    grad.addColorStop(0.6, `rgba(90,200,255,${layer.alpha * 0.7})`);
    grad.addColorStop(1, 'rgba(90,200,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const rings = [
    { frac: 0.35, speed: 14, lw: 3, alpha: 0.30 },
    { frac: 0.59, speed: -23, lw: 2.4, alpha: 0.23 },
    { frac: 0.83, speed: 32, lw: 1.8, alpha: 0.16 },
  ];
  ctx.setLineDash([46, 30]);
  rings.forEach((ring, i) => {
    ctx.beginPath();
    ctx.lineDashOffset = time * ring.speed;
    ctx.strokeStyle = `rgba(190,160,255,${ring.alpha})`;
    ctx.lineWidth = ring.lw;
    ctx.arc(0, 0, storm.radius * ring.frac, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // 吞没前锋亮环：风暴当前半径处的实线亮圈，随半径扩张而外推。
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(177,140,255,0.25)';
  ctx.lineWidth = 8;
  ctx.arc(0, 0, storm.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(220,180,255,0.55)';
  ctx.lineWidth = 3;
  ctx.arc(0, 0, storm.radius, 0, Math.PI * 2);
  ctx.stroke();

  const pulse = 1 + Math.sin(time * 3) * 0.12;
  const cr = storm.nexusRadius * 0.55 * pulse;
  ctx.save();
  ctx.rotate(time * 0.6);
  ctx.beginPath();
  ctx.moveTo(0, -cr);
  ctx.lineTo(cr, 0);
  ctx.lineTo(0, cr);
  ctx.lineTo(-cr, 0);
  ctx.closePath();
  ctx.fillStyle = '#b18cff';
  ctx.fill();
  ctx.strokeStyle = '#e6dcff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  label(ctx, storm.surveyed ? '✓ ION NEXUS' : 'ION NEXUS', 0, -storm.nexusRadius - 12, '#d9c8ff', 13);
  label(ctx, '⚠ HULL RISK', 0, storm.nexusRadius + 22, 'rgba(255,150,130,0.9)', 11);
  ctx.restore();
}

// --- 恒星：脉动本体 + 辉光 + 表面弧 + 四束旋转日冕 ---
function drawStar(ctx, time) {
  const r = STAR.radius;
  ctx.save();
  ctx.translate(STAR.x, STAR.y);
  const pulse = 1 + Math.sin(time * 0.8) * 0.02;

  const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 3.2);
  glow.addColorStop(0, 'rgba(255,200,90,0.5)');
  glow.addColorStop(0.5, 'rgba(255,150,50,0.16)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(time * 0.05);
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate(i * Math.PI / 2);
    const beam = ctx.createLinearGradient(r * 0.7, 0, r * 2.6, 0);
    beam.addColorStop(0, 'rgba(255,214,120,0.20)');
    beam.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(r * 0.7, -7);
    ctx.lineTo(r * 2.6, 0);
    ctx.lineTo(r * 0.7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const body = ctx.createRadialGradient(0, 0, 0, 0, 0, r * pulse);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.6, '#ffb347');
  body.addColorStop(1, '#e07b1f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,220,140,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const a = i * 1.256 + time * 0.1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, a, a + 0.5);
    ctx.stroke();
  }

  label(ctx, 'KESTREL', 0, r + 20, '#ffe9b0', 13);
  ctx.restore();
}

// --- 行星表面纹理（在 clip 到圆内之后调用） ---
function planetTexture(ctx, planet, time) {
  const r = planet.radius;
  if (planet.kind === 'desert') {
    ctx.fillStyle = 'rgba(120,70,25,0.55)';
    for (let i = 0; i < 9; i += 1) {
      const a = i * 1.7 + 0.4;
      const d = r * (0.25 + ((i * 37) % 60) / 100);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90,50,15,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0.6, 2.4);
    ctx.stroke();
  } else if (planet.kind === 'ringed') {
    const bands = ctx.createLinearGradient(0, -r, 0, r);
    bands.addColorStop(0, 'rgba(255,235,180,0.35)');
    bands.addColorStop(0.5, 'rgba(190,140,60,0.25)');
    bands.addColorStop(1, 'rgba(120,80,30,0.35)');
    ctx.fillStyle = bands;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  } else if (planet.kind === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(0, -0.72 * r, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0.74 * r, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,160,190,0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const a = i * 1.3 + 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.15, Math.sin(a) * r * 0.15);
      ctx.lineTo(Math.cos(a + 0.4) * r * 0.8, Math.sin(a + 0.4) * r * 0.8);
      ctx.stroke();
    }
  } else if (planet.kind === 'volcano') {
    ctx.strokeStyle = 'rgba(255,190,80,0.85)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i += 1) {
      const a = i * 1.05 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12);
      ctx.lineTo(Math.cos(a + 0.25) * r * 0.85, Math.sin(a + 0.25) * r * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,120,40,0.9)';
    for (const off of [[0.3, -0.2], [-0.35, 0.3]]) {
      ctx.beginPath();
      ctx.arc(off[0] * r, off[1] * r, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.kind === 'ocean') {
    ctx.fillStyle = 'rgba(30,90,60,0.5)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, r * 0.1, r * 0.42, r * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 5; i += 1) {
      const a = i * 1.35 + time * 0.02;
      const d = r * (0.3 + ((i * 29) % 40) / 100);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 0.3, r * 0.12, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.kind === 'garden') {
    ctx.fillStyle = 'rgba(40,110,50,0.55)';
    for (let i = 0; i < 6; i += 1) {
      const a = i * 1.1 + 0.6;
      const d = r * (0.25 + ((i * 41) % 45) / 100);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 0.3, r * 0.2, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(r * 0.15, -r * 0.3, r * 0.45, r * 0.14, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 画一道倾斜椭圆环；frontOnly 时只画前弧（压在行星正面的一段）。
function ringArc(ctx, r, wide, tall, lw, color, frontOnly) {
  ctx.save();
  ctx.rotate(-0.32);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  if (frontOnly) ctx.ellipse(0, 0, r * wide, r * tall, 0, 0.15, 3.0);
  else ctx.ellipse(0, 0, r * wide, r * tall, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// --- 单颗行星：辉光 → 后环 → 本体 → 纹理 → 晨昏线 → 前环 → 描边 → 名字 ---
function drawPlanet(ctx, planet, time) {
  const r = planet.radius;
  ctx.save();
  ctx.translate(planet.x, planet.y);

  const glow = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.55);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.72, `${planet.color}3d`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  if (planet.kind === 'ringed') {
    ringArc(ctx, r, 1.75, 0.42, 7, 'rgba(230,200,130,0.85)', false);
    ringArc(ctx, r, 1.45, 0.33, 3, 'rgba(200,160,90,0.7)', false);
  }

  const body = ctx.createRadialGradient(-0.35 * r, -0.35 * r, r * 0.1, 0, 0, r);
  body.addColorStop(0, planet.color);
  body.addColorStop(1, planet.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  planetTexture(ctx, planet, time);
  const away = Math.atan2(planet.y, planet.x);
  const shade = ctx.createLinearGradient(
    -Math.cos(away) * r, -Math.sin(away) * r,
    Math.cos(away) * r, Math.sin(away) * r,
  );
  shade.addColorStop(0, 'rgba(0,0,16,0)');
  shade.addColorStop(0.55, 'rgba(0,0,16,0.12)');
  shade.addColorStop(1, 'rgba(0,0,16,0.52)');
  ctx.fillStyle = shade;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(255,244,214,0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, away + Math.PI - 0.7, away + Math.PI + 0.7);
  ctx.stroke();
  ctx.restore();

  if (planet.kind === 'ringed') {
    ringArc(ctx, r, 1.75, 0.42, 7, 'rgba(230,200,130,0.9)', true);
    ringArc(ctx, r, 1.45, 0.33, 3, 'rgba(200,160,90,0.75)', true);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // 被风暴吞没的行星：盖一层紫色，名字下方标 SWALLOWED。
  if (planet.swallowed) {
    ctx.fillStyle = 'rgba(150,110,255,0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }

  label(ctx, planet.name, 0, -r - 12, '#e8eef5', 13);
  if (planet.swallowed) label(ctx, 'SWALLOWED', 0, -r + 2, '#d9c8ff', 11);
  if (planet.surveyed) label(ctx, '✓', 0.72 * r, -0.6 * r, '#7ee2a0', 15);
  ctx.restore();
}

// --- 彗星：十层同心渐变圆拉出一条 210 长的尾巴 ---
function drawComet(ctx, comet, time) {
  const speed = Math.hypot(comet.vx, comet.vy);
  if (speed > 0.01) {
    const dirX = comet.vx / speed;
    const dirY = comet.vy / speed;
    for (let i = 0; i < 10; i += 1) {
      const f = 1 - i * 0.1;
      const back = (1 - f) * 210;
      const cx = comet.x - dirX * back;
      const cy = comet.y - dirY * back;
      ctx.fillStyle = `rgba(170,225,255,${0.16 * (1 - f * 0.55)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 4 + f * 17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const head = ctx.createRadialGradient(comet.x, comet.y, 0, comet.x, comet.y, comet.radius);
  head.addColorStop(0, '#ffffff');
  head.addColorStop(0.55, '#cfeaff');
  head.addColorStop(1, '#7fb2d9');
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.arc(comet.x, comet.y, comet.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(190,235,255,${0.55 * (0.75 + 0.25 * Math.sin(time * 2.4))})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(comet.x, comet.y, comet.radius + 5, 0, Math.PI * 2);
  ctx.stroke();
  label(ctx, comet.surveyed ? '✓ HALLEY-KESTREL' : 'HALLEY-KESTREL', comet.x, comet.y - comet.radius - 14, '#dff2ff', 13);
}

// --- 远古探测器：双太阳翼 + 圆本体 + 天线弧 + 信标灯 ---
function drawProbe(ctx, probe, time) {
  ctx.save();
  ctx.translate(probe.x, probe.y);
  ctx.fillStyle = '#3d5a80';
  ctx.strokeStyle = '#9fc4e8';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-34, -7, 22, 14);
  ctx.strokeRect(-34, -7, 22, 14);
  ctx.fillRect(12, -7, 22, 14);
  ctx.strokeRect(12, -7, 22, 14);
  ctx.fillStyle = '#c7d5e2';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8eef5';
  ctx.beginPath();
  ctx.arc(0, -14, 9, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  const blink = 0.5 + 0.5 * Math.sin(time * 2.2);
  ctx.fillStyle = probe.surveyed ? '#7ee2a0' : `rgba(255,110,90,${0.35 + blink * 0.65})`;
  ctx.beginPath();
  ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, probe.surveyed ? '✓ ANCIENT PROBE' : 'ANCIENT PROBE', 0, -30, '#ffd76a', 13);
  ctx.restore();
}

// --- 母站：圆环 + 四条缓转对接臂 + 中心核 ---
function drawStation(ctx, time) {
  ctx.save();
  ctx.translate(STATION.x, STATION.y);
  ctx.strokeStyle = '#9fb4c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.rotate(time * 0.15);
  ctx.fillStyle = '#c7d5e2';
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate(i * Math.PI / 2);
    ctx.fillRect(-4, STATION.radius - 6, 8, 18);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#dfe8f0';
  ctx.beginPath();
  ctx.arc(0, 0, STATION.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'MERIDIAN STATION', 0, -STATION.radius - 12, '#e8eef5', 13);
  ctx.restore();
}

// 世界主绘制入口，顺序即图层顺序。
export function drawWorld(ctx, game, time) {
  const { system, ship, scan, camera } = game;

  const bg = ctx.createLinearGradient(0, 0, 0, CONFIG.canvasHeight);
  bg.addColorStop(0, '#060a1a');
  bg.addColorStop(0.55, '#04060f');
  bg.addColorStop(1, '#02030a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  for (const neb of system.nebulae) {
    const outer = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.radius);
    outer.addColorStop(0, `rgba(${neb.color},0.20)`);
    outer.addColorStop(1, `rgba(${neb.color},0)`);
    ctx.fillStyle = outer;
    ctx.fillRect(neb.x - neb.radius, neb.y - neb.radius, neb.radius * 2, neb.radius * 2);
    const core = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.radius * 0.45);
    core.addColorStop(0, `rgba(${neb.color},0.22)`);
    core.addColorStop(1, `rgba(${neb.color},0)`);
    ctx.fillStyle = core;
    ctx.fillRect(neb.x - neb.radius, neb.y - neb.radius, neb.radius * 2, neb.radius * 2);
  }

  for (const star of system.stars) {
    const tw = 0.7 + 0.3 * Math.sin(time * 1.5 + star.twinkle);
    ctx.save();
    ctx.globalAlpha = star.alpha * tw;
    ctx.fillStyle = star.color;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
    if (star.sparkle) {
      const len = star.radius * 4.2;
      ctx.strokeStyle = star.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(star.x - len, star.y);
      ctx.lineTo(star.x + len, star.y);
      ctx.moveTo(star.x, star.y - len);
      ctx.lineTo(star.x, star.y + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawStorm(ctx, system.storm, time);
  drawStar(ctx, time);
  for (const planet of system.planets) drawPlanet(ctx, planet, time);
  drawComet(ctx, system.comet, time);
  drawProbe(ctx, system.probe, time);
  drawStation(ctx, time);

  for (const rock of system.asteroids) {
    if (!rock.alive) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    const shade = ctx.createRadialGradient(-0.4 * rock.radius, -0.4 * rock.radius, rock.radius * 0.1, 0, 0, rock.radius);
    shade.addColorStop(0, '#b3a893');
    shade.addColorStop(0.6, '#8d8578');
    shade.addColorStop(1, '#575046');
    ctx.fillStyle = shade;
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const rr = rock.radius * (0.8 + ((i * 37) % 10) / 40);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#453f36';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,35,28,0.55)';
    ctx.beginPath();
    ctx.arc(0.25 * rock.radius, -0.15 * rock.radius, rock.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-0.35 * rock.radius, 0.3 * rock.radius, rock.radius * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0.25 * rock.radius, -0.15 * rock.radius, rock.radius * 0.22, Math.PI * 0.9, Math.PI * 1.6);
    ctx.stroke();
    ctx.restore();
  }

  for (const cell of system.fuelCells) {
    if (cell.taken) continue;
    const bob = Math.sin(time * 2 + cell.x) * 3;
    ctx.fillStyle = '#2e7d4f';
    ctx.strokeStyle = '#7ee2a0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cell.x, cell.y + bob, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    label(ctx, 'F', cell.x, cell.y + bob, '#d8ffe8', 15);
  }

  const wreck = system.wreck;
  if (wreck.revealed) {
    ctx.save();
    ctx.translate(wreck.x, wreck.y);
    ctx.save();
    ctx.rotate(-0.5);
    ctx.strokeStyle = '#aab8c6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(-6, -16);
    ctx.lineTo(-24, -6);
    ctx.lineTo(-18, 12);
    ctx.lineTo(10, 14);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,90,70,0.8)';
    ctx.beginPath();
    ctx.moveTo(-2, -14);
    ctx.lineTo(4, 2);
    ctx.lineTo(-4, 13);
    ctx.stroke();
    ctx.restore();
    const blink = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(255,214,106,${0.5 + blink * 0.5})`;
    ctx.beginPath();
    ctx.arc(0, -18, 4, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'SS MERIDIAN WRECK', 0, -34, '#ffd76a', 13);
    ctx.restore();
  }

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 30) {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(160,220,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x + (ship.vx / speed) * 56, ship.y + (ship.vy / speed) * 56);
    ctx.stroke();
    ctx.restore();
  }

  drawShip(ctx, ship, time);
  drawParticles(ctx, game.particles);

  if (scan.active && scan.target) {
    const target = scan.target;
    const rr = (target.radius || 40) + 26;
    ctx.save();
    ctx.strokeStyle = 'rgba(126,226,160,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(target.x, target.y, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(126,226,160,0.9)';
    ctx.beginPath();
    ctx.arc(target.x, target.y, rr, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
    ctx.stroke();
    label(ctx, `SCANNING ${Math.round(scan.progress * 100)}%`, target.x, target.y - rr - 10, '#7ee2a0', 13);
    ctx.restore();
  }

  ctx.restore();
}
