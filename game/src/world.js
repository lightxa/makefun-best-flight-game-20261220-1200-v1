// The skerry archipelago: island heightfield, home strip, ring course,
// harbour buoys, village, lighthouse and scattered pines. All seeded,
// so every sortie flies the same recognisable coast.

import { clamp } from "./config.js";

export const RUNWAY = { x: 0, z: 0, heading: 0, length: 620, width: 46, elev: 14 };
export const LIGHTHOUSE = { x: -430, z: 520, height: 96 };

const ISLANDS = [
  { x: 0, z: 60, r: 760, h: 46 },        // home island, flattened for the strip
  { x: -1500, z: 1700, r: 900, h: 150 },
  { x: 1400, z: 2300, r: 1050, h: 190 },
  { x: -300, z: 3900, r: 1150, h: 230 },
  { x: 2300, z: 4600, r: 900, h: 160 },
  { x: -2400, z: 5200, r: 1200, h: 260 },
  { x: 500, z: 6500, r: 1300, h: 300 },
  { x: -1600, z: -1500, r: 850, h: 130 },
  { x: 1900, z: -1200, r: 950, h: 170 },
  { x: 200, z: -3200, r: 1100, h: 210 },
];

function hash(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function ridge(x, z) {
  return Math.sin(x * 0.0016 + Math.sin(z * 0.0011) * 2.2) *
         Math.cos(z * 0.0013 + Math.sin(x * 0.0009) * 1.7);
}

export function terrainHeight(x, z) {
  let h = -26;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isle.r;
    if (d < 1.35) {
      const dome = Math.pow(Math.max(0, 1 - d * d), 1.35) * isle.h;
      h = Math.max(h, dome + ridge(x, z) * 26 * Math.max(0, 1 - d) - 8);
    }
  }
  // Flatten the home strip plateau so the runway sits on level ground.
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z - RUNWAY.z);
  const plateau = Math.max(rx / 170, rz / 440);
  const flat = plateau < 1 ? 1 : clamp(1 - (plateau - 1) * 1.5, 0, 1);
  if (flat > 0) h = h * (1 - flat) + RUNWAY.elev * flat;
  return h;
}

export function groundAt(x, z) {
  return Math.max(0, terrainHeight(x, z));
}

// Ring course: a sweeping loop out over the skerries and back home.
export function buildCourse(sortie) {
  const anchors = [
    [0, 190, 1150], [-620, 250, 2050], [-1450, 330, 2900], [-350, 300, 3850],
    [950, 360, 3300], [1650, 280, 2150], [700, 210, 1150], [60, 150, 620],
  ];
  const rings = anchors.slice(0, sortie.rings).map(([x, y, z], i) => ({
    x, y, z, radius: sortie.ringRadius, index: i, passed: false, centre: false,
  }));
  const buoySpots = [
    [-980, 1500], [-1900, 3600], [300, 4800], [2050, 3050], [1150, 620],
  ];
  const buoys = buoySpots.slice(0, sortie.buoys).map(([x, z], i) => ({
    x, z, index: i, skimmed: false, bob: hash(x, z) * 6.28,
  }));
  return { rings, buoys };
}

export function buildScenery() {
  const trees = [], houses = [], clouds = [];
  for (let i = 0; i < 900; i++) {
    const x = (hash(i, 7) - 0.5) * 7600, z = (hash(i, 13) - 0.5) * 9800 + 1800;
    const h = terrainHeight(x, z);
    if (h > 12 && h < 150 && Math.abs(x) > 180) {
      trees.push({ x, z, y: h, s: 0.8 + hash(i, 21) * 0.9, tint: hash(i, 31) });
    }
  }
  // Harbour village on the home island shore, windows lit for dawn.
  for (let i = 0; i < 26; i++) {
    const x = 300 + (hash(i, 41) - 0.5) * 420, z = -260 + hash(i, 43) * 640;
    const h = terrainHeight(x, z);
    if (h > 4) houses.push({ x, z, y: h, w: 26 + hash(i, 47) * 22, roof: hash(i, 53) });
  }
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (hash(i, 61) - 0.5) * 9000, z: (hash(i, 67) - 0.5) * 11000 + 2000,
      y: 520 + hash(i, 71) * 420, s: 130 + hash(i, 73) * 260,
    });
  }
  return { trees, houses, clouds };
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < RUNWAY.width * 0.9 &&
         Math.abs(z - RUNWAY.z) < RUNWAY.length / 2 + 46;
}
