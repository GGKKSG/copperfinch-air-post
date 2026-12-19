// Copperfinch Air Post — game loop and sortie logic.
// Menu → fly the rings (and drop cargo) → land on runway 09 → debrief.
// Deterministic ?shot= scenes stage the four screenshots from real play.

import { MISSIONS, TUNING } from './config.js';
import { buildCourse, buildDropZones, buildWorld } from './world.js';
import { angleDiff, newPlane, stepFlight } from './physics.js';
import { drawScene } from './render.js';
import { drawDebrief, drawHud, drawMenu, drawPause, formatClock, menuButtons } from './hud.js';
import { Input } from './input.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const audio = new FlightAudio();
const world = buildWorld();

const state = {
  phase: 'menu', // menu | flying | paused | ended
  missionIndex: 0,
  selectedMission: 0,
  unlocked: 1,
  mission: MISSIONS[0],
  world,
  rings: buildCourse(0),
  zones: [],
  crates: [],
  plane: newPlane(MISSIONS[0]),
  camera: 'chase',
  time: 0,
  elapsed: 0,
  score: 0,
  message: null,
  objective: null,
  result: null,
  cargoLeft: 0,
  shots: new URLSearchParams(location.search).get('shot'),
};

function toast(text, seconds = 2.6) {
  state.message = { text, until: state.time + seconds };
}

function startMission(index) {
  state.missionIndex = index;
  state.selectedMission = index;
  state.mission = MISSIONS[index];
  state.rings = buildCourse(index);
  state.zones = buildDropZones(index);
  state.crates = [];
  state.cargoLeft = state.mission.cargo;
  state.plane = newPlane(state.mission);
  state.camera = 'chase';
  state.elapsed = 0;
  state.score = 0;
  state.result = null;
  state.phase = 'flying';
  updateObjective();
  toast(`${state.mission.short} — follow the amber rings`, 3.2);
  statusEl.textContent = `${state.mission.name}. ${state.mission.brief}`;
}

function objectivesDone() {
  return state.rings.every((r) => r.taken) && state.zones.every((z) => z.done);
}

function updateObjective() {
  const ring = state.rings.find((r) => !r.taken);
  if (ring) { state.objective = ring; return; }
  const zone = state.zones.find((z) => !z.done);
  if (zone) { state.objective = zone; return; }
  state.objective = { x: world.runway.x - 650, y: world.runway.y, alt: 330 };
}

function checkRings() {
  const plane = state.plane;
  for (const ring of state.rings) {
    if (ring.taken) continue;
    const dist = Math.hypot(plane.x - ring.x, plane.y - ring.y, (plane.alt - ring.alt) * 0.82);
    if (dist < TUNING.ringPassM) {
      ring.taken = true;
      const centreBonus = Math.round(150 * (1 - dist / TUNING.ringPassM));
      state.score += 250 + centreBonus;
      audio.ring();
      const left = state.rings.filter((r) => !r.taken).length;
      toast(left ? `✉ Ring ${ring.index + 1} threaded  +${250 + centreBonus}  ·  ${left} to go`
        : '✉ Last ring threaded — bring her home to runway 09', 2.8);
      updateObjective();
    }
  }
}

function dropCargo() {
  if (state.cargoLeft <= 0) {
    toast('No cargo left aboard', 1.6);
    return;
  }
  state.cargoLeft -= 1;
  state.crates.push({
    x: state.plane.x, y: state.plane.y, alt: state.plane.alt - 14,
    vx: Math.sin((state.plane.heading * Math.PI) / 180) * state.plane.speed * 0.42,
    vy: Math.cos((state.plane.heading * Math.PI) / 180) * state.plane.speed * 0.42,
    vz: 0,
  });
  toast(`▣ Cargo away — ${state.cargoLeft} crate${state.cargoLeft === 1 ? '' : 's'} left`, 1.8);
}

function stepCrates(dt) {
  for (const crate of state.crates) {
    crate.vz -= 68 * dt;
    crate.alt += crate.vz * dt;
    crate.x += crate.vx * dt;
    crate.y += crate.vy * dt;
    crate.vx *= 1 - dt * 0.35;
    crate.vy *= 1 - dt * 0.35;
    if (crate.alt <= 62 && !crate.landed) {
      crate.landed = true;
      crate.alt = 62;
      const zone = state.zones.find((z) => !z.done && Math.hypot(crate.x - z.x, crate.y - z.y) < z.r);
      if (zone) {
        zone.done = true;
        state.score += 400;
        audio.cargo();
        toast(`▣ Delivered to ${zone.name}  +400`, 2.8);
        updateObjective();
      } else {
        toast('▣ Crate down outside the drop zone', 2.2);
      }
    }
  }
  state.crates = state.crates.filter((c) => !c.landed || state.time - (c.landedAt || 0) < 4);
}

