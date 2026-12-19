// Canvas HUD: speed and altitude tapes, compass strip, objective marker,
// minimap of the archipelago, throttle/fuel/hull gauges, mission panels,
// title and result overlays, and a lit six-pack instrument panel in
// cockpit view. Everything is drawn in CSS pixels over the 3D view.

import { clamp, deg } from './math3d.js';
import { ISLANDS, RINGS, DROP_ZONES, RUNWAY } from './world.js';
import { MISSIONS } from './flight.js';

const INK = '#f7f3e8';
const AMBER = '#ffc95c';
const GREEN = '#7dff9a';
const RED = '#ff6a5c';
const PANEL = 'rgba(12, 22, 32, 0.72)';
const PANEL_EDGE = 'rgba(255, 201, 92, 0.55)';

export const missionCardRects = [];

function panel(ctx, x, y, w, h, radius = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function compassStrip(ctx, game, w) {
  const cx = w / 2;
  const width = Math.min(520, w * 0.52);
  panel(ctx, cx - width / 2, 14, width, 46, 10);
  const heading = game.headingDeg;
  const pxPerDeg = width / 120;
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - width / 2 + 4, 16, width - 8, 42);
  ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -75; d <= 75; d += 5) {
    const value = Math.round((heading + d) / 5) * 5;
    const offset = ((value - heading + 540) % 360) - 180;
    const x = cx + offset * pxPerDeg;
    const normalized = ((value % 360) + 360) % 360;
    if (normalized % 45 === 0) {
      text(ctx, names[normalized], x, 32, 17, normalized === 0 ? AMBER : INK, 'center');
    } else if (normalized % 15 === 0) {
      text(ctx, String(normalized).padStart(3, '0'), x, 32, 12, 'rgba(247,243,232,0.75)', 'center', 600);
    }
    ctx.fillStyle = 'rgba(247,243,232,0.6)';
    ctx.fillRect(x - 0.75, 48, 1.5, normalized % 45 === 0 ? 8 : 5);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(cx, 60);
  ctx.lineTo(cx - 7, 72);
  ctx.lineTo(cx + 7, 72);
  ctx.closePath();
  ctx.fillStyle = AMBER;
  ctx.fill();
  text(ctx, `HDG ${String(Math.round(heading)).padStart(3, '0')}°`, cx, 84, 15, AMBER, 'center');
}

function tape(ctx, x, y, h, value, step, label, unit, color) {
  const w = 86;
  panel(ctx, x, y, w, h, 10);
  text(ctx, label, x + w / 2, y + 17, 12, 'rgba(247,243,232,0.8)', 'center', 600);
  const cy = y + h / 2 + 8;
  const pxPerUnit = (h - 70) / (step * 6);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 3, y + 28, w - 6, h - 58);
  ctx.clip();
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i += 1) {
    const v = base + i * step;
    if (v < 0) continue;
    const yy = cy - (v - value) * pxPerUnit;
    ctx.fillStyle = 'rgba(247,243,232,0.65)';
    ctx.fillRect(x + 8, yy - 0.75, 14, 1.5);
    text(ctx, String(v), x + w - 10, yy, 13, 'rgba(247,243,232,0.85)', 'right', 600);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(x + 6, cy - 17, w - 12, 34, 7);
  ctx.fillStyle = 'rgba(255, 201, 92, 0.92)';
  ctx.fill();
  text(ctx, `${Math.round(value)}`, x + w / 2, cy - 1, 21, '#17222e', 'center', 800);
  text(ctx, unit, x + w / 2, y + h - 13, 11, color, 'center', 600);
}

function gaugeBar(ctx, x, y, w, label, fraction, color, valueText) {
  text(ctx, label, x, y, 12, 'rgba(247,243,232,0.85)', 'left', 600);
  text(ctx, valueText, x + w, y, 12, color, 'right', 700);
  ctx.beginPath();
  ctx.roundRect(x, y + 9, w, 9, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y + 9, Math.max(4, w * clamp(fraction, 0, 1)), 9, 4);
  ctx.fillStyle = color;
  ctx.fill();
}

