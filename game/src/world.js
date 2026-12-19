// The Aurelia archipelago: island heightfield, runway, harbour town, villages,
// lighthouse, boats, clouds and the mission markers (rings, drop pads).
// Everything is procedural and deterministic, so every sortie flies the same
// recognisable islands and the minimap can draw them from the same data.

import { MeshBuilder, hexColor, shade, mixColor, GLOW_LIT, GLOW_SKY, GLOW_WATER } from './geometry.js';
import { clamp, hash2, lerp } from './math3d.js';

export const WORLD_RADIUS = 2700;
export const SEA_LEVEL = 0;
export const RUNWAY = { x: 0, z: 0, y: 14, halfWidth: 15, halfLength: 250, heading: 0 };

export const ISLANDS = [
  { x: 0, z: 0, radius: 640, height: 48, name: 'Home Field' },
  { x: 1180, z: -520, radius: 540, height: 62, name: 'Port Aurelia' },
  { x: -1280, z: -1080, radius: 720, height: 196, name: 'Mount Cinder' },
  { x: -980, z: 880, radius: 570, height: 74, name: 'Fernwick' },
  { x: 920, z: -1520, radius: 430, height: 56, name: 'Gull Rock' },
  { x: 380, z: 1420, radius: 660, height: 82, name: 'Saffron Farm' },
  { x: -1980, z: 60, radius: 520, height: 96, name: 'Westreach' },
  { x: 1980, z: 520, radius: 560, height: 88, name: 'Eastreach' },
  { x: -420, z: -1980, radius: 480, height: 70, name: 'North Cay' },
];

// Cargo pads are flattened into the heightfield so a crate can land on them.
export const DROP_ZONES = [
  { x: 1010, z: -330, y: 22, name: 'Port Aurelia dock' },
  { x: 380, z: 1290, y: 30, name: 'Saffron Farm' },
  { x: -920, z: 800, y: 34, name: 'Fernwick green' },
];

// The ring course threads the islands; yaw faces the direction of travel.
const RING_POINTS = [
  [0, 152, -580], [560, 205, -1080], [1180, 185, -800], [1560, 255, -120],
  [1080, 215, 560], [260, 185, 980], [-680, 225, 720], [-1120, 285, -180],
];
export const RINGS = RING_POINTS.map(([x, y, z], i) => {
  // Each ring faces the pilot flying in from the previous point (the runway
  // for ring one), so it presents as a circle on approach, never edge-on.
  const prev = i === 0 ? [0, 0, 250] : RING_POINTS[i - 1];
  return { x, y, z, radius: 31, yaw: Math.atan2(x - prev[0], -(z - prev[2])) };
});

function ridgeNoise(x, z) {
  return Math.sin(x * 0.004 + Math.sin(z * 0.003) * 2.1) * Math.cos(z * 0.005 + Math.sin(x * 0.002) * 1.7);
}

/** Terrain height in metres at a world point; sea floor sits below zero. */
export function heightAt(x, z) {
  let h = -9;
  for (const island of ISLANDS) {
    const dx = x - island.x;
    const dz = z - island.z;
    const d2 = (dx * dx + dz * dz) / (island.radius * island.radius);
    if (d2 < 4) h += island.height * Math.exp(-d2 * 1.55);
  }
  const land = clamp(h / 60, 0, 1);
  h += ridgeNoise(x, z) * 13 * land + Math.sin(x * 0.02) * Math.cos(z * 0.017) * 2.4 * land;
  // Flatten the home-field plateau the runway sits on.
  const rx = x / 190;
  const rz = z / 470;
  const runwayBlend = clamp(1 - (rx * rx + rz * rz), 0, 1);
  if (runwayBlend > 0) h = lerp(h, RUNWAY.y, Math.min(1, runwayBlend * 1.6));
  for (const pad of DROP_ZONES) {
    const dx = x - pad.x;
    const dz = z - pad.z;
    const blend = clamp(1 - Math.hypot(dx, dz) / 95, 0, 1);
    if (blend > 0) h = lerp(h, pad.y, Math.min(1, blend * 1.7));
  }
  return h;
}