function finishSortie(success, title, subtitle, grade) {
  const ringsDone = state.rings.filter((r) => r.taken).length;
  const zonesDone = state.zones.filter((z) => z.done).length;
  const timeBonus = success ? Math.max(0, Math.round((state.mission.parSeconds - state.elapsed) * 4)) : 0;
  const careBonus = success ? Math.round(state.plane.fuel * 2 + state.plane.hull * 2) : 0;
  if (success) state.score += timeBonus + careBonus;
  state.result = {
    success,
    title,
    subtitle,
    grade,
    lines: [
      `✉ Mail rings threaded   ${ringsDone} / ${state.rings.length}`,
      ...(state.zones.length ? [`▣ Cargo delivered   ${zonesDone} / ${state.zones.length}`] : []),
      `⏱ Sortie time   ${formatClock(state.elapsed)}   (par ${formatClock(state.mission.parSeconds)})`,
      success ? `⛽ Fuel & hull care bonus   +${careBonus} · time bonus +${timeBonus}` : `🛠 Hull remaining   ${Math.max(0, Math.round(state.plane.hull))}%`,
      `SCORE   ${state.score.toLocaleString('en-US')}`,
    ],
  };
  state.phase = 'ended';
  state.message = null;
  if (success) {
    state.unlocked = Math.max(state.unlocked, Math.min(MISSIONS.length, state.missionIndex + 2));
    audio.bell();
  }
  statusEl.textContent = `${title}. Score ${state.score}.`;
}

function handleFlightEvents(events) {
  for (const event of events) {
    if (event === 'stall') { audio.stall(); toast('⚠ Stall — nose down, throttle up', 2); }
    if (event === 'fuel-empty') toast('⚠ Tank dry — glide to runway 09', 3);
    if (event === 'edge') toast('🧭 Edge of the chart — turning you home', 2.4);
    if (event === 'hard-landing') { audio.thump(); toast('💥 Hard arrival — hull damaged, roll out and brake', 2.6); }
    if (event === 'rough-landing') { audio.thump(); toast('💥 Rough field landing — climb away and try the runway', 2.6); }
    if (event === 'touchdown') toast('🛬 Touchdown — hold SPACE to brake', 2.4);
    if (event === 'crashed') {
      audio.crash();
      finishSortie(false, 'DOWN IN THE BRACKEN', 'The mail is soggy, but the pilot walks away. Fly it again.', '✕');
    }
    if (event === 'landed') {
      const grade = state.plane.landingGrade;
      if (objectivesDone()) {
        state.score += grade.points;
        finishSortie(true, 'MAIL DELIVERED', `${grade.label} on runway 09 — the Copperfinch earns her keep.`, grade.letter);
      } else {
        finishSortie(false, 'HOME TOO EARLY', 'Safe on runway 09, but the mail route is unfinished.', 'C');
      }
    }
  }
}

function handleActions() {
  for (const action of input.takeActions()) {
    if (action === 'pointer' || action === 'confirm') audio.ensure();
    if (action === 'mute') toast(audio.toggleMute() ? '🔇 Sound off' : '🔊 Sound on', 1.4);
    if (state.phase === 'menu') {
      if (action.startsWith('mission-')) {
        const idx = Number(action.slice(-1)) - 1;
        if (idx < state.unlocked) { state.selectedMission = idx; audio.click(); }
        else toast('Finish the sortie above to unlock that route', 2);
      }
      if (action === 'confirm') startMission(state.selectedMission);
    } else if (state.phase === 'flying') {
      if (action === 'camera') {
        state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
        toast(state.camera === 'cockpit' ? '🛩 Cockpit view' : '🛩 Chase view', 1.4);
      }
      if (action === 'pause') state.phase = 'paused';
      if (action === 'restart') startMission(state.missionIndex);
      if (action === 'cargo' && state.mission.cargo > 0 && !state.plane.onGround) dropCargo();
    } else if (state.phase === 'paused') {
      if (action === 'pause' || action === 'pointer') state.phase = 'flying';
      if (action === 'restart') startMission(state.missionIndex);
      if (action === 'confirm') { state.phase = 'menu'; resetMenuPlane(); }
    } else if (state.phase === 'ended') {
      if (action === 'restart') startMission(state.missionIndex);
      if (action === 'confirm' || action === 'pointer') {
        if (state.result?.success && state.missionIndex + 1 < MISSIONS.length) {
          startMission(state.missionIndex + 1);
        } else {
          state.phase = 'menu';
          resetMenuPlane();
        }
      }
    }
  }
  for (const click of input.takeClicks()) {
    if (state.phase !== 'menu') continue;
    const px = click.x * canvas.clientWidth;
    const py = click.y * canvas.clientHeight;
    for (const btn of menuButtons(canvas.clientWidth, canvas.clientHeight)) {
      if (px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h) {
        if (btn.missionIndex < state.unlocked) startMission(btn.missionIndex);
        else toast('Finish the sortie above to unlock that route', 2);
      }
    }
  }
}

function resetMenuPlane() {
  state.mission = MISSIONS[state.selectedMission];
  state.missionIndex = state.selectedMission;
  state.rings = buildCourse(state.selectedMission);
  state.zones = buildDropZones(state.selectedMission);
  state.plane = newPlane(state.mission);
  state.plane.x = -1750;
  state.plane.y = -420;
  state.plane.alt = 560;
  state.plane.heading = 78;
  state.plane.bank = -13;
  state.camera = 'chase';
  updateObjective();
}

