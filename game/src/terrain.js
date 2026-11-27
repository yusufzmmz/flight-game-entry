// The world seen from the cockpit: dawn sky, a sun, mountain ridges, drifting clouds, and the
// patchwork farmland below — fields, a winding river, a lane, trees and farmhouses — all
// projected from the plane's position so the ground streams past as she flies.

import { DRAW_DISTANCE, FOCAL, PALETTE, VIEW } from './config.js';
import { hash2 } from './random.js';

/** Screen geometry for one frame: where the horizon sits and where the view centre is. */
export function makeView(state) {
  const p = state.plane;
  const cx = VIEW.width / 2 - p.bank * 1.1; // the world leans a little against the bank
  const horizon = VIEW.height * 0.42 + (p.onGround ? 6 : Math.max(-26, Math.min(34, -p.climb * 2.4)));
  return { cx, horizon };
}

/** Project a world point (x east, z north, alt up) to screen space; null when behind/too far. */
export function project(view, plane, x, z, alt) {
  const dz = z - plane.z;
  if (dz < 6 || dz > DRAW_DISTANCE) return null;
  const scale = FOCAL / dz;
  return {
    x: view.cx + (x - plane.x) * scale,
    y: view.horizon + (plane.alt - alt) * scale,
    scale,
    dz,
  };
}

/** The river's centreline: a slow sine meander east of the course, in world metres. */
export function riverX(z) {
  return 620 + Math.sin(z * 0.00042) * 420 + Math.sin(z * 0.0016) * 90;
}

export function drawSky(ctx, view, state) {
  const g = ctx.createLinearGradient(0, 0, 0, view.horizon + 60);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, view.horizon + 60);

  // Sun, low in the east (to the right of the course).
  const sunX = VIEW.width * 0.78;
  const sunY = view.horizon - 120;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, PALETTE.sunCore);
  glow.addColorStop(0.25, PALETTE.sun);
  glow.addColorStop(1, 'rgba(255,217,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();

  // Two mountain ridges resting on the horizon.
  ridge(ctx, view.horizon, 46, 0.0009, 3.1, PALETTE.mountainFar);
  ridge(ctx, view.horizon, 26, 0.0016, 8.7, PALETTE.mountainNear);

  // Clouds: soft lit ellipses at fixed world spots, drifting with the wind.
  ctx.save();
  for (let i = 0; i < 14; i += 1) {
    const cz = state.plane.z + 900 + i * 640 + hash2(i, 3) * 300;
    const cxw = (hash2(i, 5) - 0.5) * 5200 + state.windNow * state.time * 0.4;
    const pt = project(view, state.plane, cxw, cz, 330 + hash2(i, 7) * 160);
    if (!pt) continue;
    cloud(ctx, pt.x, pt.y, 340 * pt.scale, 0.5 + hash2(i, 11) * 0.3);
  }
  ctx.restore();
}

