// Scene composition: sky, farmland, the route's objects and the plane, the cockpit over it,
// and the three screens (title, flying, debrief) the game moves between. Everything is drawn
// from world state alone, so a screenshot scene is just a world staged and drawn once.

import { PALETTE, VIEW } from './config.js';
import { drawCockpit } from './cockpit.js';
import { drawObjects, drawPlane } from './plane.js';
import { drawGround, drawSky, makeView } from './terrain.js';
import { PHASE_LANDED } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_DEBRIEF = 'debrief';

function card(ctx, w, h) {
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2 - 30;
  ctx.fillStyle = 'rgba(18,24,29,0.86)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return { x, y };
}

/**
 * Draw one frame. ui: { screen, flashes: [{text, until}], totalScore }.
 * objective info is derived here from the world so every caller agrees.
 */
export function drawScene(ctx, world, ui, time) {
  const state = world.state;
  const view = makeView(state);
  state._view = view;

  drawSky(ctx, view, state);
  drawGround(ctx, view, state);
  drawObjects(ctx, view, state, time);
  drawPlane(ctx, state, time);

  // Lightning washes the whole scene for a frame or two.
  if (state.lightning > 0.05) {
    ctx.fillStyle = `rgba(240,244,255,${state.lightning * 0.22})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  const objective = describeObjective(world);
  if (ui.screen !== SCREEN_TITLE) drawCockpit(ctx, state, objective, time);
  else drawCockpit(ctx, state, objective, time); // the panel stays lit behind the title card

  // Centre flashes: RING +150 and friends, fading as they age.
  ctx.textAlign = 'center';
  for (const f of ui.flashes) {
    const age = f.until - time;
    if (age < 0 || age > 1.6) continue;
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillStyle = `rgba(255,211,77,${Math.min(1, age)})`;
    ctx.fillText(f.text, VIEW.width / 2, 210 - (1.6 - age) * 22);
  }

  if (ui.screen === SCREEN_TITLE) drawTitle(ctx, state, time);
  if (ui.screen === SCREEN_DEBRIEF) drawDebrief(ctx, state, ui);
}

function describeObjective(world) {
  const state = world.state;
  const obj = world.nextObjective();
  if (!obj) return null;
  const p = state.plane;
  const dx = obj.x - p.x;
  const dz = obj.z - p.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, dz);
  const label = obj.kind === 'runway' ? `LAND · ${obj.name.toUpperCase()}`
    : obj.kind === 'drop' ? `DROP · ${obj.name.toUpperCase()}`
      : obj.kind === 'fuel' ? 'FUEL RING'
        : 'GOLD RING';
  return { label, dist, relBearing: bearing - p.heading };
}

function drawTitle(ctx, state, time) {
  const { x, y } = card(ctx, 700, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.fillText('SKY COURIER', VIEW.width / 2, y + 78);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillText('Rings, parcels and one good landing over the Hartley valley.', VIEW.width / 2, y + 112);
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText(state.route.name.toUpperCase(), VIEW.width / 2, y + 152);
  ctx.fillStyle = 'rgba(245,239,224,0.9)';
  ctx.font = '14px system-ui, sans-serif';
  wrapText(ctx, state.route.brief, VIEW.width / 2, y + 178, 540, 20);
  ctx.font = '13.5px ui-monospace, Menlo, monospace';
  ctx.fillStyle = 'rgba(245,239,224,0.75)';
  const lines = [
    'W / S — throttle      ↑ / ↓ — climb & descend',
    '← / → or A / D — bank and turn (or steer with the mouse)',
    'SPACE — drop the parcel      ENTER — fly      M — sound',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 252 + i * 24));
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = Math.sin(time * 2.6) > -0.3 ? '#7dd87d' : 'rgba(125,216,125,0.35)';
  ctx.fillText('PRESS ENTER OR CLICK TO FLY', VIEW.width / 2, y + 356);
  void x;
}

function drawDebrief(ctx, state, ui) {
  const { y } = card(ctx, 560, 430);
  ctx.textAlign = 'center';
  const delivered = state.phase === PHASE_LANDED;
  ctx.fillStyle = delivered ? '#7dd87d' : PALETTE.lampRed;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(delivered ? 'DELIVERY COMPLETE' : 'SORTIE OVER', VIEW.width / 2, y + 58);
  ctx.fillStyle = 'rgba(245,239,224,0.92)';
  ctx.font = 'italic 14.5px system-ui, sans-serif';
  wrapText(ctx, state.verdict, VIEW.width / 2, y + 88, 480, 19);

  const rows = [
    [`Rings threaded`, `${state.ringsTaken} of ${state.ringsTotal}`, state.ringsTaken * 150],
    [`Parcel drop`, state.parcel === 'none' ? '— no parcel carried' : state.dropScore > 0 ? 'on the target' : 'lost', state.dropScore],
    [`Landing`, state.landingScore > 0 ? 'on the strip' : '—', state.landingScore],
    [`Fuel saved bonus`, `${Math.round(state.fuel)} in the tank`, state.fuelBonus],
  ];
  ctx.font = '15px system-ui, sans-serif';
  rows.forEach(([label, note, pts], i) => {
    const ry = y + 138 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(label, VIEW.width / 2 - 230, ry);
    ctx.fillStyle = 'rgba(245,239,224,0.6)';
    ctx.fillText(note, VIEW.width / 2 - 60, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd34d';
    ctx.font = '700 15px ui-monospace, Menlo, monospace';
    ctx.fillText(pts > 0 ? `+${pts}` : '0', VIEW.width / 2 + 230, ry);
    ctx.font = '15px system-ui, sans-serif';
  });
  ctx.strokeStyle = 'rgba(245,239,224,0.25)';
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 230, y + 282);
  ctx.lineTo(VIEW.width / 2 + 230, y + 282);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('SORTIE SCORE', VIEW.width / 2 - 230, y + 314);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd34d';
  ctx.font = '800 22px ui-monospace, Menlo, monospace';
  ctx.fillText(String(state.score), VIEW.width / 2 + 230, y + 314);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245,239,224,0.75)';
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.fillText(`Hull ${Math.round(100 - state.damage)}% · Fuel ${Math.round(state.fuel)}% · All routes total ${ui.totalScore}`, VIEW.width / 2, y + 348);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#7dd87d';
  ctx.fillText(delivered ? 'ENTER — NEXT ROUTE' : 'ENTER — FLY IT AGAIN', VIEW.width / 2, y + 392);
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      line = word;
      yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, cx, yy);
  return yy;
}
