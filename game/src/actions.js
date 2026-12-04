// Farlight Survey — what the surveyor does: scan a planet, survey it and bank its
// data, siphon fuel from a gas giant, and fire a long-range pulse that answers with
// a bearing. Hazards spring here, artifacts grant their upgrades here, and the
// Pale Signal's reveal is counted here.

import { COSTS, REWARDS } from './config.js';
import { UPGRADES } from './names.js';
import { burst } from './physics.js';
import { logLine, planetInReach, refreshCharted } from './world.js';

/** Push a big centre-screen banner (a discovery landing, an upgrade earned). */
export function toast(world, title, sub) {
  world.toasts.push({ title, sub, age: 0, life: 3.4 });
}

/** What the ship can do at the planet it is orbiting, as the prompt bar shows it:
 *  F scans, E surveys, and R (held) siphons a gas giant's atmosphere for fuel. */
export function actionContext(world) {
  const ship = world.ship;
  const planet = planetInReach(world, ship);
  if (!planet) return { planet: null, prompt: '' };
  const siphon = planet.type === 'gas' && !planet.siphoned ? `  ·  Hold R — Siphon fuel` : '';
  if (planet.scanLevel === 0) return { planet, prompt: `F — Scan ${planet.name}  ·  ${COSTS.scan} fuel${siphon}` };
  if (planet.scanLevel === 1) return { planet, prompt: `E — Survey ${planet.name}  ·  ${COSTS.survey} fuel${siphon}` };
  if (siphon) return { planet, prompt: `${planet.name} — surveyed${siphon}` };
  return { planet, prompt: `${planet.name} — fully surveyed` };
}

/** F: a surface scan. Reveals the planet's type and feature; a Deep Scanner (or a
 *  second scan's worth of luck) reveals its yields too. The ring is the answer. */
export function doScan(world) {
  const ship = world.ship;
  const planet = planetInReach(world, ship);
  if (!planet || planet.scanLevel >= 1 || ship.fuel < COSTS.scan) return false;
  ship.fuel -= COSTS.scan;
  planet.scanLevel = 1;
  world.fx.push({ kind: 'ring', x: planet.x, y: planet.y, r0: planet.size, r1: planet.size + 74, age: 0, life: 0.85, color: '#6ee7ff' });
  const deep = world.upgrades.includes('scanner');
  logLine(world, 'scan', `Scanned ${planet.name} — ${planet.typeLabel.toLowerCase()}: ${planet.feature.toLowerCase()}`);
  if (deep) logLine(world, 'scan', `${planet.name} yields an estimated ◆${planet.data}${planet.fuel ? ` and ${planet.fuel} fuel` : ''}`);
  return true;
}

/** E (tap): a full survey of a scanned planet — banks its data, springs its hazard,
 *  finds its artifact, and wins the game outright on the Pale Signal world. */
export function doSurvey(world) {
  const ship = world.ship;
  const planet = planetInReach(world, ship);
  if (!planet || planet.scanLevel !== 1 || ship.fuel < COSTS.survey) return false;
  ship.fuel -= COSTS.survey;
  planet.scanLevel = 2;
  world.surveys += 1;
  world.finds += 1;
  burst(world, planet.x, planet.y, '#7dffb0', 18);

  if (planet.isSignal) {
    ship.data += REWARDS.signalData + REWARDS.signalBonus;
    logLine(world, 'find', `${planet.name}: ${planet.finding} (+◆${REWARDS.signalData + REWARDS.signalBonus})`);
    toast(world, 'THE PALE SIGNAL, DECODED', 'The expedition is complete');
    world.over = { kind: 'win' };
    refreshCharted(world);
    return true;
  }

  let gained = planet.data;
  ship.data += gained;
  logLine(world, 'find', `${planet.name}: ${planet.finding} (+◆${gained})`);
  if (planet.fuel > 0) {
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + planet.fuel);
    logLine(world, 'fuel', `Recovered ${planet.fuel} fuel from ${planet.name}`);
  }
  if (planet.hazard && !planet.hazardSprung) {
    planet.hazardSprung = true;
    const plating = world.upgrades.includes('plating') ? 0.5 : 1;
    const dmg = Math.round(world.rng.int(planet.hazard.hull[0], planet.hazard.hull[1]) * plating);
    ship.hull = Math.max(0, ship.hull - dmg);
    burst(world, ship.x, ship.y, '#ff9d6e', 16);
    logLine(world, 'bad', `${planet.hazard.text} — ${dmg} hull damage`);
    toast(world, 'SURVEY HAZARD', planet.hazard.text);
  }
  if (planet.artifact) {
    ship.data += REWARDS.artifactData;
    const upgrade = UPGRADES[world.upgradeCount % UPGRADES.length];
    world.upgradeCount += 1;
    world.upgrades.push(upgrade.id);
    if (upgrade.id === 'tanks') { ship.maxFuel += 25; ship.fuel = ship.maxFuel; }
    logLine(world, 'find', `Artifact raised on ${planet.name}: the ${upgrade.name} (+◆${REWARDS.artifactData})`);
    toast(world, `ARTIFACT — ${upgrade.name.toUpperCase()}`, upgrade.text);
  }
  if (!world.signalRevealed && world.surveys >= REWARDS.surveysToRevealSignal) {
    world.signalRevealed = true;
    const sys = world.systems[world.signalSystemId];
    logLine(world, 'signal', `Triangulated at last: the Pale Signal rises in the ${sys.name} system, at the far edge of the chart`);
    toast(world, 'THE PALE SIGNAL, TRIANGULATED', `It rises in the ${sys.name} system — the far edge of the chart`);
  }
  refreshCharted(world);
  return true;
}

