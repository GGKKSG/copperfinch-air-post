// Copperfinch Air Post — mission cards, palette and tuning constants.
// One clear job: the numbers and words the rest of the game reads.

export const GAME_TITLE = 'COPPERFINCH AIR POST';
export const GAME_SUBTITLE = 'Mail rings · cargo drops · one lit runway home';

export const PALETTE = {
  ink: '#10202e',
  paper: '#fff3d6',
  copper: '#e08a4c',
  copperDark: '#9c5527',
  teal: '#1f7a72',
  tealBright: '#39c2b2',
  amber: '#ffc857',
  red: '#e4572e',
  cream: '#f7e8c3',
};

export const MISSIONS = [
  {
    id: 'dawn-ring-post',
    name: '1 · Dawn Ring Post',
    short: 'Dawn Ring Post',
    brief: 'Thread 8 mail rings over the home islands, then land on runway 09.',
    rings: 8,
    cargo: 0,
    wind: 2,
    fuel: 100,
    timeOfDay: 'dawn',
    parSeconds: 150,
    start: { x: -2600, y: -900, alt: 620, heading: 68, speed: 118 },
  },
  {
    id: 'canyon-mail-drop',
    name: '2 · Canyon Mail Drop',
    short: 'Canyon Mail Drop',
    brief: 'Low rings between the mesas. Press SPACE over each lit drop zone to release cargo.',
    rings: 6,
    cargo: 3,
    wind: 7,
    fuel: 88,
    timeOfDay: 'noon',
    parSeconds: 180,
    start: { x: -3000, y: 1400, alt: 540, heading: 96, speed: 124 },
  },
  {
    id: 'dusk-storm-landing',
    name: '3 · Dusk Storm Landing',
    short: 'Dusk Storm Landing',
    brief: 'Rain, a crosswind and 5 last rings. Bring her home slow and straight.',
    rings: 5,
    cargo: 0,
    wind: 13,
    fuel: 74,
    timeOfDay: 'dusk',
    parSeconds: 165,
    start: { x: -2800, y: -1600, alt: 700, heading: 54, speed: 112 },
  },
];

export const TUNING = {
  stallSpeedKt: 56,
  cruiseSpeedKt: 118,
  maxSpeedKt: 168,
  minSpeedKt: 34,
  ringRadiusM: 95,
  ringPassM: 78,
  worldRadiusM: 5200,
  runway: { x: 1450, y: -350, headingDeg: 90, lengthM: 980, widthM: 64 },
};

export const CONTROLS = [
  ['Mouse', 'steer — move from centre to bank and climb/dive'],
  ['← → or A D', 'roll left / right'],
  ['↑ ↓', 'climb / dive'],
  ['W / S', 'throttle up / down'],
  ['SPACE', 'drop cargo (mission 2) · wheel brake on the runway'],
  ['C', 'chase ⇄ cockpit camera'],
  ['P', 'pause'],
  ['R', 'restart sortie'],
  ['M', 'mute engine and chimes'],
  ['1 2 3', 'pick a mission on the menu'],
];
