// Scene renderer: dawn sky with aurora, projected heightfield skerries,
// sea, home strip, aurora rings, buoys, village and lighthouse. Plain
// canvas 2D with a small perspective projector, painter sorted.

import { VIEW, PALETTE, clamp, lerp } from "./config.js";
import { RUNWAY, LIGHTHOUSE, terrainHeight } from "./world.js";

const W = VIEW.width, H = VIEW.height;

function rgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}
const FOG = rgb("#d98a8f");

export function makeCamera(state, mode) {
  const back = mode === "cockpit" ? 0 : 30;
  const lift = mode === "cockpit" ? 3.2 : 10.5;
  const pitch = state.pitch * (mode === "cockpit" ? 1 : 0.72) - (mode === "cockpit" ? 0.02 : 0.10);
  const fwd = {
    x: Math.sin(state.heading) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: Math.cos(state.heading) * Math.cos(pitch),
  };
  const right = { x: Math.cos(state.heading), y: 0, z: -Math.sin(state.heading) };
  const up = {
    x: -Math.sin(state.heading) * Math.sin(pitch),
    y: Math.cos(pitch),
    z: -Math.cos(state.heading) * Math.sin(pitch),
  };
  return {
    pos: {
      x: state.pos.x - fwd.x * back,
      y: state.pos.y - fwd.y * back + lift,
      z: state.pos.z - fwd.z * back,
    },
    fwd, right, up,
    roll: state.roll * (mode === "cockpit" ? 0.92 : 0.58),
  };
}

export function projector(cam) {
  const cosR = Math.cos(-cam.roll), sinR = Math.sin(-cam.roll);
  return (x, y, z) => {
    const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
    const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
    const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
    const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
    if (cz < 2) return null;
    const s = VIEW.focal / cz;
    let sx = cx * s, sy = -cy * s;
    const rx = sx * cosR - sy * sinR, ry = sx * sinR + sy * cosR;
    return { x: W / 2 + rx, y: H / 2 + ry, depth: cz, scale: s };
  };
}

function drawSky(ctx, state, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.42, PALETTE.skyMid);
  g.addColorStop(0.68, PALETTE.skyLow);
  g.addColorStop(0.82, PALETTE.horizon);
  g.addColorStop(1, "#7a4a63");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Stars fading into dawn, fixed to the heading so turns feel real.
  ctx.fillStyle = "rgba(255,255,255,.8)";
  for (let i = 0; i < 130; i++) {
    const a = (i * 2.399) % (Math.PI * 2);
    let rel = a - state.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) > 1.15) continue;
    const y = 24 + ((i * 53) % 240);
    ctx.globalAlpha = clamp(0.85 - y / 320, 0.08, 0.8);
    ctx.fillRect(W / 2 + rel * 560, y, i % 7 === 0 ? 2.4 : 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  // Aurora ribbons: layered translucent sine bands in teal and violet.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 32) {
      const sway = Math.sin(x * 0.004 + state.time * 0.25 + band * 1.7) * 34
        + Math.sin(x * 0.011 - state.time * 0.4) * 12;
      const y = 66 + band * 44 + sway - state.pitch * 120;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = W + 40; x >= -40; x -= 32) {
      const sway = Math.sin(x * 0.004 + state.time * 0.25 + band * 1.7) * 34;
      ctx.lineTo(x, 150 + band * 44 + sway - state.pitch * 120);
    }
    ctx.closePath();
    ctx.fillStyle = band === 1 ? "rgba(140,110,255,.16)" : "rgba(64,255,196,.15)";
    ctx.fill();
  }

  // Low sun glow ahead-east and a pale moon opposite.
  const sunRel = Math.atan2(Math.sin(0.9 - state.heading), Math.cos(0.9 - state.heading));
  if (Math.abs(sunRel) < 1.3) {
    const sx = W / 2 + sunRel * 560, sy = H * 0.62 - state.pitch * 260;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 260);
    glow.addColorStop(0, "rgba(255,214,150,.95)");
    glow.addColorStop(0.25, "rgba(255,160,110,.45)");
    glow.addColorStop(1, "rgba(255,140,110,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 270, sy - 270, 540, 540);
    ctx.fillStyle = "#ffe9bd";
    ctx.beginPath(); ctx.arc(sx, sy, 30, 0, 6.29); ctx.fill();
  }
  void cam;
}

