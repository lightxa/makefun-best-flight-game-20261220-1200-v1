// Flight model and sortie rules: throttle discipline, stalls, wind gusts,
// ring threading, buoy skims, fuel and hull, and the home landing.

import { PLANE, SORTIES, clamp, wrapAngle } from "./config.js";
import { RUNWAY, buildCourse, groundAt, onRunway, terrainHeight } from "./world.js";

export function newSortie(sortieIndex, totalScore) {
  const sortie = SORTIES[Math.min(sortieIndex, SORTIES.length - 1)];
  const course = buildCourse(sortie);
  return {
    phase: "flying", sortieIndex, sortie, totalScore,
    pos: { x: 0, y: 210, z: -950 }, heading: 0, pitch: 0.02, roll: 0,
    speed: 56, throttle: 0.62, fuel: sortie.fuel, hull: 100,
    rings: course.rings, buoys: course.buoys, ringAt: 0, buoyAt: 0,
    stage: "rings", score: 0, combo: 1, time: 0, message: "",
    messageAt: -9, popup: "", popupAt: -9, gust: 0, stalled: false,
    verticalSpeed: 0, landed: false, crashReason: "", shake: 0,
  };
}

export function targetOf(state) {
  if (state.stage === "rings") return state.rings[state.ringAt] || null;
  if (state.stage === "buoys") {
    const b = state.buoys[state.buoyAt];
    return b ? { x: b.x, y: 26, z: b.z } : null;
  }
  return { x: RUNWAY.x, y: RUNWAY.elev + 30, z: RUNWAY.z - 180 };
}

function say(state, text) { state.message = text; state.messageAt = state.time; }
function pop(state, text) { state.popup = text; state.popupAt = state.time; }

export function stepFlight(state, input, dt, events) {
  if (state.phase !== "flying") return;
  state.time += dt;
  const p = PLANE;

  // Controls: pitch and roll ease toward the pilot's input, mouse or keys.
  state.pitch = clamp(state.pitch + input.pitch * p.pitchRate * dt, -p.maxPitch, p.maxPitch);
  if (!input.pitchHeld) state.pitch *= Math.pow(0.35, dt);
  const rollTarget = input.roll * p.maxRoll;
  state.roll += clamp(rollTarget - state.roll, -p.rollRate * dt, p.rollRate * dt);
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);

  // Energy: throttle pushes, drag and climbing bleed speed, diving gains it.
  const thrust = state.fuel > 0 ? state.throttle * p.throttleAccel : 0;
  const drag = (state.speed - 20) * 0.16 + Math.abs(state.roll) * 2.2;
  state.speed = clamp(
    state.speed + (thrust - drag - Math.sin(state.pitch) * p.gravityDrag) * dt,
    p.minSpeed, p.maxSpeed);
  state.stalled = state.speed < p.stallSpeed;
  if (state.stalled) state.pitch = clamp(state.pitch - dt * 0.55, -p.maxPitch, p.maxPitch);

  // Turn comes from bank; gusts shove the nose on later sorties.
  state.gust = Math.sin(state.time * 0.7) * state.sortie.wind;
  state.heading += (Math.sin(state.roll) * p.turnGain * (46 / Math.max(30, state.speed))
    + state.gust * dt * 0.12) * dt * 3.2;

  const climb = Math.sin(state.pitch) * state.speed - (state.stalled ? 13 : 0);
  state.verticalSpeed = climb;
  state.pos.x += Math.sin(state.heading) * Math.cos(state.pitch) * state.speed * dt;
  state.pos.z += Math.cos(state.heading) * Math.cos(state.pitch) * state.speed * dt;
  state.pos.y += climb * dt;
  state.pos.y = Math.min(state.pos.y, 1150);
  state.fuel = Math.max(0, state.fuel - dt * (0.32 + state.throttle * 0.85));
  state.shake = Math.max(0, state.shake - dt * 2.4);

  checkRings(state, events);
  checkBuoys(state, events);
  checkGround(state, events);
}

function checkRings(state, events) {
  if (state.stage !== "rings") return;
  const ring = state.rings[state.ringAt];
  if (!ring) return;
  const d = Math.hypot(state.pos.x - ring.x, state.pos.y - ring.y, state.pos.z - ring.z);
  if (d < ring.radius + 6) {
    ring.passed = true;
    ring.centre = d < ring.radius * 0.42;
    const gain = Math.round((ring.centre ? 260 : 150) * state.combo);
    state.score += gain;
    state.combo = Math.min(4, state.combo + (ring.centre ? 0.5 : 0.25));
    pop(state, (ring.centre ? "CENTRE RING +" : "RING +") + gain);
    events.push(ring.centre ? "centre" : "ring");
    state.ringAt++;
    if (state.ringAt >= state.rings.length) {
      state.stage = "buoys";
      say(state, "Mail rings done. Skim the harbour buoys, low and slow.");
    }
  }
}

function checkBuoys(state, events) {
  if (state.stage !== "buoys") return;
  const buoy = state.buoys[state.buoyAt];
  if (!buoy) return;
  const flat = Math.hypot(state.pos.x - buoy.x, state.pos.z - buoy.z);
  if (flat < 70 && state.pos.y < 46) {
    buoy.skimmed = true;
    const gain = Math.round(190 * state.combo);
    state.score += gain;
    state.combo = Math.min(4, state.combo + 0.25);
    pop(state, "BUOY SKIM +" + gain);
    events.push("buoy");
    state.buoyAt++;
    if (state.buoyAt >= state.buoys.length) {
      state.stage = "landing";
      say(state, "All post delivered. Bring Puffin home to the lit strip.");
    }
  }
}

function checkGround(state, events) {
  const ground = groundAt(state.pos.x, state.pos.z);
  const clearance = state.pos.y - ground;
  if (clearance > 4) return;
  const aligned = Math.abs(wrapAngle(state.heading - RUNWAY.heading)) < 0.34 ||
                  Math.abs(wrapAngle(state.heading - RUNWAY.heading - Math.PI)) < 0.34;
  const gentle = state.verticalSpeed > -9 && Math.abs(state.roll) < 0.42;
  if (state.stage === "landing" && onRunway(state.pos.x, state.pos.z) &&
      aligned && gentle && state.speed < 62) {
    const smooth = state.verticalSpeed > -4 && state.speed < 48;
    const gain = smooth ? 600 : 340;
    state.score += gain + Math.round(state.fuel * 4) + Math.round(state.hull * 2);
    state.phase = "landed";
    state.landed = true;
    pop(state, (smooth ? "GREASED LANDING +" : "SAFE LANDING +") + gain);
    events.push("landed");
    return;
  }
  state.hull -= clearance < -6 || state.speed > 70 ? 100 : 46;
  state.shake = 1;
  state.combo = 1;
  events.push("crash");
  if (state.hull <= 0) {
    state.phase = "crashed";
    state.crashReason = terrainHeight(state.pos.x, state.pos.z) <= 0
      ? "Puffin ditched in the cold skerry sea."
      : state.stage === "landing" && onRunway(state.pos.x, state.pos.z)
        ? "Too fast and crooked for the home strip."
        : "Puffin clipped the island and went down.";
  } else {
    // A survivable scrape: bounce back into the air, poorer and wiser.
    state.pos.y = ground + 34;
    state.pitch = 0.22;
    state.speed = Math.max(state.speed, 44);
    say(state, "That scrape cost hull. Climb away and steady her.");
  }
}
