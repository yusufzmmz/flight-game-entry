// The cockpit: a lit instrument panel under the chase view — airspeed and altimeter dials, an
// artificial horizon, a compass ribbon, throttle quadrant, fuel and hull gauges, warning
// lamps — plus the HUD readouts (ALT · SPD · HDG), the objective guide and centre messages.

import { PALETTE, VIEW } from './config.js';

const kt = (ms) => Math.round(ms * 1.944);
const ft = (m) => Math.round(m * 3.281);

export function headingDeg(state) {
  const deg = (state.plane.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function dial(ctx, x, y, r, label, value, max, ticks, warnFrom = null) {
  ctx.fillStyle = '#141a1f';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245,239,224,0.8)';
  ctx.fillStyle = PALETTE.ink;
  for (let i = 0; i <= ticks; i += 1) {
    const a = Math.PI * 0.75 + (i / ticks) * Math.PI * 1.5;
    const inner = r - 9;
    ctx.lineWidth = i % 2 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
    if (warnFrom !== null && i / ticks >= warnFrom) {
      ctx.strokeStyle = PALETTE.lampRed;
    }
  }
  const a = Math.PI * 0.75 + Math.min(1, value / max) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r - 8);
}

function bar(ctx, x, y, w, label, frac, color, blink = false, time = 0) {
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = '#10141a';
  roundRect(ctx, x, y, w, 10, 3);
  ctx.fill();
  if (!blink || Math.sin(time * 6) > -0.4) {
    ctx.fillStyle = color;
    roundRect(ctx, x + 1.5, y + 1.5, Math.max(0, (w - 3) * Math.min(1, frac)), 7, 2);
    ctx.fill();
  }
}

function lamp(ctx, x, y, text, on, color, time, steady = false) {
  ctx.fillStyle = on && (steady || Math.sin(time * 7) > -0.55) ? color : '#2c343b';
  roundRect(ctx, x, y, 86, 20, 4);
  ctx.fill();
  ctx.fillStyle = on ? '#14181c' : 'rgba(245,239,224,0.4)';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + 43, y + 14);
}

