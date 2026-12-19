# Aurelia Sky Courier

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/lightxa/makefun-best-flight-game-20261220-1200-v1/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/lightxa/makefun-best-flight-game-20261220-1200-v1/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A golden-hour flight game over a nine-island archipelago, built as plain
static files with no build step and no network requests. Fly a cream and
vermilion courier plane from Home Field runway 36 through three sorties:

- **Ring Courier** — take off north, thread eight sky rings around the
  islands, then land back home.
- **Cargo Drop** — drop three parachute crates onto the red pads at Port
  Aurelia, Saffron Farm and Fernwick, minding wind drift.
- **Harbour Landing** — one graded landing in a gusting crosswind on low fuel.

Throttle and pitch trade speed for height, banked turns bleed energy, slow
flight stalls, and fuel plus hull damage turn every sortie into decisions.
The HUD carries speed and altitude tapes, a compass strip with heading,
vertical speed, an objective marker, a minimap of the archipelago, and a lit
six-pack instrument panel in cockpit view.

## Play

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or serve `game/` with any static HTTP server and open it in desktop Chrome.
Mouse steers and the wheel is throttle; WASD or arrows also steer, SHIFT and
CTRL work the throttle, SPACE drops a crate, B brakes, C switches chase and
cockpit cameras, P pauses, R restarts, M mutes. Keys 1 to 3 pick a sortie,
or click a mission card.

## Layout

- `game/index.html` — the page; loads only files under `game/`
- `game/src/world.js` — archipelago heightfield, runway, town, rings, pads
- `game/src/flight.js` — flight model and mission rules
- `game/src/aircraft.js` — the courier plane, propeller, crate, cockpit nose
- `game/src/render3d.js` — WebGL renderer with fog and sea sparkle
- `game/src/hud.js` — tapes, compass, minimap, gauges, panels
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js`, `game/src/main.js`
- `screenshots/` — four real renders of the game; the first is the cover
- `main.ts` — hands the entry in, writing the dossier with the vendored library

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built by an AI agent for make.fun's "Make the best flight game"
bounty.
