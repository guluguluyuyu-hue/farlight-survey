// Farlight Survey — everything the player sees on the main canvas: parallax
// starfield and nebulae, stars with their orbit rings, planets painted by type,
// the ship and its plume, scan rings and siphon beams, nav and bearing markers —
// plus the little chart on the minimap canvas. Drawing only; all rules live elsewhere.

import { PALETTE, WORLD } from './config.js';
import { clamp } from './random.js';

/** Deterministic 0..1 hash for visual detail (craters, facets) that must not
 *  disturb the world's own RNG stream. */
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Stars for one parallax layer, hashed per grid cell so the field is endless
 *  and identical on every frame. */
function drawStars(ctx, cam, parallax, cell, perCell, sizeMax) {
  const ox = cam.x * parallax;
  const oy = cam.y * parallax;
  const x0 = Math.floor(ox / cell) - 1;
  const y0 = Math.floor(oy / cell) - 1;
  const x1 = x0 + Math.ceil(cam.w / cell) + 2;
  const y1 = y0 + Math.ceil(cam.h / cell) + 2;
  for (let cx = x0; cx <= x1; cx += 1) {
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let i = 0; i < perCell; i += 1) {
        const h = hash(cx * 374761393 + cy * 668265263 + i * 974634211 + parallax * 1000);
        const h2 = hash(h * 999 + i * 77);
        const sx = cx * cell + h * cell - ox;
        const sy = cy * cell + h2 * cell - oy;
        const s = 0.6 + h2 * sizeMax;
        ctx.globalAlpha = 0.25 + h * 0.65;
        ctx.fillStyle = h > 0.93 ? '#bfe3ff' : '#ffffff';
        ctx.fillRect(sx, sy, s, s);
      }
    }
  }
  ctx.globalAlpha = 1;
}

/** Soft nebula clouds, seeded once per galaxy, drifting at half parallax. */
function drawNebulae(ctx, cam, nebulae) {
  for (const n of nebulae) {
    const x = n.x - cam.x * 0.5;
    const y = n.y - cam.y * 0.5;
    if (x < -n.r || y < -n.r || x > cam.w + n.r || y > cam.h + n.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - n.r, y - n.r, n.r * 2, n.r * 2);
  }
}

