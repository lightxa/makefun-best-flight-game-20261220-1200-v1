// Aurora Post: Skerry Mail Run — tuning constants and the dawn palette.
// You fly the mail plane "Puffin" between snow-dusted skerries at first
// light, threading aurora rings, skimming harbour buoys and landing home.

export const VIEW = { width: 1280, height: 720, focal: 620 };

export const PLANE = {
  minSpeed: 16, stallSpeed: 27, cruiseSpeed: 58, maxSpeed: 104,
  pitchRate: 0.85, rollRate: 2.4, maxPitch: 0.62, maxRoll: 1.05,
  turnGain: 0.62, gravityDrag: 14, throttleAccel: 26,
};

export const SORTIES = [
  { name: "First Light Post", rings: 6, ringRadius: 34, buoys: 3, fuel: 100, wind: 0.0 },
  { name: "Harbour Rush", rings: 7, ringRadius: 29, buoys: 4, fuel: 88, wind: 0.35 },
  { name: "Aurora Finale", rings: 8, ringRadius: 25, buoys: 5, fuel: 78, wind: 0.7 },
];

export const PALETTE = {
  skyTop: "#1b1f52", skyMid: "#4a3a7d", skyLow: "#c65d7b", horizon: "#ffb37a",
  seaDeep: "#173a5e", seaLight: "#2e7d9b", foam: "#cfeef2",
  snow: "#f4f1ff", rock: "#5b5570", pine: "#1f5c4d", meadow: "#4d9a6a",
  sand: "#e8c48f", coral: "#ff6b57", cream: "#fff3df", teal: "#19b3a6",
  amber: "#ffc857", ink: "#141a33", hud: "#aef3e2", hudDim: "rgba(10,18,40,.55)",
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const headingDeg = (h) => ((h * 180 / Math.PI) % 360 + 360) % 360;