export function slopeAt(x, z) {
  const e = 14;
  const dx = heightAt(x + e, z) - heightAt(x - e, z);
  const dz = heightAt(x, z + e) - heightAt(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}

const SAND = hexColor('#e8cf9a');
const GRASS = hexColor('#5da653');
const FOREST = hexColor('#2f7a44');
const DRY = hexColor('#a9b45e');
const ROCK = hexColor('#7d7468');
const SNOW = hexColor('#f4f6f8');
const SEABED = hexColor('#1d6f7e');

function terrainColor(x, z, h, slope) {
  if (h < 1.5) return mixColor(SEABED, SAND, clamp((h + 9) / 11, 0, 1));
  if (h < 15) return mixColor(SAND, GRASS, clamp((h - 10.5) / 4.5, 0, 1));
  const patch = 0.5 + ridgeNoise(x * 0.6, z * 0.6) * 0.5;
  let color = mixColor(mixColor(GRASS, DRY, patch * 0.45), FOREST, clamp(patch - 0.35, 0, 0.6));
  if (h > 95) color = mixColor(color, ROCK, clamp((h - 95) / 55, 0, 1));
  if (h > 158) color = mixColor(color, SNOW, clamp((h - 158) / 30, 0, 1));
  if (slope > 0.55) color = mixColor(color, ROCK, clamp((slope - 0.55) * 1.4, 0, 0.85));
  return shade(color, 0.92 + hash2(Math.floor(x / 56), Math.floor(z / 56)) * 0.16);
}

export function buildTerrain() {
  const mesh = new MeshBuilder();
  const extent = 3000;
  const step = 40;
  for (let gx = -extent; gx < extent; gx += step) {
    for (let gz = -extent; gz < extent; gz += step) {
      const corners = [
        [gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step],
      ].map(([x, z]) => [x, heightAt(x, z), z]);
      const cx = gx + step / 2;
      const cz = gz + step / 2;
      const color = terrainColor(cx, cz, heightAt(cx, cz), slopeAt(cx, cz));
      // Wound so the normal points up.
      mesh.quad(corners[0], corners[3], corners[2], corners[1], color);
    }
  }
  return mesh.build();
}

export function buildWater() {
  const mesh = new MeshBuilder();
  const e = 9000;
  mesh.quad([-e, SEA_LEVEL, -e], [-e, SEA_LEVEL, e], [e, SEA_LEVEL, e], [e, SEA_LEVEL, -e],
    hexColor('#146b8a'), GLOW_WATER);
  return mesh.build();
}

export const SUN_DIRECTION = { x: -0.52, y: 0.5, z: -0.7 };

export function buildSky() {
  const mesh = new MeshBuilder();
  const radius = 7600;
  const horizon = hexColor('#ffcf99');
  const mid = hexColor('#8fc3e8');
  const zenith = hexColor('#2e6fb7');
  const rings = 30;
  const segments = 24;
  for (let r = 0; r < rings; r += 1) {
    const phi0 = (r / rings) * Math.PI * 0.62;
    const phi1 = ((r + 1) / rings) * Math.PI * 0.62;
    const colorAt = (phi) => {
      // phi near 1.48 is the horizon as seen from flight altitude.
      const t = clamp((1.58 - phi) / 0.52, 0, 1);
      return t < 0.32 ? mixColor(horizon, mid, t / 0.32) : mixColor(mid, zenith, (t - 0.32) / 0.68);
    };
    for (let i = 0; i < segments; i += 1) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const point = (phi, a) => [
        Math.sin(phi) * Math.cos(a) * radius,
        Math.cos(phi) * radius - 500,
        Math.sin(phi) * Math.sin(a) * radius,
      ];
      // Reversed winding: seen from inside the dome.
      mesh.quadGradient(point(phi0, a0), point(phi0, a1), point(phi1, a1), point(phi1, a0),
        colorAt(phi0), colorAt(phi1), GLOW_SKY);
    }
  }
  // Sun disc and halo, placed along the light direction.
  const sun = [SUN_DIRECTION.x * 6800, SUN_DIRECTION.y * 6800, SUN_DIRECTION.z * 6800];
  mesh.sphere(sun[0], sun[1], sun[2], 420, hexColor('#fff3c4'), GLOW_SKY, 1, 8, 12);
  mesh.sphere(sun[0], sun[1], sun[2], 760, hexColor('#ffdf9e'), GLOW_SKY, 1, 6, 10);
  return mesh.build();
}

function buildTree(mesh, x, z, h, seed) {
  const trunk = hexColor('#6b4a2f');
  const greens = ['#3f9e57', '#4fae62', '#35854b', '#63bc74'];
  const leaf = hexColor(greens[Math.floor(seed * greens.length) % greens.length]);
  const size = 0.8 + seed * 0.7;
  mesh.cylinder(x, h - 1, h + 4 * size, z, 0.7 * size, trunk, 5);
  mesh.cone(x, h + 3 * size, z, 5.2 * size, 11 * size, leaf, 7);
  mesh.cone(x, h + 8 * size, z, 3.8 * size, 8 * size, shade(leaf, 1.12), 7);
}

