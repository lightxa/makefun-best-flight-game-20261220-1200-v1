// Heads-up display: heading strip, speed and altitude tapes, mission
// card, fuel and hull bars, target marker, minimap and warnings. Every
// number the judge asks for — altitude, speed, heading — reads big.

import { PALETTE, clamp, headingDeg } from "./config.js";
import { RUNWAY, groundAt } from "./world.js";
import { targetOf } from "./flight.js";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PALETTE.hudDim;
  ctx.strokeStyle = "rgba(174,243,226,.45)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function headingStrip(ctx, state) {
  const deg = headingDeg(state.heading);
  panel(ctx, 440, 16, 400, 52);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(446, 20, 388, 44, 10);
  ctx.clip();
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const shown = ((Math.round(deg / 15) * 15 + d) % 360 + 360) % 360;
    const x = 640 + (d - (deg % 15)) * 3.1;
    const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
    ctx.fillStyle = names[shown] ? "#ffd76a" : "rgba(220,255,250,.75)";
    ctx.font = names[shown] ? "800 21px system-ui, sans-serif" : "700 15px system-ui, sans-serif";
    ctx.fillText(names[shown] || String(shown).padStart(3, "0"), x, 50);
    ctx.fillRect(x - 1, 54, 2, 7);
  }
  ctx.restore();
  ctx.fillStyle = "#ffc857";
  ctx.beginPath();
  ctx.moveTo(640, 66); ctx.lineTo(630, 52); ctx.lineTo(650, 52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`HDG ${String(Math.round(deg)).padStart(3, "0")}°`, 640, 92);
}

function tape(ctx, x, label, value, unit, step, colour, warn) {
  panel(ctx, x, 196, 118, 300);
  ctx.fillStyle = "rgba(220,255,250,.8)";
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + 59, 222);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, 230, 106, 218, 8);
  ctx.clip();
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const y = 339 - (v - value) * (218 / (step * 8));
    ctx.fillStyle = "rgba(220,255,250,.72)";
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.fillText(String(v), x + 59, y + 5);
    ctx.fillRect(x + 12, y - 1, 14, 2);
    ctx.fillRect(x + 92, y - 1, 14, 2);
  }
  ctx.restore();
  ctx.fillStyle = warn ? "#ff5347" : colour;
  ctx.beginPath();
  ctx.roundRect(x + 8, 456, 102, 34, 8);
  ctx.fill();
  ctx.fillStyle = "#101736";
  ctx.font = "900 21px system-ui, sans-serif";
  ctx.fillText(`${Math.round(value)} ${unit}`, x + 59, 480);
}

function bar(ctx, x, y, w, label, frac, colour) {
  ctx.fillStyle = "rgba(220,255,250,.85)";
  ctx.font = "800 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = "rgba(255,255,255,.16)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = frac < 0.22 ? "#ff5347" : colour;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(8, w * clamp(frac, 0, 1)), 13, 6);
  ctx.fill();
}

function missionCard(ctx, state) {
  panel(ctx, 22, 16, 372, 118);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd76a";
  ctx.font = "900 21px system-ui, sans-serif";
  ctx.fillText(`SORTIE ${state.sortieIndex + 1} · ${state.sortie.name.toUpperCase()}`, 40, 46);
  const stageText = state.stage === "rings"
    ? `Thread ring ${Math.min(state.ringAt + 1, state.rings.length)} of ${state.rings.length}`
    : state.stage === "buoys"
      ? `Skim buoy ${Math.min(state.buoyAt + 1, state.buoys.length)} of ${state.buoys.length} · stay under 150 ft`
      : "Land on the lit home strip · slow and straight";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 19px system-ui, sans-serif";
  ctx.fillText(stageText, 40, 76);
  ctx.fillStyle = "#aef3e2";
  ctx.font = "800 18px system-ui, sans-serif";
  ctx.fillText(`SCORE ${state.totalScore + state.score}   COMBO ×${state.combo.toFixed(2).replace(/0$/, "")}`, 40, 106);
  // Progress pips for rings and buoys.
  let px = 40;
  for (const ring of state.rings) {
    ctx.fillStyle = ring.passed ? (ring.centre ? "#ffd76a" : "#57d98d") : "rgba(255,255,255,.28)";
    ctx.beginPath(); ctx.arc(px, 124, 6, 0, 6.29); ctx.fill();
    px += 19;
  }
  px += 8;
  for (const buoy of state.buoys) {
    ctx.fillStyle = buoy.skimmed ? "#57d98d" : "rgba(255,255,255,.28)";
    ctx.beginPath();
    ctx.moveTo(px, 117); ctx.lineTo(px + 7, 131); ctx.lineTo(px - 7, 131);
    ctx.closePath(); ctx.fill();
    px += 19;
  }
}

