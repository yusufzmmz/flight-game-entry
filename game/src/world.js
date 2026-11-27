// The simulation: one courier plane, its engine, fuel and frame, the wind over the fields,
// and the route's rings, storm cells, parcel target and home strip. step() advances the world
// by a fixed dt under a control object and returns the events that happened (for sound).

import { PLANE, ROUTES, SCORE, WORLD } from './config.js';
import { mulberry32, noise1 } from './random.js';

export const PHASE_GROUND = 'ground'; // on the home strip, rolling or still
export const PHASE_FLIGHT = 'flight';
export const PHASE_LANDED = 'landed'; // touched down on the strip; rolling out
export const PHASE_DOWN = 'down'; // put down in a field: alive, route failed
export const PHASE_CRASHED = 'crashed';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function createWorld(routeIndex, seed = 1) {
  const route = ROUTES[routeIndex % ROUTES.length];
  const rng = mulberry32(seed * 100003 + routeIndex * 977 + 17);
  const objects = route.objects.map((o) => ({ ...o, status: 'pending', flash: 0 }));

  const state = {
    route,
    routeIndex,
    objects,
    time: 0,
    phase: PHASE_GROUND,
    finished: false,
    plane: {
      x: 0, z: -40, alt: 0, speed: 0, heading: 0, bank: 0, climb: 0, throttle: 0,
      onGround: true,
    },
    fuel: PLANE.startFuel,
    damage: 0,
    score: 0,
    parcel: route.parcel ? 'aboard' : 'none', // aboard | falling | done
    parcelPos: { x: 0, z: 0, alt: 0, vy: 0 },
    dropScore: 0,
    landingScore: 0,
    fuelBonus: 0,
    ringsTaken: 0,
    ringsTotal: objects.filter((o) => o.kind === 'ring').length,
    windNow: 0, // m/s across the course, + pushes east
    stalled: false,
    shake: 0,
    lightning: 0, // 0..1 flash brightness for the renderer
    verdict: '',
  };

  /** The next thing the pilot should aim at: a pending ring, the drop, or the strip. */
  function nextObjective() {
    let best = null;
    for (const o of objects) {
      if (o.status !== 'pending') continue;
      if (o.kind === 'storm') continue;
      if (best === null || o.z < best.z) best = o;
    }
    return best;
  }

  function finishWith(verdict) {
    state.finished = true;
    state.verdict = verdict;
    state.fuelBonus = state.phase === PHASE_LANDED ? Math.round(Math.min(120, state.fuel * 1.2)) : 0;
    state.score += state.fuelBonus;
  }

  function step(dt, control) {
    const events = [];
    const p = state.plane;
    if (state.finished) return events;
    state.time += dt;

    // --- wind: a slow veer plus gusts that swell and fade -------------------
    const veer = noise1(state.time * 0.05 + seed) * 2 - 1;
    const gust = Math.max(0, noise1(state.time * 0.23 + seed * 3.7) - 0.42) * 2.4;
    state.windNow = veer * route.wind * 0.5 + Math.sign(veer || 1) * (route.wind * 0.4 + gust * route.gust);

    // --- throttle and fuel --------------------------------------------------
    const engineOut = state.fuel <= 0;
    p.throttle = clamp(p.throttle + control.throttleDelta * PLANE.throttleRate * dt, 0, 1);
    const throttle = engineOut ? 0 : p.throttle;
    if (!p.onGround || throttle > 0.03) {
      state.fuel = Math.max(0, state.fuel - (0.22 + throttle) * PLANE.fuelBurnPerSecond * dt);
    }

    // --- bank and heading ----------------------------------------------------
    const targetBank = control.sideways * PLANE.maxBankDeg;
    p.bank = lerp(p.bank, targetBank, clamp(dt * 3.2, 0, 1));
    const turnRate = Math.sin((p.bank * Math.PI) / 180) * 0.5 * Math.min(1, p.speed / 45 + 0.3);
    p.heading = clamp(p.heading + turnRate * dt, -1.2, 1.2);

    // --- speed: thrust against drag, climbs cost speed -----------------------
    const thrust = throttle * 9.5;
    const drag = 0.0021 * p.speed * p.speed;
    if (p.onGround && state.phase === PHASE_GROUND) {
      p.speed = Math.max(0, p.speed + (thrust * 0.62 - 0.55 - 0.004 * p.speed * p.speed) * dt);
    } else if (state.phase === PHASE_LANDED) {
      p.speed = Math.max(0, p.speed - 6.5 * dt);
      if (p.speed <= 0.4) { p.speed = 0; finishWith('Delivered. The strip crew waves you in.'); }
    } else {
      p.speed = clamp(p.speed + (thrust - drag - p.climb * 0.5) * dt, 0, PLANE.maxSpeed + 18);
      if (engineOut) p.speed = Math.max(30, p.speed - 1.1 * dt); // a dead engine glides
    }

    // --- climb and altitude ---------------------------------------------------
    state.stalled = false;
    if (!p.onGround) {
      const lift = clamp((p.speed - PLANE.stallSpeed) / 16, 0, 1);
      let wanted = control.pitch * PLANE.maxClimb * lift;
      if (p.speed < PLANE.stallSpeed) {
        state.stalled = true;
        wanted = -2 - (PLANE.stallSpeed - p.speed) * 0.85; // the nose drops away
      }
      if (engineOut) wanted = Math.min(wanted, (p.speed - 50) * 0.12);
      if (state.damage >= 100) wanted = -11;
      p.climb = lerp(p.climb, wanted, clamp(dt * 2.1, 0, 1));
      p.alt += p.climb * dt;
      if (p.alt > WORLD.ceiling) { p.alt = WORLD.ceiling; p.climb = Math.min(p.climb, 0); }
    } else if (state.phase === PHASE_GROUND) {
      // Rolling: back pressure at rotate speed lifts her off.
      if (p.speed > PLANE.rotateSpeed && control.pitch > 0.25) {
        p.onGround = false;
        state.phase = PHASE_FLIGHT;
        p.climb = 2.2;
        p.alt = 1.5; // pop her off the grass so the touchdown check below cannot fire this step
        events.push('liftoff');
      }
    }

    // --- travel ----------------------------------------------------------------
    const prevZ = p.z;
    p.x += Math.sin(p.heading) * p.speed * dt + (p.onGround ? 0 : state.windNow * dt);
    p.z += Math.cos(p.heading) * p.speed * dt;

    // --- storm cells: turbulence, downdraughts, lightning damage ----------------
    let turbulence = 0;
    for (const o of objects) {
      if (o.kind !== 'storm') continue;
      const d = Math.hypot(p.x - o.x, p.z - o.z);
      o.flash = Math.max(0, o.flash - dt * 2.4);
      if (!p.onGround && d < o.r && p.alt < 280) {
        const depth = 1 - d / o.r;
        turbulence = Math.max(turbulence, depth);
        p.alt -= depth * 3.4 * dt;
        if (d < o.r * 0.55) {
          state.damage = Math.min(100, state.damage + dt * 6.5);
          if (o.flash <= 0 && rng() < dt * 1.6) { o.flash = 1; state.lightning = 1; events.push('thunder'); }
        }
      }
    }
    state.lightning = Math.max(0, state.lightning - dt * 3);
    const buffet = state.stalled ? clamp((PLANE.stallSpeed - p.speed) / PLANE.stallSpeed, 0, 1) * 0.7 : 0;
    state.shake = clamp(turbulence * 0.9 + buffet + (p.onGround && p.speed > 4 ? 0.08 : 0), 0, 1);

    // --- rings and fuel rings ----------------------------------------------------
    for (const o of objects) {
      if ((o.kind !== 'ring' && o.kind !== 'fuel') || o.status !== 'pending') continue;
      if (prevZ < o.z && p.z >= o.z) {
        const radial = Math.hypot(p.x - o.x, p.alt - o.alt);
        if (radial < o.r) {
          o.status = 'taken';
          if (o.kind === 'ring') { state.ringsTaken += 1; state.score += SCORE.ring; events.push('ring'); }
          else { state.fuel = Math.min(PLANE.fuelCapacity, state.fuel + 30); state.score += SCORE.fuelRing; events.push('fuel'); }
        } else {
          o.status = 'missed';
        }
      }
    }

    // --- the parcel ----------------------------------------------------------------
    if (control.drop && state.parcel === 'aboard' && state.phase === PHASE_FLIGHT) {
      state.parcel = 'falling';
      state.parcelPos = { x: p.x, z: p.z, alt: p.alt, vy: p.climb };
      events.push('drop');
    }
    if (state.parcel === 'falling') {
      const pp = state.parcelPos;
      pp.vy -= 21 * dt;
      pp.alt += pp.vy * dt;
      pp.z += p.speed * 0.55 * dt;
      pp.x += state.windNow * dt * 1.4;
      if (pp.alt <= 0) {
        pp.alt = 0;
        state.parcel = 'done';
        const zone = objects.find((o) => o.kind === 'drop');
        if (zone) {
          const dist = Math.hypot(pp.x - zone.x, pp.z - zone.z);
          if (dist < zone.r) {
            state.dropScore = Math.round(SCORE.dropPerfect * (1 - (dist / zone.r) * 0.72));
            zone.status = 'taken';
          } else if (dist < zone.r * 2.3) {
            state.dropScore = 60;
            zone.status = 'taken';
          } else {
            zone.status = 'missed';
          }
          state.score += state.dropScore;
          events.push('parcelDown');
        }
      }
    }

    // --- touchdown: wheels meet ground (a whisker of tolerance, as ground effect gives) ----
    if (!p.onGround && p.alt <= 0.02) {
      p.alt = 0;
      const strip = objects.find((o) => o.kind === 'runway');
      const sink = Math.max(-p.climb, 0.3);
      const onStrip = strip && Math.abs(p.x - strip.x) <= strip.width / 2 + 4 && p.z >= strip.z - 30 && p.z <= strip.z + strip.length;
      if (onStrip && p.speed <= 50 && sink <= 7.5 && state.damage < 100) {
        const centre = 1 - Math.abs(p.x - strip.x) / (strip.width / 2 + 4);
        const sinkPart = 1 - sink / 7.5;
        const speedPart = 1 - Math.max(0, p.speed - 33) / 17;
        state.landingScore = Math.round(SCORE.landingPerfect * (0.45 * centre + 0.35 * sinkPart + 0.2 * speedPart));
        state.score += state.landingScore;
        state.phase = PHASE_LANDED;
        p.onGround = true;
        p.climb = 0;
        events.push('landed');
      } else if (onStrip) {
        // Too fast or too steep for the strip: bounce off it, hard.
        state.damage = Math.min(100, state.damage + 16 + Math.max(0, sink - 7.5) * 4 + Math.max(0, p.speed - 50) * 0.5);
        p.alt = 1.5;
        p.climb = 3.2;
        events.push('thud');
        if (state.damage >= 100) { state.phase = PHASE_CRASHED; p.onGround = true; finishWith('She broke up on the strip. The crew chief shakes his head.'); }
      } else if (p.speed <= 38 && sink <= 5.5 && state.damage < 100) {
        state.damage = Math.min(100, state.damage + 24);
        state.phase = PHASE_DOWN;
        p.onGround = true;
        p.climb = 0;
        events.push('thud');
        finishWith('Down in a field, whole but stuck fast. The parcel will have to wait.');
      } else {
        state.phase = PHASE_CRASHED;
        state.damage = 100;
        p.onGround = true;
        p.climb = 0;
        events.push('crash');
        finishWith('That was an arrival, not a landing. The courier is done for today.');
      }
    }
    return events;
  }

  return { state, step, nextObjective };
}
