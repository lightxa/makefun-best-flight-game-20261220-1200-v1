// Deterministic screenshot scenes (?shot=cover|cockpit|rings|landing).
// Each poses Puffin mid-sortie so the stills show the real game: chase
// and cockpit views, rings ahead, lit instruments and the home strip.

import { newSortie } from "./flight.js";

export function shotScene(name) {
  const state = newSortie(0, 0);
  state.time = 42.6;
  if (name === "cover") {
    // Climbing away from the home strip toward the first aurora ring,
    // lighthouse and village to port, dawn breaking ahead.
    state.pos = { x: -46, y: 182, z: 742 };
    state.heading = 0.06;
    state.pitch = 0.07;
    state.roll = -0.14;
    state.speed = 57;
    state.throttle = 0.72;
    state.fuel = 94;
    state.score = 0;
    state.verticalSpeed = 4.6;
    state.message = "Thread the amber rings over the skerries.";
    state.messageAt = state.time - 1;
    return { state, mode: "chase" };
  }
  if (name === "cockpit") {
    // In the office: gauges lit, prop disc turning, ring two dead ahead.
    state.rings[0].passed = true;
    state.ringAt = 1;
    state.pos = { x: -330, y: 238, z: 1560 };
    state.heading = -0.52;
    state.pitch = 0.05;
    state.roll = -0.3;
    state.speed = 63;
    state.throttle = 0.8;
    state.fuel = 81;
    state.score = 390;
    state.combo = 1.5;
    state.popup = "CENTRE RING +390";
    state.popupAt = state.time - 0.5;
    return { state, mode: "cockpit" };
  }
  if (name === "rings") {
    // Banked hard through the village ring with the combo climbing.
    state.rings[0].passed = true;
    state.rings[1].passed = true;
    state.rings[1].centre = true;
    state.ringAt = 2;
    state.pos = { x: -1226, y: 320, z: 2612 };
    state.heading = -0.67;
    state.pitch = 0.03;
    state.roll = -0.58;
    state.speed = 71;
    state.throttle = 0.86;
    state.fuel = 68;
    state.hull = 92;
    state.score = 1180;
    state.combo = 2.25;
    state.verticalSpeed = 2.8;
    state.popup = "RING +338";
    state.popupAt = state.time - 0.4;
    return { state, mode: "chase" };
  }
  // landing: final approach to the lit strip, slow and straight.
  state.rings.forEach((r) => { r.passed = true; });
  state.buoys.forEach((b) => { b.skimmed = true; });
  state.stage = "landing";
  state.pos = { x: 18, y: 84, z: -618 };
  state.heading = -0.03;
  state.pitch = -0.06;
  state.roll = 0.05;
  state.speed = 41;
  state.throttle = 0.34;
  state.fuel = 37;
  state.hull = 88;
  state.score = 2740;
  state.combo = 2.5;
  state.verticalSpeed = -3.4;
  state.message = "All post delivered. Bring Puffin home to the lit strip.";
  state.messageAt = state.time - 1;
  return { state, mode: "chase" };
}
