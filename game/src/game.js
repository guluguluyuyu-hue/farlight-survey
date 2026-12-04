// Farlight Survey — the game itself: screen flow (title, expedition, debrief),
// the camera, the per-frame update that ties flight, actions and endings together,
// and every HUD readout the player steers by.

import { REWARDS } from './config.js';
import { RANKS, SHIP_NAME, UPGRADES } from './names.js';
import { actionContext, checkEndings, doLongScan, doScan, doSurvey, stepSiphon } from './actions.js';
import { createShip, shipSpeed, stepShip } from './physics.js';
import { clamp } from './random.js';
import { createWorld, logLine, nearestSystem, planetInReach } from './world.js';
import { drawMinimap, drawWorld } from './render.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

const END_HEADLINES = {
  win: 'EXPEDITION COMPLETE',
  hull: 'THE KESTREL BREAKS UP',
  stranded: 'ADRIFT IN THE DARK',
  retired: 'EXPEDITION RETIRED',
};
const END_LINES = {
  win: 'The Pale Signal was a star map and a welcome, left by whoever surveyed this reach before you. Your chart goes home ahead of you — and so do you.',
  hull: 'The hull gave out among the uncharted stars. The chart you made drifts on without you, waiting for the next surveyor to find it.',
  stranded: 'Tanks dry, drive silent, the Kestrel coasts on momentum and starlight. The rescue beacon is lit. Someone will follow your chart out to you.',
  retired: 'You turn for home with the chart you have. The reach keeps the rest of its secrets — for now.',
};

