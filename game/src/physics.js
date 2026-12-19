// Flight model: throttle, bank, pitch, stall, wind, fuel, hull and landings.
// Arcade-true rather than simulator-true — but speed and bank still matter:
// climb too steep on a low throttle and she stalls; bank hard and she turns.

import { TUNING } from './config.js';
import { groundHeightAt, onRunway } from './world.js';

const DEG = Math.PI / 180;

export function newPlane(mission) {
  return {
    x: mission.start.x,
    y: mission.start.y,
    alt: mission.start.alt,
    heading: mission.start.heading, // degrees, 0 = north, 90 = east
    speed: mission.start.speed, // knots
    throttle: 0.62,
    bank: 0, // degrees, + = right wing down
    pitch: 0, // degrees, + = nose up
    vspeed: 0, // feet per minute, for the gauge
    fuel: mission.fuel,
    hull: 100,
    stalled: false,
    onGround: false,
    crashed: false,
    landed: false,
    landingGrade: null,
    shake: 0,
  };
}

export function headingVector(headingDeg) {
  const r = headingDeg * DEG;
  return { x: Math.sin(r), y: Math.cos(r) };
}

export function stepFlight(plane, input, mission, world, dt, time) {
  if (plane.crashed || plane.landed) return [];
  const events = [];

  // Throttle and speed: the engine pulls toward a throttle-set speed,
  // climbing bleeds speed, diving buys it back.
  plane.throttle = clamp(plane.throttle + input.throttle * dt * 0.55, 0, 1);
  const engineSpeed = 42 + plane.throttle * 128;
  if (!plane.onGround || plane.throttle > 0.35) {
    plane.speed += (engineSpeed - plane.speed) * dt * 0.32;
  }
  plane.speed -= plane.pitch * dt * 1.15;
  plane.speed = clamp(plane.speed, plane.onGround ? 0 : TUNING.minSpeedKt, TUNING.maxSpeedKt);

  // Roll and pitch answer the stick; both self-centre gently.
  const authority = clamp(plane.speed / TUNING.cruiseSpeedKt, 0.45, 1.15);
  plane.bank += (input.roll * 52 * authority - plane.bank) * Math.min(1, dt * 3.4);
  plane.pitch += (input.pitch * 17 * authority - plane.pitch) * Math.min(1, dt * 2.6);

  // Turn rate comes from bank, and fades as speed builds.
  const turnRate = (plane.bank / 52) * 26 * (TUNING.cruiseSpeedKt / Math.max(70, plane.speed));
  plane.heading = (plane.heading + turnRate * dt + 360) % 360;

  // Lift, stall and sink.
  plane.stalled = plane.speed < TUNING.stallSpeedKt && !plane.onGround;
  let climbFpm = plane.pitch * 96 * (plane.speed / TUNING.cruiseSpeedKt);
  // A throttled-back plane glides downhill: cut power on approach and she
  // sinks toward the runway instead of floating level forever.
  if (plane.throttle < 0.42 && !plane.onGround) climbFpm -= (0.42 - plane.throttle) * 1500;
  if (plane.stalled) {
    climbFpm -= 1500;
    plane.shake = Math.min(1, plane.shake + dt * 2);
    if (!plane._stallWarned) { events.push('stall'); plane._stallWarned = true; }
  } else {
    plane.shake = Math.max(0, plane.shake - dt * 1.6);
    plane._stallWarned = false;
  }
  plane.vspeed += (climbFpm - plane.vspeed) * Math.min(1, dt * 2.2);

  // Move: forward speed plus a crosswind that gusts with time.
  const gust = Math.sin(time * 0.7) * 0.5 + Math.sin(time * 1.9 + 1.3) * 0.5;
  const windKt = mission.wind * (0.75 + gust * 0.45);
  const windFrom = 245 * DEG;
  const fwd = headingVector(plane.heading);
  const metresPerSecond = plane.speed * 0.5144;
  plane.x += (fwd.x * metresPerSecond + Math.sin(windFrom) * windKt * 0.5144) * dt;
  plane.y += (fwd.y * metresPerSecond + Math.cos(windFrom) * windKt * 0.5144) * dt;
  plane.alt += (plane.vspeed / 60) * dt * 3.05; // fpm -> m/s, forgiving scale
  plane.windKt = windKt;

  // Fuel burns with throttle; an empty tank means a dead engine.
  plane.fuel = Math.max(0, plane.fuel - dt * (0.55 + plane.throttle * 1.15));
  if (plane.fuel <= 0) {
    plane.throttle = Math.max(0, plane.throttle - dt * 0.4);
    if (!plane._fuelWarned) { events.push('fuel-empty'); plane._fuelWarned = true; }
  }

  // Ground contact: the runway forgives, the hillside does not.
  const ground = groundHeightAt(world, plane.x, plane.y);
  const strip = onRunway(world, plane.x, plane.y);
  const floor = strip.on ? 58 : ground;
  if (plane.alt <= floor + 6) {
    plane.alt = floor + 6;
    if (strip.on && Math.abs(angleDiff(plane.heading, world.runway.headingDeg)) < 26) {
      if (plane.speed > 96 || plane.vspeed < -1250) {
        plane.hull -= 34;
        events.push('hard-landing');
        plane.speed *= 0.72;
        plane.vspeed = 0;
        if (plane.hull <= 0) { plane.crashed = true; events.push('crashed'); }
      } else if (!plane.onGround) {
        plane.onGround = true;
        events.push('touchdown');
      }
      // Roll out: brake with SPACE, or let her slow on her own.
      plane.speed = Math.max(0, plane.speed - dt * (input.brake ? 46 : 13));
      plane.pitch *= 0.8;
      plane.bank *= 0.8;
      if (plane.speed < 9 && !plane.landed) {
        plane.landed = true;
        plane.landingGrade = gradeLanding(plane, strip);
        events.push('landed');
      }
    } else if (plane.speed > 62 || plane.vspeed < -900 || ground > 90) {
      plane.crashed = true;
      plane.hull = 0;
      events.push('crashed');
    } else {
      // A rough field landing: survivable, expensive, not a finish.
      plane.hull -= 18;
      plane.speed *= 0.6;
      plane.alt = floor + 26;
      plane.vspeed = 240;
      events.push('rough-landing');
      if (plane.hull <= 0) { plane.crashed = true; events.push('crashed'); }
    }
  } else if (plane.alt > floor + 40) {
    plane.onGround = false;
  }

  // Soft world edge: nudge the nose home instead of a wall.
  const dist = Math.hypot(plane.x, plane.y);
  if (dist > TUNING.worldRadiusM) {
    const home = Math.atan2(-plane.x, -plane.y) / DEG;
    plane.heading += angleDiff(home, plane.heading) * dt * 0.5;
    if (!plane._edgeWarned) { events.push('edge'); plane._edgeWarned = true; }
  } else {
    plane._edgeWarned = false;
  }
  return events;
}

export function gradeLanding(plane, strip) {
  const centre = 1 - Math.min(1, Math.abs(strip.across) / 32);
  const gentle = plane.hull >= 99 ? 1 : plane.hull >= 80 ? 0.72 : 0.45;
  const score = centre * 0.55 + gentle * 0.45;
  if (score > 0.9) return { letter: 'S', label: 'Silk landing', points: 600 };
  if (score > 0.74) return { letter: 'A', label: 'Fine landing', points: 450 };
  if (score > 0.55) return { letter: 'B', label: 'Firm landing', points: 300 };
  return { letter: 'C', label: 'Bounced her in', points: 150 };
}

export function angleDiff(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
