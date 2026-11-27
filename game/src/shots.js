// The screenshot scenes behind ?shot=approach|rings|storm|end. Each stages a real world and
// flies it forward with the autopilot below — the same control shape a player's keys produce —
// for a fixed number of fixed steps, so a scene is a true frame of the game, reproducible
// from its seed. The starter's ?shot=start title pose is kept as 'start' for completeness.

import { STEP } from './config.js';
import { SCREEN_DEBRIEF, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createWorld, PHASE_FLIGHT } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * A steady-handed pilot: full throttle and rotate on the roll, then a proportional steer
 * toward the next objective — rings at their centre, the parcel released a plane-length
 * early, and a long shallow final onto the strip with a flare at the fence.
 */
export function pilotControl(world) {
  const s = world.state;
  const p = s.plane;
  const c = { sideways: 0, pitch: 0, throttleDelta: 0, drop: false, confirm: false };
  if (s.phase === 'ground') {
    c.throttleDelta = 1;
    if (p.speed > 31) c.pitch = 0.85;
    return c;
  }
  if (s.phase !== PHASE_FLIGHT) return c;
  const obj = world.nextObjective();
  let tx = 0;
  let tz = p.z + 1200;
  let talt = 130;
  let targetSpeed = 47;
  let onFinal = false;
  if (obj) {
    tx = obj.x;
    tz = obj.z;
    if (obj.kind === 'runway') {
      const dz = obj.z - p.z;
      talt = Math.max(0, Math.min(120, dz * 0.08));
      targetSpeed = dz < 520 ? 37 : 44;
      onFinal = dz < 210; // once on short final, stay in sink-hold until the wheels meet grass
    } else if (obj.kind === 'drop') {
      talt = 82;
    } else {
      talt = obj.alt;
    }
  }
  const desired = Math.atan2(tx - p.x, Math.max(24, tz - p.z));
  c.sideways = clamp((desired - p.heading) * 1.9, -1, 1);
  if (onFinal) {
    // Short final: hold a steady sink rate (easing off in the flare) instead of chasing
    // altitude — a proportional chase floats forever a whisker above the grass.
    const lift = clamp((p.speed - 27) / 16, 0.15, 1);
    const sink = p.alt < 3 ? 1.0 : 1.9;
    c.pitch = clamp(-sink / (11 * lift), -0.6, 0);
  } else {
    c.pitch = clamp((talt - p.alt) * (obj && obj.kind === 'runway' ? 0.05 : 0.022), -0.8, 0.8);
  }
  const speedErr = targetSpeed - p.speed;
  c.throttleDelta = Math.abs(speedErr) > 1.5 ? clamp(speedErr * 0.3, -1, 1) : clamp(speedErr * 0.05, -1, 1);
  if (s.parcel === 'aboard') {
    const zone = s.objects.find((o) => o.kind === 'drop' && o.status === 'pending');
    if (zone && zone.z - p.z < 80 && zone.z - p.z > 26 && Math.abs(zone.x - p.x) < 30 && p.alt < 115) c.drop = true;
  }
  return c;
}

function flySteps(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) world.step(STEP, pilotControl(world));
}

function airborne(world, { x, z, alt, speed, throttle }) {
  const p = world.state.plane;
  p.x = x; p.z = z; p.alt = alt; p.speed = speed; p.throttle = throttle;
  p.onGround = false;
  world.state.phase = PHASE_FLIGHT;
}

/** Stage the named scene; returns { world, screen, time } for drawScene. */
export function stageShot(name, seed = 1) {
  if (name === 'approach') {
    const world = createWorld(0, seed);
    for (const o of world.state.objects) if (o.kind !== 'runway') o.status = 'taken';
    world.state.ringsTaken = world.state.ringsTotal;
    world.state.score = 660;
    world.state.fuel = 38;
    airborne(world, { x: 9, z: 5440, alt: 92, speed: 38, throttle: 0.32 });
    flySteps(world, 7.4);
    return { world, screen: SCREEN_PLAY, time: world.state.time };
  }
  if (name === 'rings') {
    const world = createWorld(0, seed);
    world.state.objects[0].status = 'taken';
    world.state.ringsTaken = 1;
    world.state.score = 150;
    world.state.fuel = 74;
    airborne(world, { x: 52, z: 1960, alt: 146, speed: 47, throttle: 0.55 });
    flySteps(world, 4.4);
    return { world, screen: SCREEN_PLAY, time: world.state.time };
  }
  if (name === 'storm') {
    const world = createWorld(2, seed);
    world.state.objects[0].status = 'taken';
    world.state.ringsTaken = 1;
    world.state.score = 210;
    world.state.fuel = 52;
    world.state.damage = 34;
    airborne(world, { x: -30, z: 2480, alt: 152, speed: 47, throttle: 0.58 });
    flySteps(world, 3.6);
    const cell = world.state.objects.find((o) => o.kind === 'storm');
    if (cell) cell.flash = 1;
    world.state.lightning = 0.85;
    return { world, screen: SCREEN_PLAY, time: world.state.time };
  }
  if (name === 'end') {
    const world = createWorld(0, seed);
    let guard = 0;
    while (!world.state.finished && guard < 34000) {
      world.step(STEP, pilotControl(world));
      guard += 1;
    }
    return { world, screen: SCREEN_DEBRIEF, time: world.state.time + 0.6 };
  }
  // 'start' and anything else: the title over the home strip at dawn.
  const world = createWorld(0, seed);
  world.state.plane.throttle = 0.12;
  return { world, screen: SCREEN_TITLE, time: 2.2 };
}
