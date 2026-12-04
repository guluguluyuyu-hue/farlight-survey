// Farlight Survey — the boot: build the game, wire the buttons, run the frame
// loop. With ?shot=start|play|end&seed=N it instead stages that screenshot scene
// deterministically and raises window.__shotReady for the capture tool.

import { SoundFX } from './audio.js';
import { Game, SCREEN_PLAY } from './game.js';
import { Input } from './input.js';
import { seedFromUrl } from './random.js';
import { stageShot } from './shots.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const hud = {
  fuelBar: $('fuelBar'), fuelText: $('fuelText'),
  hullBar: $('hullBar'), hullText: $('hullText'),
  dataText: $('dataText'), findsText: $('findsText'),
  clockText: $('clockText'), speedText: $('speedText'),
  systemText: $('systemText'), signalText: $('signalText'), upgradeText: $('upgradeText'),
  promptText: $('promptText'), promptBar: $('promptBar'),
  logList: $('logList'),
  toast: $('toast'), toastTitle: $('toastTitle'), toastSub: $('toastSub'),
  titleScreen: $('titleScreen'), endScreen: $('endScreen'), hudRoot: $('hud'),
  endTitle: $('endTitle'), endLine: $('endLine'), endStats: $('endStats'), endLog: $('endLog'),
};

const sfx = new SoundFX();
const game = new Game(canvas, $('minimap'), hud, sfx);
const params = new URLSearchParams(location.search);
const seed = seedFromUrl(7);
const shot = params.get('shot');

$('seedLine').textContent = `GALAXY SEED ${seed} · EVERY GALAXY IS ITS OWN — ADD ?seed= ANY NUMBER TO THE ADDRESS TO FLY ANOTHER`;
game.reset(seed);

const input = new Input(canvas, game.cam);

$('launchBtn').addEventListener('click', () => { sfx.wake(); sfx.click(); game.launch(); });
$('retireBtn').addEventListener('click', () => { sfx.wake(); game.retire(); });
$('againBtn').addEventListener('click', () => { sfx.wake(); sfx.click(); game.reset(seed); game.launch(); });
$('newBtn').addEventListener('click', () => {
  sfx.wake(); sfx.click();
  const fresh = Math.floor(Math.random() * 90000) + 10;
  game.reset(fresh);
  game.launch();
});
$('muteBtn').addEventListener('click', (e) => {
  sfx.wake();
  sfx.muted = !sfx.muted;
  e.target.textContent = sfx.muted ? 'Sound: off' : 'Sound: on';
});

if (shot) {
  stageShot(shot, game);
  game.syncOverlays();
  if (game.screen === SCREEN_PLAY) game.syncHud();
  game.draw();
  window.__shotReady = true;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.anyGesture) sfx.wake();
    if (input.take('Enter') && game.screen !== SCREEN_PLAY) {
      sfx.click();
      if (game.screen === 'title') game.launch();
    }
    game.update(dt, input);
    input.drainPresses();
    game.draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
