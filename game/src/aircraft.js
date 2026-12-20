// Puffin, the mail plane: coral and cream high-wing taildragger drawn as
// layered vector shapes in chase view, plus a lit cockpit for camera two.

import { PALETTE, clamp } from "./config.js";

function wing(ctx, side, flap) {
  const g = ctx.createLinearGradient(0, -18, side * 235, 26);
  g.addColorStop(0, "#fff7e8");
  g.addColorStop(0.72, "#ffd9b8");
  g.addColorStop(1, PALETTE.coral);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(side * 18, -34);
  ctx.quadraticCurveTo(side * 150, -52 - flap, side * 238, -30 - flap);
  ctx.quadraticCurveTo(side * 246, -12 - flap, side * 224, -2 - flap * 0.6);
  ctx.quadraticCurveTo(side * 130, 12, side * 26, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(90,40,50,.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Aileron hinge line and a teal mail stripe near the tip.
  ctx.strokeStyle = "rgba(120,70,60,.4)";
  ctx.beginPath();
  ctx.moveTo(side * 120, -34 - flap * 0.7);
  ctx.lineTo(side * 222, -14 - flap * 0.6);
  ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(side * 188, -40 - flap * 0.85);
  ctx.lineTo(side * 208, -36 - flap * 0.9);
  ctx.lineTo(side * 204, -8 - flap * 0.6);
  ctx.lineTo(side * 184, -12 - flap * 0.6);
  ctx.closePath();
  ctx.fill();
}

export function drawChasePlane(ctx, state, particles) {
  const cx = 640 - state.roll * 46;
  const cy = 492 - state.pitch * 130 + Math.sin(state.time * 2.1) * 3;
  // Exhaust puffs and wingtip vapour trail behind her.
  for (const p of particles) {
    ctx.fillStyle = `rgba(255,244,230,${p.alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, 6.29);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.42);
  const flap = Math.abs(state.roll) * 16;

  // Tailplane first, then wings, then the fuselage over the roots.
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(-86, 66); ctx.lineTo(86, 66); ctx.lineTo(64, 84); ctx.lineTo(-64, 84);
  ctx.closePath(); ctx.fill();
  wing(ctx, -1, flap);
  wing(ctx, 1, flap);

  // Fuselage: cream belly shading to coral spine, seen from behind-above.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, "#e88a72");
  body.addColorStop(0.32, "#fff3df");
  body.addColorStop(0.55, "#ffe3c2");
  body.addColorStop(1, "#d96a58");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(40, -104, 50, -40, 44, 34);
  ctx.bezierCurveTo(40, 78, 20, 96, 0, 98);
  ctx.bezierCurveTo(-20, 96, -40, 78, -44, 34);
  ctx.bezierCurveTo(-50, -40, -40, -104, 0, -118);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,40,50,.4)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Coral spine stripe and the mail satchel emblem.
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(-9, -112);
  ctx.quadraticCurveTo(0, -118, 9, -112);
  ctx.lineTo(7, 60);
  ctx.quadraticCurveTo(0, 68, -7, 60);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff7e8";
  ctx.fillRect(-13, 30, 26, 17);
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-13, 30, 26, 17);
  ctx.beginPath();
  ctx.moveTo(-13, 30); ctx.lineTo(0, 41); ctx.lineTo(13, 30);
  ctx.stroke();

  // Canopy glass with dawn glint and the pilot's scarf.
  const glass = ctx.createLinearGradient(-30, -96, 30, -34);
  glass.addColorStop(0, "#bdeaff");
  glass.addColorStop(0.5, "#3d7ea6");
  glass.addColorStop(1, "#1d3f63");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -66, 30, 38, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.beginPath();
  ctx.ellipse(-11, -82, 9, 20, -0.5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.beginPath();
  ctx.ellipse(0, -44, 13, 8, 0, 0, 6.29);
  ctx.fill();

  // Fin and rudder with teal flash.
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(-6, 46);
  ctx.quadraticCurveTo(0, -2, 8, 44);
  ctx.lineTo(12, 88);
  ctx.lineTo(-12, 88);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(-4, 58); ctx.lineTo(7, 56); ctx.lineTo(9, 76); ctx.lineTo(-6, 78);
  ctx.closePath(); ctx.fill();

  // Fixed gear with spats, nav lights blinking at the tips.
  ctx.strokeStyle = "#3a3f55";
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 26, 62);
    ctx.lineTo(side * 58, 104);
    ctx.stroke();
    ctx.fillStyle = "#232946";
    ctx.beginPath();
    ctx.ellipse(side * 62, 112, 17, 12, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = "#cfd8ea";
    ctx.beginPath();
    ctx.arc(side * 62, 112, 5.5, 0, 6.29);
    ctx.fill();
  }
  const blink = Math.sin(state.time * 6) > 0.25;
  for (const [side, colour] of [[-1, "#ff4d4d"], [1, "#4dff88"]]) {
    ctx.fillStyle = colour;
    ctx.globalAlpha = blink ? 1 : 0.35;
    ctx.beginPath();
    ctx.arc(side * 236, -22 - flap, 6, 0, 6.29);
    ctx.fill();
    if (blink) {
      ctx.fillStyle = colour + "44";
      ctx.beginPath();
      ctx.arc(side * 236, -22 - flap, 16, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function gauge(ctx, x, y, r, label, frac, colour) {
  ctx.fillStyle = "#141a30";
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#8fa3c7";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i > 8 ? "#ff7a6b" : "#dfe9ff";
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74);
  ctx.stroke();
  ctx.fillStyle = "#fff3df";
  ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#aef3e2";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + r * 0.58);
}

export function drawCockpit(ctx, state) {
  // Nose and spinning prop disc ahead of the windscreen.
  const noseY = 560 - state.pitch * 90;
  ctx.fillStyle = "rgba(40,36,60,.16)";
  ctx.beginPath();
  ctx.ellipse(640, noseY - 66, 124, 124, 0, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,243,223,.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, noseY - 66, 124, 124, 0, 0, 6.29);
  ctx.stroke();
  const blade = state.time * (14 + state.throttle * 46);
  ctx.strokeStyle = "rgba(30,26,48,.5)";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(640 + Math.cos(blade) * 116, noseY - 66 + Math.sin(blade) * 116);
  ctx.lineTo(640 - Math.cos(blade) * 116, noseY - 66 - Math.sin(blade) * 116);
  ctx.stroke();
  const cowl = ctx.createLinearGradient(520, 0, 760, 0);
  cowl.addColorStop(0, "#c9543f");
  cowl.addColorStop(0.5, "#ff8a70");
  cowl.addColorStop(1, "#b8452f");
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(512, 720);
  ctx.quadraticCurveTo(540, noseY, 640, noseY - 26);
  ctx.quadraticCurveTo(740, noseY, 768, 720);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3df";
  ctx.beginPath(); ctx.arc(640, noseY - 66, 21, 0, 6.29); ctx.fill();
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath(); ctx.arc(640, noseY - 66, 11, 0, 6.29); ctx.fill();

  // Canopy frame pillars.
  ctx.strokeStyle = "#1d2342";
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(38, 720); ctx.quadraticCurveTo(120, 300, 330, 96);
  ctx.moveTo(1242, 720); ctx.quadraticCurveTo(1160, 300, 950, 96);
  ctx.stroke();
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(330, 96); ctx.quadraticCurveTo(640, 30, 950, 96);
  ctx.stroke();

  // Instrument panel: three lit gauges, artificial horizon, yoke.
  const panel = ctx.createLinearGradient(0, 540, 0, 720);
  panel.addColorStop(0, "#2b3157");
  panel.addColorStop(1, "#141a33");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(90, 720);
  ctx.lineTo(150, 566);
  ctx.quadraticCurveTo(640, 516, 1130, 566);
  ctx.lineTo(1190, 720);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(174,243,226,.4)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  gauge(ctx, 330, 642, 62, "SPEED kt", state.speed / 110, "#ffc857");
  gauge(ctx, 950, 642, 62, "ALTITUDE ft", state.pos.y / 1100, "#7ce7ff");
  gauge(ctx, 478, 656, 44, "FUEL", state.fuel / 100, "#8dff9a");
  gauge(ctx, 802, 656, 44, "HULL", state.hull / 100, "#ff9a8a");

  // Artificial horizon ball.
  ctx.save();
  ctx.beginPath(); ctx.arc(640, 636, 58, 0, 6.29); ctx.clip();
  ctx.translate(640, 636);
  ctx.rotate(-state.roll);
  ctx.fillStyle = "#57b7d9";
  ctx.fillRect(-90, -120 + state.pitch * 90, 180, 120);
  ctx.fillStyle = "#8a5a3b";
  ctx.fillRect(-90, state.pitch * 90, 180, 120);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-90, state.pitch * 90 - 2, 180, 4);
  ctx.restore();
  ctx.strokeStyle = "#8fa3c7";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, 636, 58, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = "#ffc857";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(598, 636); ctx.lineTo(626, 636); ctx.lineTo(640, 648);
  ctx.lineTo(654, 636); ctx.lineTo(682, 636);
  ctx.stroke();

  // Yoke that follows the pilot's roll input.
  ctx.save();
  ctx.translate(640, 726);
  ctx.rotate(state.roll * 0.8);
  ctx.strokeStyle = "#0f1428";
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.arc(0, -16, 74, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(0, 26); ctx.lineTo(0, -30);
  ctx.stroke();
  ctx.restore();
}
