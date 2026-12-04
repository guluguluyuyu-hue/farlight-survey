# Farlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/guluguluyuyu-hue/farlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/guluguluyuyu-hue/farlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Farlight Survey** is a complete, original space exploration game that plays offline
in a desktop browser from static files — no build step, no network request.

Pilot the survey ship **Kestrel** across a seeded galaxy of fifteen star systems.
Fly with real thrust and drift (thrust burns fuel, drifting is free, so every route
is a decision), scan and survey planets to bank ◆ data, siphon fuel from gas giants,
raise artifacts that upgrade the ship, and triangulate the **Pale Signal** at the far
edge of the chart. Survey its world to complete the expedition — before the fuel or
the hull runs out.

## Play

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open the address in a desktop browser. Add `?seed=` with any number to fly a
different galaxy; the same seed always grows the same galaxy.

**Controls** — W/↑ thrust · A/D or ←/→ steer · S/↓ brake · Shift boost · F scan ·
E survey · R (hold) siphon · Q long-range pulse · Click the star map to set a nav
marker · Enter to launch.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Layout

- `game/index.html` + `game/style.css` — the page and its interface
- `game/src/config.js` — every tuning number
- `game/src/random.js` — the seeded RNG
- `game/src/names.js` — system/planet names, findings, hazards, upgrades
- `game/src/world.js` — galaxy generation and world state
- `game/src/physics.js` — ship flight, particles, collisions
- `game/src/actions.js` — scan, survey, siphon, long-range pulse, endings
- `game/src/render.js` — canvas rendering and the minimap
- `game/src/game.js` — screen flow, camera, HUD
- `game/src/input.js`, `game/src/audio.js` — controls and synthesized sound
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=start|play|end`)
- `game/src/main.js` — the boot

MIT licensed — see `LICENSE`.