function buildHouse(mesh, x, z, yaw, seed) {
  const h = heightAt(x, z);
  const walls = ['#f2e3c6', '#e8b48c', '#dfe8ee', '#f0c9c0', '#cfe0c8'];
  const roofs = ['#b5523c', '#8c4a56', '#5d6e8c', '#a86a34'];
  const wall = hexColor(walls[Math.floor(seed * walls.length) % walls.length]);
  const roof = hexColor(roofs[Math.floor(seed * 7) % roofs.length]);
  const w = 13 + seed * 7;
  const d = 11 + seed * 6;
  const wallH = 7 + seed * 5;
  mesh.box(x, h + wallH / 2 - 0.5, z, w, wallH, d, wall, 0, yaw);
  mesh.cone(x, h + wallH - 0.6, z, Math.max(w, d) * 0.78, 6 + seed * 3, roof, 4);
  // Lit windows on the harbour side.
  const lit = hexColor('#ffd97a');
  for (let i = -1; i <= 1; i += 1) {
    const wx = x + Math.cos(yaw) * i * w * 0.28 - Math.sin(yaw) * (d / 2 + 0.15);
    const wz = z - Math.sin(yaw) * i * w * 0.28 - Math.cos(yaw) * (d / 2 + 0.15);
    mesh.box(wx, h + wallH * 0.45, wz, 1.7, 2.2, 0.3, lit, GLOW_LIT, yaw);
  }
}

function buildRunway(mesh) {
  const asphalt = hexColor('#3a3f47');
  const paint = hexColor('#f5f2e8');
  const y = RUNWAY.y;
  mesh.box(0, y + 0.25, 0, RUNWAY.halfWidth * 2 + 8, 0.5, RUNWAY.halfLength * 2 + 30, shade(asphalt, 0.8));
  mesh.box(0, y + 0.55, 0, RUNWAY.halfWidth * 2, 0.5, RUNWAY.halfLength * 2, asphalt);
  // Centreline dashes and threshold piano keys.
  for (let z = -RUNWAY.halfLength + 26; z < RUNWAY.halfLength - 10; z += 34) {
    mesh.box(0, y + 0.85, z, 1.6, 0.12, 17, paint);
  }
  for (const end of [-1, 1]) {
    for (let i = -2; i <= 2; i += 1) {
      mesh.box(i * 5.4, y + 0.85, end * (RUNWAY.halfLength - 13), 2.6, 0.12, 20, paint);
    }
  }
  // Edge lights and approach lights, lit for the golden hour.
  const lamp = hexColor('#ffe9a8');
  for (let z = -RUNWAY.halfLength; z <= RUNWAY.halfLength; z += 42) {
    mesh.sphere(-RUNWAY.halfWidth - 3, y + 1.1, z, 0.85, lamp, GLOW_LIT, 1, 4, 6);
    mesh.sphere(RUNWAY.halfWidth + 3, y + 1.1, z, 0.85, lamp, GLOW_LIT, 1, 4, 6);
  }
  for (let i = 1; i <= 5; i += 1) {
    mesh.sphere(0, y + 1 + i * 0.4, RUNWAY.halfLength + i * 34, 1.0, hexColor('#ff9d5c'), GLOW_LIT, 1, 4, 6);
  }
  // Apron, hangars, tower and windsock.
  mesh.box(86, y + 0.3, 90, 120, 0.5, 150, shade(asphalt, 1.12));
  const hangar = hexColor('#7d8a99');
  for (const z of [40, 128]) {
    mesh.box(112, y + 9, z, 52, 18, 64, hangar);
    mesh.cylinder(112, y + 17, y + 17.1, z, 26, shade(hangar, 1.15), 10);
    mesh.box(85.5, y + 8, z, 1.2, 15, 44, shade(hangar, 0.62));
  }
  mesh.box(66, y + 17, -70, 13, 34, 13, hexColor('#e8e2d4'));
  mesh.box(66, y + 37, -70, 19, 7, 19, hexColor('#274b63'));
  mesh.box(66, y + 37, -70, 19.6, 3.4, 19.6, hexColor('#bfe6f2'), GLOW_LIT);
  mesh.cone(66, y + 40.5, -70, 15, 7, hexColor('#b5523c'), 4);
  mesh.cylinder(-46, y, y + 15, 150, 0.5, hexColor('#d8d8d8'), 6);
  mesh.cone(-38, y + 13.4, 150, 2.4, 3.2, hexColor('#f07f2e'), 7);
  // Parked courier planes on the apron, simple silhouettes.
  for (const [px, pz, yaw] of [[64, 150, 0.4], [92, 176, -0.3]]) {
    mesh.taperedBox(px, pz - 9, 1.6, 1.7, y + 3.4, pz + 9, 0.7, 0.9, y + 4.1, hexColor('#e8eef2'));
    mesh.box(px, y + 4.4, pz - 1, 21, 0.7, 3.6, hexColor('#d84f35'), 0, yaw);
  }
}

