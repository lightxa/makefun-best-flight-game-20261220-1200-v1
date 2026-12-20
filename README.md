# makefun-best-flight-game-20261220-1200-v1

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/lightxa/makefun-best-flight-game-20261220-1200-v1/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/lightxa/makefun-best-flight-game-20261220-1200-v1/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

## Aurora Post: Skerry Mail Run

Dawn over a snow-dusted skerry archipelago, aurora still fading overhead.
You fly Puffin, the coral mail plane, on three sorties: thread the glowing
aurora rings strung between the islands, skim the harbour buoys low enough
to toss the post ashore, then bring her home to the lit strip before the
fuel runs dry. Centre rings and low skims build a combo; stalls, terrain
scrapes and a fast crooked arrival cost hull. Later sorties raise the wind,
tighten the fuel and shrink the rings.

The game is plain static files under `game/` with no build step and no
network requests: canvas rendering, a projected heightfield archipelago,
chase and cockpit cameras with lit gauges, a full instrument HUD (heading
strip, speed and altitude tapes, fuel, hull and throttle bars, skerry
chart minimap, target marker) and synthesised engine and chime sound.

Controls: arrows or WASD and mouse to bank and pitch, Shift and Ctrl or the
mouse wheel for throttle, Space for the air brake, C swaps chase and
cockpit cameras, P pauses, M mutes, Enter starts and advances sorties.

Open `game/index.html` through any static file server in a desktop browser
and fly. `node main.ts` hands the entry in, writing `game/`,
`screenshots/` and `dossier.json` to `/output` (or `MAKEFUN_OUTPUT_DIR`).