/** R (hold) at a gas giant: channel a siphon. Returns true on the completing step. */
export function stepSiphon(world, dt, holding) {
  const ship = world.ship;
  const planet = planetInReach(world, ship);
  if (!holding || !planet || planet.type !== 'gas' || planet.siphoned) {
    ship.siphon = null;
    return false;
  }
  if (!ship.siphon || ship.siphon.planet !== planet) ship.siphon = { planet, progress: 0 };
  ship.siphon.progress += dt / COSTS.siphonSeconds;
  world.fx.push({ kind: 'sip', x: planet.x, y: planet.y, sx: ship.x, sy: ship.y, age: 0, life: 0.18, color: '#ffc857' });
  if (ship.siphon.progress >= 1) {
    planet.siphoned = true;
    planet.scanLevel = Math.max(planet.scanLevel, 1);
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + COSTS.siphonFuel);
    ship.siphon = null;
    burst(world, ship.x, ship.y, '#ffc857', 16);
    logLine(world, 'fuel', `Siphoned ${COSTS.siphonFuel} fuel from ${planet.name}'s upper atmosphere`);
    return true;
  }
  return false;
}

/** Q: a long-range pulse. Answers with a bearing to the nearest unsurveyed planet —
 *  or, once revealed, to the Pale Signal when it is the nearer mystery. */
export function doLongScan(world) {
  const ship = world.ship;
  const free = world.upgrades.includes('lens');
  if (world.longScanCooldown > 0 || (!free && ship.fuel < COSTS.longScan)) return false;
  if (!free) ship.fuel -= COSTS.longScan;
  world.longScanCooldown = COSTS.longScanCooldown;
  world.fx.push({ kind: 'ring', x: ship.x, y: ship.y, r0: 12, r1: 340, age: 0, life: 1.1, color: '#c792ff' });
  let target = null;
  let best = Infinity;
  for (const system of world.systems) {
    for (const planet of system.planets) {
      if (planet.scanLevel >= 2) continue;
      const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (d < best) { best = d; target = planet; }
    }
  }
  if (!target) { logLine(world, 'scan', 'Long-range pulse: nothing left uncharted'); return true; }
  const angle = Math.atan2(target.y - ship.y, target.x - ship.x);
  world.bearing = { angle, dist: Math.round(best), label: target.name, until: world.time + 7 };
  logLine(world, 'scan', `Long-range pulse: ${target.name} bears ${compass(angle)}, ${Math.round(best)} away`);
  return true;
}

/** Eight-point compass word for a world-space angle. */
export function compass(angle) {
  const words = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const idx = Math.round(((angle * 180 / Math.PI) + 360) / 45) % 8;
  return words[idx];
}

/** Endings that flight itself decides: hull gone, or fuel gone and barely moving. */
export function checkEndings(world, dt) {
  if (world.over) return;
  const ship = world.ship;
  if (ship.hull <= 0) { world.over = { kind: 'hull' }; return; }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (ship.fuel <= 0.01 && speed < 6) {
    world.strandedTimer += dt;
    if (world.strandedTimer > 3) world.over = { kind: 'stranded' };
  } else {
    world.strandedTimer = 0;
  }
}
