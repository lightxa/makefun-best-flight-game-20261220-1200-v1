// Deterministic screenshot scenes behind ?shot=cover|cockpit|cargo|coast.
// Each stages the real game state mid-sortie (position, attitude, mission
// progress, fuel, score) and freezes physics, so the frame is an honest
// render of the game's own code and the same scene every time.

import { vec } from './math3d.js';

function stage(game, mission, fields) {
  game.startMission(mission);
  Object.assign(game, fields);
  game.prevPos = { ...game.pos };
  game.messageTimer = 999;
  game.events.length = 0;
}

export function stageShot(name, game) {
  if (name === 'cockpit') {
    stage(game, 2, {
      pos: vec(26, 104, 660), yaw: -0.035, pitch: -0.055, roll: 0.06,
      speed: 39, throttle: 0.32, fuel: 27, hull: 100, onGround: false,
      verticalSpeed: -2.4, time: 96, score: 0,
      message: 'Final approach, runway 36. Crosswind from the west.',
    });
    return { cameraMode: 'cockpit' };
  }
  if (name === 'cargo') {
    stage(game, 1, {
      pos: vec(742, 216, -52), yaw: 0.79, pitch: -0.02, roll: -0.46,
      speed: 54, throttle: 0.72, fuel: 78, hull: 100, onGround: false,
      verticalSpeed: -1.2, time: 118, score: 0, cratesLeft: 2, dropIndex: 0,
      message: 'Crate away over Port Aurelia. Watch the drift.',
      crates: [{
        pos: vec(906, 158, -112), vel: vec(30, -9, -30), landed: false, scored: false,
      }],
    });
    return { cameraMode: 'chase' };
  }
  if (name === 'coast') {
    stage(game, 0, {
      pos: vec(1372, 244, 128), yaw: 0.64, pitch: 0.03, roll: 0.48,
      speed: 61, throttle: 0.84, fuel: 71, hull: 94, onGround: false,
      verticalSpeed: 2.1, time: 154, score: 3450, ringIndex: 3,
      message: 'Ring 3 clear. Eastreach ring ahead, mind the bank.',
    });
    return { cameraMode: 'chase' };
  }
  // Cover: chase view north over Home Field toward the first ring, with the
  // runway below, Mount Cinder to port and Port Aurelia to starboard.
  stage(game, 0, {
    pos: vec(72, 174, -212), yaw: -0.13, pitch: 0.015, roll: -0.18,
    speed: 57, throttle: 0.8, fuel: 92, hull: 100, onGround: false,
    verticalSpeed: 1.6, time: 47, score: 0, ringIndex: 0,
    message: 'Ring 1 ahead over the north shore. Thread it clean.',
  });
  return { cameraMode: 'chase' };
}
