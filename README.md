# makefun-best-flight-game-20261219-1200-v4

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/lightxa/makefun-best-flight-game-20261219-1200-v4/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/lightxa/makefun-best-flight-game-20261219-1200-v4/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

## Senja Pos Kepulauan Api — Dusk Mail over the Ember Isles

A complete, original flight game that plays offline in a desktop browser from
static files. One little mail seaplane, three dusk sorties over a volcanic
archipelago: thread six lantern rings over smoking cones, drop parachute
parcels onto lit village greens, then land home on the lamp lit strip before
the fuel and the light run out. Volcano thermals give free lift, the west sea
breeze shoves parcels and plane alike, and throttle discipline matters: too
slow in a climb and she stalls, too fast on final and the floats bounce.

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`,
or open the file directly in desktop Chrome. No network requests, no build
step, no dependencies.

- Bank: Left / Right arrows or A / D
- Pitch: Up / Down arrows
- Throttle: W / S or mouse wheel
- Mouse position also steers
- SPACE: drop a parcel (sortie 2)
- P: pause, M: mute

The HUD shows altitude, speed and heading, a compass tape, fuel, hull and
throttle gauges, wind readout, an artificial horizon, a mission card with
progress pips, and a moving map. Engine hum, ring chimes and warnings are
synthesised with WebAudio; there are no audio or image assets.

## Layout

- `game/index.html` — the page
- `game/src/world.js` — islands, rings, drop zones, runway, thermals
- `game/src/flight.js` — plane physics: throttle, stall, banked turns, wind
- `game/src/render.js` — chase camera, dusk scenery, seaplane, instrument HUD
- `game/src/audio.js` — WebAudio synth
- `game/src/main.js` — sorties, input, parcels, landing judgement
- `main.ts` — copies `game/` and `screenshots/` to the output and writes
  `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game

## License

MIT, see `LICENSE`.