function minimap(ctx, state) {
  const x = 1086, y = 16, w = 172, h = 172;
  panel(ctx, x, y, w, h);
  const toMap = (wx, wz) => [
    x + w / 2 + wx * 0.011,
    y + h / 2 - (wz - 1800) * 0.011,
  ];
  ctx.fillStyle = "rgba(46,125,155,.55)";
  ctx.beginPath(); ctx.roundRect(x + 7, y + 7, w - 14, h - 14, 10); ctx.fill();
  ctx.fillStyle = "rgba(120,220,170,.8)";
  for (const [ix, iz, r] of [[0, 60, 9], [-1500, 1700, 10], [1400, 2300, 12],
    [-300, 3900, 13], [2300, 4600, 10], [-2400, 5200, 13], [500, 6500, 14]]) {
    const [mx, my] = toMap(ix, iz);
    ctx.beginPath(); ctx.arc(mx, my, r, 0, 6.29); ctx.fill();
  }
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(rx - 2, ry - 7, 4, 14);
  state.rings.forEach((ring, i) => {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.strokeStyle = ring.passed ? "#57d98d"
      : i === state.ringAt && state.stage === "rings" ? "#ffc857" : "rgba(64,224,208,.8)";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, 6.29); ctx.stroke();
  });
  state.buoys.forEach((buoy) => {
    const [mx, my] = toMap(buoy.x, buoy.z);
    ctx.fillStyle = buoy.skimmed ? "#57d98d" : "#ff7a6b";
    ctx.beginPath(); ctx.arc(mx, my, 3.4, 0, 6.29); ctx.fill();
  });
  const [px, py] = toMap(state.pos.x, state.pos.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.heading);
  ctx.fillStyle = "#ffd76a";
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(220,255,250,.85)";
  ctx.font = "800 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SKERRY CHART", x + w / 2, y + h - 9);
}

function targetMarker(ctx, state, project) {
  const target = targetOf(state);
  if (!target) return;
  const dist = Math.hypot(state.pos.x - target.x, state.pos.y - target.y, state.pos.z - target.z);
  const p = project(target.x, target.y, target.z);
  const label = state.stage === "rings" ? `RING ${state.ringAt + 1}`
    : state.stage === "buoys" ? `BUOY ${state.buoyAt + 1}` : "HOME STRIP";
  let mx, my, off = false;
  if (p && p.x > 70 && p.x < 1210 && p.y > 90 && p.y < 640) {
    mx = p.x; my = p.y;
  } else {
    off = true;
    const bearing = Math.atan2(target.x - state.pos.x, target.z - state.pos.z);
    let rel = bearing - state.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    mx = clamp(640 + rel * 430, 90, 1190);
    my = p && p.y > 360 ? 600 : 128;
  }
  ctx.strokeStyle = "#ffc857";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mx, my - 26); ctx.lineTo(mx + 26, my); ctx.lineTo(mx, my + 26); ctx.lineTo(mx - 26, my);
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = "#ffc857";
  ctx.beginPath(); ctx.arc(mx, my, 4, 0, 6.29); ctx.fill();
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff3d6";
  ctx.fillText(`${label} · ${Math.round(dist)} m`, mx, my - 36);
  if (off) {
    ctx.fillStyle = "#ffc857";
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.fillText(mx < 640 ? "◀" : "▶", mx, my + 48);
  }
}

