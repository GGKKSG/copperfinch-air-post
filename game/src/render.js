// Rendering: a projected 3D archipelago on a 2D canvas — sea, islands,
// mesas, towns, lighthouse, runway and mail rings — with a detailed
// chase-view seaplane and a framed cockpit view. No images, all drawn.

import { PALETTE, TUNING } from './config.js';
import { headingVector, clamp } from './physics.js';

const SKIES = {
  dawn: { top: '#274b73', mid: '#7fb2c9', low: '#ffd9a0', sea: '#1d6f7a', seaFar: '#8fc3c9', sun: '#fff0c2', fog: 'rgba(255,217,160,0.20)' },
  noon: { top: '#2f6fb4', mid: '#79b7dd', low: '#dff3f2', sea: '#17708a', seaFar: '#7fc4cf', sun: '#fffbe8', fog: 'rgba(223,243,242,0.16)' },
  dusk: { top: '#2c2a55', mid: '#7a4a72', low: '#ff9e64', sea: '#274b63', seaFar: '#7a6a8a', sun: '#ffb27a', fog: 'rgba(255,158,100,0.18)' },
};

export function makeProjector(state, w, h) {
  const plane = state.plane;
  const fwd = headingVector(plane.heading);
  const right = { x: fwd.y, y: -fwd.x };
  const chase = state.camera === 'chase';
  const cam = {
    x: plane.x - fwd.x * (chase ? 95 : -8),
    y: plane.y - fwd.y * (chase ? 95 : -8),
    alt: plane.alt + (chase ? 30 : 7),
  };
  const focal = h * 1.08;
  const cx = w / 2;
  const cy = h * (chase ? 0.44 : 0.47) + plane.pitch * h * 0.006;
  const rollRad = (-plane.bank * 0.52 * Math.PI) / 180;
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const shakeX = plane.shake ? Math.sin(state.time * 47) * plane.shake * 5 : 0;
  const shakeY = plane.shake ? Math.cos(state.time * 53) * plane.shake * 4 : 0;

  return function project(x, y, alt) {
    const dx = x - cam.x;
    const dy = y - cam.y;
    const forward = dx * fwd.x + dy * fwd.y;
    if (forward < 24) return null;
    const side = dx * right.x + dy * right.y;
    let sx = cx + (side / forward) * focal;
    let sy = cy - ((alt - cam.alt) / forward) * focal;
    const rx = sx - cx;
    const ry = sy - cy;
    sx = cx + rx * cosR - ry * sinR + shakeX;
    sy = cy + rx * sinR + ry * cosR + shakeY;
    return { x: sx, y: sy, scale: focal / forward, forward };
  };
}

export function drawScene(ctx, state, w, h) {
  const sky = SKIES[state.mission.timeOfDay];
  const project = makeProjector(state, w, h);
  drawSky(ctx, state, sky, w, h);
  drawSea(ctx, state, sky, w, h);
  drawIslands(ctx, state, project, sky);
  drawFieldsAndTowns(ctx, state, project);
  drawLighthouseAndBridge(ctx, state, project);
  drawDropZones(ctx, state, project);
  drawRunway(ctx, state, project);
  drawRings(ctx, state, project);
  drawClouds(ctx, state, project, w, h);
  if (state.mission.timeOfDay === 'dusk') drawRain(ctx, state, w, h);
  if (state.camera === 'chase') drawAircraft(ctx, state, w, h);
  else drawCockpitFrame(ctx, state, w, h);
  drawVignette(ctx, w, h);
}

function drawSky(ctx, state, sky, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  g.addColorStop(0, sky.top);
  g.addColorStop(0.55, sky.mid);
  g.addColorStop(1, sky.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sun low over the water, drifting with heading so turns feel real.
  const sunX = w * (0.72 - ((state.plane.heading - 90) / 360) * 0.5);
  const sunY = h * (state.mission.timeOfDay === 'noon' ? 0.16 : 0.34);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.42);
  glow.addColorStop(0, sky.sun);
  glow.addColorStop(0.12, 'rgba(255,240,194,0.55)');
  glow.addColorStop(1, 'rgba(255,240,194,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h * 0.75);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.035, 0, Math.PI * 2);
  ctx.fill();
  // Distant birds.
  ctx.strokeStyle = 'rgba(16,32,46,0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 173 + state.time * 14) % (w + 80)) - 40;
    const by = h * 0.18 + Math.sin(i * 2.1 + state.time) * 8 + i * 9;
    const flap = Math.sin(state.time * 6 + i) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx, by - 4, bx + 9, by + flap);
    ctx.stroke();
  }
}

