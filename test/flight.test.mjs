// Flight-model tests: stall, turning, fuel, landing grades, world shape.
// Run: node test/flight.test.mjs
import assert from 'node:assert/strict';
import { MISSIONS } from '../game/src/config.js';
import { buildCourse, buildDropZones, buildWorld, groundHeightAt, onRunway } from '../game/src/world.js';
import { gradeLanding, newPlane, stepFlight } from '../game/src/physics.js';

const world = buildWorld();
const idle = { roll: 0, pitch: 0, throttle: 0, brake: false };

// World shape: three courses, cargo only on mission 2, runway is flat-ish.
assert.equal(buildCourse(0).length, 8);
assert.equal(buildCourse(1).length, 6);
assert.equal(buildCourse(2).length, 5);
assert.equal(buildDropZones(1).length, 3);
assert.equal(buildDropZones(0).length, 0);
assert.ok(groundHeightAt(world, 900, 1150) > 150, 'Copper Mesa has height');
assert.equal(groundHeightAt(world, -4200, -4200), 0, 'open sea is sea level');
assert.ok(onRunway(world, world.runway.x, world.runway.y).on);
assert.ok(!onRunway(world, 0, 0).on);

// Banking right turns the nose right; banking left turns it left.
{
  const plane = newPlane(MISSIONS[0]);
  const start = plane.heading;
  for (let i = 0; i < 120; i++) stepFlight(plane, { ...idle, roll: 1 }, MISSIONS[0], world, 1 / 60, i / 60);
  assert.ok(plane.heading > start + 8, `right bank turns right (${start} -> ${plane.heading})`);
  assert.ok(plane.bank > 25, 'bank builds under stick');
}

// Full throttle speeds her up; idle throttle and a climb stall her.
{
  const plane = newPlane(MISSIONS[0]);
  for (let i = 0; i < 600; i++) stepFlight(plane, { ...idle, throttle: 1 }, MISSIONS[0], world, 1 / 60, i / 60);
  assert.ok(plane.speed > 145, `full throttle is fast (${plane.speed})`);
  assert.ok(plane.fuel < MISSIONS[0].fuel, 'fuel burns');
}
{
  const plane = newPlane(MISSIONS[0]);
  plane.throttle = 0;
  let stalled = false;
  for (let i = 0; i < 900 && !plane.crashed; i++) {
    stepFlight(plane, { ...idle, pitch: 1 }, MISSIONS[0], world, 1 / 60, i / 60);
    if (plane.stalled) stalled = true;
  }
  assert.ok(stalled, 'slow climb stalls');
}

// A gentle centred touchdown rolls out and grades S; off-centre grades lower.
{
  const plane = newPlane(MISSIONS[0]);
  Object.assign(plane, { x: world.runway.x - 300, y: world.runway.y, alt: 70, heading: 90, speed: 82, throttle: 0.1, vspeed: -260 });
  let landed = false;
  for (let i = 0; i < 1800 && !landed; i++) {
    const events = stepFlight(plane, { ...idle, brake: true, pitch: -0.2 }, MISSIONS[0], world, 1 / 60, i / 60);
    if (events.includes('landed')) landed = true;
  }
  assert.ok(landed, 'runway rollout finishes');
  assert.equal(plane.landingGrade.letter, 'S');
  const sloppy = gradeLanding({ hull: 55 }, { across: 30 });
  assert.ok(['B', 'C'].includes(sloppy.letter), 'sloppy landing grades lower');
}

// Flying into a mesa at speed is a crash, not a landing.
{
  const plane = newPlane(MISSIONS[0]);
  Object.assign(plane, { x: 900, y: 1150, alt: 120, heading: 90, speed: 130, vspeed: -400 });
  const events = stepFlight(plane, idle, MISSIONS[0], world, 1 / 60, 0);
  assert.ok(plane.crashed && events.includes('crashed'));
}

console.log('flight.test.mjs: all checks passed');
