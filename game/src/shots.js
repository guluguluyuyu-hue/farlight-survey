// Farlight Survey — the screenshot scenes behind ?shot=start|play|end. Each scene
// plays the real game forward from a fresh galaxy at a fixed step: an autopilot
// steers with the same flight input a player makes, scans and surveys with the
// same actions, and the end scene flies the whole honest route — five surveys to
// triangulate the Pale Signal, then the long crossing to survey it and win.

import { doLongScan } from './actions.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './game.js';
import { angleWrap } from './random.js';
import { planetInReach } from './world.js';

const STEP = 1 / 30;
const IDLE = {
  take: () => false,
  held: () => false,
  flight: () => ({ turn: 0, thrust: false, boost: false, brake: false }),
  navClick: null,
};

/** A pilot that flies the game's real controls toward a queue of planets. */
class Autopilot {
  constructor(world, goals) {
    this.world = world;
    this.goals = goals; // planets, in the order to work through
    this.goalIndex = 0;
    this.cooldown = 0;
  }

  get target() {
    while (this.goalIndex < this.goals.length && this.goals[this.goalIndex].scanLevel >= 2) this.goalIndex += 1;
    return this.goals[this.goalIndex] || null;
  }

  get done() { return this.target === null; }

  flight() {
    const ship = this.world.ship;
    const target = this.target;
    if (!target) return { turn: 0, thrust: false, boost: false, brake: false };
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const reach = target.size + 52;
    if (dist < reach + 6) {
      // In orbit: kill sideways drift and settle.
      return { turn: 0, thrust: false, boost: false, brake: Math.hypot(ship.vx, ship.vy) > 18 };
    }
    const want = Math.min(245, Math.max(46, dist * 0.45));
    const dvx = (dx / dist) * want - ship.vx;
    const dvy = (dy / dist) * want - ship.vy;
    const err = Math.hypot(dvx, dvy);
    if (err < 10) return { turn: 0, thrust: false, boost: false, brake: false };
    const heading = Math.atan2(dvy, dvx);
    const diff = angleWrap(heading - ship.angle);
    return {
      turn: diff > 0.06 ? 1 : diff < -0.06 ? -1 : 0,
      thrust: Math.abs(diff) < 0.55,
      boost: dist > 900 && Math.abs(diff) < 0.3,
      brake: false,
    };
  }

  take(code) {
    if (this.cooldown > 0) return false;
    const target = this.target;
    if (!target) return false;
    const reach = planetInReach(this.world, this.world.ship);
    if (reach !== target) return false;
    if (code === 'KeyF' && target.scanLevel === 0) { this.cooldown = 12; return true; }
    if (code === 'KeyE' && target.scanLevel === 1 && (target.type !== 'gas' || target.siphoned)) {
      this.cooldown = 12;
      return true;
    }
    return false;
  }

  held(code) {
    const target = this.target;
    if (code !== 'KeyR' || !target) return false;
    return target.type === 'gas' && !target.siphoned
      && planetInReach(this.world, this.world.ship) === target;
  }

  tick() { if (this.cooldown > 0) this.cooldown -= 1; }
}

/** Planets sorted by distance from a point, unsurveyed and not the signal world. */
function nearestPlanets(world, x, y, count, excludeSignal = true) {
  const all = [];
  for (const system of world.systems) {
    for (const planet of system.planets) {
      if (excludeSignal && planet.isSignal) continue;
      all.push({ planet, d: Math.hypot(planet.x - x, planet.y - y) });
    }
  }
  all.sort((a, b) => a.d - b.d);
  return all.slice(0, count).map((e) => e.planet);
}

/** Run the named scene on a launched game; returns when the frame is staged. */
export function stageShot(name, game) {
  const world = game.world;
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < 4 / STEP; i += 1) game.update(STEP, IDLE);
    return SCREEN_TITLE;
  }
  game.launch();
  const ship = world.ship;
  if (name === 'play') {
    const goals = nearestPlanets(world, ship.x, ship.y, 3);
    const gas = nearestPlanets(world, ship.x, ship.y, 12).find((p) => p.type === 'gas');
    if (gas && !goals.includes(gas)) goals.push(gas);
    const pilot = new Autopilot(world, goals);
    let steps = 0;
    while (!pilot.done && steps < 9000) { game.update(STEP, pilot); pilot.tick(); steps += 1; }
    // A lively final frame: one more world to aim at, a pulse going out, drive lit.
    const next = nearestPlanets(world, ship.x, ship.y, 1)[0];
    if (next) {
      const chase = new Autopilot(world, [next]);
      doLongScan(world);
      for (let i = 0; i < 22; i += 1) { game.update(STEP, chase); chase.tick(); }
    }
    return SCREEN_PLAY;
  }
  // end: five honest surveys to triangulate the signal, a gas giant to tank up at,
  // then the long crossing to the signal world itself.
  const first = nearestPlanets(world, ship.x, ship.y, 5);
  const gas = nearestPlanets(world, ship.x, ship.y, 14).find((p) => p.type === 'gas' && !first.includes(p));
  const signal = world.systems[world.signalSystemId].planets.find((p) => p.isSignal);
  const route = gas ? [...first, gas, signal] : [...first, signal];
  const pilot = new Autopilot(world, route);
  let steps = 0;
  while (!world.over && steps < 45000) { game.update(STEP, pilot); pilot.tick(); steps += 1; }
  return game.screen;
}
