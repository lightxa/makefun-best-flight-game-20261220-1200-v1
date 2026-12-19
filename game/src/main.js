// Aurelia Sky Courier: golden-hour mail runs over a nine-island archipelago.
// Wires the flight model, WebGL renderer, HUD, input and audio together and
// owns the camera: a smoothed chase view, a cockpit view with a lit panel,
// and a slow orbit around the parked plane on the title screen.

import { FlightGame } from './flight.js';
import { Renderer } from './render3d.js';
import { drawHud, missionCardRects } from './hud.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';
import { stageShot } from './shots.js';
import { buildTerrain, buildWater, buildSky, buildProps, buildClouds, buildBirds, RINGS } from './world.js';
import { buildAircraft, buildPropeller, buildCrate, buildCockpitNose } from './aircraft.js';
import { MeshBuilder, hexColor } from './geometry.js';
import {
  vec, add, scale, lerpVec, flightBasis, modelMatrix, placeMatrix,
  perspective, lookAt, multiply, projectToScreen, clamp,
} from './math3d.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const hudCtx = hudCanvas.getContext('2d');
const status = document.getElementById('status');

const game = new FlightGame();
const renderer = new Renderer(glCanvas);
const audio = new GameAudio();

function ringMesh(colorA, colorB) {
  const builder = new MeshBuilder();
  builder.ring(31, 2.5, hexColor(colorA), hexColor(colorB));
  return renderer.upload(builder.build());
}

const meshes = {
  sky: renderer.upload(buildSky()),
  water: renderer.upload(buildWater()),
  terrain: renderer.upload(buildTerrain()),
  props: renderer.upload(buildProps()),
  clouds: renderer.upload(buildClouds()),
  birds: renderer.upload(buildBirds()),
  aircraft: renderer.upload(buildAircraft()),
  propeller: renderer.upload(buildPropeller()),
  crate: renderer.upload(buildCrate()),
  cockpitNose: renderer.upload(buildCockpitNose()),
  ringActive: ringMesh('#ffc95c', '#fff3d6'),
  ringNext: ringMesh('#2fa8a0', '#d8f4ef'),
  ringDone: ringMesh('#57b368', '#cdeccd'),
};

let cameraMode = 'chase';
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotMode = shotName !== null;
if (shotMode) {
  cameraMode = stageShot(shotName, game).cameraMode;
}

const camera = {
  eye: vec(-90, 60, 320),
  target: vec(0, 30, 0),
  up: vec(0, 1, 0),
  snapped: false,
};
let propAngle = 1.35;
let elapsed = shotMode ? 12.3 : 0;

