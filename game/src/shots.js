// Screenshot autopilot: ?shot=start|play|end&seed=1 drives the real game code
// into a fixed, deterministic scene — no static images, no staged canvas.
// Runs synchronously during boot so a headless screenshot always captures
// the finished frame.

import { CFG } from './config.js';
import { TRACK_LEN, pointAt, tangentAt } from './world.js';

// Place a car at an absolute progress value (arc length along the track).
function placeAt(game, car, totalS, lateral) {
  const s = ((totalS % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  const p = pointAt(s), t = tangentAt(s);
  car.x = p[0] + -t[1] * lateral;
  car.y = p[1] + t[0] * lateral;
  car.ang = Math.atan2(t[1], t[0]);
  car.s = s;
  car.prevS = s;
  car.totalS = totalS;
  car.progress = totalS;
  car.lap = Math.floor(totalS / TRACK_LEN) + 1;
  car.speed = 430;
  const fx = Math.cos(car.ang), fy = Math.sin(car.ang);
  car.vx = fx * car.speed;
  car.vy = fy * car.speed;
}

export function applyShot(game, shot) {
  if (shot === 'start') {
    // Menu over the full circuit overview — the default state already does
    // this; just make sure the camera sits on the whole track.
    game.cam.x = CFG.world.w / 2;
    game.cam.y = CFG.world.h / 2;
    game.cam.zoom = CFG.camera.menuZoom;
    return;
  }

  if (shot === 'play') {
    // Mid-race, lap 2, pack battling through the container-yard sweeper.
    // Everyone starts at ~1.3 laps with a tight spread, then the real
    // physics + AI run 6 fixed seconds (player driven by the same AI).
    game.phase = 'race';
    game.raceTime = 96.4;
    const base = 1.3 * TRACK_LEN;
    const byName = Object.fromEntries(game.cars.map((c) => [c.name, c]));
    const spread = { YOU: 0, MARINA: 55, CRANE: -40, PIER: 120 };
    const lateral = { YOU: 0, MARINA: -38, CRANE: 40, PIER: -42 };
    for (const [name, c] of Object.entries(byName)) {
      placeAt(game, c, base + spread[name], lateral[name]);
      c.lap = 2;
      c.lapStart = 96.4 - 31.2;
      c.bestLap = 47.123;
      c.boost = name === 'YOU' ? 78 : 30;
      c.drifting = name === 'MARINA';
    }
    game.player.boost = 78;
    const dt = 1 / 60;
    for (let step = 0; step < 360; step++) {
      game.raceTime += dt;
      for (const c of game.cars) {
        if (c.finished) continue;
        game._driveAi(c, dt);
        game._stepCar(c, dt);
        game._trackProgress(c, dt);
      }
      game._updatePositions();
    }
    game.flash = null;
    game.cam.x = game.player.x;
    game.cam.y = game.player.y;
    game.cam.zoom = CFG.camera.zoom;
    game.time = 3;
    return;
  }

  if (shot === 'end') {
    // Results screen: player wins by a nose, rivals just behind the line.
    game.phase = 'done';
    game.raceTime = 148.321;
    const L = TRACK_LEN;
    const byName = Object.fromEntries(game.cars.map((c) => [c.name, c]));
    const total = { YOU: 3 * L + 60, MARINA: 3 * L - 35, CRANE: 3 * L - 140, PIER: 3 * L - 260 };
    const finish = { YOU: 148.321, MARINA: 150.021, CRANE: 151.721, PIER: 153.421 };
    const lateral = { YOU: 0, MARINA: -38, CRANE: 40, PIER: -42 };
    for (const [name, c] of Object.entries(byName)) {
      placeAt(game, c, total[name], lateral[name]);
      c.lap = 3;
      c.bestLap = 46.812;
      c.finished = true;
      c.finishTime = finish[name];
      c.speed = 0; c.vx = 0; c.vy = 0;
    }
    game.player.finishTime = 148.321;
    game._updatePositions();
    game.cam.x = game.player.x;
    game.cam.y = game.player.y;
    game.cam.zoom = CFG.camera.zoom;
    return;
  }
}