function terrainColour(h, slope, depth) {
  let base;
  if (h <= 1.5) base = rgb(PALETTE.seaDeep);
  else if (h < 7) base = rgb(PALETTE.sand);
  else if (h < 58) base = rgb(PALETTE.meadow);
  else if (h < 118) base = rgb(PALETTE.pine);
  else if (h < 175) base = rgb(PALETTE.rock);
  else base = rgb(PALETTE.snow);
  const shade = h <= 1.5 ? 1 : clamp(1 - slope * 0.55, 0.55, 1.08);
  const lit = base.map((v) => clamp(v * shade, 0, 255));
  return mix(lit, FOG, clamp(depth / 4800, 0, 0.6));
}

function drawTerrain(ctx, state, project) {
  const step = 100, range = 2600;
  const cx = Math.round(state.pos.x / step) * step;
  const cz = Math.round(state.pos.z / step) * step;
  const n = Math.floor(range / step);
  const heights = [];
  for (let j = -n; j <= n; j++) {
    heights.push([]);
    for (let i = -n; i <= n; i++) {
      heights[j + n].push(terrainHeight(cx + i * step, cz + j * step));
    }
  }
  const tris = [];
  for (let j = 0; j < n * 2; j++) {
    for (let i = 0; i < n * 2; i++) {
      const x0 = cx + (i - n) * step, z0 = cz + (j - n) * step;
      const corners = [
        [x0, heights[j][i], z0], [x0 + step, heights[j][i + 1], z0],
        [x0, heights[j + 1][i], z0 + step], [x0 + step, heights[j + 1][i + 1], z0 + step],
      ];
      tris.push([corners[0], corners[1], corners[2]]);
      tris.push([corners[1], corners[3], corners[2]]);
    }
  }
  const drawn = [];
  for (const tri of tris) {
    const pts = tri.map(([x, y, z]) => project(x, Math.max(0, y), z));
    if (pts.some((p) => !p)) continue;
    const depth = (pts[0].depth + pts[1].depth + pts[2].depth) / 3;
    if (depth > 3400) continue;
    if (pts.every((p) => p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80)) continue;
    const hAvg = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
    const slope = Math.max(...tri.map((c) => c[1])) - Math.min(...tri.map((c) => c[1]));
    drawn.push({ pts, depth, colour: terrainColour(hAvg, slope / step, depth) });
  }
  drawn.sort((a, b) => b.depth - a.depth);
  for (const t of drawn) {
    ctx.fillStyle = t.colour;
    ctx.beginPath();
    ctx.moveTo(t.pts[0].x, t.pts[0].y);
    ctx.lineTo(t.pts[1].x, t.pts[1].y);
    ctx.lineTo(t.pts[2].x, t.pts[2].y);
    ctx.closePath();
    ctx.fill();
  }
}

function quad(ctx, project, corners, fill) {
  const pts = corners.map(([x, y, z]) => project(x, y, z));
  if (pts.some((p) => !p)) return null;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
  return pts;
}

function drawRunway(ctx, state, project) {
  const { x, z, length, width, elev } = RUNWAY;
  const y = elev + 1.2, hw = width / 2, hl = length / 2;
  quad(ctx, project, [[x - hw - 14, y - 0.4, z - hl - 26], [x + hw + 14, y - 0.4, z - hl - 26],
    [x + hw + 14, y - 0.4, z + hl + 26], [x - hw - 14, y - 0.4, z + hl + 26]], "#8a7a5e");
  quad(ctx, project, [[x - hw, y, z - hl], [x + hw, y, z - hl],
    [x + hw, y, z + hl], [x - hw, y, z + hl]], "#333a4d");
  // Centreline dashes and threshold bars.
  for (let d = -hl + 30; d < hl - 20; d += 64) {
    quad(ctx, project, [[x - 1.6, y + 0.3, z + d], [x + 1.6, y + 0.3, z + d],
      [x + 1.6, y + 0.3, z + d + 34], [x - 1.6, y + 0.3, z + d + 34]], "#f7ead2");
  }
  for (const end of [-hl + 12, hl - 30]) {
    for (let i = -3; i <= 3; i++) {
      quad(ctx, project, [[x + i * 6 - 1.8, y + 0.3, z + end], [x + i * 6 + 1.8, y + 0.3, z + end],
        [x + i * 6 + 1.8, y + 0.3, z + end + 18], [x + i * 6 - 1.8, y + 0.3, z + end + 18]], "#ffffff");
    }
  }
  // Edge lights, brighter as the landing stage begins.
  const lit = state.stage === "landing";
  for (let d = -hl; d <= hl; d += 52) {
    for (const side of [-hw - 5, hw + 5]) {
      const p = project(x + side, y + 2, z + d);
      if (!p) continue;
      const r = clamp(p.scale * (lit ? 3.4 : 2.2), 1, 7);
      ctx.fillStyle = lit ? "#ffd76a" : "#ffe9b0";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.fill();
      if (lit) {
        ctx.fillStyle = "rgba(255,200,80,.28)";
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 6.29); ctx.fill();
      }
    }
  }
}

