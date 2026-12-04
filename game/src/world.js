// Farlight Survey — the galaxy itself: seeded generation of star systems and their
// planets, the world state the whole game shares, and the slow orbital motion that
// keeps every planet moving around its star.

import { PLANET_TYPES, WORLD } from './config.js';
import { FEATURES, FINDINGS, HAZARDS, HOME_SYSTEM, planetName, systemName } from './names.js';
import { clamp, makeRng } from './random.js';

const STAR_COLORS = ['#ffd9a0', '#fff3d6', '#ffb27d', '#a8c8ff', '#ff9d9d', '#cfe8ff'];
const TYPE_COLORS = {
  ocean: ['#2e7fd9', '#63c7e8'], jungle: ['#2f9e5f', '#7ed491'], desert: ['#d9a45b', '#f0d089'],
  ice: ['#bfe6f5', '#eefcff'], barren: ['#8d8578', '#b5ab97'], lava: ['#e2543e', '#ffb347'],
  crystal: ['#9a6ee8', '#d3a6ff'], gas: ['#d9a05b', '#f2d5a0'], signal: ['#9aa7bd', '#d7e3f5'],
};

let nextId = 1;

/** One planet: its orbit, its type, and everything a survey can learn about it. */
function makePlanet(rng, system, orbitIndex) {
  const isSignal = false;
  const type = rng.weighted(PLANET_TYPES);
  const data = rng.int(type.data[0], type.data[1]);
  const fuel = Array.isArray(type.fuel) ? rng.int(type.fuel[0], type.fuel[1]) : 0;
  return {
    id: nextId++, systemId: system.id, name: planetName(rng, system.name),
    type: type.id, typeLabel: type.label, colors: TYPE_COLORS[type.id],
    orbitR: 74 + orbitIndex * 46 + rng.range(-8, 8),
    orbitAngle: rng.range(0, Math.PI * 2),
    orbitSpeed: rng.range(0.004, 0.016) * (rng.chance(0.85) ? 1 : -1),
    size: type.id === 'gas' ? rng.range(24, 31) : rng.range(13, 21),
    x: 0, y: 0, // filled by placePlanets
    scanLevel: 0,       // 0 unknown, 1 scanned, 2 surveyed
    data, fuel, siphoned: false,
    feature: rng.pick(FEATURES[type.id]),
    finding: rng.pick(FINDINGS[type.id]),
    hazard: rng.chance(type.hazard) ? rng.pick(HAZARDS) : null,
    hazardSprung: false,
    artifact: false,
    isSignal,
    seedJitter: rng.range(0, 1000),
  };
}

/** One star system: a star, a name, and 1–4 planets in orbit around it. */
function makeSystem(rng, id, x, y, name) {
  const system = {
    id, name, x, y,
    starR: rng.range(17, 26),
    starColor: rng.pick(STAR_COLORS),
    planets: [],
    charted: false, // every planet surveyed
  };
  const count = rng.int(1, 4);
  for (let i = 0; i < count; i += 1) system.planets.push(makePlanet(rng, system, i));
  return system;
}

/** Set each planet's current position from its orbit and the world clock. */
export function placePlanets(world) {
  for (const system of world.systems) {
    for (const planet of system.planets) {
      const a = planet.orbitAngle + world.time * planet.orbitSpeed;
      planet.x = system.x + Math.cos(a) * planet.orbitR;
      planet.y = system.y + Math.sin(a) * planet.orbitR;
    }
  }
}

/**
 * Grow a fresh galaxy from a seed and return the whole world state: systems, the
 * ship's resources, the discovery log, effects, and the Pale Signal hidden in the
 * farthest system from home.
 */
