// Aurora Post: Skerry Mail Run — game loop, screens and particles.
// Fly three dawn sorties: thread aurora rings, skim harbour buoys low,
// then land Puffin on the lit home strip before the fuel runs dry.

import { buildScenery } from "./world.js";
import { newSortie, stepFlight } from "./flight.js";
import { renderScene } from "./render.js";
import { drawChasePlane, drawCockpit } from "./aircraft.js";
import { drawHud } from "./hud.js";
import { makeInput } from "./input.js";
import { makeAudio } from "./audio.js";
import { shotScene } from "./shots.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const scenery = buildScenery();
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let screen = "title";           // title | flying | paused | ended
let mode = "chase";             // chase | cockpit
let state = newSortie(0, 0);
let particles = [];
let last = performance.now();

if (shot) {
  const scene = shotScene(shot);
  state = scene.state;
  mode = scene.mode;
  screen = "flying";
  seedParticles();
  drawFrame();
} else {
  requestAnimationFrame(frame);
}

const input = makeInput(canvas, {
  onKey(code) {
    audio.unlock();
    if (code === "KeyC" && screen === "flying") mode = mode === "chase" ? "cockpit" : "chase";
    else if (code === "KeyP" && (screen === "flying" || screen === "paused")) {
      screen = screen === "flying" ? "paused" : "flying";
    } else if (code === "KeyM") audio.toggleMute();
    else if ((code === "Enter" || code === "MouseDown") && screen === "title") startSortie(0, 0);
    else if (code === "Enter" && screen === "ended") advance();
    else if (code === "KeyT" && screen === "ended") startSortie(0, 0);
  },
});

function startSortie(index, total) {
  state = newSortie(index, total);
  particles = [];
  screen = "flying";
  state.message = "Thread the amber rings over the skerries.";
  state.messageAt = 0;
}

function advance() {
  if (state.landed && state.sortieIndex < 2) {
    startSortie(state.sortieIndex + 1, state.totalScore + state.score);
  } else {
    startSortie(0, 0);
  }
}

function seedParticles() {
  particles = [];
  for (let i = 0; i < 26; i++) {
    particles.push({
      x: 640 + (Math.sin(i * 7.3) * 150),
      y: 560 + i * 6.5,
      r: 5 + i * 0.85,
      alpha: 0.34 - i * 0.011,
      vx: Math.sin(i * 3.1) * 14, vy: 66,
    });
  }
}

function updateParticles(dt) {
  const emit = state.throttle > 0.12 && screen === "flying";
  if (emit) {
    particles.push({
      x: 640 - state.roll * 46 + (Math.random() - 0.5) * 26,
      y: 556 - state.pitch * 130,
      r: 5, alpha: 0.32,
      vx: (Math.random() - 0.5) * 22 - state.roll * 60, vy: 74,
    });
  }
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += dt * 15;
    p.alpha -= dt * 0.24;
  }
  particles = particles.filter((p) => p.alpha > 0.01).slice(-70);
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (screen === "flying") {
    const events = [];
    stepFlight(state, input.read(), dt, events);
    for (const e of events) audio.event(e);
    if (state.phase === "landed" || state.phase === "crashed") screen = "ended";
    updateParticles(dt);
  } else if (screen === "title") {
    // Attract mode: Puffin circles the home island behind the title.
    state.time += dt;
    state.heading += dt * 0.11;
    state.roll = -0.34;
    state.pitch = 0.03;
    state.pos.x = Math.sin(state.time * 0.11) * 1050;
    state.pos.z = 500 + Math.cos(state.time * 0.11) * 1050;
    state.pos.y = 265 + Math.sin(state.time * 0.4) * 26;
    updateParticles(dt);
  }
  audio.engine(state.throttle, state.speed, screen === "flying");
  drawFrame();
  requestAnimationFrame(frame);
}

