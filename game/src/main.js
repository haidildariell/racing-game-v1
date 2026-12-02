// HARBOUR LIGHTS GRAND PRIX — game loop, arcade physics, rival AI, laps,
// positions, countdown and results. No network, no external assets.

import { CFG, RACERS } from './config.js';
import { TRACK_LEN, HALF_W, nearest, pointAt, tangentAt, curvatureAhead, gridSlot } from './world.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Render } from './render.js';
import { applyShot } from './shots.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapAngle = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

function makeCar(def, slot) {
  const g = gridSlot(slot);
  return {
    ...def,
    isPlayer: !def.ai,
    x: g.x, y: g.y, ang: g.ang,
    vx: 0, vy: 0, speed: 0,
    s: 0, prevS: 0, totalS: -70 - Math.floor(slot / 2) * 95,
    lap: 1, lapStart: 0, bestLap: null, lastLap: null,
    position: slot + 1, progress: 0,
    offTrack: false, drifting: false, boosting: false,
    boost: 0, boostTimer: 0,
    finished: false, finishTime: null,
    steerVis: 0,
    lane: [0, -48, 48, -24][slot] ?? 0, // own lane across the track width
  };
}

export class Game {
  constructor() {
    this.input = new Input();
    this.sound = new Sound();
    this.render = new Render(document.getElementById('game'));
    this.seed = 1;
    this.phase = 'menu';
    this.time = 0;
    this.raceTime = 0;
    this.countdown = 3;
    this.flash = null;
    this.cam = { x: CFG.world.w / 2, y: CFG.world.h / 2, zoom: CFG.camera.menuZoom };
    this.menuButton = null;
    this.resultsButton = null;
    this.cars = [];
    this.player = null;
    this._lastBeep = 4;
    this.resetRace();
    const params = new URLSearchParams(location.search);
    this.shot = params.get('shot');
    if (params.get('seed')) this.seed = Number(params.get('seed')) || 1;
    if (this.shot) applyShot(this, this.shot);
    this._raf = 0;
    this._last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this._last) / 1000);
      this._last = now;
      this.update(dt);
      this.render.draw(this);
      this.input.endFrame();
      this._raf = requestAnimationFrame(loop);
    };
    // Draw once synchronously so a headless screenshot always has a frame.
    // In ?shot= mode the frame is frozen here: the RAF loop stays off so
    // the autopilot scene is exactly what the screenshot captures.
    this.render.draw(this);
    if (!this.shot) this._raf = requestAnimationFrame(loop);
  }

  resetRace() {
    this.cars = RACERS.map((r, i) => makeCar(r, i));
    // Player starts at the back of the 4-car grid (slot 3).
    this.cars.sort((a, b) => a.totalS - b.totalS);
    this.player = this.cars.find((c) => c.isPlayer);
    this.phase = 'menu';
    this.raceTime = 0;
    this.countdown = 3;
    this.flash = null;
    this._lastBeep = 4;
    for (const c of this.cars) {
      c.prevS = nearest(c.x, c.y).s;
      c.s = c.prevS;
    }
    this.cam = { x: CFG.world.w / 2, y: CFG.world.h / 2, zoom: CFG.camera.menuZoom };
  }

  startRace() {
    this.resetRace();
    this.phase = 'countdown';
    this.sound.unlock();
    this.sound.beep(440, 0.12, 0.12);
  }

  get playerLap() { return this.player.lap; }

  update(dt) {
    this.time += dt;
    const inp = this.input;
    if (inp.pressed('KeyM')) {
      const m = this.sound.toggleMute();
      this.flash = { text: m ? 'SOUND OFF' : 'SOUND ON', until: this.time + 1.2 };
    }
    if (this.phase === 'menu') {
      if (inp.pressed('Enter', 'NumpadEnter')) { this.startRace(); return; }
      if (inp.mouse.clicked && this.menuButton) {
        const b = this.menuButton, m = inp.mouse;
        if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) this.startRace();
      }
      this._updateCamera(dt, CFG.world.w / 2, CFG.world.h / 2, CFG.camera.menuZoom);
      return;
    }
    if (this.phase === 'done') {
      if (inp.pressed('KeyR', 'Enter')) { this.startRace(); return; }
      if (inp.mouse.clicked && this.resultsButton) this.startRace();
      this._updateCamera(dt, this.player.x, this.player.y, CFG.camera.zoom);
      return;
    }
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n < this._lastBeep && n > 0) { this._lastBeep = n; this.sound.beep(440, 0.12, 0.12); }
      if (this.countdown <= 0) {
        this.phase = 'race';
        this.sound.beep(880, 0.3, 0.16);
        this.flash = { text: 'GO!', until: this.time + 1.0 };
      }
      this._updateCamera(dt, this.player.x, this.player.y, CFG.camera.zoom);
      return;
    }
    // --- racing ---
    if (inp.pressed('KeyR')) { this.startRace(); return; }
    this.raceTime += dt;
    for (const c of this.cars) {
      if (c.finished) continue;
      if (c.isPlayer) this._drivePlayer(c, dt);
      else this._driveAi(c, dt);
      this._stepCar(c, dt);
      this._trackProgress(c, dt);
    }
    this._updatePositions();
    this._updateCamera(dt, this.player.x, this.player.y, CFG.camera.zoom);
    // Player finished -> results.
    if (this.player.finished && this.phase === 'race') {
      this.phase = 'done';
      this.sound.lapChime();
    }
    this.sound.update(
      clamp(Math.abs(this.player.speed) / CFG.physics.maxSpeed, 0, 1),
      this.player.drifting,
      this.phase === 'race',
    );
  }

  _drivePlayer(c, dt) {
    const inp = this.input;
    const P = CFG.physics;
    if (inp.up) c.speed += P.accel * dt;
    if (inp.brake) c.speed -= (c.speed > 0 ? P.brake : P.accel * 0.6) * dt;
    if (!inp.up && !inp.brake) c.speed -= c.speed * 0.25 * dt;
    const steer = (inp.left ? -1 : 0) + (inp.right ? 1 : 0);
    c.steerVis = steer;
    const wantDrift = inp.drift && Math.abs(c.speed) > 180;
    c.drifting = wantDrift;
    if (wantDrift) {
      c.boost = Math.min(P.boostMax, c.boost + P.boostGainDrift * dt);
      if (c.boost >= P.boostMax && !c.boosting) {
        c.boosting = true; c.boostTimer = 1.6; c.boost = 0;
        this.sound.beep(1200, 0.15, 0.1);
      }
    }
    if (c.boosting) {
      c.speed += P.boostAccel * dt;
      c.boostTimer -= dt;
      if (c.boostTimer <= 0) c.boosting = false;
    }
    this._steer(c, steer * (wantDrift ? 1.45 : 1), dt);
  }

  _driveAi(c, dt) {
    const P = CFG.physics;
    const idx = RACERS.findIndex((r) => r.name === c.name);
    const skill = CFG.ai.skill[Math.max(0, idx - 1)] ?? 1;
    const look = CFG.ai.lookahead;
    // Aim at a point ahead on the racing line, offset into this car's own
    // lane so rivals spread across the track instead of piling up.
    const aheadS = c.s + look;
    const target = pointAt(aheadS);
    const tt = tangentAt(aheadS);
    const tx = target[0] + -tt[1] * c.lane;
    const ty = target[1] + tt[0] * c.lane;
    const want = Math.atan2(ty - c.y, tx - c.x);
    const diff = wrapAngle(want - c.ang);
    const steer = clamp(diff * 2.4, -1, 1);
    c.steerVis = steer;
    const curv = Math.abs(curvatureAhead(c.s, 240));
    let targetSpeed = P.maxSpeed * skill * (1 - Math.min(curv, 1.3) * 0.34);
    // Rubber-band: chase the player when behind, ease off when far ahead.
    const gap = this.player.progress - c.progress;
    targetSpeed *= 1 + clamp(gap / 600, -1, 1) * CFG.ai.rubberBand;
    if (c.speed < targetSpeed) c.speed += P.accel * 0.92 * dt;
    else c.speed -= P.brake * 0.5 * dt;
    // AI drifts through tight corners when its meter is full.
    c.drifting = curv > 0.55 && Math.abs(c.speed) > 320;
    if (c.drifting) c.boost = Math.min(P.boostMax, c.boost + P.boostGainDrift * dt);
    if (c.boost >= P.boostMax && !c.boosting) { c.boosting = true; c.boostTimer = 1.4; c.boost = 0; }
    if (c.boosting) {
      c.speed += P.boostAccel * 0.9 * dt;
      c.boostTimer -= dt;
      if (c.boostTimer <= 0) c.boosting = false;
    }
    this._steer(c, steer, dt);
  }

  _steer(c, steer, dt) {
    const P = CFG.physics;
    const spd = clamp(c.speed / 320, -1, 1);
    c.ang += steer * P.steerRate * spd * dt * (c.speed < 0 ? -1 : 1);
  }

  _stepCar(c, dt) {
    const P = CFG.physics;
    const fx = Math.cos(c.ang), fy = Math.sin(c.ang);
    // Lateral velocity comes from the current velocity vector; forward speed
    // is the scalar the drive functions maintain (accel/brake live there).
    let vl = -c.vx * fy + c.vy * fx;
    const n = nearest(c.x, c.y);
    c.offTrack = n.dist > HALF_W;
    c.speed *= Math.exp(-(P.drag + (c.offTrack ? P.offTrackDrag : 0)) * dt);
    c.speed = clamp(c.speed, -P.reverseMax, P.maxSpeed * 1.15);
    // Lateral grip: low while drifting -> the car slides.
    const grip = c.drifting ? P.driftGrip : P.grip;
    vl *= Math.exp(-grip * dt);
    c.vx = fx * c.speed + -fy * vl;
    c.vy = fy * c.speed + fx * vl;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.s = n.s;
  }

  _trackProgress(c, dt) {
    let ds = c.s - c.prevS;
    if (ds > TRACK_LEN / 2) ds -= TRACK_LEN;
    if (ds < -TRACK_LEN / 2) ds += TRACK_LEN;
    // A jump bigger than physically possible in one frame is a cut/teleport:
    // ignore it instead of crediting progress.
    const maxDs = Math.abs(c.speed) * dt + 60;
    if (Math.abs(ds) > maxDs) ds = Math.sign(ds) * maxDs;
    c.prevS = c.s;
    c.totalS += ds;
    c.progress = c.totalS;
    const lap = Math.floor(c.totalS / TRACK_LEN) + 1;
    if (lap > c.lap) {
      const lapTime = this.raceTime - c.lapStart;
      c.lastLap = lapTime;
      if (c.bestLap === null || lapTime < c.bestLap) c.bestLap = lapTime;
      c.lap = lap;
      c.lapStart = this.raceTime;
      if (c.isPlayer) {
        if (lap > CFG.laps) {
          c.finished = true;
          c.finishTime = this.raceTime;
        } else {
          this.flash = { text: lap === CFG.laps ? 'FINAL LAP!' : `LAP ${lap}/${CFG.laps}`, until: this.time + 1.6 };
          this.sound.lapChime();
        }
      } else if (lap > CFG.laps) {
        c.finished = true;
        c.finishTime = this.raceTime;
      }
    }
  }

  _updatePositions() {
    const order = [...this.cars].sort((a, b) => b.progress - a.progress);
    order.forEach((c, i) => { c.position = i + 1; });
  }

  _updateCamera(dt, tx, ty, zoom) {
    const k = 1 - Math.exp(-CFG.camera.smooth * dt);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
    this.cam.zoom += (zoom - this.cam.zoom) * k;
  }
}

// Boot. Errors surface into the document title so headless checks can see them.
window.addEventListener('error', (e) => {
  document.title = `ERR: ${e.message}`;
  const el = document.getElementById('err');
  if (el) el.textContent = `ERR: ${e.message}`;
});
window.addEventListener('DOMContentLoaded', () => {
  try {
    window.__harbour = new Game();
  } catch (e) {
    document.title = `ERR: ${e.message}`;
    const el = document.getElementById('err');
    if (el) el.textContent = `ERR: ${e.message}`;
  }
});
