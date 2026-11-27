// The aeroplane herself, drawn from the chase view: a cream-and-crimson taildragger with a
// blurred prop, a glinting canopy and nav lights, leaning with her bank and smoking when hurt.
// Also draws the world objects the pilot flies at: rings, storm cells, the parcel and strips.

import { PALETTE } from './config.js';
import { project } from './terrain.js';

/** Where the plane sits on screen: centre-low, leaning against the bank, bobbing with pitch. */
export function planeScreenPos(state) {
  const p = state.plane;
  return {
    x: 640 + p.bank * 0.9,
    y: 505 + Math.max(-16, Math.min(22, -p.climb * 1.5)) + (p.onGround ? 26 : 0),
    size: 300,
  };
}

export function drawPlane(ctx, state, time) {
  const p = state.plane;
  const pos = planeScreenPos(state);
  const shakeX = state.shake > 0.02 ? (Math.sin(time * 61) + Math.sin(time * 47)) * state.shake * 3.4 : 0;
  const shakeY = state.shake > 0.02 ? Math.cos(time * 55) * state.shake * 2.6 : 0;

  // Ground shadow first, projected straight below the plane.
  if (!p.onGround && p.alt < 190) {
    const view = state._view;
    if (view) {
      const sh = project(view, p, p.x, p.z + 6, 0);
      if (sh) {
        const w = Math.max(14, 150 * sh.scale * 2.2);
        ctx.fillStyle = `rgba(30,40,20,${0.34 * (1 - p.alt / 190)})`;
        ctx.beginPath();
        ctx.ellipse(sh.x, sh.y, w, w * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.save();
  ctx.translate(pos.x + shakeX, pos.y + shakeY);
  ctx.rotate((p.bank * Math.PI) / 180 * 0.62);
  const s = pos.size / 300;

  // Damage smoke: a ragged grey trail when the frame is hurt.
  if (state.damage > 45) {
    const n = Math.floor((state.damage - 45) / 12);
    for (let i = 0; i < n + 2; i += 1) {
      const t = (time * 1.4 + i * 0.37) % 1;
      ctx.fillStyle = `rgba(52,50,48,${0.36 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(-10 * s - t * 60 * s, -26 * s - t * 46 * s, (6 + t * 22) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tailplane and fin (behind the fuselage from this view).
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath();
  ctx.moveTo(-14 * s, -34 * s);
  ctx.lineTo(0, -86 * s);
  ctx.lineTo(14 * s, -34 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeShade;
  ctx.fillRect(-52 * s, -40 * s, 104 * s, 9 * s);

  // Main wing: a broad tapered band, tips dropping with the perspective of the chase view.
  const wingGrad = ctx.createLinearGradient(0, -30 * s, 0, 26 * s);
  wingGrad.addColorStop(0, PALETTE.planeCream);
  wingGrad.addColorStop(1, '#d9c9a4');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-148 * s, 6 * s);
  ctx.lineTo(-40 * s, -14 * s);
  ctx.lineTo(40 * s, -14 * s);
  ctx.lineTo(148 * s, 6 * s);
  ctx.lineTo(132 * s, 20 * s);
  ctx.lineTo(-132 * s, 20 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeRed;
  ctx.fillRect(-148 * s, 4 * s, 26 * s, 12 * s);
  ctx.fillRect(122 * s, 4 * s, 26 * s, 12 * s);

  // Fuselage: a tapered body running away from the camera, engine cowling at the far end.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-26 * s, 26 * s);
  ctx.quadraticCurveTo(-30 * s, -20 * s, -13 * s, -52 * s);
  ctx.lineTo(13 * s, -52 * s);
  ctx.quadraticCurveTo(30 * s, -20 * s, 26 * s, 26 * s);
  ctx.quadraticCurveTo(0, 36 * s, -26 * s, 26 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeRed;
  ctx.fillRect(-27 * s, 8 * s, 54 * s, 8 * s);

  // Canopy with a sun glint.
  ctx.fillStyle = '#33566b';
  ctx.beginPath();
  ctx.ellipse(0, -30 * s, 13 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,220,0.85)';
  ctx.beginPath();
  ctx.ellipse(-4 * s, -38 * s, 4.5 * s, 7 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Propeller: a blurred disc at the nose (far end), spinning faster with throttle.
  const propAlpha = 0.13 + p.throttle * 0.1;
  ctx.fillStyle = `rgba(40,36,30,${propAlpha})`;
  ctx.beginPath();
  ctx.ellipse(0, -56 * s, 34 * s, 7.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const blade = (time * (6 + p.throttle * 30)) % Math.PI;
  ctx.strokeStyle = 'rgba(30,26,22,0.5)';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(Math.cos(blade) * -34 * s, -56 * s + Math.sin(blade) * 7 * s);
  ctx.lineTo(Math.cos(blade) * 34 * s, -56 * s - Math.sin(blade) * 7 * s);
  ctx.stroke();

  // Wheels and struts when she is on the ground or close to it.
  if (p.onGround || p.alt < 26) {
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(-16 * s, 22 * s); ctx.lineTo(-24 * s, 40 * s);
    ctx.moveTo(16 * s, 22 * s); ctx.lineTo(24 * s, 40 * s);
    ctx.stroke();
    ctx.fillStyle = '#22252a';
    ctx.beginPath();
    ctx.arc(-25 * s, 44 * s, 8 * s, 0, Math.PI * 2);
    ctx.arc(25 * s, 44 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nav lights: red left, green right, blinking white tail.
  ctx.fillStyle = '#ff4b3e';
  ctx.beginPath(); ctx.arc(-146 * s, 10 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#54e07a';
  ctx.beginPath(); ctx.arc(146 * s, 10 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill();
  if (Math.sin(time * 4.4) > 0.55) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -84 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  return pos;
}

/** Rings, fuel rings, storm cells, the drop target and the falling parcel, far to near. */
export function drawObjects(ctx, view, state, time) {
  const p = state.plane;
  const sorted = [...state.objects].sort((a, b) => b.z - a.z);
  for (const o of sorted) {
    if (o.kind === 'storm') drawStorm(ctx, view, state, o, time);
  }
  for (const o of sorted) {
    if (o.kind === 'runway') drawRunway(ctx, view, state, o);
    else if (o.kind === 'drop') drawDropZone(ctx, view, state, o, time);
    else if (o.kind === 'ring' || o.kind === 'fuel') drawRing(ctx, view, state, o, time);
  }
  // The parcel, tumbling down with its little parachute of drag.
  if (state.parcel === 'falling') {
    const pp = state.parcelPos;
    const pt = project(view, p, pp.x, pp.z, pp.alt);
    if (pt) {
      const s = Math.max(0.25, pt.scale);
      ctx.fillStyle = '#8a6844';
      ctx.fillRect(pt.x - 7 * s, pt.y - 5 * s, 14 * s, 11 * s);
      ctx.strokeStyle = '#5d4630';
      ctx.lineWidth = Math.max(1, 1.4 * s);
      ctx.strokeRect(pt.x - 7 * s, pt.y - 5 * s, 14 * s, 11 * s);
    }
  }
}

function drawRing(ctx, view, state, o, time) {
  const pt = project(view, state.plane, o.x, o.z, o.alt);
  if (!pt) return;
  const r = o.r * pt.scale;
  if (r < 3) return;
  const taken = o.status === 'taken';
  const missed = o.status === 'missed';
  const fuel = o.kind === 'fuel';
  ctx.save();
  ctx.globalAlpha = missed ? 0.3 : 0.96;
  ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.strokeStyle = taken ? '#7dd87d' : fuel ? '#ffb340' : '#ffd34d';
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, r * 0.88, 0, Math.PI * 2);
  ctx.stroke();
  if (fuel && !taken) {
    ctx.fillStyle = '#ffb340';
    ctx.font = `700 ${Math.max(10, r * 0.8)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('F', pt.x, pt.y);
  }
  ctx.restore();
}

function drawStorm(ctx, view, state, o, time) {
  const pt = project(view, state.plane, o.x, o.z, o.alt);
  if (!pt) return;
  const w = o.r * pt.scale * 2.1;
  if (w < 8) return;
  // Rain shaft.
  const ground = project(view, state.plane, o.x, o.z, 0);
  if (ground) {
    const grad = ctx.createLinearGradient(0, pt.y, 0, ground.y);
    grad.addColorStop(0, 'rgba(52,64,78,0.5)');
    grad.addColorStop(1, 'rgba(52,64,78,0.06)');
    ctx.fillStyle = grad;
    ctx.fillRect(pt.x - w * 0.36, pt.y, w * 0.72, ground.y - pt.y);
  }
  // The cell itself: stacked dark bellies with lit tops.
  for (const [ox, oy, r] of [[0, 0, 0.34], [-0.3, 0.08, 0.25], [0.3, 0.09, 0.27], [0.02, -0.13, 0.24], [-0.14, -0.06, 0.2]]) {
    ctx.fillStyle = '#46586a';
    ctx.beginPath();
    ctx.ellipse(pt.x + ox * w, pt.y + oy * w, r * w, r * w * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(226,222,214,0.32)';
  ctx.beginPath();
  ctx.ellipse(pt.x - w * 0.08, pt.y - w * 0.15, w * 0.13, w * 0.04, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lightning: a jagged bolt while the cell flashes.
  if (o.flash > 0.25) {
    ctx.strokeStyle = `rgba(255,244,170,${o.flash})`;
    ctx.lineWidth = Math.max(1.5, w * 0.012);
    ctx.beginPath();
    let bx = pt.x + w * 0.08, by = pt.y + w * 0.1;
    ctx.moveTo(bx, by);
    for (let i = 0; i < 4; i += 1) {
      bx += (i % 2 === 0 ? 1 : -1) * w * 0.03;
      by += w * 0.09;
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
  }
}

function drawRunway(ctx, view, state, o) {
  const p = state.plane;
  const near = project(view, p, o.x, o.z, 0);
  const far = project(view, p, o.x, o.z + o.length, 0);
  if (!far && p.z > o.z + o.length) return;
  const halfNear = ((o.width / 2) * (near ? near.scale : 3)) || 0;
  const farPt = far || { x: view.cx, y: view.horizon, scale: 0.02 };
  const halfFar = (o.width / 2) * farPt.scale;
  const yNear = near ? near.y : VIEW_BOTTOM;
  ctx.fillStyle = PALETTE.runway;
  ctx.beginPath();
  ctx.moveTo(farPt.x - halfFar, farPt.y);
  ctx.lineTo(farPt.x + halfFar, farPt.y);
  ctx.lineTo((near ? near.x : view.cx) + halfNear, yNear);
  ctx.lineTo((near ? near.x : view.cx) - halfNear, yNear);
  ctx.closePath();
  ctx.fill();
  // Threshold bar and centreline dashes.
  ctx.strokeStyle = PALETTE.runwayMark;
  const steps = 7;
  for (let i = 0; i < steps; i += 1) {
    const z = o.z + 26 + i * ((o.length - 60) / steps);
    const pt = project(view, p, o.x, z, 0);
    if (!pt) continue;
    ctx.lineWidth = Math.max(1, 2.6 * pt.scale);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    const pt2 = project(view, p, o.x, z + 16, 0);
    if (pt2) ctx.lineTo(pt2.x, pt2.y);
    ctx.stroke();
  }
  // Edge lights (kept small: a lamp a few metres away must not fill the screen).
  ctx.fillStyle = '#ffd9a0';
  for (let i = 0; i <= 6; i += 1) {
    const z = o.z + i * (o.length / 6);
    for (const side of [-1, 1]) {
      const pt = project(view, p, o.x + side * (o.width / 2 + 3), z, 0);
      if (!pt || pt.dz < 25) continue;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.min(5, Math.max(1, 2.2 * pt.scale)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const VIEW_BOTTOM = 800;

function drawDropZone(ctx, view, state, o, time) {
  const pt = project(view, state.plane, o.x, o.z, 0);
  if (!pt) return;
  const r = o.r * pt.scale;
  if (r < 4) return;
  const done = o.status !== 'pending';
  ctx.save();
  ctx.globalAlpha = done ? 0.45 : 0.92;
  for (const [rr, color] of [[1, '#e8e2d2'], [0.72, PALETTE.planeRed], [0.44, '#e8e2d2'], [0.18, PALETTE.planeRed]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, r * rr, r * rr * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // A windsock by the target, streaming with the wind.
  const sock = project(view, state.plane, o.x + o.r + 14, o.z, 0);
  if (sock) {
    const s = sock.scale;
    ctx.strokeStyle = '#4a4238';
    ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y);
    ctx.lineTo(sock.x, sock.y - 16 * s);
    ctx.stroke();
    ctx.fillStyle = '#ff8c42';
    const dir = state.windNow >= 0 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y - 16 * s);
    ctx.lineTo(sock.x + dir * 13 * s, sock.y - 14.4 * s);
    ctx.lineTo(sock.x, sock.y - 12.6 * s);
    ctx.closePath();
    ctx.fill();
  }
}