function ridge(ctx, horizon, height, freq, phase, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let x = 0; x <= VIEW.width; x += 16) {
    const n = Math.sin(x * freq + phase) * 0.6 + Math.sin(x * freq * 2.7 + phase * 2) * 0.4;
    ctx.lineTo(x, horizon - height * (0.55 + n * 0.45));
  }
  ctx.lineTo(VIEW.width, horizon + 2);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, w, alpha) {
  ctx.fillStyle = `rgba(250,244,235,${alpha})`;
  for (const [ox, oy, r] of [[0, 0, 0.32], [-0.3, 0.05, 0.22], [0.3, 0.06, 0.24], [0.05, -0.1, 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(x + ox * w, y + oy * w, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(214,190,170,${alpha * 0.5})`;
  ctx.beginPath();
  ctx.ellipse(x, y + w * 0.1, w * 0.34, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

const CELL = 170; // metres per field

export function drawGround(ctx, view, state) {
  const p = state.plane;
  // Base wash below the horizon so no gap ever shows.
  const g = ctx.createLinearGradient(0, view.horizon, 0, VIEW.height);
  g.addColorStop(0, '#87975c');
  g.addColorStop(1, '#6d8148');
  ctx.fillStyle = g;
  ctx.fillRect(0, view.horizon, VIEW.width, VIEW.height - view.horizon);

  // Field bands: step the distance down geometrically; each band is one slice of world,
  // thin at the horizon and deep nearby, so the patchwork reads at every altitude.
  const camAlt = Math.max(p.alt, 2.5);
  let dzFar = DRAW_DISTANCE;
  while (dzFar > 2.2) {
    const dzNear = dzFar * 0.86;
    const yFar = view.horizon + (camAlt * FOCAL) / dzFar;
    const yNear = view.horizon + (camAlt * FOCAL) / dzNear;
    if (yFar < VIEW.height) {
      const dzMid = (dzFar + dzNear) / 2;
      const wz = p.z + dzMid;
      const cellZ = Math.floor(wz / CELL);
      const scale = FOCAL / dzMid;
      const halfSpan = (VIEW.width / 2 + 90) / scale;
      const x0 = Math.floor((p.x - halfSpan) / CELL);
      const x1 = Math.floor((p.x + halfSpan) / CELL);
      for (let cellX = x0; cellX <= x1; cellX += 1) {
        const wx = cellX * CELL;
        const sxA = view.cx + (wx - p.x) * scale;
        const sxB = view.cx + (wx + CELL - p.x) * scale;
        const h = hash2(cellX, cellZ);
        let color = PALETTE.fields[Math.floor(h * PALETTE.fields.length)];
        if (h > 0.86) color = PALETTE.ploughed;
        // The river and the lane override the field they cross.
        const midX = wx + CELL / 2;
        if (Math.abs(midX - riverX(wz)) < 95) color = PALETTE.river;
        else if (Math.abs(midX - riverX(wz)) < 150) color = PALETTE.riverBank;
        if (Math.abs(midX + 420 - Math.sin(wz * 0.0003) * 160) < 26) color = PALETTE.road;
        ctx.fillStyle = color;
        ctx.fillRect(sxA - 1, yFar, sxB - sxA + 2, yNear - yFar + 1.5);
      }
    }
    dzFar = dzNear;
  }

  drawTreesAndFarms(ctx, view, state);
}

/** Trees and farmhouses at seeded spots near the course, drawn far to near. */
function drawTreesAndFarms(ctx, view, state) {
  const p = state.plane;
  const items = [];
  const zStart = Math.floor(p.z / 130);
  for (let i = 0; i < 46; i += 1) {
    const cell = zStart + i;
    const x = (hash2(cell, 21) - 0.5) * 2600;
    if (Math.abs(x) < 60) continue; // keep the course line clear
    const pt = project(view, p, x, cell * 130 + hash2(cell, 23) * 90, 0);
    if (pt && pt.dz > 40) items.push({ pt, cell, x }); // nothing looms huge right at the camera
  }
  items.sort((a, b) => b.pt.dz - a.pt.dz);
  for (const { pt, cell } of items) {
    const s = pt.scale;
    if (hash2(cell, 29) > 0.82) {
      // A farmhouse: white walls, red roof, a barn beside it.
      const w = 26 * s, h = 15 * s;
      if (w < 2) continue;
      ctx.fillStyle = '#efe7d6';
      ctx.fillRect(pt.x - w / 2, pt.y - h, w, h);
      ctx.fillStyle = PALETTE.planeRed;
      ctx.beginPath();
      ctx.moveTo(pt.x - w * 0.62, pt.y - h);
      ctx.lineTo(pt.x, pt.y - h * 1.7);
      ctx.lineTo(pt.x + w * 0.62, pt.y - h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a34a38';
      ctx.fillRect(pt.x + w * 0.7, pt.y - h * 0.8, w * 0.7, h * 0.8);
    } else {
      // A tree: trunk and two blobs of canopy.
      const h = 21 * s;
      if (h < 2) continue;
      ctx.fillStyle = '#6b4a2c';
      ctx.fillRect(pt.x - s, pt.y - h * 0.4, 2 * s, h * 0.4);
      ctx.fillStyle = hash2(cell, 31) > 0.5 ? PALETTE.tree : PALETTE.treeDark;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - h * 0.72, h * 0.34, 0, Math.PI * 2);
      ctx.arc(pt.x + h * 0.2, pt.y - h * 0.5, h * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