function drawSea(ctx, state, sky, w, h) {
  const horizon = h * 0.47 + state.plane.pitch * h * 0.006;
  const g = ctx.createLinearGradient(0, horizon, 0, h);
  g.addColorStop(0, sky.seaFar);
  g.addColorStop(0.25, sky.sea);
  g.addColorStop(1, '#0d3d4d');
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, w, h - horizon);
  // Sun glitter path and moving wave flecks.
  ctx.fillStyle = 'rgba(255,240,194,0.20)';
  for (let i = 0; i < 46; i++) {
    const yy = horizon + 8 + ((i * 37 + state.time * 26) % Math.max(30, h - horizon - 16));
    const spread = (yy - horizon) * 0.55;
    const xx = w * 0.7 + Math.sin(i * 12.9898) * spread;
    ctx.fillRect(xx, yy, 14 + (i % 5) * 7, 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  for (let i = 0; i < 60; i++) {
    const xx = (i * 211 + state.time * 18) % w;
    const yy = horizon + 14 + ((i * 53) % Math.max(30, h - horizon - 24));
    ctx.fillRect(xx, yy, 9 + (i % 4) * 5, 1.6);
  }
}

const ISLAND_TONES = {
  green: ['#e8d29a', '#7fae56', '#4e7d3a', '#38602e'],
  pine: ['#e2cf9c', '#5d8a52', '#35603c', '#26492f'],
  mesa: ['#e6c491', '#c97e4a', '#a85f35', '#7e4527'],
  town: ['#ead9a8', '#8fae5e', '#5d8148', '#47663a'],
  flat: ['#e8d8a4', '#a9b96a', '#7d9450', '#61763f'],
  rock: ['#d9c49c', '#8a7a68', '#65584c', '#4a4038'],
  fields: ['#ecd9a2', '#b5bd6b', '#8a9c4e', '#6d7f3e'],
};

function drawIslands(ctx, state, project, sky) {
  const sorted = [...state.world.islands]
    .map((isle) => ({ isle, p: project(isle.x, isle.y, 0) }))
    .filter((e) => e.p && e.p.forward < 9000)
    .sort((a, b) => b.p.forward - a.p.forward);
  for (const { isle, p } of sorted) {
    const tones = ISLAND_TONES[isle.kind];
    for (let layer = 0; layer < 4; layer++) {
      const shrink = 1 - layer * 0.2;
      const lift = isle.h * (layer / 3) * p.scale;
      ctx.fillStyle = tones[layer];
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - lift, Math.max(2, isle.rx * shrink * p.scale),
        Math.max(1.5, isle.ry * shrink * p.scale * 0.34), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crown highlight and a name the pilot can navigate by.
    if (p.scale > 0.1 && p.forward < 4200) {
      ctx.fillStyle = 'rgba(255,243,214,0.92)';
      ctx.font = `700 ${Math.max(11, Math.min(17, 260 * p.scale))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText(isle.name.toUpperCase(), p.x, p.y - isle.h * p.scale - 10);
    }
    if (p.forward > 3200) {
      ctx.fillStyle = sky.fog;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - isle.h * p.scale * 0.5, isle.rx * p.scale, isle.ry * p.scale * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFieldsAndTowns(ctx, state, project) {
  const dusk = state.mission.timeOfDay !== 'noon';
  for (const f of state.world.fields) {
    const p = project(f.x, f.y, 26);
    if (!p || p.forward > 5200) continue;
    ctx.fillStyle = f.tone > 0.5 ? 'rgba(196,178,84,0.75)' : 'rgba(112,148,72,0.75)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, f.w * p.scale * 0.5, f.d * p.scale * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const houses = state.world.towns
    .map((t) => ({ t, p: project(t.x, t.y, 40) }))
    .filter((e) => e.p && e.p.forward < 4600 && e.p.scale > 0.03)
    .sort((a, b) => b.p.forward - a.p.forward);
  for (const { t, p } of houses) {
    const bw = Math.max(2, t.w * p.scale);
    const bh = Math.max(2, t.h * p.scale);
    ctx.fillStyle = t.roof > 0.5 ? '#f2e3c2' : '#e4cfa8';
    ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
    ctx.fillStyle = t.roof > 0.66 ? '#b3543a' : t.roof > 0.33 ? '#8a5a3b' : '#1f7a72';
    ctx.beginPath();
    ctx.moveTo(p.x - bw * 0.62, p.y - bh);
    ctx.lineTo(p.x, p.y - bh - bw * 0.42);
    ctx.lineTo(p.x + bw * 0.62, p.y - bh);
    ctx.closePath();
    ctx.fill();
    if (dusk && t.lit && bw > 5) {
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(p.x - bw * 0.22, p.y - bh * 0.62, Math.max(1.6, bw * 0.16), Math.max(1.6, bh * 0.18));
      ctx.fillRect(p.x + bw * 0.1, p.y - bh * 0.38, Math.max(1.6, bw * 0.16), Math.max(1.6, bh * 0.18));
    }
  }
  for (const tree of state.world.trees) {
    const p = project(tree.x, tree.y, 60);
    if (!p || p.forward > 3800 || p.scale < 0.035) continue;
    const s = Math.max(2, tree.s * p.scale);
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(p.x - s * 0.06, p.y - s * 0.3, s * 0.12, s * 0.3);
    ctx.fillStyle = '#2c5a36';
    ctx.beginPath();
    ctx.moveTo(p.x - s * 0.42, p.y - s * 0.25);
    ctx.lineTo(p.x, p.y - s * 1.25);
    ctx.lineTo(p.x + s * 0.42, p.y - s * 0.25);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLighthouseAndBridge(ctx, state, project) {
  const lh = state.world.lighthouse;
  const p = project(lh.x, lh.y, 30);
  if (p && p.forward < 6500) {
    const towerH = lh.h * p.scale;
    const tw = Math.max(3, 34 * p.scale);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f7e8c3' : '#c94f38';
      const y0 = p.y - (towerH * i) / 5;
      ctx.fillRect(p.x - tw / 2 + i * tw * 0.03, y0 - towerH / 5, tw - i * tw * 0.06, towerH / 5);
    }
    ctx.fillStyle = '#10202e';
    ctx.fillRect(p.x - tw * 0.42, p.y - towerH - tw * 0.5, tw * 0.84, tw * 0.5);
    const beam = 0.35 + 0.3 * Math.sin(state.time * 1.4);
    const grad = ctx.createLinearGradient(p.x, p.y - towerH, p.x + 420 * p.scale * 3, p.y - towerH + 40);
    grad.addColorStop(0, `rgba(255,233,150,${beam})`);
    grad.addColorStop(1, 'rgba(255,233,150,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - towerH - tw * 0.25);
    ctx.lineTo(p.x + 1250 * p.scale, p.y - towerH - 90 * p.scale);
    ctx.lineTo(p.x + 1250 * p.scale, p.y - towerH + 150 * p.scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe996';
    ctx.beginPath();
    ctx.arc(p.x, p.y - towerH - tw * 0.25, Math.max(2, tw * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  const b = state.world.bridge;
  const p1 = project(b.x1, b.y1, 70);
  const p2 = project(b.x2, b.y2, 70);
  if (p1 && p2) {
    ctx.strokeStyle = '#7a4a30';
    ctx.lineWidth = Math.max(2, 16 * p1.scale);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.quadraticCurveTo((p1.x + p2.x) / 2, Math.min(p1.y, p2.y) - 60 * p1.scale, p2.x, p2.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(247,232,195,0.8)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const x = p1.x + (p2.x - p1.x) * t;
      const y = p1.y + (p2.y - p1.y) * t - Math.sin(t * Math.PI) * 42 * p1.scale;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 46 * p1.scale);
      ctx.stroke();
    }
  }
}

function drawDropZones(ctx, state, project) {
  for (const zone of state.zones) {
    const p = project(zone.x, zone.y, 60);
    if (!p || p.forward > 7000) continue;
    const r = zone.r * p.scale;
    ctx.strokeStyle = zone.done ? '#39c2b2' : PALETTE.amber;
    ctx.lineWidth = Math.max(2, 7 * p.scale);
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!zone.done) {
      const grad = ctx.createLinearGradient(0, p.y - 340 * p.scale, 0, p.y);
      grad.addColorStop(0, 'rgba(255,200,87,0)');
      grad.addColorStop(1, 'rgba(255,200,87,0.4)');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - r * 0.5, p.y - 340 * p.scale, r, 340 * p.scale);
    }
    if (p.scale > 0.05) {
      ctx.fillStyle = '#fff3d6';
      ctx.font = '700 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText((zone.done ? '✓ ' : '▣ ') + zone.name.toUpperCase(), p.x, p.y - r * 0.4 - 8);
    }
  }
  // Falling cargo crates.
  for (const crate of state.crates || []) {
    const p = project(crate.x, crate.y, crate.alt);
    if (!p) continue;
    const s = Math.max(3, 26 * p.scale);
    ctx.fillStyle = '#a86a35';
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 0.9, s * 0.75, Math.PI, 0);
    ctx.stroke();
  }
}

function drawRunway(ctx, state, project) {
  const r = state.world.runway;
  const rad = (r.headingDeg * Math.PI) / 180;
  const along = { x: Math.sin(rad), y: Math.cos(rad) };
  const across = { x: Math.cos(rad), y: -Math.sin(rad) };
  const corner = (a, c) => project(
    r.x + along.x * a + across.x * c,
    r.y + along.y * a + across.y * c,
    58,
  );
  const hl = r.lengthM / 2;
  const hw = r.widthM / 2;
  const pts = [corner(-hl, -hw), corner(hl, -hw), corner(hl, hw), corner(-hl, hw)];
  if (pts.some((p) => !p)) return;
  ctx.fillStyle = '#33404c';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f7e8c3';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Centreline dashes and threshold piano keys.
  ctx.fillStyle = '#fff3d6';
  for (let a = -hl + 60; a < hl - 40; a += 110) {
    const p1 = corner(a, 0);
    const p2 = corner(a + 52, 0);
    if (!p1 || !p2) continue;
    ctx.lineWidth = Math.max(1.5, 5 * p1.scale);
    ctx.strokeStyle = '#fff3d6';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    const p1 = corner(-hl + 18, i * 8);
    const p2 = corner(-hl + 78, i * 8);
    if (!p1 || !p2) continue;
    ctx.lineWidth = Math.max(1.5, 4.4 * p1.scale);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  // Edge and approach lights, lit in every light.
  for (let a = -hl; a <= hl; a += 82) {
    for (const side of [-1, 1]) {
      const p = corner(a, side * (hw + 7));
      if (!p) continue;
      const blink = 0.65 + 0.35 * Math.sin(state.time * 3 + a * 0.02);
      ctx.fillStyle = `rgba(255,217,122,${blink})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.6, 5.5 * p.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const label = corner(-hl - 130, 0);
  if (label && label.scale > 0.04) {
    ctx.fillStyle = '#fff3d6';
    ctx.font = '800 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('RUNWAY 09 · COPPERFINCH FIELD', label.x, label.y - 12);
  }
}

function drawRings(ctx, state, project) {
  const next = state.rings.find((ring) => !ring.taken);
  const sorted = [...state.rings]
    .map((ring) => ({ ring, p: project(ring.x, ring.y, ring.alt) }))
    .filter((e) => e.p && e.p.forward < 9000)
    .sort((a, b) => b.p.forward - a.p.forward);
  for (const { ring, p } of sorted) {
    const isNext = ring === next;
    const pulse = isNext ? 1 + Math.sin(state.time * 3.2) * 0.045 : 1;
    const r = TUNING.ringRadiusM * p.scale * pulse;
    if (r < 3) continue;
    // Glow halo, then the copper hoop with a teal inner band.
    ctx.strokeStyle = ring.taken ? 'rgba(57,194,178,0.10)' : isNext ? 'rgba(255,200,87,0.4)' : 'rgba(224,138,76,0.3)';
    ctx.lineWidth = Math.max(3, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ring.taken ? 'rgba(57,194,178,0.35)' : isNext ? '#ffc857' : '#e08a4c';
    ctx.lineWidth = Math.max(2.4, r * 0.075);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ring.taken ? 'rgba(31,122,114,0.25)' : 'rgba(31,122,114,0.9)';
    ctx.lineWidth = Math.max(1.4, r * 0.032);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.9, r * 0.845, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Lanterns around the hoop and a numbered mail pennant on top.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + state.time * (isNext ? 0.5 : 0.12);
      const lx = p.x + Math.cos(a) * r;
      const ly = p.y + Math.sin(a) * r * 0.94;
      ctx.fillStyle = ring.taken ? 'rgba(57,194,178,0.4)' : '#ffe996';
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(1.6, r * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
    if (r > 26) {
      ctx.fillStyle = isNext ? '#ffc857' : '#fff3d6';
      ctx.font = `800 ${Math.max(12, Math.min(30, r * 0.34))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText(ring.taken ? '✓' : String(ring.index + 1), p.x, p.y - r - 8);
      if (isNext) {
        ctx.font = '700 13px Georgia, serif';
        ctx.fillText('▼ NEXT MAIL RING ▼', p.x, p.y + r + 24);
      }
    }
  }
}

function drawClouds(ctx, state, project, w, h) {
  ctx.fillStyle = state.mission.timeOfDay === 'dusk' ? 'rgba(90,70,110,0.55)' : 'rgba(255,252,244,0.82)';
  for (let i = 0; i < 16; i++) {
    const wx = ((i * 977) % 7200) - 3600;
    const wy = ((i * 613) % 7200) - 3600;
    const p = project(wx, wy, 980 + (i % 4) * 130);
    if (!p || p.forward > 8000) continue;
    const cw = clamp(320 * p.scale, 30, w * 0.42);
    for (let puff = 0; puff < 5; puff++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (puff - 2) * cw * 0.22, p.y + Math.sin(puff * 1.7 + i) * cw * 0.05,
        cw * (0.2 + (puff % 3) * 0.05), cw * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRain(ctx, state, w, h) {
  ctx.strokeStyle = 'rgba(210,230,245,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 150; i++) {
    const x = (i * 137 + state.time * 620) % w;
    const y = (i * 89 + state.time * 980) % h;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
}

// The Copperfinch herself: copper wings, teal fuselage, twin floats,
// a blurred prop and lit navigation lamps, banked with the stick.
function drawAircraft(ctx, state, w, h) {
  const plane = state.plane;
  const cx = w / 2;
  const cy = h * 0.63 + Math.sin(state.time * 2.1) * 3;
  const s = Math.min(w, h) / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((plane.bank * 0.72 * Math.PI) / 180);
  ctx.scale(s, s);

  // Soft shadow blob is skipped in the air; exhaust puffs trail instead.
  ctx.fillStyle = 'rgba(255,252,244,0.35)';
  for (let i = 0; i < 5; i++) {
    const t = (state.time * 2 + i / 5) % 1;
    ctx.beginPath();
    ctx.arc(-14 - t * 30, 58 + t * 66, 5 + t * 13, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main wing (behind fuselage), copper with teal tips and cream stripes.
  const wingGrad = ctx.createLinearGradient(-330, 0, 330, 0);
  wingGrad.addColorStop(0, '#9c5527');
  wingGrad.addColorStop(0.18, '#e08a4c');
  wingGrad.addColorStop(0.5, '#f0a868');
  wingGrad.addColorStop(0.82, '#e08a4c');
  wingGrad.addColorStop(1, '#9c5527');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-338, 26);
  ctx.quadraticCurveTo(-180, -16, -52, -6);
  ctx.lineTo(52, -6);
  ctx.quadraticCurveTo(180, -16, 338, 26);
  ctx.quadraticCurveTo(340, 44, 316, 46);
  ctx.quadraticCurveTo(160, 22, 52, 26);
  ctx.lineTo(-52, 26);
  ctx.quadraticCurveTo(-160, 22, -316, 46);
  ctx.quadraticCurveTo(-340, 44, -338, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(-338, 24, 54, 20);
  ctx.fillRect(284, 24, 54, 20);
  ctx.fillStyle = 'rgba(247,232,195,0.9)';
  ctx.fillRect(-268, 12, 12, 26);
  ctx.fillRect(256, 12, 12, 26);
  // Ailerons and rivet lines.
  ctx.strokeStyle = 'rgba(16,32,46,0.4)';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 120, 2);
    ctx.lineTo(side * 300, 30);
    ctx.stroke();
    ctx.fillStyle = 'rgba(16,32,46,0.45)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(side * (86 + i * 27), 8 + i * 2.4, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tailplane and fin with the finch roundel.
  ctx.fillStyle = '#c9743c';
  ctx.beginPath();
  ctx.moveTo(-118, 118);
  ctx.quadraticCurveTo(0, 96, 118, 118);
  ctx.quadraticCurveTo(112, 136, 70, 132);
  ctx.lineTo(-70, 132);
  ctx.quadraticCurveTo(-112, 136, -118, 118);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(-10, 132);
  ctx.quadraticCurveTo(-16, 58, 2, 30);
  ctx.quadraticCurveTo(26, 58, 18, 132);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(3, 84, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('CF', 3, 90);

  // Fuselage: teal spine over a copper belly.
  const bodyGrad = ctx.createLinearGradient(0, -92, 0, 138);
  bodyGrad.addColorStop(0, '#2a9a8c');
  bodyGrad.addColorStop(0.45, '#1f7a72');
  bodyGrad.addColorStop(0.78, '#c9743c');
  bodyGrad.addColorStop(1, '#9c5527');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.quadraticCurveTo(44, -84, 48, -18);
  ctx.quadraticCurveTo(50, 62, 30, 122);
  ctx.quadraticCurveTo(14, 142, 0, 142);
  ctx.quadraticCurveTo(-14, 142, -30, 122);
  ctx.quadraticCurveTo(-50, 62, -48, -18);
  ctx.quadraticCurveTo(-44, -84, 0, -104);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,32,46,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cream cheatline and registration.
  ctx.strokeStyle = '#f7e8c3';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-46, 34);
  ctx.quadraticCurveTo(0, 52, 46, 34);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = '800 17px Georgia, serif';
  ctx.fillText('CF-09', 0, 104);

  // Canopy glass with the pilot's silhouette and scarf.
  const glass = ctx.createLinearGradient(-30, -86, 30, -18);
  glass.addColorStop(0, '#bfeaf2');
  glass.addColorStop(0.5, '#5fa8bd');
  glass.addColorStop(1, '#2c5a73');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -48, 31, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#10202e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#20303e';
  ctx.beginPath();
  ctx.arc(0, -52, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-15, -42, 30, 24);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(8, -40);
  ctx.quadraticCurveTo(34 + Math.sin(state.time * 7) * 5, -30, 40, -12);
  ctx.quadraticCurveTo(22, -18, 10, -28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, -76);
  ctx.quadraticCurveTo(-24, -52, -16, -30);
  ctx.stroke();

  // Engine cowling, blurred propeller and spinner.
  ctx.fillStyle = '#8a4c24';
  ctx.beginPath();
  ctx.ellipse(0, -96, 30, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240,230,210,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, -104, 118, 15, Math.sin(state.time * 31) * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,24,0.65)';
  ctx.lineWidth = 7;
  const propA = state.time * 29;
  ctx.beginPath();
  ctx.moveTo(Math.cos(propA) * -112, -104 + Math.sin(propA) * -13);
  ctx.lineTo(Math.cos(propA) * 112, -104 + Math.sin(propA) * 13);
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(0, -104, 11, 0, Math.PI * 2);
  ctx.fill();

  // Twin floats on struts.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#33404c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 30, 66);
    ctx.lineTo(side * 88, 138);
    ctx.moveTo(side * 96, 40);
    ctx.lineTo(side * 92, 136);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(0, 132, 0, 168);
    floatGrad.addColorStop(0, '#f0a868');
    floatGrad.addColorStop(1, '#9c5527');
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.ellipse(side * 92, 150, 24, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.teal;
    ctx.fillRect(side * 92 - 24, 132, 48, 9);
  }

  // Navigation lamps: red left, green right, white tail strobe.
  const blink = Math.sin(state.time * 4.4) > 0.25;
  const lamp = (x, y, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
  };
  lamp(-334, 34, '#ff4b3a');
  lamp(334, 34, '#3aff7a');
  if (blink) lamp(0, 140, '#ffffff');
  ctx.restore();
}

// Cockpit frame: pillars, glareshield and side panels. The lit gauges
// themselves are drawn by hud.js into the panel this frame leaves open.
export function cockpitPanelRect(w, h) {
  return { x: w * 0.14, y: h * 0.665, w: w * 0.72, h: h * 0.315 };
}

function drawCockpitFrame(ctx, state, w, h) {
  const panel = cockpitPanelRect(w, h);
  // Side pillars and roof.
  ctx.fillStyle = '#1b2b38';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.17, 0);
  ctx.lineTo(w * 0.1, h * 0.72);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(w * 0.83, 0);
  ctx.lineTo(w * 0.9, h * 0.72);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.055);
  ctx.fillStyle = '#24384a';
  ctx.fillRect(w * 0.485, 0, w * 0.03, h * 0.2);
  // Copper trim and rivets on the pillars.
  ctx.strokeStyle = PALETTE.copper;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.17, 0);
  ctx.lineTo(w * 0.1, h * 0.72);
  ctx.moveTo(w * 0.83, 0);
  ctx.lineTo(w * 0.9, h * 0.72);
  ctx.stroke();
  ctx.fillStyle = '#c9a86a';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(w * (0.155 - i * 0.009), h * (0.1 + i * 0.09), 3, 0, Math.PI * 2);
    ctx.arc(w * (0.845 + i * 0.009), h * (0.1 + i * 0.09), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glareshield and instrument panel.
  const grad = ctx.createLinearGradient(0, panel.y - 26, 0, h);
  grad.addColorStop(0, '#2c4256');
  grad.addColorStop(0.18, '#1b2b38');
  grad.addColorStop(1, '#101d28');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h);
  ctx.lineTo(w * 0.09, panel.y - 18);
  ctx.quadraticCurveTo(w / 2, panel.y - 52, w * 0.91, panel.y - 18);
  ctx.lineTo(w * 0.94, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(224,138,76,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Windscreen rain beads at dusk, sun glare otherwise.
  if (state.mission.timeOfDay === 'dusk') {
    ctx.fillStyle = 'rgba(220,238,250,0.5)';
    for (let i = 0; i < 70; i++) {
      const x = w * 0.16 + ((i * 173) % Math.floor(w * 0.68));
      const y = h * 0.08 + ((i * 97 + state.time * 40) % Math.floor(h * 0.5));
      ctx.beginPath();
      ctx.arc(x, y, 1.8 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Yoke, moving with the stick.
  const yokeX = w / 2 + state.plane.bank * 1.1;
  const yokeY = h * 0.94 - state.plane.pitch * 1.6;
  ctx.strokeStyle = '#0d1620';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(w / 2, h * 1.02);
  ctx.lineTo(yokeX, yokeY);
  ctx.stroke();
  ctx.strokeStyle = '#33485e';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(yokeX, yokeY, w * 0.052, Math.PI * 0.12, Math.PI * 0.88, false);
  ctx.stroke();
  ctx.fillStyle = PALETTE.copper;
  ctx.beginPath();
  ctx.arc(yokeX, yokeY + h * 0.012, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawVignette(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  g.addColorStop(0, 'rgba(8,18,28,0)');
  g.addColorStop(1, 'rgba(8,18,28,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
