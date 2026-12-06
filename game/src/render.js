// Starfall Survey — world rendering: the camera, starfield, nebulae, the
// star, six planets each drawn its own way, the station, the belt, the
// wreck, fuel cells, particles and the scan ring.
import { CONFIG } from './config.js';
import { drawShip } from './ship.js';

export function createCamera() {
  return { x: 600, y: 150 };
}

export function updateCamera(camera, ship, width, height) {
  const lead = 0.18;
  const tx = ship.x + ship.vx * lead - width / 2;
  const ty = ship.y + ship.vy * lead - height / 2;
  camera.x += (tx - camera.x) * 0.08;
  camera.y += (ty - camera.y) * 0.08;
}

function planetTexture(ctx, planet, time) {
  const r = planet.radius;
  if (planet.kind === 'desert') {
    ctx.fillStyle = 'rgba(120, 70, 25, 0.55)';
    for (let i = 0; i < 9; i++) {
      const a = i * 1.7 + 0.4;
      const d = r * (0.25 + ((i * 37) % 60) / 100);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(90, 50, 15, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0.6, 2.4);
    ctx.stroke();
  } else if (planet.kind === 'ringed') {
    const band = ctx.createLinearGradient(0, -r, 0, r);
    band.addColorStop(0, 'rgba(255, 235, 180, 0.35)');
    band.addColorStop(0.5, 'rgba(190, 140, 60, 0.25)');
    band.addColorStop(1, 'rgba(120, 80, 30, 0.35)');
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'ice') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(0, -r * 0.72, r * 0.55, 0, Math.PI * 2);
    ctx.arc(0, r * 0.74, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 160, 190, 0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.7 + i * r * 0.3, -r * 0.2);
      ctx.lineTo(-r * 0.5 + i * r * 0.3, r * 0.35);
      ctx.stroke();
    }
  } else if (planet.kind === 'volcano') {
    ctx.strokeStyle = 'rgba(255, 190, 80, 0.85)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
      ctx.lineTo(Math.cos(a + 0.4) * r * 0.75, Math.sin(a + 0.4) * r * 0.75);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 120, 40, 0.9)';
    ctx.beginPath();
    ctx.arc(r * 0.2, -r * 0.25, r * 0.1, 0, Math.PI * 2);
    ctx.arc(-r * 0.35, r * 0.3, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'ocean') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + time * 0.02;
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.45,
        r * 0.42, r * 0.14, a, 0, Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(30, 90, 60, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, r * 0.2, r * 0.3, r * 0.18, 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'garden') {
    ctx.fillStyle = 'rgba(40, 110, 50, 0.55)';
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.3, r * 0.2, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.ellipse(r * 0.25, -r * 0.3, r * 0.4, r * 0.12, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlanet(ctx, planet, time) {
  const r = planet.radius;
  const grad = ctx.createRadialGradient(
    -r * 0.35, -r * 0.35, r * 0.1, 0, 0, r,
  );
  grad.addColorStop(0, planet.color);
  grad.addColorStop(1, planet.dark);
  ctx.save();
  ctx.translate(planet.x, planet.y);
  // Atmosphere: a soft halo in the planet's own colour, so the body sits
  // in glowing space instead of on flat black.
  const halo = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.55);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0)');
  halo.addColorStop(0.72, planet.color + '3d');
  halo.addColorStop(1, planet.color + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();
  // Back half of the rings first: the disc covers their middle.
  if (planet.kind === 'ringed') {
    ctx.strokeStyle = 'rgba(230, 200, 130, 0.85)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.75, r * 0.42, -0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200, 160, 90, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.45, r * 0.33, -0.32, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  planetTexture(ctx, planet, time);
  // Terminator: the night side falls away from the star (the origin), so
  // every planet is lit from the same direction and reads as a sphere.
  const away = Math.atan2(planet.y, planet.x);
  const shade = ctx.createLinearGradient(
    Math.cos(away) * -r, Math.sin(away) * -r,
    Math.cos(away) * r, Math.sin(away) * r,
  );
  shade.addColorStop(0, 'rgba(0, 0, 16, 0)');
  shade.addColorStop(0.55, 'rgba(0, 0, 16, 0.12)');
  shade.addColorStop(1, 'rgba(0, 0, 16, 0.52)');
  ctx.fillStyle = shade;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  // Specular kiss on the star-facing limb.
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, away + Math.PI - 0.7, away + Math.PI + 0.7);
  ctx.stroke();
  ctx.restore();
  // Front arc of the rings crosses the disc last, so it reads as rings.
  if (planet.kind === 'ringed') {
    ctx.strokeStyle = 'rgba(230, 200, 130, 0.9)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.75, r * 0.42, -0.32, 0.15, 3.0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200, 160, 90, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.45, r * 0.33, -0.32, 0.15, 3.0);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8eef5';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name, 0, -r - 12);
  if (planet.surveyed) {
    ctx.fillStyle = '#7ee2a0';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('✓', r * 0.72, -r * 0.6);
  }
  ctx.restore();
}

function drawStar(ctx, star, time) {
  const pulse = 1 + Math.sin(time * 0.8) * 0.02;
  const glow = ctx.createRadialGradient(
    star.x, star.y, star.radius * 0.4,
    star.x, star.y, star.radius * 3.2,
  );
  glow.addColorStop(0, 'rgba(255, 200, 90, 0.5)');
  glow.addColorStop(0.4, 'rgba(255, 150, 50, 0.16)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(
    star.x - 30, star.y - 30, 10, star.x, star.y, star.radius * pulse,
  );
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.6, '#ffb347');
  body.addColorStop(1, '#e07b1f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 140, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256 + time * 0.1;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius * 1.12, a, a + 0.5);
    ctx.stroke();
  }
  // Corona rays: four long soft beams turning slowly off the limb.
  ctx.save();
  ctx.translate(star.x, star.y);
  ctx.rotate(time * 0.05);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    const ray = ctx.createLinearGradient(0, 0, star.radius * 2.6, 0);
    ray.addColorStop(0, 'rgba(255, 214, 120, 0.20)');
    ray.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(star.radius * 0.7, -7);
    ctx.lineTo(star.radius * 2.6, 0);
    ctx.lineTo(star.radius * 0.7, 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL', star.x, star.y + star.radius + 20);
}

function drawStation(ctx, station, time) {
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.strokeStyle = '#9fb4c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(time * 0.15);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#c7d5e2';
    ctx.fillRect(-4, station.radius - 6, 8, 18);
  }
  ctx.rotate(-time * 0.15);
  ctx.fillStyle = '#dfe8f0';
  ctx.beginPath();
  ctx.arc(0, 0, station.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8eef5';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN STATION', station.x, station.y - station.radius - 12);
}

