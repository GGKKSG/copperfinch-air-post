// The archipelago: islands, mesas, towns, lighthouse, rings and the runway.
// Everything is placed by hand or by a seeded generator, so every sortie —
// and every screenshot — flies over the same recognisable country.

import { TUNING } from './config.js';

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ISLANDS = [
  { x: -1900, y: -500, rx: 950, ry: 620, h: 120, name: 'Home Isle', kind: 'green' },
  { x: -500, y: 500, rx: 760, ry: 540, h: 210, name: 'Tern Hill', kind: 'green' },
  { x: 900, y: 1150, rx: 880, ry: 600, h: 300, name: 'Copper Mesa', kind: 'mesa' },
  { x: 2300, y: 300, rx: 700, ry: 520, h: 160, name: 'Gullmarket', kind: 'town' },
  { x: 1450, y: -350, rx: 1050, ry: 560, h: 60, name: 'Runway Flats', kind: 'flat' },
  { x: -300, y: -1500, rx: 820, ry: 560, h: 180, name: 'Pinewatch', kind: 'pine' },
  { x: 2600, y: -1500, rx: 760, ry: 580, h: 240, name: 'Storm Tooth', kind: 'rock' },
  { x: -2400, y: 1500, rx: 680, ry: 500, h: 150, name: 'Canyon Gate', kind: 'mesa' },
  { x: 300, y: 2300, rx: 900, ry: 520, h: 190, name: 'Far Fields', kind: 'fields' },
  { x: -1500, y: 2600, rx: 620, ry: 460, h: 130, name: 'Little Lantern', kind: 'town' },
];

export function buildWorld() {
  const rand = seededRandom(20261219);
  const towns = [];
  const trees = [];
  const fields = [];
  for (const isle of ISLANDS) {
    if (isle.kind === 'town' || isle.kind === 'green') {
      const n = isle.kind === 'town' ? 46 : 22;
      for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * 0.72;
        towns.push({
          x: isle.x + Math.cos(a) * isle.rx * r,
          y: isle.y + Math.sin(a) * isle.ry * r,
          w: 26 + rand() * 34,
          h: 22 + rand() * 58,
          roof: rand(),
          lit: rand() > 0.45,
        });
      }
    }
    if (isle.kind === 'pine' || isle.kind === 'green') {
      for (let i = 0; i < 90; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * 0.88;
        trees.push({
          x: isle.x + Math.cos(a) * isle.rx * r,
          y: isle.y + Math.sin(a) * isle.ry * r,
          s: 14 + rand() * 22,
        });
      }
    }
    if (isle.kind === 'fields' || isle.kind === 'flat') {
      for (let i = 0; i < 14; i++) {
        fields.push({
          x: isle.x + (rand() - 0.5) * isle.rx * 1.3,
          y: isle.y + (rand() - 0.5) * isle.ry * 1.3,
          w: 180 + rand() * 260,
          d: 120 + rand() * 180,
          tone: rand(),
        });
      }
    }
  }
  return {
    islands: ISLANDS,
    towns,
    trees,
    fields,
    lighthouse: { x: -1150, y: -1050, h: 150 },
    bridge: { x1: 350, y1: -250, x2: 1050, y2: -330 },
    runway: { ...TUNING.runway },
  };
}

// Smooth island height: 0 at sea level, peaking at the island's crown.
export function groundHeightAt(world, x, y) {
  let best = 0;
  for (const isle of world.islands) {
    const dx = (x - isle.x) / isle.rx;
    const dy = (y - isle.y) / isle.ry;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1) {
      const h = isle.h * Math.pow(1 - d2, 0.72);
      if (h > best) best = h;
    }
  }
  return best;
}

export function onRunway(world, x, y) {
  const r = world.runway;
  const rad = (r.headingDeg * Math.PI) / 180;
  const dx = x - r.x;
  const dy = y - r.y;
  const along = dx * Math.sin(rad) + dy * Math.cos(rad);
  const across = dx * Math.cos(rad) - dy * Math.sin(rad);
  return {
    on: Math.abs(along) <= r.lengthM / 2 && Math.abs(across) <= r.widthM / 2,
    along,
    across,
  };
}

// Ring courses: a readable route the pilot can follow ring to ring.
const COURSES = [
  [
    [-1500, -350, 560], [-700, 150, 640], [150, 650, 720], [950, 1050, 660],
    [1750, 700, 580], [2250, 50, 520], [1950, -650, 460], [1250, -420, 380],
  ],
  [
    [-2050, 1250, 470], [-1250, 1650, 420], [-350, 1400, 500],
    [550, 1600, 440], [1400, 1250, 520], [2050, 650, 470],
  ],
  [
    [-1700, -1050, 660], [-800, -450, 600], [100, 100, 560],
    [1000, -50, 500], [1500, -330, 420],
  ],
];

export function buildCourse(missionIndex) {
  return COURSES[missionIndex].map(([x, y, alt], i) => ({
    x, y, alt, index: i, taken: false, pulse: i * 0.7,
  }));
}

export function buildDropZones(missionIndex) {
  if (missionIndex !== 1) return [];
  return [
    { x: -900, y: 1150, r: 150, name: 'Canyon Post', done: false },
    { x: 350, y: 1850, r: 150, name: 'Mesa Farm', done: false },
    { x: 1750, y: 950, r: 150, name: 'Gullmarket Dock', done: false },
  ];
}