function drawRing(ctx, state, project, cam, ring, isNext) {
  const centre = project(ring.x, ring.y, ring.z);
  if (!centre || centre.depth > 4200) return;
  const pulse = isNext ? 1 + Math.sin(state.time * 4) * 0.045 : 1;
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const px = ring.x + (cam.right.x * Math.cos(a) + cam.up.x * Math.sin(a)) * ring.radius * pulse;
    const py = ring.y + (cam.right.y * Math.cos(a) + cam.up.y * Math.sin(a)) * ring.radius * pulse;
    const pz = ring.z + (cam.right.z * Math.cos(a) + cam.up.z * Math.sin(a)) * ring.radius * pulse;
    const p = project(px, py, pz);
    if (!p) return;
    pts.push(p);
  }
  const trace = () => {
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
  };
  const width = clamp(centre.scale * 4.6, 2, 17);
  if (isNext) {
    ctx.strokeStyle = "rgba(255,170,60,.30)";
    ctx.lineWidth = width * 2.7;
    trace(); ctx.stroke();
  }
  ctx.strokeStyle = ring.passed ? "rgba(90,255,170,.55)" : isNext ? PALETTE.amber : "rgba(64,224,208,.75)";
  ctx.lineWidth = width;
  trace(); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = Math.max(1, width * 0.32);
  trace(); ctx.stroke();
  // Chevrons on the next ring point the way through.
  if (isNext && centre.scale > 0.12) {
    ctx.fillStyle = "#fff3d6";
    for (const a of [Math.PI / 2, -Math.PI / 2]) {
      const p = pts[Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 40)];
      const s = clamp(centre.scale * 9, 4, 22);
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - s * 0.5);
      ctx.lineTo(p.x + s, p.y - s * 0.5);
      ctx.lineTo(p.x, p.y + s * 0.7);
      ctx.closePath(); ctx.fill();
    }
  }
  if (centre.scale > 0.16) {
    ctx.fillStyle = isNext ? "#fff7e0" : "rgba(220,255,250,.85)";
    ctx.font = `800 ${clamp(centre.scale * 22, 11, 34)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(String(ring.index + 1), centre.x, centre.y + clamp(centre.scale * 8, 4, 12));
  }
}

function drawBuoy(ctx, state, project, buoy, isNext) {
  const bobY = 3 + Math.sin(state.time * 1.6 + buoy.bob) * 1.6;
  const base = project(buoy.x, bobY, buoy.z);
  const top = project(buoy.x, bobY + 30, buoy.z);
  if (!base || !top || base.depth > 3600) return;
  const s = clamp(base.scale, 0.05, 3);
  ctx.strokeStyle = "rgba(207,238,242,.7)";
  ctx.lineWidth = Math.max(1, s * 1.4);
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 34 * s, 9 * s, 0, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = buoy.skimmed ? "#57d98d" : "#ff5347";
  ctx.beginPath();
  ctx.moveTo(base.x - 11 * s, base.y);
  ctx.lineTo(base.x + 11 * s, base.y);
  ctx.lineTo(top.x + 4 * s, top.y + 12 * s);
  ctx.lineTo(top.x - 4 * s, top.y + 12 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3df";
  ctx.fillRect(top.x - 5 * s, top.y + 16 * s, 10 * s, 6 * s);
  const blink = Math.sin(state.time * 5 + buoy.bob) > 0;
  ctx.fillStyle = blink ? "#ffe27a" : "#b98a2e";
  ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(2, 5 * s), 0, 6.29); ctx.fill();
  if (isNext) {
    ctx.strokeStyle = "rgba(255,200,87,.8)";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(top.x, top.y, 20 * s + 8, 0, 6.29); ctx.stroke();
  }
}

function drawLighthouse(ctx, state, project) {
  const baseY = Math.max(0, terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z));
  const base = project(LIGHTHOUSE.x, baseY, LIGHTHOUSE.z);
  const top = project(LIGHTHOUSE.x, baseY + LIGHTHOUSE.height, LIGHTHOUSE.z);
  if (!base || !top || base.depth > 4200) return;
  const s = clamp(base.scale, 0.04, 2.4);
  for (let i = 0; i < 5; i++) {
    const y0 = base.y + (top.y - base.y) * (i / 5);
    const y1 = base.y + (top.y - base.y) * ((i + 1) / 5);
    const w0 = (17 - i * 1.7) * s, w1 = (17 - (i + 1) * 1.7) * s;
    ctx.fillStyle = i % 2 ? "#f6f0ff" : "#e84f5f";
    ctx.beginPath();
    ctx.moveTo(base.x - w0, y0); ctx.lineTo(base.x + w0, y0);
    ctx.lineTo(base.x + w1, y1); ctx.lineTo(base.x - w1, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#232946";
  ctx.fillRect(top.x - 11 * s, top.y - 13 * s, 22 * s, 14 * s);
  const beamA = state.time * 0.55;
  const bx = top.x + Math.cos(beamA) * 330 * s, by = top.y - 6 * s + Math.sin(beamA) * 40 * s;
  const beam = ctx.createLinearGradient(top.x, top.y, bx, by);
  beam.addColorStop(0, "rgba(255,240,180,.55)");
  beam.addColorStop(1, "rgba(255,240,180,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y - 8 * s);
  ctx.lineTo(bx, by - 26 * s);
  ctx.lineTo(bx, by + 26 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff2b8";
  ctx.beginPath(); ctx.arc(top.x, top.y - 6 * s, Math.max(2.5, 6 * s), 0, 6.29); ctx.fill();
}

function drawScenery(ctx, state, project, scenery) {
  const items = [];
  for (const tree of scenery.trees) {
    const p = project(tree.x, tree.y, tree.z);
    if (p && p.depth < 2400) items.push({ p, kind: "tree", o: tree });
  }
  for (const house of scenery.houses) {
    const p = project(house.x, house.y, house.z);
    if (p && p.depth < 2800) items.push({ p, kind: "house", o: house });
  }
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const { p, kind, o } of items) {
    const s = clamp(p.scale, 0.03, 2.6);
    if (kind === "tree") {
      const h = 34 * o.s * s, w = 13 * o.s * s;
      ctx.fillStyle = o.tint > 0.75 ? "#e8f2ff" : "#17503f";
      for (let tier = 0; tier < 3; tier++) {
        const ty = p.y - h * (tier / 3), tw = w * (1 - tier * 0.26);
        ctx.beginPath();
        ctx.moveTo(p.x - tw, ty);
        ctx.lineTo(p.x + tw, ty);
        ctx.lineTo(p.x, ty - h * 0.48);
        ctx.closePath(); ctx.fill();
      }
    } else {
      const w = o.w * s, h = o.w * 0.62 * s;
      ctx.fillStyle = o.roof > 0.5 ? "#f2e4cf" : "#d9e6f2";
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = o.roof > 0.5 ? "#c94f5e" : "#33506e";
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - h);
      ctx.lineTo(p.x + w * 0.62, p.y - h);
      ctx.lineTo(p.x, p.y - h * 1.75);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffd76a";
      ctx.fillRect(p.x - w * 0.24, p.y - h * 0.68, Math.max(1.5, w * 0.16), Math.max(1.5, h * 0.3));
      ctx.fillRect(p.x + w * 0.1, p.y - h * 0.68, Math.max(1.5, w * 0.16), Math.max(1.5, h * 0.3));
    }
  }
  // Clouds drift as soft dawn billboards.
  for (const cloud of scenery.clouds) {
    const p = project(cloud.x, cloud.y, cloud.z);
    if (!p || p.depth > 5200) continue;
    const s = clamp(p.scale, 0.05, 1.6);
    ctx.fillStyle = "rgba(255,214,205,.34)";
    for (const [ox, oy, r] of [[0, 0, 1], [-0.8, 0.16, 0.66], [0.85, 0.14, 0.72], [0.2, -0.24, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * cloud.s * s, p.y + oy * cloud.s * s * 0.4,
        cloud.s * r * s, cloud.s * r * s * 0.34, 0, 0, 6.29);
      ctx.fill();
    }
  }
}

export function renderScene(ctx, state, scenery, mode) {
  const cam = makeCamera(state, mode);
  const project = projector(cam);
  drawSky(ctx, state, cam);
  drawTerrain(ctx, state, project);
  drawRunway(ctx, state, project);
  drawScenery(ctx, state, project, scenery);
  drawLighthouse(ctx, state, project);
  state.buoys.forEach((buoy, i) =>
    drawBuoy(ctx, state, project, buoy, state.stage === "buoys" && i === state.buoyAt));
  [...state.rings].filter((r) => !r.passed).reverse().forEach((ring) =>
    drawRing(ctx, state, project, cam, ring, state.stage === "rings" && ring.index === state.ringAt));
  return { cam, project };
}