// Screenshot staging: real game state, posed mid-sortie. The same scenes a
// player reaches — cover chase, cockpit approach, storm run, debrief.
function stageShot(name) {
  if (name === 'cover') {
    startMission(0);
    Object.assign(state.plane, { x: -2090, y: -530, alt: 575, heading: 76, speed: 126, throttle: 0.72, bank: -13, pitch: 3, fuel: 86, hull: 100 });
    state.score = 1250;
    state.elapsed = 74;
    toast('✉ Ring 1 ahead — Gullmarket after that', 99);
  } else if (name === 'cockpit') {
    startMission(0);
    state.rings.forEach((r) => { r.taken = true; });
    Object.assign(state.plane, { x: -450, y: -352, alt: 212, heading: 90, speed: 104, throttle: 0.48, bank: 3, pitch: -2, fuel: 63, hull: 96, vspeed: -420 });
    state.camera = 'cockpit';
    state.score = 2980;
    state.elapsed = 132;
    updateObjective();
    state.message = null;
  } else if (name === 'storm') {
    state.unlocked = 3;
    startMission(2);
    state.rings.slice(0, 3).forEach((r) => { r.taken = true; });
    Object.assign(state.plane, { x: 430, y: 30, alt: 545, heading: 97, speed: 121, throttle: 0.66, bank: 17, pitch: 2, fuel: 41, hull: 88, windKt: 14 });
    state.score = 1875;
    state.elapsed = 96;
    updateObjective();
    toast('🌧 Crosswind 14 kt — two rings, then home', 99);
  } else if (name === 'landing') {
    startMission(0);
    state.rings.forEach((r) => { r.taken = true; });
    Object.assign(state.plane, { x: 1120, y: -350, alt: 64, heading: 90, speed: 0, throttle: 0, bank: 0, pitch: 0, fuel: 58, hull: 100, onGround: true, landed: true });
    state.score = 3410;
    state.elapsed = 141;
    state.plane.landingGrade = { letter: 'S', label: 'Silk landing', points: 600 };
    finishSortie(true, 'MAIL DELIVERED', 'Silk landing on runway 09 — the Copperfinch earns her keep.', 'S');
  } else if (name === 'menu') {
    state.unlocked = 3;
    resetMenuPlane();
  }
}

let viewW = innerWidth;
let viewH = innerHeight;
function resize() {
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  viewW = innerWidth;
  viewH = innerHeight;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

if (state.shots) stageShot(state.shots);
else resetMenuPlane();

// Exposed for local play-testing and screenshot drivers.
window.__copperfinch = { state, startMission, stageShot };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleActions();

  if (state.phase === 'flying' && !state.shots) {
    state.time += dt;
    state.elapsed += dt;
    const events = stepFlight(state.plane, input.stick(), state.mission, world, dt, state.time);
    handleFlightEvents(events);
    checkRings();
    stepCrates(dt);
    // Objective distance readout for screen readers, throttled by change.
    if (state.objective && Math.floor(state.time * 2) !== state._announced) {
      state._announced = Math.floor(state.time * 2);
      const dist = Math.round(Math.hypot(state.objective.x - state.plane.x, state.objective.y - state.plane.y));
      const bearing = Math.round(((Math.atan2(state.objective.x - state.plane.x, state.objective.y - state.plane.y) * 180) / Math.PI + 360) % 360);
      statusEl.textContent = `Altitude ${Math.round(state.plane.alt * 3.28)} feet, speed ${Math.round(state.plane.speed)} knots, heading ${Math.round(state.plane.heading)} degrees. Objective ${dist} metres at bearing ${bearing}.`;
    }
  } else if (state.phase === 'menu' && !state.shots) {
    // Idle flypast behind the menu: a slow banked circuit over Home Isle.
    state.time += dt;
    const plane = state.plane;
    plane.heading = (plane.heading + dt * 4.5) % 360;
    plane.bank = -14 + Math.sin(state.time * 0.5) * 4;
    plane.x += Math.sin((plane.heading * Math.PI) / 180) * 34 * dt;
    plane.y += Math.cos((plane.heading * Math.PI) / 180) * 34 * dt;
    if (Math.hypot(plane.x, plane.y) > 3400) resetMenuPlane();
  } else if (state.shots) {
    state.time += dt * 0.12; // near-frozen, so prop and lanterns still breathe
  }

  audio.setEngine(state.plane.throttle, state.plane.speed, state.phase === 'flying');

  const w = viewW;
  const h = viewH;
  ctx.clearRect(0, 0, w, h);
  drawScene(ctx, state, w, h);
  drawHud(ctx, state, w, h);
  if (state.phase === 'menu') drawMenu(ctx, state, w, h);
  if (state.phase === 'paused') drawPause(ctx, state, w, h);
  if (state.phase === 'ended') drawDebrief(ctx, state, w, h);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

export { angleDiff };