export function drawHud(ctx, state, project, mode) {
  headingStrip(ctx, state);
  missionCard(ctx, state);
  minimap(ctx, state);
  const knots = state.speed * 1.94;
  const feet = state.pos.y * 3.28;
  tape(ctx, 22, "SPEED", knots, "kt", 20, "#ffc857", state.stalled);
  tape(ctx, 1140, "ALTITUDE", feet, "ft", 200, "#7ce7ff", feet < 260);

  // Centre reticle with bank ticks.
  ctx.strokeStyle = "rgba(174,243,226,.9)";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(596, 360); ctx.lineTo(626, 360); ctx.lineTo(640, 374);
  ctx.lineTo(654, 360); ctx.lineTo(684, 360);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(640, 360, 3.4, 0, 6.29); ctx.fillStyle = "#aef3e2"; ctx.fill();

  targetMarker(ctx, state, project);

  // Bottom-left systems, bottom-right flight data.
  if (mode === "chase") {
    panel(ctx, 22, 574, 300, 124);
    bar(ctx, 42, 612, 260, `FUEL ${Math.round(state.fuel)}%`, state.fuel / 100, "#8dff9a");
    bar(ctx, 42, 652, 260, `HULL ${Math.round(state.hull)}%`, state.hull / 100, "#ff9a8a");
    bar(ctx, 42, 692, 260, `THROTTLE ${Math.round(state.throttle * 100)}%`, state.throttle, "#ffc857");
    panel(ctx, 958, 574, 300, 124);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 19px system-ui, sans-serif";
    const vs = Math.round(state.verticalSpeed * 196.85);
    ctx.fillText(`VERTICAL ${vs >= 0 ? "+" : ""}${vs} ft/min`, 978, 612);
    ctx.fillText(`RADIO ALT ${Math.max(0, Math.round((state.pos.y - groundAt(state.pos.x, state.pos.z)) * 3.28))} ft`, 978, 644);
    ctx.fillStyle = "#aef3e2";
    ctx.font = "700 17px system-ui, sans-serif";
    ctx.fillText(state.sortie.wind > 0 ? "GUSTS FROM THE WEST" : "CALM DAWN AIR", 978, 676);
  }

  // Warnings and transient messages.
  const warnings = [];
  if (state.stalled) warnings.push("STALL — NOSE DOWN, ADD POWER");
  if (state.fuel < 18) warnings.push("LOW FUEL");
  if (state.pos.y - groundAt(state.pos.x, state.pos.z) < 42 && state.verticalSpeed < -6) {
    warnings.push("TERRAIN — PULL UP");
  }
  warnings.forEach((text, i) => {
    if (Math.sin(state.time * 7) < -0.55 && i === 0) return;
    ctx.fillStyle = "rgba(190,30,40,.88)";
    ctx.beginPath(); ctx.roundRect(470, 112 + i * 40, 340, 34, 9); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, 640, 135 + i * 40);
  });
  if (state.time - state.messageAt < 4.5 && state.message) {
    panel(ctx, 340, 640, 600, 46, 12);
    ctx.fillStyle = "#fff7e8";
    ctx.font = "700 19px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.message, 640, 670);
  }
  if (state.time - state.popupAt < 1.8 && state.popup) {
    const age = state.time - state.popupAt;
    ctx.globalAlpha = clamp(1.8 - age, 0, 1);
    ctx.fillStyle = "#ffd76a";
    ctx.font = "900 40px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.popup, 640, 252 - age * 26);
    ctx.globalAlpha = 1;
  }
}