function buildLighthouse(mesh) {
  const x = 760;
  const z = -1010;
  const h = Math.max(heightAt(x, z), 6);
  for (let i = 0; i < 5; i += 1) {
    mesh.cylinder(x, h + i * 9, h + (i + 1) * 9, z, 6.5 - i * 0.55,
      hexColor(i % 2 ? '#c8433a' : '#f4efe4'), 12);
  }
  mesh.cylinder(x, h + 45, h + 52, z, 4.6, hexColor('#ffe9a8'), 10, GLOW_LIT);
  mesh.cone(x, h + 52, z, 6.4, 7, hexColor('#33404f'), 10);
}

function buildBoats(mesh) {
  const boats = [
    [560, -260, 0.7], [880, -90, -0.4], [-520, 420, 1.9], [240, 760, 2.6],
    [-1180, -420, 0.2], [1420, -980, -1.2], [-300, -860, 1.1], [640, 1180, -2.2],
  ];
  for (const [x, z, yaw] of boats) {
    const hull = hexColor('#8c4a34');
    mesh.box(x, 1.6, z, 7, 3.2, 24, hull, 0, yaw);
    mesh.cylinder(x, 3, 26, z, 0.45, hexColor('#5d4630'), 5);
    const sx = Math.sin(yaw);
    const sz = Math.cos(yaw);
    mesh.triangle(
      [x, 25, z],
      [x - sz * 11, 4.5, z + sx * 11],
      [x, 4.5, z],
      hexColor('#f7f1de'),
    );
    mesh.triangle(
      [x, 22, z],
      [x + sz * 8, 4.5, z - sx * 8],
      [x, 4.5, z],
      shade(hexColor('#f7f1de'), 0.88),
    );
  }
}

function buildTownAndVillages(mesh) {
  // Port Aurelia: streets of houses above the harbour, plus a church spire.
  let placed = 0;
  for (let gx = 0; gx < 9; gx += 1) {
    for (let gz = 0; gz < 7; gz += 1) {
      const seed = hash2(gx * 3.1, gz * 7.7);
      if (seed < 0.22) continue;
      const x = 1010 + gx * 52 + (seed - 0.5) * 22;
      const z = -700 + gz * 54 + (hash2(gz, gx) - 0.5) * 22;
      const h = heightAt(x, z);
      if (h < 17 || h > 78 || slopeAt(x, z) > 0.6) continue;
      buildHouse(mesh, x, z, (seed - 0.5) * 0.5, seed);
      placed += 1;
    }
  }
  const churchX = 1215;
  const churchZ = -545;
  const ch = heightAt(churchX, churchZ);
  mesh.box(churchX, ch + 11, churchZ, 20, 22, 34, hexColor('#efe6d2'));
  mesh.box(churchX, ch + 26, churchZ - 12, 11, 30, 11, hexColor('#e2d5ba'));
  mesh.cone(churchX, ch + 41, churchZ - 12, 9, 22, hexColor('#3e6e6a'), 4);
  // Villages at Fernwick and Saffron Farm, and a farmstead on Home Field.
  const villages = [
    { x: -980, z: 880, count: 16, spread: 190 },
    { x: 380, z: 1420, count: 14, spread: 210 },
    { x: -240, z: 330, count: 7, spread: 120 },
  ];
  for (const village of villages) {
    for (let i = 0; i < village.count; i += 1) {
      const seed = hash2(village.x + i * 13.7, village.z - i * 5.3);
      const angle = seed * Math.PI * 2;
      const dist = 40 + hash2(i, village.x) * village.spread;
      const x = village.x + Math.cos(angle) * dist;
      const z = village.z + Math.sin(angle) * dist;
      const h = heightAt(x, z);
      if (h < 17 || slopeAt(x, z) > 0.55) continue;
      if (DROP_ZONES.some((pad) => Math.hypot(x - pad.x, z - pad.z) < 70)) continue;
      buildHouse(mesh, x, z, seed * 3, seed);
      placed += 1;
    }
  }
  // Saffron fields: flat amber patches stitched onto the farm island.
  for (let i = 0; i < 9; i += 1) {
    const seed = hash2(i * 9.1, 44.2);
    const x = 180 + (i % 3) * 190 + seed * 40;
    const z = 1240 + Math.floor(i / 3) * 170 + seed * 30;
    const h = heightAt(x, z);
    if (h < 16) continue;
    mesh.box(x, h + 0.4, z, 130, 0.8, 105, hexColor(i % 2 ? '#d9a441' : '#b7a24a'), 0, seed * 0.6);
  }
  return placed;
}