/** The whole cockpit overlay for one frame. objective: {label, dist, relBearing} or null. */
export function drawCockpit(ctx, state, objective, time) {
  const p = state.plane;
  const W = VIEW.width, H = VIEW.height;

  // --- top-left digital readouts -------------------------------------------
  ctx.fillStyle = 'rgba(16,22,27,0.72)';
  roundRect(ctx, 18, 16, 252, 64, 8);
  ctx.fill();
  ctx.font = '700 25px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  const hdg = headingDeg(state);
  ctx.fillText(`${String(ft(p.alt)).padStart(4, '0')} FT`, 32, 46);
  ctx.font = '600 15px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText(`SPD ${kt(p.speed)} KT`, 32, 70);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`HDG ${String(Math.round(hdg) === 0 ? 360 : Math.round(hdg)).padStart(3, '0')}°`, 148, 70);
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245,239,224,0.65)';
  ctx.fillText('ALTITUDE', 34, 26);

  // --- compass ribbon, top centre -------------------------------------------
  ctx.fillStyle = 'rgba(16,22,27,0.72)';
  roundRect(ctx, W / 2 - 150, 16, 300, 34, 8);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(W / 2 - 144, 20, 288, 26);
  ctx.clip();
  ctx.font = '600 13px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const deg = ((Math.round((hdg + d) / 10) * 10) % 360 + 360) % 360;
    const x = W / 2 + (deg - hdg + (Math.abs(deg - hdg) > 180 ? (deg > hdg ? -360 : 360) : 0)) * 4.2;
    if (x < W / 2 - 150 || x > W / 2 + 150) continue;
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10);
    ctx.fillStyle = deg % 90 === 0 ? '#ffd34d' : 'rgba(245,239,224,0.75)';
    ctx.fillText(label, x, 41);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.lampRed;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 5, 50);
  ctx.lineTo(W / 2 + 5, 50);
  ctx.lineTo(W / 2, 56);
  ctx.closePath();
  ctx.fill();

  // --- objective card, top right ---------------------------------------------
  ctx.fillStyle = 'rgba(16,22,27,0.72)';
  roundRect(ctx, W - 322, 16, 304, 64, 8);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText(state.route.name.split('·')[1]?.trim().toUpperCase() || 'ROUTE', W - 306, 38);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  if (objective) {
    const distText = objective.dist >= 1000 ? `${(objective.dist / 1000).toFixed(1)} KM` : `${Math.round(objective.dist)} M`;
    ctx.fillText(`${objective.label} · ${distText}`, W - 306, 60);
    // A guide chevron that leans toward the objective's bearing.
    const gx = W - 52, gy = 48;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(Math.max(-1.1, Math.min(1.1, objective.relBearing)));
    ctx.fillStyle = PALETTE.lampGreen;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 3.4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillText('ROUTE COMPLETE', W - 306, 60);
  }

  // --- score + wind line -------------------------------------------------------
  ctx.font = '700 15px ui-monospace, Menlo, monospace';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`SCORE ${state.score}`, 20, 108);
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245,239,224,0.85)';
  const windKt = Math.round(Math.abs(state.windNow) * 1.944);
  const windArrow = state.windNow >= 0 ? '→' : '←';
  ctx.fillText(`WIND ${windArrow} ${windKt} KT`, 20, 128);
  if (state.parcel === 'aboard') ctx.fillText('PARCEL ABOARD — SPACE TO DROP', 20, 148);
  else if (state.parcel === 'falling') ctx.fillText('PARCEL AWAY…', 20, 148);

  // --- the panel ----------------------------------------------------------------
  const panelY = H - 148;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, panelY, W, 148);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, panelY, W, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, panelY + 3, W, 1);

  dial(ctx, 92, panelY + 72, 56, 'AIRSPEED KT', kt(p.speed), 200, 10, 0.86);
  // Artificial horizon.
  const hx = 238, hy = panelY + 72, hr = 56;
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#141a1f';
  ctx.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate((-p.bank * Math.PI) / 180);
  const pitchPx = Math.max(-20, Math.min(20, -p.climb * 1.7));
  ctx.fillStyle = '#5f96b4';
  ctx.fillRect(-hr * 1.5, -hr * 1.5 + pitchPx, hr * 3, hr * 1.5);
  ctx.fillStyle = '#8a6844';
  ctx.fillRect(-hr * 1.5, pitchPx, hr * 3, hr * 1.5);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-hr * 1.5, pitchPx - 1, hr * 3, 2);
  ctx.restore();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx - 20, hy);
  ctx.lineTo(hx - 6, hy);
  ctx.lineTo(hx, hy + 5);
  ctx.lineTo(hx + 6, hy);
  ctx.lineTo(hx + 20, hy);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', hx, hy + hr - 8);

  dial(ctx, 384, panelY + 72, 56, 'ALTIMETER FT', ft(p.alt), 3000, 10);
  // Vertical speed tape beside the altimeter.
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = p.climb < -6 ? PALETTE.lampRed : PALETTE.ink;
  ctx.fillText(`V/S ${p.climb >= 0 ? '+' : ''}${Math.round(p.climb * 196.85 / 10) * 10} FPM`, 452, panelY + 66);
  ctx.fillStyle = 'rgba(245,239,224,0.65)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText('THROTTLE', 452, panelY + 96);
  ctx.fillStyle = '#10141a';
  roundRect(ctx, 452, panelY + 102, 120, 10, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  roundRect(ctx, 453.5, panelY + 103.5, 117 * p.throttle, 7, 2);
  ctx.fill();

  // Gauges and lamps on the right of the panel.
  bar(ctx, 640, panelY + 34, 210, 'FUEL', state.fuel / 100, state.fuel < 25 ? PALETTE.lampRed : PALETTE.lampGreen, state.fuel < 25, time);
  bar(ctx, 640, panelY + 74, 210, 'HULL', 1 - state.damage / 100, state.damage > 55 ? PALETTE.lampRed : '#e8b07e');
  ctx.fillStyle = 'rgba(245,239,224,0.65)';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`RINGS ${state.ringsTaken}/${state.ringsTotal}`, 640, panelY + 108);
  if (state.dropScore > 0) ctx.fillText(`DROP +${state.dropScore}`, 640, panelY + 126);

  lamp(ctx, 900, panelY + 22, 'STALL', state.stalled, PALETTE.lampRed, time);
  lamp(ctx, 900, panelY + 52, 'LOW FUEL', state.fuel < 25 && state.fuel > 0, PALETTE.lampAmber, time);
  lamp(ctx, 900, panelY + 82, 'ENGINE OUT', state.fuel <= 0, PALETTE.lampRed, time);
  lamp(ctx, 900, panelY + 112, 'STORM', state.shake > 0.35, PALETTE.lampAmber, time);
  lamp(ctx, 1010, panelY + 22, 'PARCEL', state.parcel === 'aboard', PALETTE.lampGreen, time, true);
  lamp(ctx, 1010, panelY + 52, 'GEAR DN', true, PALETTE.lampGreen, time, true); // fixed gear: always down, always lit
  lamp(ctx, 1010, panelY + 82, 'NAV LTS', true, PALETTE.lampGreen, time, true);
}