function minimap(ctx, game, x, y, size) {
  panel(ctx, x, y, size, size, 14);
  const cx = x + size / 2;
  const cy = y + size / 2;
  const scaleMap = (size / 2 - 12) / 2700;
  const toMap = (wx, wz) => [cx + wx * scaleMap, cy + wz * scaleMap];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, size - 8, size - 8, 11);
  ctx.clip();
  ctx.fillStyle = 'rgba(20, 90, 120, 0.55)';
  ctx.fillRect(x, y, size, size);
  for (const island of ISLANDS) {
    const [ix, iy] = toMap(island.x, island.z);
    ctx.beginPath();
    ctx.ellipse(ix, iy, island.radius * scaleMap * 0.82, island.radius * scaleMap * 0.82, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(93, 166, 83, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 207, 154, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Runway, rings and pads.
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = '#f7f3e8';
  ctx.fillRect(rx - 2, ry - 13, 4, 26);
  RINGS.forEach((ring, i) => {
    const [px, py] = toMap(ring.x, ring.z);
    ctx.beginPath();
    ctx.arc(px, py, i === game.ringIndex && game.missionIndex === 0 ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = game.missionIndex === 0 && i < game.ringIndex ? GREEN : AMBER;
    ctx.fill();
  });
  for (const pad of DROP_ZONES) {
    const [px, py] = toMap(pad.x, pad.z);
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = RED;
    ctx.fill();
  }
  // Objective pulse and the aircraft.
  const objective = game.objective();
  const [ox, oy] = toMap(objective.x, objective.z);
  ctx.beginPath();
  ctx.arc(ox, oy, 9 + Math.sin(game.time * 5) * 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.stroke();
  const [ax, ay] = toMap(game.pos.x, game.pos.z);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(game.yaw);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#17222e';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', cx, y + 13, 12, AMBER, 'center');
}

function objectiveMarker(ctx, game, marker, w, h) {
  if (!marker) return;
  const objective = game.objective();
  const dist = Math.hypot(objective.x - game.pos.x, objective.y - game.pos.y, objective.z - game.pos.z);
  const x = clamp(marker.x, 70, w - 70);
  const y = clamp(marker.y, 110, h - 130);
  const offscreen = x !== marker.x || y !== marker.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3;
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.restore();
  text(ctx, objective.label, x, y - 48, 14, AMBER, 'center', 800);
  text(ctx, dist > 950 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`,
    x, y + 48, 14, INK, 'center', 700);
  if (offscreen) text(ctx, '◈', x, y, 16, AMBER, 'center');
}

function warnings(ctx, game, w, h) {
  const list = [];
  if (game.stalled) list.push(['STALL', RED]);
  if (!game.onGround && game.radarAltitude < 42 && game.verticalSpeed < -6) list.push(['TERRAIN · PULL UP', RED]);
  if (game.fuel < 18 && game.fuel > 0) list.push(['FUEL LOW', AMBER]);
  if (game.fuel === 0) list.push(['ENGINE OUT', RED]);
  if (game.hull < 45) list.push([`HULL ${Math.round(game.hull)}%`, AMBER]);
  list.forEach(([label, color], i) => {
    if (Math.floor(game.time * 2.4) % 2 === 0 || color === AMBER) {
      const y = h * 0.3 + i * 40;
      panel(ctx, w / 2 - 118, y - 17, 236, 34, 8);
      text(ctx, label, w / 2, y, 18, color, 'center', 800);
    }
  });
}

function roundGauge(ctx, cx, cy, r, label, valueText, fraction, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#101a24';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,92,0.75)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
    ctx.lineTo(cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13));
    ctx.strokeStyle = 'rgba(247,243,232,0.75)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 12), cy + Math.sin(needle) * (r - 12));
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
  text(ctx, valueText, cx, cy + r * 0.48, 15, INK, 'center', 800);
  text(ctx, label, cx, cy - r * 0.55, 10.5, 'rgba(247,243,232,0.8)', 'center', 600);
}

function attitudeGauge(ctx, cx, cy, r, game) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-game.roll);
  const pitchOffset = clamp(deg(game.pitch), -30, 30) * (r / 34);
  ctx.fillStyle = '#3f8fc4';
  ctx.fillRect(-r * 1.5, -r * 1.5 + pitchOffset, r * 3, r * 1.5);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-r * 1.5, pitchOffset, r * 3, r * 1.5);
  ctx.fillStyle = '#f7f3e8';
  ctx.fillRect(-r * 1.5, pitchOffset - 1.4, r * 3, 2.8);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,201,92,0.85)';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy);
  ctx.lineTo(cx - r * 0.18, cy);
  ctx.lineTo(cx, cy + 7);
  ctx.lineTo(cx + r * 0.18, cy);
  ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  text(ctx, 'ATTITUDE', cx, cy - r - 13, 10.5, 'rgba(247,243,232,0.85)', 'center', 600);
}

function cockpitPanel(ctx, game, w, h) {
  const panelH = 152;
  const y = h - panelH;
  ctx.fillStyle = 'rgba(16, 24, 33, 0.94)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, y + 34);
  ctx.quadraticCurveTo(w / 2, y - 26, w, y + 34);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,92,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const cy = y + 86;
  const r = 52;
  const spacing = Math.min(150, w / 7.4);
  const startX = w / 2 - spacing * 2.5;
  roundGauge(ctx, startX, cy, r, 'AIRSPEED KT', String(Math.round(game.speedKt)), game.speedKt / 180, GREEN);
  attitudeGauge(ctx, startX + spacing, cy, r, game);
  roundGauge(ctx, startX + spacing * 2, cy, r, 'ALTITUDE FT', String(Math.round(game.altitudeFt)), game.altitudeFt / 4000, AMBER);
  roundGauge(ctx, startX + spacing * 3, cy, r, 'HEADING', `${String(Math.round(game.headingDeg)).padStart(3, '0')}°`, game.headingDeg / 360, INK);
  roundGauge(ctx, startX + spacing * 4, cy, r, 'VERT SPEED', `${Math.round(game.verticalSpeed * 197)}`, 0.5 + game.verticalSpeed / 40, GREEN);
  roundGauge(ctx, startX + spacing * 5, cy, r, 'FUEL', `${Math.round(game.fuel)}%`, game.fuel / 100, game.fuel < 18 ? RED : AMBER);
}

export function drawHud(ctx, game, view) {
  const { w, h, marker, cameraMode } = view;
  ctx.clearRect(0, 0, w, h);
  if (game.mode === 'title') {
    drawTitle(ctx, game, w, h);
    return;
  }
  compassStrip(ctx, game, w);
  const tapeH = Math.min(330, h * 0.46);
  const tapeY = h / 2 - tapeH / 2;
  tape(ctx, 18, tapeY, tapeH, game.speedKt, 20, 'SPEED', 'KNOTS', GREEN);
  tape(ctx, w - 104, tapeY, tapeH, game.altitudeFt, 200, 'ALTITUDE', 'FEET', AMBER);
  // Vertical speed readout under the altitude tape.
  panel(ctx, w - 104, tapeY - 52, 86, 42, 9);
  text(ctx, 'V/S FPM', w - 61, tapeY - 40, 10.5, 'rgba(247,243,232,0.75)', 'center', 600);
  text(ctx, `${game.verticalSpeed >= 0 ? '+' : ''}${Math.round(game.verticalSpeed * 197)}`,
    w - 61, tapeY - 22, 16, game.verticalSpeed < -8 ? RED : GREEN, 'center', 800);

  // Mission panel, top left.
  panel(ctx, 18, 14, 292, 104, 12);
  text(ctx, game.mission.name.toUpperCase(), 36, 38, 19, AMBER, 'left', 800);
  text(ctx, game.mission.goal, 36, 64, 14.5, INK, 'left', 600);
  const progress = game.missionIndex === 0
    ? `Rings ${game.ringIndex}/${RINGS.length}`
    : game.missionIndex === 1
      ? `Crates delivered ${game.dropIndex}/${DROP_ZONES.length} · aboard ${game.cratesLeft}`
      : `Wind ${game.mission.wind.toFixed(0)} m/s cross · fuel ${Math.round(game.fuel)}%`;
  text(ctx, progress, 36, 90, 14.5, GREEN, 'left', 700);

  // Score and clock, top right.
  panel(ctx, w - 232, 14, 214, 104, 12);
  text(ctx, 'SCORE', w - 36, 38, 12, 'rgba(247,243,232,0.8)', 'right', 600);
  text(ctx, game.score.toLocaleString('en-US'), w - 36, 66, 30, INK, 'right', 800);
  text(ctx, `TIME ${formatTime(game.time)} · PAR ${formatTime(game.mission.par)}`,
    w - 36, 97, 13.5, AMBER, 'right', 700);

  objectiveMarker(ctx, game, marker, w, h);

  // Flight path reticle.
  ctx.strokeStyle = 'rgba(125, 255, 154, 0.9)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 34, h / 2);
  ctx.lineTo(w / 2 - 20, h / 2);
  ctx.moveTo(w / 2 + 20, h / 2);
  ctx.lineTo(w / 2 + 34, h / 2);
  ctx.moveTo(w / 2, h / 2 - 30);
  ctx.lineTo(w / 2, h / 2 - 20);
  ctx.stroke();

  warnings(ctx, game, w, h);

  if (game.messageTimer > 0 && game.message) {
    const width = Math.min(760, Math.max(360, game.message.length * 9.4));
    panel(ctx, w / 2 - width / 2, 104, width, 42, 10);
    text(ctx, game.message, w / 2, 126, 16.5, INK, 'center', 700);
  }

  if (cameraMode === 'cockpit') {
    cockpitPanel(ctx, game, w, h);
  } else {
    panel(ctx, 18, h - 132, 252, 114, 12);
    gaugeBar(ctx, 36, h - 112, 216, 'THROTTLE', game.throttle, AMBER, `${Math.round(game.throttle * 100)}%`);
    gaugeBar(ctx, 36, h - 78, 216, 'FUEL', game.fuel / 100, game.fuel < 18 ? RED : GREEN, `${Math.round(game.fuel)}%`);
    gaugeBar(ctx, 36, h - 44, 216, 'HULL', game.hull / 100, game.hull < 45 ? RED : INK, `${Math.round(game.hull)}%`);
  }
  const mapSize = Math.min(196, h * 0.3);
  minimap(ctx, game, w - mapSize - 18, h - mapSize - 18, mapSize);

  text(ctx, 'Mouse or WASD steer · SHIFT/CTRL throttle · SPACE drop · C camera · P pause · R restart',
    w / 2, h - 16, 13, 'rgba(247,243,232,0.82)', 'center', 600);

  if (game.mode === 'paused') overlay(ctx, w, h, 'Paused', ['Press P to keep flying, R to restart the sortie.']);
  if (game.mode === 'done' || game.mode === 'crashed') {
    overlay(ctx, w, h, game.resultTitle, [
      ...game.resultLines,
      'Press R to fly again · 1, 2, 3 pick another mission',
    ]);
  }
}

function overlay(ctx, w, h, title, lines) {
  ctx.fillStyle = 'rgba(8, 14, 22, 0.45)';
  ctx.fillRect(0, 0, w, h);
  const boxW = Math.min(680, w - 60);
  const boxH = 120 + lines.length * 34;
  panel(ctx, w / 2 - boxW / 2, h / 2 - boxH / 2, boxW, boxH, 16);
  text(ctx, title, w / 2, h / 2 - boxH / 2 + 48, 36, AMBER, 'center', 800);
  lines.forEach((line, i) => {
    text(ctx, line, w / 2, h / 2 - boxH / 2 + 98 + i * 34, 17, INK, 'center', 600);
  });
}

function drawTitle(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(8, 16, 26, 0.34)';
  ctx.fillRect(0, 0, w, h);
  const left = Math.max(36, w * 0.055);
  text(ctx, 'AURELIA', left, h * 0.16, 64, INK, 'left', 800);
  text(ctx, 'SKY COURIER', left, h * 0.16 + 62, 64, AMBER, 'left', 800);
  text(ctx, 'Golden-hour mail runs over a nine-island archipelago.', left + 2, h * 0.16 + 112, 19, INK, 'left', 600);
  text(ctx, 'Pick a sortie. Keys 1 to 3, or click a card.', left + 2, h * 0.16 + 140, 16, GREEN, 'left', 700);

  missionCardRects.length = 0;
  const cardW = Math.min(430, w * 0.42);
  MISSIONS.forEach((mission, i) => {
    const y = h * 0.16 + 172 + i * 118;
    panel(ctx, left, y, cardW, 104, 14);
    missionCardRects.push({ x: left, y, w: cardW, h: 104, index: i });
    text(ctx, `${i + 1}`, left + 30, y + 52, 34, AMBER, 'center', 800);
    text(ctx, mission.name, left + 62, y + 30, 22, INK, 'left', 800);
    wrapText(ctx, mission.brief, left + 62, y + 58, cardW - 82, 14.5, 'rgba(247,243,232,0.88)');
    if (game.best[i] > 0) text(ctx, `BEST ${game.best[i].toLocaleString('en-US')}`, left + cardW - 16, y + 24, 12.5, GREEN, 'right', 700);
  });

  const helpX = w - Math.min(360, w * 0.34) - 36;
  const helpY = h - 252;
  panel(ctx, helpX, helpY, Math.min(360, w * 0.34), 216, 14);
  text(ctx, 'CONTROLS', helpX + 22, helpY + 30, 16, AMBER, 'left', 800);
  const lines = [
    'Mouse steers, wheel is throttle',
    'WASD / arrows also steer',
    'SHIFT throttle up · CTRL down',
    'SPACE drop crate · B brakes',
    'C chase / cockpit camera',
    'P pause · R restart · M mute',
    'Land slow, flat and into wind',
  ];
  lines.forEach((line, i) => text(ctx, line, helpX + 22, helpY + 62 + i * 22, 14.5, INK, 'left', 600));
}

function wrapText(ctx, value, x, y, maxWidth, size, color) {
  ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const words = value.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += size + 5;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}