function buildDropPads(mesh) {
  for (const pad of DROP_ZONES) {
    mesh.disc(pad.x, pad.y + 0.7, pad.z, 46, hexColor('#e8e2d4'), 28);
    mesh.disc(pad.x, pad.y + 0.9, pad.z, 38, hexColor('#c8433a'), 28);
    mesh.disc(pad.x, pad.y + 1.1, pad.z, 26, hexColor('#f4efe4'), 28);
    mesh.disc(pad.x, pad.y + 1.3, pad.z, 13, hexColor('#c8433a'), 24, GLOW_LIT);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      mesh.sphere(pad.x + Math.cos(a) * 50, pad.y + 2, pad.z + Math.sin(a) * 50,
        1.4, hexColor('#ffe9a8'), GLOW_LIT, 1, 4, 6);
    }
    // Beacon post so the pad is findable from the air.
    mesh.cylinder(pad.x + 58, pad.y, pad.y + 34, pad.z, 1.1, hexColor('#d8d8d8'), 6);
    mesh.sphere(pad.x + 58, pad.y + 36, pad.z, 3.2, hexColor('#ffcf5c'), GLOW_LIT, 1, 6, 8);
  }
}

export function buildProps() {
  const mesh = new MeshBuilder();
  buildRunway(mesh);
  buildLighthouse(mesh);
  buildBoats(mesh);
  buildTownAndVillages(mesh);
  buildDropPads(mesh);
  // Forest scatter over every island, kept clear of runway, pads and towns.
  for (let gx = -2600; gx <= 2600; gx += 58) {
    for (let gz = -2600; gz <= 2600; gz += 58) {
      const seed = hash2(gx * 0.37, gz * 0.73);
      if (seed < 0.42) continue;
      const x = gx + (seed - 0.5) * 40;
      const z = gz + (hash2(gz, gx) - 0.5) * 40;
      const h = heightAt(x, z);
      if (h < 18 || h > 118 || slopeAt(x, z) > 0.62) continue;
      if (Math.abs(x) < 150 && Math.abs(z) < 430) continue;
      if (DROP_ZONES.some((pad) => Math.hypot(x - pad.x, z - pad.z) < 85)) continue;
      if (Math.hypot(x - 1180, z + 520) < 330) continue;
      buildTree(mesh, x, z, h, seed);
    }
  }
  return mesh.build();
}

export function buildClouds() {
  const mesh = new MeshBuilder();
  const warm = hexColor('#fff4e2');
  const shadow = hexColor('#d9e4ee');
  for (let i = 0; i < 46; i += 1) {
    const seed = hash2(i * 17.3, i * 3.9);
    const angle = seed * Math.PI * 2;
    const dist = 500 + hash2(i, 8.8) * 2600;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const y = 400 + hash2(i, 2.2) * 260;
    const puffs = 3 + Math.floor(seed * 3);
    for (let p = 0; p < puffs; p += 1) {
      const px = x + (p - puffs / 2) * 52 + (hash2(i, p) - 0.5) * 30;
      const pz = z + (hash2(p, i) - 0.5) * 56;
      const r = 42 + hash2(i * 3, p * 7) * 46;
      mesh.sphere(px, y + (hash2(p, i * 2) - 0.5) * 16, pz, r,
        p % 2 ? warm : shadow, GLOW_LIT, 0.42, 5, 9);
    }
  }
  return mesh.build();
}

/** A little flock of gulls, drawn moving as one mesh. */
export function buildBirds() {
  const mesh = new MeshBuilder();
  const dark = hexColor('#2c3844');
  for (let i = 0; i < 9; i += 1) {
    const x = (i % 3 - 1) * 26 + (i > 5 ? 13 : 0);
    const z = Math.floor(i / 3) * 30;
    const y = (i % 2) * 4;
    mesh.triangle([x, y, z], [x - 9, y + 2.6, z + 3], [x - 1.5, y, z + 4.5], dark);
    mesh.triangle([x, y, z], [x + 1.5, y, z + 4.5], [x + 9, y + 2.6, z + 3], dark);
  }
  return mesh.build();
}
