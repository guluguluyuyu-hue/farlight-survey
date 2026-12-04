// Farlight Survey — the ship: Newtonian flight with visible thrust and drift,
// engine-plume and spark particles, soft collisions with planets, and the slow
// damage of a star's corona. Pure logic over the world state; render.js only draws.

import { SHIP, WORLD } from './config.js';
import { angleWrap, clamp } from './random.js';
import { logLine, placePlanets } from './world.js';

/** A fresh ship, parked in orbit of the home planet with full tanks. */
export function createShip(world) {
  const home = world.systems[0];
  const planet = home.planets[0];
  return {
    x: planet.x + planet.size + 34, y: planet.y,
    vx: 0, vy: -26, // a gentle orbital drift to start
    angle: -Math.PI / 2,
    fuel: SHIP.startFuel, maxFuel: SHIP.maxFuel,
    hull: SHIP.startHull, data: 0,
    thrusting: false, boosting: false, braking: false,
    siphon: null, // { planet, progress } while channelling a gas giant
    particles: [],
    heatWarned: false,
  };
}

/** Spawn a few engine-plume particles behind the ship. */
function plume(world, ship) {
  const back = ship.angle + Math.PI;
  for (let i = 0; i < 2; i += 1) {
    const spread = world.rng.range(-0.22, 0.22);
    const speed = world.rng.range(60, 120) * (ship.boosting ? 1.7 : 1);
    ship.particles.push({
      x: ship.x + Math.cos(back) * SHIP.radius,
      y: ship.y + Math.sin(back) * SHIP.radius,
      vx: ship.vx + Math.cos(back + spread) * speed,
      vy: ship.vy + Math.sin(back + spread) * speed,
      life: world.rng.range(0.25, 0.5), age: 0,
      size: world.rng.range(1.6, 3.4) * (ship.boosting ? 1.5 : 1),
      kind: 'plume',
    });
  }
}

/** A burst of sparks at a point — a discovery landing, an impact, a siphon drawn. */
export function burst(world, x, y, color, n = 14) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng.range(0, Math.PI * 2);
    const speed = world.rng.range(24, 110);
    world.ship.particles.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      life: world.rng.range(0.4, 0.9), age: 0, size: world.rng.range(1.2, 2.6),
      kind: 'spark', color,
    });
  }
}

/**
 * Advance the ship one step. `input` is { turn: -1|0|1, thrust, boost, brake }.
 * Fuel burns only while thrusting; drift is free — that is the route decision.
 */
export function stepShip(world, dt, input) {
  const ship = world.ship;
  placePlanets(world);
  ship.thrusting = false;
  ship.boosting = false;
  ship.braking = false;

  if (input.turn) ship.angle += input.turn * SHIP.turnRate * dt;
  const sail = world.upgrades.includes('sail');
  if (input.thrust && ship.fuel > 0) {
    const boost = input.boost && ship.fuel > 1;
    const accel = boost ? SHIP.boostAccel : SHIP.accel;
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    const rate = (boost ? SHIP.boostFuelPerSecond : SHIP.thrustFuelPerSecond) * (sail ? 0.7 : 1);
    ship.fuel = Math.max(0, ship.fuel - rate * dt);
    ship.thrusting = true;
    ship.boosting = boost;
    plume(world, ship);
  }
  const drag = input.brake ? SHIP.brakeDrag : SHIP.drag;
  const damp = Math.max(0, 1 - drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  ship.braking = Boolean(input.brake);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = clamp(ship.x, 24, WORLD.width - 24);
  ship.y = clamp(ship.y, 24, WORLD.height - 24);

  collidePlanets(world);
  starHeat(world, dt);

  for (const p of ship.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  ship.particles = ship.particles.filter((p) => p.age < p.life);
  for (const fx of world.fx) fx.age += dt;
  world.fx = world.fx.filter((fx) => fx.age < fx.life);
  for (const toast of world.toasts) toast.age += dt;
  world.toasts = world.toasts.filter((t) => t.age < t.life);
  if (world.longScanCooldown > 0) world.longScanCooldown -= dt;
}

/** Bounce off planets: a slow touch is a docking nudge, a fast one costs hull. */
function collidePlanets(world) {
  const ship = world.ship;
  const plating = world.upgrades.includes('plating') ? 0.5 : 1;
  for (const system of world.systems) {
    for (const planet of system.planets) {
      const dx = ship.x - planet.x;
      const dy = ship.y - planet.y;
      const d = Math.hypot(dx, dy);
      const min = planet.size + SHIP.radius - 2;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = planet.x + nx * min;
        ship.y = planet.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 1.6 * into * nx;
          ship.vy -= 1.6 * into * ny;
          const speed = Math.abs(into);
          if (speed > 95) {
            const dmg = Math.round(((speed - 95) / 9) * plating);
            if (dmg > 0) {
              ship.hull = Math.max(0, ship.hull - dmg);
              burst(world, ship.x, ship.y, '#ff9d6e', 12);
              logLine(world, 'bad', `Hull impact on ${planet.name} — ${dmg} damage`);
            }
          }
        }
      }
    }
  }
}

/** Flying through a star's corona burns the hull and warns once per approach. */
function starHeat(world, dt) {
  const ship = world.ship;
  const plating = world.upgrades.includes('plating') ? 0.5 : 1;
  let inHeat = false;
  for (const system of world.systems) {
    const d = Math.hypot(system.x - ship.x, system.y - ship.y);
    if (d < system.starR + 44) {
      inHeat = true;
      ship.hull = Math.max(0, ship.hull - 9 * plating * dt);
      if (!ship.heatWarned) {
        ship.heatWarned = true;
        logLine(world, 'bad', `Corona warning — ${system.name}'s star is burning the hull`);
      }
    }
  }
  if (!inHeat) ship.heatWarned = false;
}

/** The ship's current speed, for the HUD and the stranded check. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Point the ship's nose along its velocity (used by the autopilot in shots). */
export function faceVelocity(ship) {
  if (shipSpeed(ship) > 4) ship.angle = Math.atan2(ship.vy, ship.vx);
}

export { angleWrap };
