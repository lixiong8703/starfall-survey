# Starfall Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/lixiong8703/starfall-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/lixiong8703/starfall-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A 2D top-down space survey game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200): **Make the best space exploration game**.

## The game

Pilot a survey ship through the Kestrel system on a 6:00 mission clock. Visit six planets, scan them for resources, mind your fuel, and bring the haul home to Meridian Station. Scan any two planets and a lost wreck's distress signal is triangulated — go find it.

- **Fly**: WASD / arrow keys thrust, inertia drift, velocity vector line.
- **Scan**: press E (or click SCAN) near a planet — the scan ring fills, the cargo jumps, the discovery log writes itself.
- **Decide**: fuel burns on thrust and trickles back from the sun; the outer ring pays best; the asteroid belt yields Ferrite but costs hull.
- **Finish**: the clock runs out, the hull gives out, or you return early to Meridian Station — then the debrief scores every discovery.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. No network requests, no build step, no third-party code — art is hand-drawn Canvas, sound is synthesized WebAudio.

```sh
node serve.ts   # http://localhost:8321/
```

## Layout

- `game/index.html` — page shell and canvas
- `game/src/config.js` — all tunables: planets, fuel, clock, seed
- `game/src/system.js` — the Kestrel system model (fixed seed)
- `game/src/ship.js` — ship physics, fuel, hull, silhouette
- `game/src/scan.js` — scanning and harvesting
- `game/src/mission.js` — mission state machine, clock, log, scoring
- `game/src/render.js` — camera and world rendering
- `game/src/hud.js` — HUD, minimap, title and debrief screens
- `game/src/audio.js` — synthesized sound effects
- `game/src/input.js` — keyboard and clickable buttons
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|scan|deep|debrief`)
- `game/src/main.js` — startup and fixed-step loop
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
