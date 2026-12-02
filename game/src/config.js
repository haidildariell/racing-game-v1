// HARBOUR LIGHTS GRAND PRIX — config
// Night harbour top-down circuit racer. All values tuned for a 1280x800 canvas,
// keyboard + mouse controls, 3 laps, 4 cars (player + 3 AI rivals).

export const CFG = {
  canvas: { w: 1280, h: 800 },
  world: { w: 3200, h: 2200 },
  laps: 3,
  trackWidth: 190,
  car: { len: 52, wid: 26 },
  // Arcade physics (world units are roughly pixels at zoom 1).
  physics: {
    accel: 560,
    brake: 900,
    reverseMax: 240,
    maxSpeed: 640,
    drag: 0.55,        // per-second linear drag factor
    offTrackDrag: 2.4, // extra drag when off the asphalt
    grip: 7.5,         // lateral velocity damping (lower = more slide)
    driftGrip: 1.6,    // lateral damping while drifting (space)
    steerRate: 2.9,    // rad/s at full lock, scaled by speed
    boostAccel: 520,   // extra accel while boosting
    boostMax: 100,
    boostGainDrift: 26, // per second of drifting
    boostGainOff: 0,
  },
  ai: {
    lookahead: 260,
    cornerSlow: 0.62,  // speed factor into tight corners
    rubberBand: 0.09,  // +/- speed factor per 500u of progress gap
    skill: [0.97, 1.0, 0.94], // per-rival base pace
  },
  camera: { zoom: 0.92, menuZoom: 0.36, smooth: 6 },
  // Speed display: world units/s -> km/h feel.
  kmh: 0.42,
};

// Closed-loop centreline of the harbour circuit. Starts on the long top
// straight (start/finish line sits at the first point) and runs clockwise:
// top straight -> container-yard sweeper -> lighthouse hairpin -> dock
// chicane -> quay straight -> back to the line.
export const TRACK_POINTS = [
  [1150, 430], [1850, 390], [2420, 440], [2760, 660], [2900, 1060],
  [2720, 1420], [2860, 1760], [2420, 1960], [1700, 1910], [1080, 1990],
  [640, 1760], [420, 1400], [500, 1000], [390, 780], [620, 590],
];

export const RACERS = [
  { name: 'YOU',     color: '#ffd23e', dark: '#b8910a', num: 7,  ai: false },
  { name: 'MARINA',  color: '#ff4d5e', dark: '#a11f2c', num: 12, ai: true },
  { name: 'CRANE',   color: '#3ec6ff', dark: '#146a94', num: 23, ai: true },
  { name: 'PIER',    color: '#7dff6a', dark: '#2c8a1d', num: 44, ai: true },
];

// Hand-placed container stacks (x, y, w, h, rotDeg, colorIdx). Kept clear of
// the asphalt by design; the render pass draws them as stacked boxes.
export const CONTAINERS = [
  [2050, 900, 150, 46, 8, 0], [2050, 960, 150, 46, 8, 1], [2050, 1020, 120, 46, 8, 2],
  [2220, 900, 150, 46, -6, 3], [2220, 960, 150, 46, -6, 4], [2220, 1020, 120, 46, -6, 5],
  [1450, 1150, 160, 46, 0, 2], [1450, 1210, 160, 46, 0, 5], [1450, 1270, 130, 46, 0, 1],
  [1650, 1150, 160, 46, 0, 4], [1650, 1210, 130, 46, 0, 0],
  [900, 1050, 150, 46, 14, 3], [900, 1110, 150, 46, 14, 0], [900, 1170, 120, 46, 14, 4],
  [2350, 1300, 170, 46, -12, 1], [2350, 1360, 170, 46, -12, 2],
  [1150, 1450, 150, 46, 5, 5], [1150, 1510, 150, 46, 5, 3],
  [1900, 1550, 160, 46, -4, 0], [1900, 1610, 160, 46, -4, 2],
  [700, 900, 130, 46, 0, 4], [700, 960, 130, 46, 0, 1],
];

export const CONTAINER_COLORS = ['#e8543f', '#3f8fe8', '#f2a541', '#5fbf5a', '#9b59d0', '#e8e3d8'];

export const LIGHTHOUSE = { x: 2960, y: 300 };
export const CRANES = [
  { x: 1500, y: 210, h: 260 },
  { x: 2300, y: 205, h: 300 },
];

// Precomputed decorative wave sparkles on the water (seeded, static).
export const WAVES = (() => {
  let s = 1234567;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const out = [];
  for (let i = 0; i < 260; i++) {
    out.push([rnd() * CFG.world.w, rnd() * CFG.world.h, 14 + rnd() * 40, rnd() * Math.PI]);
  }
  return out;
})();

// Deterministic RNG (mulberry32) for anything that must be seed-stable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