function drawFrame() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 15, (Math.random() - 0.5) * state.shake * 11);
  }
  const { project } = renderScene(ctx, state, scenery, mode);
  if (mode === "chase") drawChasePlane(ctx, state, particles);
  else drawCockpit(ctx, state);
  if (screen !== "title") drawHud(ctx, state, project, mode);
  ctx.restore();
  if (screen === "title") drawTitle();
  else if (screen === "paused") drawPaused();
  else if (screen === "ended") drawEnded();
}

function centred(text, y, font, colour) {
  ctx.fillStyle = colour;
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.fillText(text, 640, y);
}

function drawTitle() {
  ctx.fillStyle = "rgba(16,20,48,.34)";
  ctx.fillRect(0, 0, 1280, 720);
  centred("AURORA POST", 176, "900 92px system-ui, sans-serif", "#fff3df");
  centred("S K E R R Y   M A I L   R U N", 228, "800 30px system-ui, sans-serif", "#ffd76a");
  centred("Fly Puffin the mail plane through aurora rings, skim the harbour buoys,", 292,
    "600 24px system-ui, sans-serif", "#eaf6ff");
  centred("and land her on the lit home strip before the fuel runs dry.", 326,
    "600 24px system-ui, sans-serif", "#eaf6ff");
  const lines = [
    "Arrows / WASD or mouse — bank and pitch      Shift / Ctrl or wheel — throttle",
    "Space — air brake      C — chase / cockpit camera      P — pause      M — mute",
    "Centre rings and low skims build your combo. Stalls, scrapes and",
    "a fast crooked arrival cost hull. Three sorties, rising wind.",
  ];
  lines.forEach((line, i) =>
    centred(line, 396 + i * 36, "600 21px system-ui, sans-serif", "rgba(220,255,250,.92)"));
  const pulse = 0.75 + Math.sin(performance.now() / 380) * 0.25;
  ctx.globalAlpha = pulse;
  centred("PRESS ENTER OR CLICK TO FLY", 610, "900 34px system-ui, sans-serif", "#ffc857");
  ctx.globalAlpha = 1;
}

function drawPaused() {
  ctx.fillStyle = "rgba(16,20,48,.55)";
  ctx.fillRect(0, 0, 1280, 720);
  centred("PAUSED", 340, "900 64px system-ui, sans-serif", "#fff3df");
  centred("Press P to keep flying", 396, "600 24px system-ui, sans-serif", "#aef3e2");
}

function drawEnded() {
  ctx.fillStyle = "rgba(16,20,48,.52)";
  ctx.fillRect(0, 0, 1280, 720);
  const total = state.totalScore + state.score;
  if (state.landed) {
    centred(state.sortieIndex < 2 ? "POST DELIVERED" : "ALL SORTIES FLOWN", 238,
      "900 68px system-ui, sans-serif", "#fff3df");
    centred(`Sortie score ${state.score} · fuel ${Math.round(state.fuel)}% · hull ${Math.round(state.hull)}%`,
      300, "700 26px system-ui, sans-serif", "#eaf6ff");
    centred(`TOTAL ${total}`, 356, "900 44px system-ui, sans-serif", "#ffd76a");
    centred(state.sortieIndex < 2
      ? `Press ENTER for sortie ${state.sortieIndex + 2} — wind rises, fuel tightens`
      : "Press ENTER to fly the whole dawn again", 440,
      "700 24px system-ui, sans-serif", "#aef3e2");
  } else {
    centred("PUFFIN IS DOWN", 238, "900 68px system-ui, sans-serif", "#ffb0a0");
    centred(state.crashReason, 300, "700 26px system-ui, sans-serif", "#eaf6ff");
    centred(`TOTAL ${total}`, 356, "900 44px system-ui, sans-serif", "#ffd76a");
    centred("Press ENTER to try the sortie again", 440, "700 24px system-ui, sans-serif", "#aef3e2");
  }
  centred("T — back to the first sortie", 492, "600 20px system-ui, sans-serif", "rgba(220,255,250,.8)");
}