function drawAsteroid(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  const shade = ctx.createRadialGradient(
    -rock.radius * 0.4, -rock.radius * 0.4, rock.radius * 0.2,
    0, 0, rock.radius * 1.15,
  );
  shade.addColorStop(0, '#b3a893');
  shade.addColorStop(0.6, '#8d8578');
  shade.addColorStop(1, '#575046');
  ctx.fillStyle = shade;
  ctx.strokeStyle = '#453f36';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = rock.radius * (0.8 + ((i * 37) % 10) / 40);
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Craters: two shadowed pits so the rock reads as a body, not a polygon.
  ctx.fillStyle = 'rgba(40, 35, 28, 0.55)';
  ctx.beginPath();
  ctx.arc(rock.radius * 0.25, -rock.radius * 0.15, rock.radius * 0.22, 0, Math.PI * 2);
  ctx.arc(-rock.radius * 0.35, rock.radius * 0.3, rock.radius * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(rock.radius * 0.25, -rock.radius * 0.15, rock.radius * 0.22, Math.PI * 0.9, Math.PI * 1.6);
  ctx.stroke();
  ctx.restore();
}

function drawComet(ctx, comet, time) {
  const speed = Math.hypot(comet.vx, comet.vy) || 1;
  const tx = -comet.vx / speed;
  const ty = -comet.vy / speed;
  // Tail: a tapering fan of streaming ice behind the head.
  for (let i = 10; i >= 1; i--) {
    const f = i / 10;
    const cx = comet.x + tx * f * 210;
    const cy = comet.y + ty * f * 210;
    const r = 4 + f * 17;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, `rgba(170, 225, 255, ${0.16 * (1 - f * 0.55)})`);
    grad.addColorStop(1, 'rgba(170, 225, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const head = ctx.createRadialGradient(
    comet.x - 6, comet.y - 6, 2, comet.x, comet.y, comet.radius,
  );
  head.addColorStop(0, '#ffffff');
  head.addColorStop(0.55, '#cfeaff');
  head.addColorStop(1, '#7fb2d9');
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.arc(comet.x, comet.y, comet.radius, 0, Math.PI * 2);
  ctx.fill();
  const glowPulse = 0.75 + 0.25 * Math.sin(time * 2.4);
  ctx.strokeStyle = `rgba(190, 235, 255, ${0.55 * glowPulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(comet.x, comet.y, comet.radius + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#dff2ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(comet.surveyed ? '✓ HALLEY-KESTREL' : 'HALLEY-KESTREL', comet.x, comet.y - comet.radius - 14);
}

function drawProbe(ctx, probe, time) {
  ctx.save();
  ctx.translate(probe.x, probe.y);
  // Solar wings and a dish: a dead machine still catching the light.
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
  ctx.fillStyle = probe.surveyed ? '#7ee2a0' : `rgba(255, 110, 90, ${0.35 + blink * 0.65})`;
  ctx.beginPath();
  ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(probe.surveyed ? '✓ ANCIENT PROBE' : 'ANCIENT PROBE', probe.x, probe.y - 30);
}

function drawStorm(ctx, storm, time) {
  // The cloud: layered violet-cyan wash with slow swirling arcs, and the
  // bright nexus crystal at its heart.
  for (const [scale, alpha] of [[1, 0.13], [0.66, 0.17], [0.4, 0.2]]) {
    const grad = ctx.createRadialGradient(
      storm.x, storm.y, 0, storm.x, storm.y, storm.radius * scale,
    );
    grad.addColorStop(0, `rgba(150, 110, 255, ${alpha})`);
    grad.addColorStop(0.7, `rgba(90, 200, 255, ${alpha * 0.7})`);
    grad.addColorStop(1, 'rgba(90, 200, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(storm.x, storm.y, storm.radius * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(storm.x, storm.y);
  for (let ring = 0; ring < 3; ring++) {
    const rr = storm.radius * (0.35 + ring * 0.24);
    ctx.strokeStyle = `rgba(190, 160, 255, ${0.30 - ring * 0.07})`;
    ctx.lineWidth = 3 - ring * 0.6;
    ctx.setLineDash([46, 30]);
    ctx.lineDashOffset = time * (14 + ring * 9) * (ring % 2 ? -1 : 1);
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Nexus crystal.
  const pulse = 1 + Math.sin(time * 3) * 0.12;
  ctx.rotate(time * 0.6);
  ctx.fillStyle = '#b18cff';
  ctx.strokeStyle = '#e6dcff';
  ctx.lineWidth = 1.5;
  const nr = storm.nexusRadius * 0.55 * pulse;
  ctx.beginPath();
  ctx.moveTo(0, -nr);
  ctx.lineTo(nr * 0.7, 0);
  ctx.lineTo(0, nr);
  ctx.lineTo(-nr * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#d9c8ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(storm.surveyed ? '✓ ION NEXUS' : 'ION NEXUS', storm.x, storm.y - storm.nexusRadius - 12);
  ctx.fillStyle = 'rgba(255, 150, 130, 0.9)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('⚠ HULL RISK', storm.x, storm.y + storm.nexusRadius + 22);
}

function drawWreck(ctx, wreck, time) {
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.save();
  ctx.translate(wreck.x, wreck.y);
  ctx.rotate(-0.5);
  ctx.strokeStyle = '#aab8c6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.lineTo(18, -12);
  ctx.lineTo(26, 0);
  ctx.lineTo(10, 10);
  ctx.lineTo(-20, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 90, 70, 0.8)';
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.lineTo(-34, 4);
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 214, 106, ${0.5 + blink * 0.5})`;
  ctx.beginPath();
  ctx.arc(0, -18, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SS MERIDIAN WRECK', wreck.x, wreck.y - 34);
}

function drawFuelCell(ctx, cell, time) {
  const bob = Math.sin(time * 2 + cell.x) * 3;
  ctx.save();
  ctx.translate(cell.x, cell.y + bob);
  ctx.fillStyle = '#2e7d4f';
  ctx.strokeStyle = '#7ee2a0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d8ffe8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F', 0, 1);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
}

// Particles: sparks from a shattered asteroid and engine dust.
export function createParticles() {
  return [];
}

export function spawnBurst(particles, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 160;
    particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.6 + Math.random() * 0.5,
      age: 0,
      color,
      size: 1.5 + Math.random() * 2.5,
    });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.age >= p.life) particles.splice(i, 1);
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, game, time) {
  const { system, ship, scan, camera, particles } = game;
  const width = CONFIG.canvasWidth;
  const height = CONFIG.canvasHeight;

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#060a1a');
  bg.addColorStop(0.55, '#04060f');
  bg.addColorStop(1, '#02030a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  for (const neb of system.nebulae) {
    const grad = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.radius);
    grad.addColorStop(0, `rgba(${neb.color}, 0.20)`);
    grad.addColorStop(1, `rgba(${neb.color}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.radius, 0, Math.PI * 2);
    ctx.fill();
    // A denser core knot gives the cloud a centre of gravity.
    const core = ctx.createRadialGradient(
      neb.x, neb.y, 0, neb.x, neb.y, neb.radius * 0.45,
    );
    core.addColorStop(0, `rgba(${neb.color}, 0.22)`);
    core.addColorStop(1, `rgba(${neb.color}, 0)`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const s of system.stars) {
    const tw = 0.7 + 0.3 * Math.sin(time * 1.5 + s.twinkle);
    ctx.globalAlpha = s.alpha * tw;
    ctx.fillStyle = s.color || '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.fill();
    if (s.sparkle) {
      // Cross sparkle on the bright near stars: four short rays.
      const len = s.radius * 4.2;
      ctx.strokeStyle = s.color || '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x - len, s.y);
      ctx.lineTo(s.x + len, s.y);
      ctx.moveTo(s.x, s.y - len);
      ctx.lineTo(s.x, s.y + len);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  drawStorm(ctx, system.storm, time);
  drawStar(ctx, system.star, time);
  for (const planet of system.planets) drawPlanet(ctx, planet, time);
  drawComet(ctx, system.comet, time);
  drawProbe(ctx, system.probe, time);
  drawStation(ctx, system.station, time);
  for (const rock of system.asteroids) {
    if (rock.alive) drawAsteroid(ctx, rock);
  }
  for (const cell of system.fuelCells) {
    if (!cell.taken) drawFuelCell(ctx, cell, time);
  }
  if (system.wreck.revealed) drawWreck(ctx, system.wreck, time);

  // Velocity vector: the drift you can read.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 30) {
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x + (ship.vx / speed) * 56, ship.y + (ship.vy / speed) * 56);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawShip(ctx, ship, time);
  drawParticles(ctx, particles);

  // Scan ring around the target while the beam runs.
  if (scan.active && scan.target) {
    const t = scan.target;
    const rr = (t.radius || 40) + 26;
    ctx.strokeStyle = 'rgba(126, 226, 160, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, rr, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(126, 226, 160, 0.25)';
    ctx.beginPath();
    ctx.arc(t.x, t.y, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7ee2a0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `SCANNING ${Math.round(scan.progress * 100)}%`,
      t.x, t.y - rr - 10,
    );
  }

  ctx.restore();
}
