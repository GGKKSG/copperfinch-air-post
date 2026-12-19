// HUD and screens: altitude / speed / heading numerals, compass tape,
// mission card, fuel and hull bars, minimap, lit cockpit gauges, and the
// menu, pause and debrief overlays. Everything a screenshot must prove.

import { CONTROLS, GAME_SUBTITLE, GAME_TITLE, MISSIONS, PALETTE } from './config.js';
import { cockpitPanelRect } from './render.js';
import { clamp } from './physics.js';

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawHud(ctx, state, w, h) {
  if (state.phase === 'menu') return;
  drawTopBar(ctx, state, w, h);
  drawCompassTape(ctx, state, w, h);
  drawMissionCard(ctx, state, w, h);
  drawMinimap(ctx, state, w, h);
  drawWarnings(ctx, state, w, h);
  if (state.camera === 'cockpit') drawCockpitGauges(ctx, state, w, h);
  else drawThrottleLever(ctx, state, w, h);
  drawToast(ctx, state, w, h);
}

function panel(ctx, x, y, pw, ph, radius = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, pw, ph, radius);
  ctx.fillStyle = 'rgba(13,27,40,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(224,138,76,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawTopBar(ctx, state, w, h) {
  const plane = state.plane;
  const bw = Math.min(w * 0.5, 680);
  const x = (w - bw) / 2;
  panel(ctx, x, 14, bw, 82, 16);
  const vs = plane.vspeed;
  const cells = [
    ['ALTITUDE', `${Math.round(plane.alt * 3.28).toLocaleString('en-US')} ft`, `${vs >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(vs))} fpm`],
    ['AIRSPEED', `${Math.round(plane.speed)} kt`, plane.stalled ? 'STALL' : ''],
    ['HEADING', `${String(Math.round(plane.heading) % 360).padStart(3, '0')}°`, ''],
    ['SCORE', state.score.toLocaleString('en-US'), ''],
    ['TIME', formatClock(state.elapsed), `par ${formatClock(state.mission.parSeconds)}`],
  ];
  cells.forEach(([label, value, sub], i) => {
    const cx = x + (bw / cells.length) * (i + 0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '700 11.5px Georgia, serif';
    ctx.fillText(label, cx, 36);
    ctx.fillStyle = '#fff7e0';
    ctx.font = '800 27px Georgia, serif';
    ctx.fillText(value, cx, 66);
    if (sub) {
      ctx.fillStyle = sub === 'STALL' ? '#ff7a5c' : 'rgba(207,230,239,0.9)';
      ctx.font = '700 11.5px Georgia, serif';
      ctx.fillText(sub, cx, 84);
    }
    if (i > 0) {
      ctx.strokeStyle = 'rgba(247,232,195,0.25)';
      ctx.beginPath();
      ctx.moveTo(x + (bw / cells.length) * i, 24);
      ctx.lineTo(x + (bw / cells.length) * i, 86);
      ctx.stroke();
    }
  });
}

function drawCompassTape(ctx, state, w, h) {
  const tw = Math.min(w * 0.44, 560);
  const x = (w - tw) / 2;
  const y = 104;
  panel(ctx, x, y, tw, 34, 10);
  const heading = state.plane.heading;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 3, tw - 8, 28, 8);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(heading / 15) * 15 + d) % 360 + 360) % 360;
    const offset = ((deg - heading + 540) % 360) - 180;
    const px = x + tw / 2 + (offset / 60) * (tw / 2);
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    ctx.fillStyle = names[deg] ? PALETTE.amber : 'rgba(247,232,195,0.75)';
    ctx.font = names[deg] ? '800 16px Georgia, serif' : '700 12px Georgia, serif';
    ctx.fillText(names[deg] || String(deg / 10), px, y + 23);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 34);
  ctx.lineTo(w / 2 + 7, y + 34);
  ctx.lineTo(w / 2, y + 24);
  ctx.closePath();
  ctx.fill();
  // Objective bearing diamond on the tape.
  const target = state.objective;
  if (target) {
    const bearing = (Math.atan2(target.x - state.plane.x, target.y - state.plane.y) * 180) / Math.PI;
    const offset = ((bearing - heading + 540) % 360) - 180;
    if (Math.abs(offset) < 58) {
      const px = x + tw / 2 + (offset / 60) * (tw / 2);
      ctx.fillStyle = PALETTE.tealBright;
      ctx.save();
      ctx.translate(px, y + 8);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }
  }
}

