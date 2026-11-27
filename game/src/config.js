// Sky Courier — shared constants: the view, the physics limits, the dawn palette and the three
// delivery routes. Every other module reads its numbers from here so the game stays in tune.

/** Internal render size; the page scales the canvas to the window. */
export const VIEW = { width: 1280, height: 800 };

/** Perspective: screen offset of a point one metre away, and the farthest drawn ground. */
export const FOCAL = 430;
export const DRAW_DISTANCE = 5200;

/** The fixed simulation step the shot scenes and the live loop share. */
export const STEP = 1 / 120;

export const PLANE = {
  minSpeed: 0, // m/s, at rest on the strip
  maxSpeed: 92, // m/s at full throttle, level
  idleSpeed: 24, // m/s the engine holds at zero throttle in flight (a glide)
  stallSpeed: 27, // m/s: below this the wing gives up and the nose drops
  rotateSpeed: 30, // m/s: fast enough to lift off with back pressure
  maxClimb: 11, // m/s up at full back pressure and healthy speed
  maxSink: 13, // m/s down at full forward pressure
  maxBankDeg: 52, // degrees of bank at full sideways input
  turnRatePerBank: 0.011, // rad/s of heading change per degree of bank at cruise
  throttleRate: 0.55, // throttle units per second
  fuelCapacity: 100,
  fuelBurnPerSecond: 0.34, // scaled by (0.22 + throttle) in world.js; a full tank is ~4 minutes
  startFuel: 100,
};

export const WORLD = {
  corridorHalfWidth: 3000, // metres either side of the course line before the guide calls you back
  groundLevel: 0,
  ceiling: 900, // metres; the little courier plane does not go higher
};

export const SCORE = {
  ring: 150,
  fuelRing: 60,
  dropPerfect: 500, // scaled down by distance from the target's heart
  landingPerfect: 600, // scaled by centreline, sink and speed at touchdown
  minuteBonus: 25, // per whole minute of fuel still in the tank at shutdown, capped in world.js
};

/** Dawn over farmland: one warm-to-cool ramp every scene shares. */
export const PALETTE = {
  skyTop: '#274b63',
  skyMid: '#7fa8b8',
  skyLow: '#e8b07e',
  sun: '#ffd9a0',
  sunCore: '#fff3d6',
  mountainFar: '#5d7d8c',
  mountainNear: '#47626e',
  fields: ['#7d9b4e', '#93a854', '#b3a05a', '#8a7f43', '#6f8f57', '#c2ab63', '#7c6f3e'],
  ploughed: '#8a6844',
  river: '#4d7d96',
  riverBank: '#c9b183',
  road: '#9a958c',
  tree: '#4e6b34',
  treeDark: '#3c5527',
  runway: '#5b5e60',
  runwayMark: '#f3efe4',
  planeCream: '#f2e7cf',
  planeRed: '#b3392e',
  planeShade: '#8c2b23',
  panel: '#20262b',
  panelEdge: '#39424a',
  lampAmber: '#ffb340',
  lampRed: '#ff5347',
  lampGreen: '#7dd87d',
  ink: '#f5efe0',
};

/**
 * The three routes, easiest first. Objects are placed along +Z (metres from the home strip);
 * x is metres east of the course line, alt is metres above the ground.
 * kinds: ring (fly through), fuel (fly through, +fuel), storm (keep away), drop (parcel target),
 * runway (land on it — always the last object of a route).
 */
export const ROUTES = [
  {
    name: 'Route 1 · Hartley Field hop',
    brief: 'Thread the four gold rings over the wheat, then land on Hartley Field’s strip.',
    wind: 2.2,
    gust: 1.4,
    objects: [
      { kind: 'ring', x: 0, z: 1500, alt: 120, r: 26 },
      { kind: 'ring', x: 130, z: 2400, alt: 150, r: 26 },
      { kind: 'ring', x: -120, z: 3300, alt: 110, r: 26 },
      { kind: 'fuel', x: 40, z: 4100, alt: 130, r: 22 },
      { kind: 'ring', x: 0, z: 4900, alt: 90, r: 26 },
      { kind: 'runway', x: 0, z: 6200, alt: 0, length: 520, width: 34, name: 'Hartley Field' },
    ],
  },
  {
    name: 'Route 2 · A parcel for Cedar Farm',
    brief: 'Carry the parcel, drop it on the Cedar Farm target (Space, low and slow), then land beyond the river.',
    wind: 3.6,
    gust: 2.6,
    parcel: true,
    objects: [
      { kind: 'ring', x: -90, z: 1600, alt: 140, r: 25 },
      { kind: 'drop', x: 160, z: 3600, alt: 0, r: 55, name: 'Cedar Farm' },
      { kind: 'fuel', x: -60, z: 5200, alt: 120, r: 22 },
      { kind: 'ring', x: 90, z: 6100, alt: 100, r: 25 },
      { kind: 'runway', x: 0, z: 7800, alt: 0, length: 520, width: 34, name: 'Riverside Strip' },
    ],
  },
  {
    name: 'Route 3 · The storm line to Harbor Strip',
    brief: 'Storm cells sit on the course. Slip between them, mind the gusts, and put her down at Harbor Strip.',
    wind: 5.2,
    gust: 4.4,
    parcel: true,
    objects: [
      { kind: 'ring', x: 0, z: 1500, alt: 130, r: 24 },
      { kind: 'storm', x: 60, z: 2900, alt: 150, r: 190 },
      { kind: 'storm', x: -320, z: 3900, alt: 170, r: 210 },
      { kind: 'drop', x: -180, z: 4800, alt: 0, r: 55, name: 'Harbor Farm' },
      { kind: 'storm', x: 240, z: 5800, alt: 140, r: 180 },
      { kind: 'fuel', x: 0, z: 6600, alt: 110, r: 22 },
      { kind: 'ring', x: -60, z: 7300, alt: 95, r: 24 },
      { kind: 'runway', x: 0, z: 9200, alt: 0, length: 560, width: 36, name: 'Harbor Strip' },
    ],
  },
];