export function createWorld(seed) {
  nextId = 1;
  const rng = makeRng(seed * 7919 + 13);
  const systems = [];
  const home = makeSystem(rng, 0, 300, WORLD.height / 2, HOME_SYSTEM);
  systems.push(home);
  let guard = 0;
  while (systems.length < WORLD.systems && guard < 900) {
    guard += 1;
    const x = rng.range(180, WORLD.width - 180);
    const y = rng.range(180, WORLD.height - 180);
    if (systems.every((s) => Math.hypot(s.x - x, s.y - y) > 330)) {
      systems.push(makeSystem(rng, systems.length, x, y, systemName(rng)));
    }
  }
  // The Pale Signal: turn one planet of the farthest system into the signal world.
  let far = home;
  for (const s of systems) if (Math.hypot(s.x - home.x, s.y - home.y) > Math.hypot(far.x - home.x, far.y - home.y)) far = s;
  const signalPlanet = far.planets[0];
  signalPlanet.isSignal = true;
  signalPlanet.type = 'signal';
  signalPlanet.typeLabel = 'Signal world';
  signalPlanet.colors = TYPE_COLORS.signal;
  signalPlanet.feature = FEATURES.signal[1];
  signalPlanet.finding = FINDINGS.signal[0];
  signalPlanet.hazard = null;
  // Three planets somewhere carry artifacts (never the home or signal planets).
  const carriers = [];
  for (const s of systems) for (const p of s.planets) if (s.id !== 0 && !p.isSignal) carriers.push(p);
  for (let i = carriers.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [carriers[i], carriers[j]] = [carriers[j], carriers[i]];
  }
  for (const p of carriers.slice(0, 3)) p.artifact = true;

  const nebulaColors = ['rgba(70,44,130,0.16)', 'rgba(18,84,116,0.15)', 'rgba(116,44,84,0.13)', 'rgba(30,64,148,0.15)', 'rgba(16,110,96,0.12)'];
  const nebulae = [];
  for (let i = 0; i < 11; i += 1) {
    nebulae.push({
      x: rng.range(-200, WORLD.width / 2 + 1100),
      y: rng.range(-200, WORLD.height / 2 + 1100),
      r: rng.range(180, 420),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  const world = {
    seed, rng, time: 0, systems, nebulae,
    signalSystemId: far.id, signalRevealed: false,
    ship: null, // set by createShip in physics.js
    log: [], finds: 0, surveys: 0, systemsCharted: 0,
    upgrades: [], upgradeCount: 0,
    fx: [],       // transient visual effects (scan rings, bursts, pulses)
    toasts: [],   // big centre-screen discovery banners
    over: null,   // { kind: 'win' | 'hull' | 'stranded' | 'retired' } once ended
    strandedTimer: 0,
    longScanCooldown: 0,
    bearing: null, // { angle, dist, label, until } from the last long-range scan
  };
  placePlanets(world);
  return world;
}

/** The planet the ship is in orbit of (inside its capture ring), or null. */
export function planetInReach(world, ship) {
  let best = null;
  let bestDist = Infinity;
  for (const system of world.systems) {
    for (const planet of system.planets) {
      const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (d < planet.size + 52 && d < bestDist) { best = planet; bestDist = d; }
    }
  }
  return best;
}

/** The system whose star the ship is nearest, for the HUD readout. */
export function nearestSystem(world, ship) {
  let best = null;
  let bestDist = Infinity;
  for (const system of world.systems) {
    const d = Math.hypot(system.x - ship.x, system.y - ship.y);
    if (d < bestDist) { best = system; bestDist = d; }
  }
  return best;
}

/** Append a line to the discovery log with the ship clock; newest stays last. */
export function logLine(world, kind, text) {
  const t = Math.floor(world.time);
  const stamp = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  world.log.push({ t: stamp, kind, text });
  if (world.log.length > 60) world.log.shift();
}

/** Count a system as charted when every planet in it is surveyed; log the first time. */
export function refreshCharted(world) {
  let count = 0;
  for (const system of world.systems) {
    const done = system.planets.every((p) => p.scanLevel >= 2);
    if (done && !system.charted) {
      system.charted = true;
      if (system.id !== 0) logLine(world, 'chart', `${system.name} fully charted`);
    }
    if (system.charted) count += 1;
  }
  world.systemsCharted = count;
}

/** Distance clamp helper re-exported for renderers. */
export { clamp };
