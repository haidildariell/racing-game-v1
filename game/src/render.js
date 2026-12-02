// All canvas drawing: night harbour world, cars with headlights, big HUD,
// minimap, menu and results screens. Pure canvas 2D, no images.

import { CFG, CONTAINERS, CONTAINER_COLORS, LIGHTHOUSE, CRANES, WAVES } from './config.js';
import { CENTRE, pointAt, tangentAt } from './world.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Render {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.cv.width = CFG.canvas.w;
    this.cv.height = CFG.canvas.h;
  }

  draw(state) {
    const ctx = this.ctx;
    const { cam, cars, phase, time } = state;
    ctx.clearRect(0, 0, this.cv.width, this.cv.height);
    // --- world space ---
    ctx.save();
    const z = cam.zoom;
    ctx.translate(this.cv.width / 2, this.cv.height / 2);
    ctx.scale(z, z);
    ctx.translate(-cam.x, -cam.y);
    this._drawWater(ctx);
    this._drawLand(ctx);
    this._drawTrack(ctx);
    this._drawContainers(ctx);
    this._drawCranes(ctx);
    this._drawLighthouse(ctx, time);
    this._drawStartLine(ctx);
    for (const c of cars) this._drawCar(ctx, c, state);
    ctx.restore();
    // --- screen space HUD ---
    if (phase === 'menu') this._drawMenu(ctx, state);
    else if (phase === 'countdown' || phase === 'race') this._drawHud(ctx, state);
    if (phase === 'countdown') this._drawCountdown(ctx, state);
    if (phase === 'done') { this._drawHud(ctx, state); this._drawResults(ctx, state); }
  }

  _drawWater(ctx) {
    ctx.fillStyle = '#0a1a33';
    ctx.fillRect(-400, -400, CFG.world.w + 800, CFG.world.h + 800);
    // Subtle wave sparkles.
    ctx.strokeStyle = 'rgba(90,160,220,0.20)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [x, y, len, a] of WAVES) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    }
    ctx.stroke();
    // Moon glint band on the water (top-right).
    const g = ctx.createLinearGradient(2400, 0, 3200, 500);
    g.addColorStop(0, 'rgba(180,210,255,0)');
    g.addColorStop(1, 'rgba(180,210,255,0.10)');
    ctx.fillStyle = g;
    ctx.fillRect(2300, 0, 900, 500);
  }

  _drawLand(ctx) {
    // Concrete quay slab the circuit sits on, with a lit edge.
    ctx.fillStyle = '#232a38';
    rr(ctx, 120, 120, CFG.world.w - 240, CFG.world.h - 240, 90);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 5;
    ctx.setLineDash([26, 18]);
    rr(ctx, 120, 120, CFG.world.w - 240, CFG.world.h - 240, 90);
    ctx.stroke();
    ctx.setLineDash([]);
    // Quay bollards along the bottom edge.
    ctx.fillStyle = '#ffd23e';
    for (let x = 300; x < 3000; x += 180) ctx.fillRect(x, CFG.world.h - 150, 14, 14);
  }

  _drawTrack(ctx) {
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(CENTRE[0][0], CENTRE[0][1]);
      for (let i = 1; i < CENTRE.length; i++) ctx.lineTo(CENTRE[i][0], CENTRE[i][1]);
      ctx.closePath();
    };
    // Outer glow edge, asphalt, centre dashes, edge lines.
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = CFG.trackWidth + 10;
    path(); ctx.stroke();
    ctx.strokeStyle = '#313947';
    ctx.lineWidth = CFG.trackWidth;
    path(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,62,0.85)';
    ctx.lineWidth = 5;
    ctx.setLineDash([34, 30]);
    path(); ctx.stroke();
    ctx.setLineDash([]);
    // Tyre-wear darkening: a second, narrower asphalt pass.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = CFG.trackWidth * 0.55;
    path(); ctx.stroke();
  }

  _drawStartLine(ctx) {
    const p = pointAt(0), t = tangentAt(0);
    const nx = -t[1], ny = t[0];
    const hw = CFG.trackWidth / 2;
    const sq = 16;
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.atan2(t[1], t[0]));
    for (let row = -1; row <= 1; row++) {
      for (let col = 0; col < Math.floor(CFG.trackWidth / sq); col++) {
        const x = -hw + col * sq;
        const y = row * sq;
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f5f5f5' : '#111111';
        ctx.fillRect(x, y, sq, sq);
      }
    }
    ctx.restore();
  }

  _drawContainers(ctx) {
    for (const [x, y, w, h, rot, ci] of CONTAINERS) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-w / 2 + 6, -h / 2 + 8, w, h);
      ctx.fillStyle = CONTAINER_COLORS[ci];
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(-w / 2 + (w / 6) * i, -h / 2);
        ctx.lineTo(-w / 2 + (w / 6) * i, h / 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }

  _drawCranes(ctx) {
    for (const c of CRANES) {
      ctx.strokeStyle = '#f2a541';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(c.x - 70, c.y + 60); ctx.lineTo(c.x - 55, c.y - c.h);
      ctx.moveTo(c.x + 70, c.y + 60); ctx.lineTo(c.x + 55, c.y - c.h);
      ctx.moveTo(c.x - 90, c.y - c.h); ctx.lineTo(c.x + 150, c.y - c.h);
      ctx.stroke();
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x + 120, c.y - c.h); ctx.lineTo(c.x + 120, c.y - c.h + 90);
      ctx.stroke();
      ctx.fillStyle = '#f2a541';
      ctx.fillRect(c.x + 108, c.y - c.h + 88, 24, 18);
    }
  }

  _drawLighthouse(ctx, time) {
    const { x, y } = LIGHTHOUSE;
    // Rotating beam.
    const ang = time * 0.55;
    const g = ctx.createLinearGradient(x, y, x + Math.cos(ang) * 700, y + Math.sin(ang) * 700);
    g.addColorStop(0, 'rgba(255,240,170,0.34)');
    g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 700, ang - 0.10, ang + 0.10);
    ctx.closePath();
    ctx.fill();
    // Tower: striped cone + lamp.
    ctx.fillStyle = '#f5f5f5';
    ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8543f';
    ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f5f5f5';
    ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LIGHTHOUSE', x, y + 52);
  }

  _drawCar(ctx, c, state) {
    const { len, wid } = CFG.car;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.ang);
    // Headlight cone (night racing reads instantly).
    const hg = ctx.createLinearGradient(len / 2, 0, len / 2 + 260, 0);
    hg.addColorStop(0, 'rgba(255,240,170,0.30)');
    hg.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(len / 2 - 4, -8);
    ctx.lineTo(len / 2 + 260, -52);
    ctx.lineTo(len / 2 + 260, 52);
    ctx.lineTo(len / 2 - 4, 8);
    ctx.closePath();
    ctx.fill();
    // Shadow + body.
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(ctx, -len / 2 + 4, -wid / 2 + 4, len, wid, 8);
    ctx.fill();
    ctx.fillStyle = c.color;
    rr(ctx, -len / 2, -wid / 2, len, wid, 8);
    ctx.fill();
    if (c.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      rr(ctx, -len / 2, -wid / 2, len, wid, 8);
      ctx.stroke();
    }
    // Nose stripe, windshield, rear wing.
    ctx.fillStyle = c.dark;
    ctx.fillRect(len / 2 - 12, -wid / 2 + 3, 9, wid - 6);
    ctx.fillStyle = 'rgba(10,20,40,0.85)';
    ctx.fillRect(2, -wid / 2 + 4, 12, wid - 8);
    ctx.fillStyle = c.dark;
    ctx.fillRect(-len / 2 - 2, -wid / 2 - 2, 6, wid + 4);
    // Wheels (stick out when drifting).
    ctx.fillStyle = '#0c0c0c';
    const wy = wid / 2 - 2;
    const drift = c.drifting ? 4 : 0;
    ctx.fillRect(-len / 2 + 6, -wy - 4, 12, 6);
    ctx.fillRect(-len / 2 + 6, wy - 2, 12, 6);
    ctx.fillRect(len / 2 - 16, -wy - 4 - drift, 12, 6);
    ctx.fillRect(len / 2 - 16, wy - 2 + drift, 12, 6);
    // Number.
    ctx.fillStyle = '#101018';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(c.num), -4, 0.5);
    // Boost flame.
    if (c.boosting) {
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(-len / 2 - 2, -9);
      ctx.lineTo(-len / 2 - 26 - Math.random() * 14, 0);
      ctx.lineTo(-len / 2 - 2, 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Name tag above AI cars.
    if (!c.isPlayer) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const w = ctx.measureText(c.name).width + 14;
      rr(ctx, c.x - w / 2, c.y - 52, w, 20, 9);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(c.name, c.x, c.y - 42);
    }
  }

  _panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,12,24,0.72)';
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, h, 12);
    ctx.stroke();
  }

  _drawHud(ctx, state) {
    const p = state.player;
    const W = this.cv.width, H = this.cv.height;
    ctx.textBaseline = 'alphabetic';
    // Lap — top left.
    this._panel(ctx, 18, 16, 250, 86);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAP', 34, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`${Math.min(p.lap, CFG.laps)}/${CFG.laps}`, 34, 82);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('HARBOUR LIGHTS', 148, 42);
    ctx.fillText('GRAND PRIX', 148, 62);
    // Race time + best lap — top centre.
    this._panel(ctx, W / 2 - 150, 16, 300, 86);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('TIME', W / 2, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(fmtTime(state.raceTime), W / 2, 74);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`BEST LAP ${p.bestLap ? fmtTime(p.bestLap) : '--:--.---'}`, W / 2, 94);
    // Position — top right.
    this._panel(ctx, W - 218, 16, 200, 86);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('POSITION', W - 34, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`${p.position}/${state.cars.length}`, W - 34, 82);
    // Speed + boost — bottom right.
    this._panel(ctx, W - 268, H - 118, 250, 100);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(p.drifting ? 'DRIFT! +BOOST' : 'SPACE = DRIFT BOOST', W - 250, H - 100);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(String(Math.round(Math.abs(p.speed) * CFG.kmh)), W - 96, H - 48);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('km/h', W - 34, H - 48);
    // Boost bar.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, W - 250, H - 40, 214, 12, 6);
    ctx.fill();
    ctx.fillStyle = p.boost > 25 ? '#ff9d2e' : '#5fbf5a';
    rr(ctx, W - 250, H - 40, 214 * (p.boost / 100), 12, 6);
    ctx.fill();
    // Off-track warning.
    if (p.offTrack && state.phase === 'race') {
      ctx.textAlign = 'center';
      ctx.fillStyle = Math.floor(state.time * 6) % 2 ? '#ff4d5e' : '#ffd23e';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText('OFF TRACK — SLOW!', W / 2, H - 150);
    }
    // Lap flash message.
    if (state.flash && state.time < state.flash.until) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillText(state.flash.text, W / 2, 150);
    }
    this._drawMinimap(ctx, state);
    // Controls hint.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('ARROWS / WASD drive · SPACE drift boost · R restart · M mute', 18, H - 18);
  }

  _drawMinimap(ctx, state) {
    const x0 = 18, y0 = this.cv.height - 178, w = 216, h = 148;
    this._panel(ctx, x0, y0, w, h);
    const sx = (w - 24) / CFG.world.w, sy = (h - 24) / CFG.world.h;
    const s = Math.min(sx, sy);
    const ox = x0 + 12 + ((w - 24) - CFG.world.w * s) / 2;
    const oy = y0 + 12 + ((h - 24) - CFG.world.h * s) / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    CENTRE.forEach(([x, y], i) => {
      const px = ox + x * s, py = oy + y * s;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const c of state.cars) {
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(ox + c.x * s, oy + c.y * s, c.isPlayer ? 6 : 4.5, 0, TAU);
      ctx.fill();
      if (c.isPlayer) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ox + c.x * s, oy + c.y * s, 8, 0, TAU); ctx.stroke();
      }
    }
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MINIMAP', x0 + 10, y0 + 16);
  }

  _drawCountdown(ctx, state) {
    const n = Math.ceil(state.countdown);
    ctx.textAlign = 'center';
    ctx.fillStyle = n <= 0 ? '#7dff6a' : '#ffd23e';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.fillText(n <= 0 ? 'GO!' : String(n), this.cv.width / 2, this.cv.height / 2 + 40);
  }

  _drawMenu(ctx, state) {
    const W = this.cv.width, H = this.cv.height;
    ctx.fillStyle = 'rgba(5,10,22,0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('NIGHT HARBOUR CIRCUIT · 3 LAPS · 4 RACERS', W / 2, 150);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('HARBOUR LIGHTS', W / 2, 250);
    ctx.fillStyle = '#3ec6ff';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('GRAND PRIX', W / 2, 340);
    ctx.fillStyle = '#d7e3f5';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('Race the docks under the lighthouse. Beat Marina, Crane and Pier.', W / 2, 400);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('ARROWS / WASD — drive      SPACE — drift boost', W / 2, 470);
    ctx.fillText('R — restart      M — mute', W / 2, 504);
    // Start button (mouse) + key hint.
    const bw = 420, bh = 72, bx = W / 2 - bw / 2, by = 560;
    const hov = state.input.mouse.x >= bx && state.input.mouse.x <= bx + bw &&
      state.input.mouse.y >= by && state.input.mouse.y <= by + bh;
    ctx.fillStyle = hov ? '#ffe066' : '#ffd23e';
    rr(ctx, bx, by, bw, bh, 14);
    ctx.fill();
    ctx.fillStyle = '#101018';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('START RACE  ▶', W / 2, by + 46);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('or press ENTER', W / 2, by + 108);
    state.menuButton = { x: bx, y: by, w: bw, h: bh };
  }

  _drawResults(ctx, state) {
    const W = this.cv.width, H = this.cv.height;
    ctx.fillStyle = 'rgba(5,10,22,0.72)';
    ctx.fillRect(0, 0, W, H);
    const p = state.player;
    ctx.textAlign = 'center';
    ctx.fillStyle = p.position === 1 ? '#ffd23e' : '#fff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(p.position === 1 ? 'YOU WIN!' : `FINISHED P${p.position}`, W / 2, 150);
    ctx.fillStyle = '#d7e3f5';
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(`Total ${fmtTime(state.raceTime)}   ·   Best lap ${p.bestLap ? fmtTime(p.bestLap) : '--'}`, W / 2, 200);
    // Standings table.
    const rows = [...state.cars].sort((a, b) => b.progress - a.progress);
    const tw = 560, tx = W / 2 - tw / 2, ty = 250;
    this._panel(ctx, tx, ty, tw, 64 + rows.length * 52);
    ctx.font = 'bold 26px system-ui, sans-serif';
    rows.forEach((c, i) => {
      const y = ty + 52 + i * 52;
      ctx.textAlign = 'left';
      ctx.fillStyle = i === 0 ? '#ffd23e' : '#fff';
      ctx.fillText(`${i + 1}`, tx + 28, y);
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(tx + 84, y - 9, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(c.name, tx + 110, y);
      ctx.textAlign = 'right';
      ctx.fillText(c.isPlayer ? fmtTime(state.raceTime) : (c.finishTime ? fmtTime(c.finishTime) : `+${((rows[0].progress - c.progress) / 500).toFixed(1)}s`), tx + tw - 28, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press R or click to race again', W / 2, ty + 110 + rows.length * 52);
    state.resultsButton = { x: tx, y: ty, w: tw, h: 64 + rows.length * 52 };
  }
}

export function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t - Math.floor(t)) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
