// Sky Courier's entry point: wires the canvas, keyboard and sound to the world, runs the
// fixed-step simulation behind title → flying → debrief, and — when the page is opened with
// ?shot=<scene> — stages that scene deterministically instead, for the maker's screenshots.

import { STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawScene, SCREEN_DEBRIEF, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, PHASE_LANDED } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
if (params.has('shot')) {
  // Screenshot mode: stage the scene, draw it twice (the second frame settles the prop blur
  // and shadow), then tell the capture tool the frame is ready.
  const { world, screen, time } = stageShot(params.get('shot'), Number(params.get('seed') || 1));
  const ui = { screen, flashes: [], totalScore: screen === SCREEN_DEBRIEF ? world.state.score : 0 };
  drawScene(ctx, world, ui, time);
  drawScene(ctx, world, ui, time + 0.05);
  window.__shotReady = true;
} else {
  const input = createInput(window);
  const audio = createAudio();
  let routeIndex = 0;
  let world = createWorld(routeIndex, 1);
  let screen = SCREEN_TITLE;
  let totalScore = 0;
  let counted = false;
  let finishTimer = 0;
  const flashes = [];
  let last = performance.now();
  let acc = 0;

  function startRoute(index) {
    routeIndex = index;
    world = createWorld(routeIndex, 1 + index);
    screen = SCREEN_PLAY;
    counted = false;
    finishTimer = 0;
    flashes.length = 0;
  }

  function onEvents(events) {
    const t = world.state.time;
    for (const e of events) {
      if (e === 'ring') { audio.ring(); flashes.push({ text: 'RING +150', until: t + 1.6 }); }
      else if (e === 'fuel') { audio.fuel(); flashes.push({ text: 'FUEL +30', until: t + 1.6 }); }
      else if (e === 'drop') audio.drop();
      else if (e === 'parcelDown') {
        if (world.state.dropScore > 0) flashes.push({ text: `DROP +${world.state.dropScore}`, until: t + 1.8 });
        else flashes.push({ text: 'PARCEL LOST', until: t + 1.8 });
      } else if (e === 'thunder') audio.thunder();
      else if (e === 'landed') { audio.fanfare(); flashes.push({ text: `TOUCHDOWN +${world.state.landingScore}`, until: t + 2 }); }
      else if (e === 'thud' || e === 'crash') audio.thud();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const control = input.read();
    if (control.confirm) audio.unlock();

    if (screen === SCREEN_TITLE) {
      if (control.confirm) startRoute(routeIndex);
    } else if (screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        onEvents(world.step(STEP, control));
        acc -= STEP;
        if (world.state.finished) break;
      }
      if (world.state.finished) {
        finishTimer += dt;
        if (finishTimer > 1.5) {
          if (!counted) { totalScore += world.state.score; counted = true; }
          screen = SCREEN_DEBRIEF;
        }
      }
    } else if (screen === SCREEN_DEBRIEF) {
      if (control.confirm) {
        startRoute(world.state.phase === PHASE_LANDED ? (routeIndex + 1) % 3 : routeIndex);
      }
    }

    audio.update(world.state.plane.throttle, world.state.plane.speed, screen === SCREEN_PLAY, input.state.muted);
    drawScene(ctx, world, { screen, flashes: flashes.map((f) => ({ text: f.text, until: f.until - 0 })), totalScore }, world.state.time || now / 1000);
    // Flashes age against the world clock in flight and the wall clock on menus.
    for (let i = flashes.length - 1; i >= 0; i -= 1) if (flashes[i].until < world.state.time) flashes.splice(i, 1);
  }
  requestAnimationFrame(frame);
}