/** A planet painted by its type: gradient sphere plus the marks of its kind. */
function drawPlanet(ctx, planet, time) {
  const { x, y, size } = planet;
  const [c0, c1] = planet.colors;
  const g = ctx.createRadialGradient(x - size * 0.4, y - size * 0.45, size * 0.15, x, y, size * 1.05);
  g.addColorStop(0, c1);
  g.addColorStop(1, c0);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.clip();
  const j = planet.seedJitter;
  if (planet.type === 'gas') {
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillStyle = i % 2 ? 'rgba(120,72,20,0.25)' : 'rgba(255,240,200,0.20)';
      ctx.fillRect(x - size, y + i * size * 0.36 - size * 0.14, size * 2, size * 0.26);
    }
    ctx.fillStyle = 'rgba(190,80,40,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + size * 0.3, y + size * 0.25, size * 0.34, size * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.type === 'barren' || planet.type === 'signal') {
    ctx.fillStyle = 'rgba(40,36,30,0.35)';
    for (let i = 0; i < 5; i += 1) {
      const a = hash(j + i * 3) * Math.PI * 2;
      const d = hash(j + i * 7) * size * 0.6;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, size * (0.1 + hash(j + i) * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.type === 'lava') {
    ctx.strokeStyle = 'rgba(255,120,40,0.85)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      const yy = y - size + (i + 0.5) * (size / 2);
      ctx.moveTo(x - size * 0.8, yy);
      ctx.lineTo(x - size * 0.2, yy + hash(j + i) * 8 - 4);
      ctx.lineTo(x + size * 0.5, yy + hash(j + i * 3) * 8 - 4);
      ctx.stroke();
    }
  } else if (planet.type === 'crystal') {
    ctx.strokeStyle = 'rgba(240,220,255,0.55)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i += 1) {
      const a = hash(j + i * 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
      ctx.stroke();
    }
  } else if (planet.type === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(x - size * 0.3, y - size * 0.4, size * 0.5, size * 0.22, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 4; i += 1) {
      const a = hash(j + i * 11) * Math.PI * 2;
      const d = hash(j + i * 13) * size * 0.55;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, size * (0.18 + hash(j + i) * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // Night side shading, then a thin atmosphere rim.
  const shade = ctx.createRadialGradient(x - size * 0.5, y - size * 0.5, size * 0.4, x, y, size * 1.25);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,4,12,0.42)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  if (planet.type === 'gas') {
    ctx.strokeStyle = 'rgba(242,213,160,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, size * 1.55, size * 0.42, -0.28, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (planet.isSignal) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
    ctx.strokeStyle = `rgba(199,146,255,${0.35 + pulse * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, size + 8 + pulse * 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** The ship: a sleek survey dart with a lit cockpit and a flickering plume. */
function drawShip(ctx, ship, time) {
  const { x, y } = ship;
  if (ship.thrusting) {
    const len = (16 + Math.sin(time * 42) * 4) * (ship.boosting ? 1.8 : 1);
    const g = ctx.createLinearGradient(x, y, x - Math.cos(ship.angle) * (len + 14), y - Math.sin(ship.angle) * (len + 14));
    g.addColorStop(0, 'rgba(160,230,255,0.9)');
    g.addColorStop(0.4, 'rgba(80,160,255,0.55)');
    g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(ship.angle) * 10 + Math.cos(ship.angle + Math.PI / 2) * 4, y - Math.sin(ship.angle) * 10 + Math.sin(ship.angle + Math.PI / 2) * 4);
    ctx.lineTo(x - Math.cos(ship.angle) * (12 + len), y - Math.sin(ship.angle) * (12 + len));
    ctx.lineTo(x - Math.cos(ship.angle) * 10 - Math.cos(ship.angle + Math.PI / 2) * 4, y - Math.sin(ship.angle) * 10 - Math.sin(ship.angle + Math.PI / 2) * 4);
    ctx.closePath();
    ctx.fill();
  }
  for (const p of ship.particles) {
    const lifeLeft = 1 - p.age / p.life;
    ctx.globalAlpha = lifeLeft * 0.8;
    ctx.fillStyle = p.kind === 'spark' ? (p.color || '#ffd9a0') : '#7fc4ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * lifeLeft + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#e8f2ff';
  ctx.strokeStyle = 'rgba(110,231,255,0.9)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-6, 6.5);
  ctx.lineTo(-11, 11);
  ctx.lineTo(-9, 2.5);
  ctx.lineTo(-9, -2.5);
  ctx.lineTo(-11, -11);
  ctx.lineTo(-6, -6.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6ee7ff';
  ctx.beginPath();
  ctx.arc(5, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The full main-canvas frame. `view` = { cam, reachPlanet, navTarget }. */
export function drawWorld(ctx, world, view) {
  const { cam } = view;
  const ship = world.ship;
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, cam.w, cam.h);
  drawNebulae(ctx, cam, world.nebulae);
  drawStars(ctx, cam, 0.25, 260, 2, 1.4);
  drawStars(ctx, cam, 0.55, 200, 2, 1.9);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Orbit rings and stars.
  for (const system of world.systems) {
    ctx.strokeStyle = 'rgba(140,170,220,0.13)';
    ctx.lineWidth = 1;
    for (const planet of system.planets) {
      ctx.beginPath();
      ctx.arc(system.x, system.y, planet.orbitR, 0, Math.PI * 2);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(system.x, system.y, 0, system.x, system.y, system.starR * 3.1);
    g.addColorStop(0, 'rgba(255,220,160,0.5)');
    g.addColorStop(0.35, 'rgba(255,200,120,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(system.x - system.starR * 3.1, system.y - system.starR * 3.1, system.starR * 6.2, system.starR * 6.2);
    ctx.fillStyle = system.starColor;
    ctx.beginPath();
    ctx.arc(system.x, system.y, system.starR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,232,255,0.62)';
    ctx.font = '600 11px "Avenir Next", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(system.name.toUpperCase(), system.x, system.y - system.starR - 10);
    if (system.charted) {
      ctx.fillStyle = 'rgba(125,255,176,0.75)';
      ctx.fillText('CHARTED', system.x, system.y + system.starR + 18);
    }
  }

  // Nav marker and its dashed course line.
  if (view.navTarget) {
    const t = view.navTarget;
    ctx.strokeStyle = 'rgba(110,231,255,0.35)';
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.6;
    const s = 9;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - s); ctx.lineTo(t.x + s, t.y); ctx.lineTo(t.x, t.y + s); ctx.lineTo(t.x - s, t.y);
    ctx.closePath();
    ctx.stroke();
  }

  // Planets, their names, and the capture ring of the one in reach.
  for (const system of world.systems) {
    for (const planet of system.planets) {
      drawPlanet(ctx, planet, world.time);
      const inReach = view.reachPlanet === planet;
      if (planet.scanLevel > 0 || inReach) {
        ctx.fillStyle = inReach ? '#eaf7ff' : 'rgba(200,218,245,0.66)';
        ctx.font = `${inReach ? '700' : '500'} 11.5px "Avenir Next", "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(planet.name, planet.x, planet.y - planet.size - 9);
        if (planet.scanLevel === 1) {
          ctx.fillStyle = 'rgba(110,231,255,0.8)';
          ctx.font = '10px "Avenir Next", "Segoe UI", sans-serif';
          ctx.fillText(planet.typeLabel, planet.x, planet.y + planet.size + 15);
        }
        if (planet.scanLevel >= 2) {
          ctx.fillStyle = 'rgba(125,255,176,0.85)';
          ctx.font = '10px "Avenir Next", "Segoe UI", sans-serif';
          ctx.fillText('SURVEYED ◆', planet.x, planet.y + planet.size + 15);
        }
      }
      if (inReach) {
        ctx.strokeStyle = 'rgba(110,231,255,0.5)';
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(planet.x, planet.y, planet.size + 52, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  // Effects: scan rings expanding, siphon beams holding.
  for (const fx of world.fx) {
    const t = fx.age / fx.life;
    if (fx.kind === 'ring') {
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r0 + (fx.r1 - fx.r0) * t, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'sip') {
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(fx.x, fx.y);
      ctx.lineTo(fx.sx, fx.sy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }

  drawShip(ctx, ship, world.time);
  ctx.restore();

  // Long-range bearing arrow at the ship's screen position.
  if (world.bearing && world.time < world.bearing.until) {
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    const a = world.bearing.angle;
    ctx.save();
    ctx.translate(sx + Math.cos(a) * 44, sy + Math.sin(a) * 44);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(199,146,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(-5, 5); ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(220,200,255,0.9)';
    ctx.font = '600 11px "Avenir Next", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${world.bearing.label} · ${world.bearing.dist}`, sx + Math.cos(a) * 74, sy + Math.sin(a) * 74 + 4);
  }

  // Pale Signal edge arrow when revealed and off-screen.
  if (world.signalRevealed) {
    const sys = world.systems[world.signalSystemId];
    const planet = sys.planets.find((p) => p.isSignal);
    if (planet && planet.scanLevel < 2) {
      const sx = planet.x - cam.x;
      const sy = planet.y - cam.y;
      if (sx < -20 || sy < -20 || sx > cam.w + 20 || sy > cam.h + 20) {
        const cx = clamp(sx, 36, cam.w - 36);
        const cy = clamp(sy, 36, cam.h - 36);
        const a = Math.atan2(sy - cy, sx - cx);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.fillStyle = 'rgba(199,146,255,0.85)';
        ctx.beginPath();
        ctx.moveTo(13, 0); ctx.lineTo(-7, 6); ctx.lineTo(-7, -6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(220,200,255,0.85)';
        ctx.font = '600 10.5px "Avenir Next", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PALE SIGNAL', cx, cy + 24);
      }
    }
  }

  // Vignette.
  const v = ctx.createRadialGradient(cam.w / 2, cam.h / 2, cam.h * 0.45, cam.w / 2, cam.h / 2, cam.h * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(1,2,8,0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, cam.w, cam.h);
}

/** The minimap: charted systems in colour, the ship a white dart, home amber. */
export function drawMinimap(ctx, world, w, h) {
  ctx.fillStyle = 'rgba(6,10,24,0.9)';
  ctx.fillRect(0, 0, w, h);
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  for (const n of world.nebulae) {
    ctx.fillStyle = n.color.replace('0.16', '0.10');
    ctx.beginPath();
    ctx.arc(n.x * sx * 2, n.y * sy * 2, n.r * sx * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const system of world.systems) {
    const x = system.x * sx;
    const y = system.y * sy;
    let color = 'rgba(160,180,210,0.55)';
    if (system.charted) color = '#7dffb0';
    else if (system.planets.some((p) => p.scanLevel > 0)) color = '#6ee7ff';
    if (system.id === 0) color = '#ffc857';
    if (world.signalRevealed && system.id === world.signalSystemId) color = '#c792ff';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, system.id === world.signalSystemId && world.signalRevealed ? 3.4 : 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const ship = world.ship;
  ctx.save();
  ctx.translate(ship.x * sx, ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0); ctx.lineTo(-4, 3.4); ctx.lineTo(-4, -3.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