function rotationZ(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function updateCamera(dt) {
  const basis = flightBasis(game.yaw, game.pitch, game.roll);
  let desiredEye;
  let desiredTarget;
  let desiredUp = vec(0, 1, 0);
  if (game.mode === 'title') {
    const a = elapsed * 0.11;
    desiredEye = vec(game.pos.x + Math.sin(a) * 34, game.pos.y + 10, game.pos.z + Math.cos(a) * 34);
    desiredTarget = add(game.pos, vec(0, 2, -30));
  } else if (cameraMode === 'cockpit') {
    desiredEye = add(game.pos, add(scale(basis.up, 2.7), scale(basis.forward, -1.6)));
    desiredTarget = add(desiredEye, add(scale(basis.forward, 120), scale(basis.up, -4)));
    desiredUp = basis.up;
  } else {
    const back = game.onGround ? 32 : 25;
    desiredEye = add(game.pos, add(scale(basis.forward, -back), scale(basis.up, 8.6)));
    desiredTarget = add(game.pos, add(scale(basis.forward, 58), scale(basis.up, 1.5)));
    desiredUp = lerpVec(vec(0, 1, 0), basis.up, 0.45);
  }
  if (!camera.snapped || shotMode || cameraMode === 'cockpit') {
    camera.eye = desiredEye;
    camera.target = desiredTarget;
    camera.up = desiredUp;
    camera.snapped = true;
  } else {
    const posRate = 1 - Math.exp(-dt * 4.2);
    const targetRate = 1 - Math.exp(-dt * 7);
    camera.eye = lerpVec(camera.eye, desiredEye, posRate);
    camera.target = lerpVec(camera.target, desiredTarget, targetRate);
    camera.up = lerpVec(camera.up, desiredUp, targetRate);
  }
  if (game.shake > 0 && !shotMode) {
    const s = game.shake * 0.55;
    camera.eye = add(camera.eye, vec(
      (Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s,
    ));
  }
  return basis;
}

function drawScene(basis, aspect) {
  const view = lookAt(camera.eye, camera.target, camera.up);
  const proj = perspective(1.08, aspect, 0.5, 9000);
  const viewProj = multiply(proj, view);
  renderer.beginFrame(viewProj, elapsed);

  renderer.draw(meshes.sky, placeMatrix(camera.eye.x, 0, camera.eye.z), { depthWrite: false, cull: false });
  renderer.draw(meshes.water, placeMatrix(0, 0, 0));
  renderer.draw(meshes.terrain, placeMatrix(0, 0, 0));
  renderer.draw(meshes.props, placeMatrix(0, 0, 0));
  renderer.draw(meshes.clouds, placeMatrix(Math.sin(elapsed * 0.004) * 60, 0, 0));

  // Gulls circling the harbour.
  const birdAngle = elapsed * 0.05;
  renderer.draw(meshes.birds, placeMatrix(
    900 + Math.cos(birdAngle) * 420, 210 + Math.sin(elapsed * 0.4) * 12,
    -700 + Math.sin(birdAngle) * 420, 1, -birdAngle,
  ), { cull: false });

  // Course rings: gold is next, teal waits, green is cleared.
  RINGS.forEach((ring, i) => {
    const isActive = game.missionIndex === 0 && i === game.ringIndex;
    const isDone = game.missionIndex === 0 && i < game.ringIndex;
    const pulse = isActive ? 1 + Math.sin(elapsed * 4.5) * 0.035 : 1;
    const ringBasis = flightBasis(ring.yaw, 0, 0);
    const mesh = isActive ? meshes.ringActive : isDone ? meshes.ringDone : meshes.ringNext;
    renderer.draw(mesh, modelMatrix(vec(ring.x, ring.y, ring.z), ringBasis, pulse));
  });

  for (const crate of game.crates) {
    renderer.draw(meshes.crate, placeMatrix(crate.pos.x, crate.pos.y, crate.pos.z, 1.45, elapsed * 0.4));
  }

  const planeMatrix = modelMatrix(game.pos, basis);
  const propMatrix = multiply(
    multiply(planeMatrix, placeMatrix(0, 0.12, -5.95)),
    rotationZ(propAngle),
  );
  if (cameraMode === 'cockpit' && game.mode !== 'title') {
    renderer.draw(meshes.cockpitNose, planeMatrix);
    const cockpitProp = multiply(propMatrix, placeMatrix(0, 0, 0, 0.72));
    renderer.draw(meshes.propeller, cockpitProp, { cull: false });
  } else {
    renderer.draw(meshes.aircraft, planeMatrix);
    renderer.draw(meshes.propeller, propMatrix, { cull: false });
  }
  return viewProj;
}

const input = new Input(hudCanvas, {
  currentThrottle: () => game.throttle,
  onKey(key) {
    audio.ensureStarted();
    if (key === '1' || key === '2' || key === '3') {
      game.startMission(Number(key) - 1);
      camera.snapped = false;
    } else if (key === 'enter' && game.mode === 'title') {
      game.startMission(0);
      camera.snapped = false;
    } else if (key === 'r' && game.mode !== 'title') {
      game.startMission(game.missionIndex);
      camera.snapped = false;
    } else if (key === 'p' && (game.mode === 'flying' || game.mode === 'paused')) {
      game.mode = game.mode === 'flying' ? 'paused' : 'flying';
    } else if (key === 'c') {
      cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
      camera.snapped = false;
    } else if (key === ' ') {
      game.dropCrate();
    } else if (key === 'm') {
      game.say(audio.toggleMute() ? 'Sound off.' : 'Sound on.', 2);
    } else if (key === 'escape') {
      game.mode = 'title';
      game.resetPlane();
      camera.snapped = false;
    }
  },
  onClick(x, y) {
    audio.ensureStarted();
    if (game.mode !== 'title') return;
    const card = missionCardRects.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (card) {
      game.startMission(card.index);
      camera.snapped = false;
    }
  },
});

let last = performance.now();
let statusTimer = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shotMode) {
    elapsed += dt;
    if (game.mode === 'flying') {
      const controls = input.sample();
      const steps = 2;
      for (let i = 0; i < steps; i += 1) game.step(dt / steps, controls);
      propAngle += (3 + game.throttle * 58) * dt;
    } else if (game.mode === 'title') {
      propAngle += dt * 1.2;
    }
    for (const event of game.events.splice(0)) audio.playEvent(event);
    audio.update(game);
  }

  const { width, height, aspect } = renderer.resize();
  const basis = updateCamera(dt);
  const viewProj = drawScene(basis, aspect);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = window.innerWidth;
  const cssH = window.innerHeight;
  if (hudCanvas.width !== Math.floor(cssW * dpr) || hudCanvas.height !== Math.floor(cssH * dpr)) {
    hudCanvas.width = Math.floor(cssW * dpr);
    hudCanvas.height = Math.floor(cssH * dpr);
  }
  hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const objective = game.objective();
  const marker = game.mode === 'title'
    ? null
    : projectToScreen(vec(objective.x, objective.y, objective.z), viewProj, cssW, cssH);
  drawHud(hudCtx, game, { w: cssW, h: cssH, marker, cameraMode });

  statusTimer -= dt;
  if (statusTimer <= 0) {
    statusTimer = 1;
    status.textContent = game.mode === 'title'
      ? 'Aurelia Sky Courier title screen. Press 1, 2 or 3 to pick a mission.'
      : `${game.mission.name}. Altitude ${Math.round(game.altitudeFt)} feet, `
        + `speed ${Math.round(game.speedKt)} knots, heading ${Math.round(game.headingDeg)} degrees. `
        + `${game.message}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handle for local play-testing in a console; not used by the game itself.
window.__aurelia = { game, startMission: (i) => game.startMission(i) };