function drawMissionCard(ctx, state, w, h) {
  const x = 16;
  const y = 16;
  const pw = Math.min(300, w * 0.27);
  panel(ctx, x, y, pw, 158, 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 15px Georgia, serif';
  ctx.fillText(state.mission.short.toUpperCase(), x + 16, y + 28);
  ctx.fillStyle = '#fff7e0';
  ctx.font = '600 15px Georgia, serif';
  const ringsDone = state.rings.filter((r) => r.taken).length;
  ctx.fillText(`✉ Mail rings  ${ringsDone} / ${state.rings.length}`, x + 16, y + 56);
  if (state.zones.length) {
    const done = state.zones.filter((z) => z.done).length;
    ctx.fillText(`▣ Cargo drops  ${done} / ${state.zones.length}`, x + 16, y + 80);
  } else {
    ctx.fillText(`🛬 Then land on runway 09`, x + 16, y + 80);
  }
  bar(ctx, x + 16, y + 94, pw - 32, 'FUEL', state.plane.fuel, state.plane.fuel < 22 ? '#ff7a5c' : PALETTE.amber);
  bar(ctx, x + 16, y + 122, pw - 32, 'HULL', state.plane.hull, state.plane.hull < 40 ? '#ff7a5c' : PALETTE.tealBright);
  ctx.fillStyle = 'rgba(247,232,195,0.85)';
  ctx.font = '600 12px Georgia, serif';
  ctx.fillText(`Wind ${Math.round(state.plane.windKt || state.mission.wind)} kt · C camera · P pause`, x + 16, y + 150);
}

function bar(ctx, x, y, bw, label, value, colour) {
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 44, y - 6, bw - 44, 12, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x + 44, y - 6, Math.max(0, (bw - 44) * clamp(value, 0, 100) / 100), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.font = '700 11px Georgia, serif';
  ctx.fillText(`${Math.round(value)}%`, x + bw - 34, y + 4);
}

function drawMinimap(ctx, state, w, h) {
  const size = Math.min(190, w * 0.17);
  const x = w - size - 16;
  const y = 16;
  panel(ctx, x, y, size, size + 26, 16);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('ARCHIPELAGO CHART', x + size / 2, y + 20);
  const map = (wx, wy) => [
    x + size / 2 + (wx / 5600) * (size / 2 - 8),
    y + 26 + size / 2 - (wy / 5600) * (size / 2 - 8),
  ];
  ctx.fillStyle = '#1d5f73';
  ctx.beginPath();
  ctx.roundRect(x + 7, y + 26, size - 14, size - 14, 10);
  ctx.fill();
  for (const isle of state.world.islands) {
    const [ix, iy] = map(isle.x, isle.y);
    ctx.fillStyle = isle.kind === 'mesa' ? '#c97e4a' : '#6d9c52';
    ctx.beginPath();
    ctx.ellipse(ix, iy, (isle.rx / 5600) * (size / 2 - 8), (isle.ry / 5600) * (size / 2 - 8), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Runway tick, rings, drop zones, then the plane arrow.
  const [rx, ry] = map(state.world.runway.x, state.world.runway.y);
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rx - 9, ry);
  ctx.lineTo(rx + 9, ry);
  ctx.stroke();
  for (const ring of state.rings) {
    const [px, py] = map(ring.x, ring.y);
    ctx.strokeStyle = ring.taken ? '#39c2b2' : PALETTE.amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const zone of state.zones) {
    const [px, py] = map(zone.x, zone.y);
    ctx.fillStyle = zone.done ? '#39c2b2' : PALETTE.amber;
    ctx.fillRect(px - 3.5, py - 3.5, 7, 7);
  }
  const [px, py] = map(state.plane.x, state.plane.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate((state.plane.heading * Math.PI) / 180);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWarnings(ctx, state, w, h) {
  const warnings = [];
  if (state.plane.stalled) warnings.push(['⚠ STALL — nose down, throttle up', '#ff5c3a']);
  if (state.plane.fuel < 18 && state.plane.fuel > 0) warnings.push(['⚠ LOW FUEL', PALETTE.amber]);
  if (state.plane.fuel <= 0) warnings.push(['⚠ ENGINE OUT — glide her home', '#ff5c3a']);
  if (state.plane.hull < 40 && state.plane.hull > 0) warnings.push(['⚠ HULL DAMAGED', '#ff7a5c']);
  warnings.forEach(([text, colour], i) => {
    const y = h * 0.2 + i * 44;
    const tw = ctx.measureText(text).width;
    panel(ctx, w / 2 - 190, y - 28, 380, 40, 12);
    ctx.fillStyle = colour;
    ctx.font = '800 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, y);
    void tw;
  });
}

function drawThrottleLever(ctx, state, w, h) {
  const x = w - 64;
  const y = h * 0.42;
  const ph = h * 0.34;
  panel(ctx, x - 22, y - 34, 58, ph + 74, 14);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', x + 7, y - 14);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(x, y, 14, ph, 7);
  ctx.fill();
  const fillH = ph * state.plane.throttle;
  ctx.fillStyle = PALETTE.copper;
  ctx.beginPath();
  ctx.roundRect(x, y + ph - fillH, 14, fillH, 7);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(x + 7, y + ph - fillH, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 11px Georgia, serif';
  ctx.fillText(`${Math.round(state.plane.throttle * 100)}`, x + 7, y + ph - fillH + 4);
  ctx.fillStyle = 'rgba(247,232,195,0.85)';
  ctx.font = '600 11px Georgia, serif';
  ctx.fillText('W / S', x + 7, y + ph + 28);
}

function gauge(ctx, cx, cy, r, label, valueText, fraction, danger) {
  ctx.fillStyle = '#0a141f';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = danger ? '#ff5c3a' : PALETTE.copper;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,217,122,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i > 8 ? '#ff7a5c' : '#f7e8c3';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    ctx.lineTo(cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffc857';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * r * 0.76, cy + Math.sin(a) * r * 0.76);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 ${Math.max(9, r * 0.17)}px Georgia, serif`;
  ctx.fillText(label, cx, cy + r * 0.52);
  ctx.fillStyle = '#fff7e0';
  ctx.font = `800 ${Math.max(11, r * 0.24)}px Georgia, serif`;
  ctx.fillText(valueText, cx, cy + r * 0.78);
  // Backlight glow so the panel reads as lit, not drawn.
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.25);
  glow.addColorStop(0, 'rgba(255,200,87,0.13)');
  glow.addColorStop(1, 'rgba(255,200,87,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawCockpitGauges(ctx, state, w, h) {
  const panelRect = cockpitPanelRect(w, h);
  const plane = state.plane;
  const r = Math.min(panelRect.w / 13.5, panelRect.h * 0.36);
  const cy = panelRect.y + panelRect.h * 0.42;
  const startX = w / 2 - r * 5.4;
  const step = r * 2.16;
  gauge(ctx, startX, cy, r, 'AIRSPEED kt', String(Math.round(plane.speed)), plane.speed / 180, plane.stalled);
  gauge(ctx, startX + step, cy, r, 'ALTITUDE ft', Math.round(plane.alt * 3.28).toLocaleString('en-US'), (plane.alt % 1000) / 1000, false);
  // Artificial horizon in the middle.
  const hx = startX + step * 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(hx, cy + plane.pitch * r * 0.02);
  ctx.rotate((-plane.bank * Math.PI) / 180);
  ctx.fillStyle = '#4a90b8';
  ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a5a35';
  ctx.fillRect(-r * 1.4, 0, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.copper;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(hx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffc857';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx - r * 0.55, cy);
  ctx.lineTo(hx - r * 0.16, cy);
  ctx.lineTo(hx, cy + r * 0.14);
  ctx.lineTo(hx + r * 0.16, cy);
  ctx.lineTo(hx + r * 0.55, cy);
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 ${Math.max(9, r * 0.17)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', hx, cy + r * 0.78);
  gauge(ctx, startX + step * 3, cy, r, 'HEADING °', String(Math.round(plane.heading) % 360).padStart(3, '0'), plane.heading / 360, false);
  gauge(ctx, startX + step * 4, cy, r, 'VERT SPEED', `${plane.vspeed >= 0 ? '+' : ''}${Math.round(plane.vspeed)}`, 0.5 + plane.vspeed / 4000, plane.vspeed < -1100);
  gauge(ctx, startX + step * 5, cy, r, 'FUEL %', String(Math.round(plane.fuel)), plane.fuel / 100, plane.fuel < 18);
  // Annunciator lamps under the gauges.
  const lamps = [
    ['STALL', plane.stalled, '#ff5c3a'],
    ['LOW FUEL', plane.fuel < 18, '#ffc857'],
    ['GEAR FLOATS', true, '#3aff7a'],
    ['MAIL ABOARD', state.rings.some((ring) => !ring.taken), '#39c2b2'],
  ];
  lamps.forEach(([label, on, colour], i) => {
    const lx = w / 2 - 270 + i * 180;
    const ly = panelRect.y + panelRect.h * 0.86;
    ctx.fillStyle = on ? colour : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(lx - 78, ly - 15, 156, 30, 8);
    ctx.fill();
    ctx.fillStyle = on ? '#10202e' : 'rgba(247,232,195,0.5)';
    ctx.font = '800 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, lx, ly + 5);
  });
}

function drawToast(ctx, state, w, h) {
  if (!state.message || state.time > state.message.until) return;
  const alpha = clamp((state.message.until - state.time) / 0.5, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '800 24px Georgia, serif';
  const tw = ctx.measureText(state.message.text).width + 56;
  const ty = state.camera === 'cockpit' ? h * 0.565 : h * 0.78;
  panel(ctx, w / 2 - tw / 2, ty, tw, 52, 16);
  ctx.fillStyle = '#fff7e0';
  ctx.textAlign = 'center';
  ctx.fillText(state.message.text, w / 2, ty + 35);
  ctx.restore();
}

// ---- Screens ---------------------------------------------------------------

export function menuButtons(w, h) {
  return MISSIONS.map((mission, i) => ({
    missionIndex: i,
    x: w * 0.5 - 330,
    y: h * 0.47 + i * 92,
    w: 660,
    h: 78,
  }));
}

export function drawMenu(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(9,20,32,0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16,32,46,0.55)';
  ctx.font = '800 76px Georgia, serif';
  ctx.fillText(GAME_TITLE, w / 2 + 3, h * 0.17 + 3);
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(GAME_TITLE, w / 2, h * 0.17);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'italic 700 24px Georgia, serif';
  ctx.fillText(GAME_SUBTITLE, w / 2, h * 0.17 + 42);
  ctx.fillStyle = 'rgba(255,247,224,0.92)';
  ctx.font = '600 17px Georgia, serif';
  ctx.fillText('Fly the copper seaplane CF-09: thread the mail rings, drop the cargo, land her home.', w / 2, h * 0.17 + 76);

  for (const btn of menuButtons(w, h)) {
    const mission = MISSIONS[btn.missionIndex];
    const locked = btn.missionIndex >= state.unlocked;
    const selected = btn.missionIndex === state.selectedMission;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 16);
    ctx.fillStyle = locked ? 'rgba(30,42,54,0.82)' : selected ? 'rgba(31,122,114,0.92)' : 'rgba(13,27,40,0.85)';
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.amber : 'rgba(224,138,76,0.7)';
    ctx.lineWidth = selected ? 3 : 1.6;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = locked ? 'rgba(247,232,195,0.45)' : '#fff7e0';
    ctx.font = '800 23px Georgia, serif';
    ctx.fillText(`${locked ? '🔒 ' : '✈ '}${mission.name}`, btn.x + 24, btn.y + 33);
    ctx.font = '600 15px Georgia, serif';
    ctx.fillStyle = locked ? 'rgba(247,232,195,0.4)' : 'rgba(255,247,224,0.88)';
    ctx.fillText(locked ? 'Finish the sortie above to unlock this route.' : mission.brief, btn.x + 24, btn.y + 59);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '800 15px Georgia, serif';
    ctx.fillText(`par ${formatClock(mission.parSeconds)}`, btn.x + btn.w - 22, btn.y + 33);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7e0';
  ctx.font = '800 20px Georgia, serif';
  ctx.fillText('Click a route — or press 1 / 2 / 3 — then ENTER to take off', w / 2, h * 0.47 + 3 * 92 + 34);
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillStyle = 'rgba(255,247,224,0.88)';
  const line = CONTROLS.slice(0, 5).map(([k, v]) => `${k}: ${v}`).join('   ·   ');
  ctx.fillText(line, w / 2, h - 30);
}

export function drawPause(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(9,20,32,0.62)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 330, h * 0.2, 660, h * 0.58, 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = '800 44px Georgia, serif';
  ctx.fillText('PAUSED ON THE WING', w / 2, h * 0.2 + 66);
  ctx.font = '600 17px Georgia, serif';
  ctx.fillStyle = 'rgba(255,247,224,0.9)';
  CONTROLS.forEach(([key, what], i) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '800 16px Georgia, serif';
    ctx.fillText(key, w / 2 - 24, h * 0.2 + 116 + i * 32);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff7e0';
    ctx.font = '600 16px Georgia, serif';
    ctx.fillText(what, w / 2 + 8, h * 0.2 + 116 + i * 32);
  });
  ctx.textAlign = 'center';
  ctx.font = '800 18px Georgia, serif';
  ctx.fillText('P resume · R restart sortie · ENTER menu', w / 2, h * 0.2 + 116 + CONTROLS.length * 32 + 16);
}

export function drawDebrief(ctx, state, w, h) {
  const result = state.result;
  if (!result) return;
  ctx.fillStyle = 'rgba(9,20,32,0.45)';
  ctx.fillRect(0, 0, w, h);
  const pw = 680;
  const ph = 430;
  const x = w / 2 - pw / 2;
  const y = h / 2 - ph / 2;
  panel(ctx, x, y, pw, ph, 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = result.success ? PALETTE.tealBright : '#ff7a5c';
  ctx.font = '800 42px Georgia, serif';
  ctx.fillText(result.title, w / 2 - 30, y + 72);
  ctx.fillStyle = 'rgba(255,247,224,0.92)';
  ctx.font = 'italic 600 19px Georgia, serif';
  ctx.fillText(result.subtitle, w / 2, y + 106);
  // Grade stamp.
  ctx.save();
  ctx.translate(x + pw - 82, y + 92);
  ctx.rotate(-0.16);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 56px Georgia, serif';
  ctx.fillText(result.grade, 0, 20);
  ctx.restore();
  ctx.font = '600 19px Georgia, serif';
  result.lines.forEach((line, i) => {
    ctx.fillStyle = i === result.lines.length - 1 ? '#fff7e0' : 'rgba(255,247,224,0.88)';
    ctx.font = i === result.lines.length - 1 ? '800 24px Georgia, serif' : '600 19px Georgia, serif';
    ctx.fillText(line, w / 2, y + 162 + i * 38);
  });
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 18px Georgia, serif';
  ctx.fillText(result.success ? 'ENTER next route · R fly it again' : 'R try again · ENTER back to the chart', w / 2, y + ph - 34);
}
