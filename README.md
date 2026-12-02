# Harbour Lights Grand Prix

[![Harbour Lights Grand Prix](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/haidildariell/racing-game-v1/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/haidildariell/racing-game-v1/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

https://make.fun/bounty/best-racing-game-20261202-2000

A top-down night racing game set on a harbour circuit — docks, container
yards, cranes and a lighthouse with a rotating beam. Race 3 laps against
3 rival AI drivers (Marina, Crane and Pier) and take the chequered flag.

## How to play

- **Goal:** finish 3 laps before the 3 rivals. Position, lap, time and
  best lap are tracked live; the results screen shows the final standings.
- **Start:** click START RACE or press ENTER. A 3-2-1-GO countdown lights
  the start.
- **Drive:** Arrow keys or WASD to steer, accelerate and brake.
- **Drift boost:** hold SPACE through corners to drift — drifting charges
  the boost meter, and a full meter fires a speed boost (watch for the
  flame). Going off the asphalt slows you down, so stay on the track.
- **Restart:** press R any time. **Mute:** press M.

## Features

- Original harbour circuit (closed Catmull-Rom loop) with a checkered
  start/finish line, container stacks, gantry cranes and a lighthouse.
- Player car + 3 AI rivals on a racing line with per-car lanes, corner
  speed management and light rubber-banding.
- 3 laps, lap counter, live race position, speedometer (km/h), race timer,
  best lap, boost meter, minimap, checkpoints via track progress, and a
  results screen with final standings.
- Synthesised engine + skid audio via WebAudio (no audio files).
- Big readable HUD designed to read at a glance from a single screenshot.
- 100% offline: plain HTML + canvas + ES modules, no libraries, no
  network requests, no external assets.

## Run locally

```sh
node serve.ts --port 8080
# open http://localhost:8080
```

Screenshots are generated from the real game (`?shot=start|play|end&seed=1`).

## License

SPDX-License-Identifier: MIT — see LICENSE.
