# flight-game-entry

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/yusufzmmz/flight-game-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/yusufzmmz/flight-game-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**Sky Courier** — an original chase-view flight game in plain JavaScript and canvas, no engine and no build step. You fly a cream-and-crimson taildragger over dawn farmland on three delivery routes of escalating difficulty: thread gold rings over the wheat, carry a parcel and drop it on a farm target, then slip between storm cells with lightning that genuinely hurts. The simulation gives you throttle and turn discipline to learn (climbs bleed speed, wings stall), fuel and hull that turn every sortie into decisions, wind gusts that push you off the course line, and landings scored on centreline, sink and speed.

The cockpit is fully instrumented: airspeed and altimeter dials, an artificial horizon, a compass ribbon, throttle quadrant, fuel and hull gauges, and warning lamps for stall, low fuel, engine-out and storm — with altitude, speed and heading always on the HUD and a guide chevron pointing at the next objective.

Controls: **W/S** throttle, **↑/↓** climb and descend, **←/→** or **A/D** bank and turn (or steer with the mouse), **Space** drops the parcel, **Enter** starts and confirms, **M** mutes the synthesised engine, wind and thunder.

The source is split one job per file under `game/src/`: `world.js` is the flight simulation, `terrain.js` the projected farmland, `plane.js` the aircraft and the route's objects, `cockpit.js` the instruments and HUD, `render.js` the screens, `shots.js` the deterministic screenshot scenes, with `config.js`, `random.js`, `input.js` and `audio.js` in support. `main.ts` hands the game in: it copies `game/` and `screenshots/` to the output and writes the dossier with the vendored make.fun library.

## Run it

```sh
node serve.ts
```

then open http://localhost:8080 — or hand the entry in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=bnx8bqjv&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