export class Game {
  constructor(canvas, minimap, hud, sfx) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimap;
    this.mctx = minimap.getContext('2d');
    this.hud = hud;
    this.sfx = sfx;
    this.cam = { x: 0, y: 0, w: canvas.width, h: canvas.height };
    this.screen = SCREEN_TITLE;
    this.navTarget = null;
    this.lastLogCount = -1;
    this.lastPrompt = '';
    this.world = null;
    this.seed = 0;
  }

  /** A fresh expedition on the given seed, back at the title screen. */
  reset(seed) {
    this.seed = seed;
    this.world = createWorld(seed);
    this.world.ship = createShip(this.world);
    this.screen = SCREEN_TITLE;
    this.navTarget = null;
    this.lastLogCount = -1;
    this.centreCamera(1);
    this.syncOverlays();
  }

  /** Leave the title screen and open the expedition log. */
  launch() {
    if (this.screen !== SCREEN_TITLE) return;
    this.screen = SCREEN_PLAY;
    const w = this.world;
    logLine(w, 'note', `The ${SHIP_NAME} leaves Hearth orbit — chart the reach, and follow the Pale Signal home`);
    logLine(w, 'note', 'Fuel is spent only under thrust. Drift is free. Gas giants refill the tanks');
    this.syncOverlays();
  }

  centreCamera(snap = 0) {
    const ship = this.world.ship;
    const tx = clamp(ship.x - this.cam.w / 2, 0, Math.max(0, 3000 - this.cam.w));
    const ty = clamp(ship.y - this.cam.h / 2, 0, Math.max(0, 2100 - this.cam.h));
    if (snap) { this.cam.x = tx; this.cam.y = ty; }
    else {
      this.cam.x += (tx - this.cam.x) * 0.12;
      this.cam.y += (ty - this.cam.y) * 0.12;
    }
  }

  /** One frame of the expedition. `input` is the Input object (or the autopilot's
   *  stand-in with the same shape). */
  update(dt, input) {
    const w = this.world;
    if (this.screen === SCREEN_TITLE) {
      w.time += dt;
      stepShip(w, dt, { turn: 0, thrust: false, boost: false, brake: false });
      this.centreCamera();
      return;
    }
    if (this.screen !== SCREEN_PLAY) return;

    w.time += dt;
    if (input.take('KeyF')) { if (doScan(w)) this.sfx.scan(); }
    if (input.take('KeyE')) {
      const before = w.ship.data;
      const hullBefore = w.ship.hull;
      if (doSurvey(w)) {
        if (w.ship.hull < hullBefore) this.sfx.hazard();
        else if (w.upgrades.length && w.ship.data > before + 40) this.sfx.artifact();
        else this.sfx.survey();
        if (w.over && w.over.kind === 'win') this.sfx.win();
      }
    }
    if (input.take('KeyQ')) { if (doLongScan(w)) this.sfx.pulse(); }
    if (input.navClick) {
      this.navTarget = { x: input.navClick.x, y: input.navClick.y };
      input.navClick = null;
      this.sfx.click();
    }
    stepShip(w, dt, input.flight());
    if (stepSiphon(w, dt, input.held('KeyR'))) this.sfx.siphon();
    checkEndings(w, dt);
    if (this.navTarget && Math.hypot(this.navTarget.x - w.ship.x, this.navTarget.y - w.ship.y) < 30) this.navTarget = null;
    this.centreCamera();
    if (w.over) this.finish();
    this.syncHud();
  }

  /** The expedition has ended: fill the debrief and show it. */
  finish() {
    this.screen = SCREEN_END;
    if (this.world.over.kind !== 'win') this.sfx.lose();
    this.syncOverlays();
  }

  /** Retire on purpose (the HUD button): the chart as it stands is the score. */
  retire() {
    if (this.screen !== SCREEN_PLAY) return;
    this.world.over = { kind: 'retired' };
    this.finish();
  }

  /** Final numbers for the debrief screen. */
  stats() {
    const w = this.world;
    const ship = w.ship;
    const rank = RANKS.find((r) => ship.data >= r.min) || RANKS[RANKS.length - 1];
    return {
      data: ship.data, finds: w.finds, systems: w.systemsCharted,
      totalSystems: w.systems.length, time: Math.floor(w.time),
      rank: rank.name, kind: w.over ? w.over.kind : 'retired',
    };
  }

  /** Draw the current frame (canvas + minimap). */
  draw() {
    const w = this.world;
    const reach = this.screen === SCREEN_PLAY ? planetInReach(w, w.ship) : null;
    drawWorld(this.ctx, w, { cam: this.cam, reachPlanet: reach, navTarget: this.navTarget });
    drawMinimap(this.mctx, w, this.minimap.width, this.minimap.height);
  }

  /** Refresh every HUD readout; cheap fields only change when their value does. */
  syncHud() {
    const w = this.world;
    const ship = w.ship;
    const h = this.hud;
    h.fuelBar.style.width = `${Math.max(0, (ship.fuel / ship.maxFuel) * 100)}%`;
    h.fuelBar.classList.toggle('low', ship.fuel < 25);
    h.fuelText.textContent = `${Math.ceil(ship.fuel)} / ${ship.maxFuel}`;
    h.hullBar.style.width = `${Math.max(0, ship.hull)}%`;
    h.hullBar.classList.toggle('low', ship.hull < 35);
    h.hullText.textContent = `${Math.ceil(ship.hull)}%`;
    h.dataText.textContent = `◆ ${ship.data}`;
    h.findsText.textContent = `${w.finds} finds · ${w.systemsCharted}/${w.systems.length} systems`;
    const t = Math.floor(w.time);
    h.clockText.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    h.speedText.textContent = `${Math.round(shipSpeed(ship))} u/s`;
    const sys = nearestSystem(w, ship);
    const surveyed = sys.planets.filter((p) => p.scanLevel >= 2).length;
    h.systemText.textContent = `${sys.name} — ${surveyed}/${sys.planets.length} surveyed`;
    h.signalText.textContent = w.signalRevealed
      ? `Pale Signal: triangulated — ${w.systems[w.signalSystemId].name}`
      : `Pale Signal: unlocated — survey ${Math.max(0, REWARDS.surveysToRevealSignal - w.surveys)} more worlds`;
    h.upgradeText.textContent = w.upgrades.length
      ? `Upgrades: ${w.upgrades.map((id) => (UPGRADES.find((u) => u.id === id) || {}).name || id).join(' · ')}`
      : '';
    const ctx = actionContext(w);
    const prompt = ship.siphon
      ? `Siphoning… ${Math.round(ship.siphon.progress * 100)}%`
      : ctx.prompt;
    if (prompt !== this.lastPrompt) {
      this.lastPrompt = prompt;
      h.promptText.textContent = prompt;
      h.promptBar.classList.toggle('active', Boolean(prompt));
    }
    if (w.log.length !== this.lastLogCount) {
      this.lastLogCount = w.log.length;
      h.logList.innerHTML = w.log.slice(-8).map((e) =>
        `<li class="log-${e.kind}"><span class="log-t">${e.t}</span>${e.text}</li>`).join('');
    }
    // Toasts: show the newest live banner.
    const toast = w.toasts[w.toasts.length - 1];
    if (toast) {
      h.toastTitle.textContent = toast.title;
      h.toastSub.textContent = toast.sub;
      h.toast.classList.add('show');
    } else {
      h.toast.classList.remove('show');
    }
  }

  /** Show/hide the title and debrief overlays to match the screen. */
  syncOverlays() {
    const h = this.hud;
    h.titleScreen.hidden = this.screen !== SCREEN_TITLE;
    h.endScreen.hidden = this.screen !== SCREEN_END;
    h.hudRoot.classList.toggle('dim', this.screen !== SCREEN_PLAY);
    if (this.screen === SCREEN_END) {
      const s = this.stats();
      h.endTitle.textContent = END_HEADLINES[s.kind];
      h.endLine.textContent = END_LINES[s.kind];
      h.endStats.innerHTML = [
        ['Data banked', `◆ ${s.data}`],
        ['Discoveries', String(s.finds)],
        ['Systems charted', `${s.systems} of ${s.totalSystems}`],
        ['Expedition time', `${Math.floor(s.time / 60)}m ${String(s.time % 60).padStart(2, '0')}s`],
        ['Survey rank', s.rank],
      ].map(([k, v]) => `<div class="stat"><span>${k}</span><strong>${v}</strong></div>`).join('');
      h.endLog.innerHTML = this.world.log.slice(-8).map((e) =>
        `<li class="log-${e.kind}"><span class="log-t">${e.t}</span>${e.text}</li>`).join('');
    }
    if (this.screen === SCREEN_PLAY) this.syncHud();
  }
}
