// Track world: closed Catmull-Rom centreline, arc-length lookup, and the
// queries the game needs (nearest point, progress, off-track, curvature).

import { CFG, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense sampled centreline (closed). SAMPLES_PER_SEG keeps spacing ~10u.
const SAMPLES_PER_SEG = 26;
const raw = [];
for (let i = 0; i < TRACK_POINTS.length; i++) {
  const p0 = TRACK_POINTS[(i - 1 + TRACK_POINTS.length) % TRACK_POINTS.length];
  const p1 = TRACK_POINTS[i];
  const p2 = TRACK_POINTS[(i + 1) % TRACK_POINTS.length];
  const p3 = TRACK_POINTS[(i + 2) % TRACK_POINTS.length];
  for (let k = 0; k < SAMPLES_PER_SEG; k++) raw.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEG));
}
export const CENTRE = raw;

// Cumulative arc length per sample.
export const CUM = [0];
for (let i = 1; i <= CENTRE.length; i++) {
  const a = CENTRE[i - 1], b = CENTRE[i % CENTRE.length];
  CUM.push(CUM[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
export const TRACK_LEN = CUM[CENTRE.length];
export const HALF_W = CFG.trackWidth / 2;

function wrapS(s) {
  s %= TRACK_LEN;
  return s < 0 ? s + TRACK_LEN : s;
}

// Index of the sample at arc length s (binary search on CUM).
function indexAt(s) {
  s = wrapS(s);
  let lo = 0, hi = CUM.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (CUM[mid] <= s) lo = mid + 1; else hi = mid;
  }
  return Math.max(0, lo - 1);
}

export function pointAt(s) {
  const i = indexAt(s);
  const j = (i + 1) % CENTRE.length;
  const segLen = CUM[i + 1] - CUM[i] || 1;
  const t = (wrapS(s) - CUM[i]) / segLen;
  const a = CENTRE[i], b = CENTRE[j];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export function tangentAt(s) {
  const a = pointAt(s - 4), b = pointAt(s + 4);
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
}

// Heading change ahead of s (rad over a lookahead window) — used by AI to
// slow for corners and by the racing line display.
export function curvatureAhead(s, look = 220) {
  const a1 = Math.atan2(...[...tangentAt(s)].reverse());
  const a2 = Math.atan2(...[...tangentAt(s + look)].reverse());
  let d = a2 - a1;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Nearest centreline sample to (x, y). Coarse scan is fine: the table is
// small (~390 points) and this runs once per car per frame.
export function nearest(x, y) {
  let best = 0, bestD2 = Infinity;
  for (let i = 0; i < CENTRE.length; i++) {
    const dx = CENTRE[i][0] - x, dy = CENTRE[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  // Refine with the two neighbours by projecting onto the segments.
  let bi = best, bs = CUM[best], bd = Math.sqrt(bestD2);
  for (const [i, j] of [[best, (best + 1) % CENTRE.length], [(best - 1 + CENTRE.length) % CENTRE.length, best]]) {
    const a = CENTRE[i], b = CENTRE[j];
    const abx = b[0] - a[0], aby = b[1] - a[1];
    const len2 = abx * abx + aby * aby || 1;
    let t = ((x - a[0]) * abx + (y - a[1]) * aby) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a[0] + abx * t, py = a[1] + aby * t;
    const d = Math.hypot(x - px, y - py);
    if (d < bd) {
      bd = d; bi = i;
      bs = CUM[i] + Math.hypot(px - a[0], py - a[1]);
    }
  }
  return { s: wrapS(bs), dist: bd, idx: bi };
}

export function onTrack(x, y) {
  return nearest(x, y).dist <= HALF_W;
}

// Grid slot behind the start line: s is negative (before the line), lateral
// offset alternates left/right of the centreline.
export function gridSlot(slot) {
  const s = -70 - Math.floor(slot / 2) * 95;
  const lateral = slot % 2 === 0 ? -42 : 42;
  const p = pointAt(s), t = tangentAt(s);
  const nx = -t[1], ny = t[0];
  const ang = Math.atan2(t[1], t[0]);
  return { x: p[0] + nx * lateral, y: p[1] + ny * lateral, ang };
}
