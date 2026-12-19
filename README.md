# Copperfinch Air Post

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/GGKKSG/copperfinch-air-post/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/GGKKSG/copperfinch-air-post/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A copper-and-teal seaplane flies the mail over a hand-drawn archipelago: thread lantern-lit
rings over islands, mesas and harbour towns, drop cargo into canyon post zones, then bring
her home to the lit runway 09 — slow, straight, and with enough fuel to matter.

## How it flies

- **Three sorties, one chart.** Dawn Ring Post (8 rings over the home islands), Canyon Mail
  Drop (low rings, crosswind gusts, SPACE to release cargo over lit drop zones), and Dusk
  Storm Landing (rain, a 14 kt crosswind, 5 last rings, one lit runway).
- **Two cameras.** Chase view shows the whole Copperfinch — copper wings, twin floats,
  blurred prop, nav lamps; press C for the cockpit: six lit gauges, artificial horizon,
  annunciator lamps and a yoke that moves with the stick.
- **Flight that punishes greed.** Throttle (W/S) sets your speed, climbing bleeds it,
  banking turns you, and below 56 kt she stalls and shakes. Fuel burns with throttle,
  hull takes the damage, and landings are graded S/A/B/C on centreline and gentleness.
- **A country you can navigate.** Named islands, a lighthouse with a sweeping beam, a
  harbour bridge, pine forests, fields and lit towns — plus a compass tape with an
  objective diamond, an archipelago chart, and altitude / speed / heading on the HUD.
- **No assets, no network.** Every pixel is canvas, every sound is generated WebAudio
  (engine putter, ring chimes, stall warble, landing bell). Static files only.

Controls: mouse steers (move from centre to bank and climb/dive), ←/→ or A/D roll,
↑/↓ climb/dive, W/S throttle, SPACE cargo/brake, C camera, P pause, R restart, M mute.

## Run it

```sh
node serve.ts            # then open http://127.0.0.1:8080
# entry program (Node 22): copies game/ + screenshots/ and writes dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node test/flight.test.mjs
```

Source layout: `game/src/config.js` (missions and tuning), `world.js` (the archipelago,
rings and runway), `physics.js` (flight model, stall, wind, landings), `render.js`
(projected terrain, aircraft, cockpit), `hud.js` (instruments, chart, screens),
`input.js` (keyboard and mouse stick), `audio.js` (generated sound), `main.js` (sortie loop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
