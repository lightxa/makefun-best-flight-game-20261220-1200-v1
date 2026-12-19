// Flight model and mission rules for Aurelia Sky Courier.
// Arcade-honest physics: throttle and pitch trade speed for height, banked
// turns bleed energy, slow flight stalls, fuel and hull turn each sortie
// into decisions, and landings are graded by sink rate and alignment.

import { clamp, lerp, vec, add, scale, flightBasis, wrapAngle } from './math3d.js';
import { heightAt, slopeAt, RINGS, DROP_ZONES, RUNWAY, WORLD_RADIUS } from './world.js';

export const MISSIONS = [
  {
    name: 'Ring Courier',
    brief: 'Take off north, thread all 8 sky rings around the islands, then land back at Home Field.',
    goal: '8 rings, then land home',
    wind: 2.2,
    fuel: 100,
    par: 300,
  },
  {
    name: 'Cargo Drop',
    brief: 'Carry three crates to the red pads at Port Aurelia, Saffron Farm and Fernwick. Press SPACE to drop; the parachute drifts with the wind.',
    goal: '3 crates on target, then land home',
    wind: 4.5,
    fuel: 100,
    par: 420,
  },
  {
    name: 'Harbour Landing',
    brief: 'You are inbound from the south in a gusting crosswind with low fuel. Land on runway 36, gently, and roll to a stop.',
    goal: 'One graded landing',
    wind: 8.5,
    fuel: 34,
    par: 150,
  },
];

const STALL_SPEED = 24;
const GEAR_HEIGHT = 3.6;

export class FlightGame {
  constructor() {
    this.mode = 'title';
    this.missionIndex = 0;
    this.events = [];
    this.resetPlane();
    this.score = 0;
    this.best = [0, 0, 0];
    this.message = '';
    this.messageTimer = 0;
    this.resultTitle = '';
    this.resultLines = [];
  }

  resetPlane() {
    this.pos = vec(0, RUNWAY.y + GEAR_HEIGHT, 195);
    this.prevPos = { ...this.pos };
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.speed = 0;
    this.throttle = 0;
    this.fuel = 100;
    this.hull = 100;
    this.onGround = true;
    this.verticalSpeed = 0;
    this.stalled = false;
    this.gForce = 1;
    this.time = 0;
    this.ringIndex = 0;
    this.dropIndex = 0;
    this.cratesLeft = 3;
    this.crates = [];
    this.objectivesDone = false;
    this.touchdownSink = 0;
    this.shake = 0;
  }

  get mission() {
    return MISSIONS[this.missionIndex];
  }

  get headingDeg() {
    return ((this.yaw * 180) / Math.PI % 360 + 360) % 360;
  }

  get altitudeFt() {
    return Math.max(0, this.pos.y * 3.281);
  }

  get speedKt() {
    return this.speed * 1.944;
  }

  get radarAltitude() {
    return Math.max(0, this.pos.y - GEAR_HEIGHT - heightAt(this.pos.x, this.pos.z));
  }

  get onRunway() {
    return Math.abs(this.pos.x - RUNWAY.x) < RUNWAY.halfWidth + 4
      && Math.abs(this.pos.z - RUNWAY.z) < RUNWAY.halfLength;
  }

  windVector() {
    const gust = 1 + Math.sin(this.time * 0.7) * 0.35 + Math.sin(this.time * 2.3) * 0.15;
    const strength = this.mission.wind * gust;
    // Wind blows from the west, pushing the plane east and slightly north.
    return vec(strength, 0, -strength * 0.35);
  }

  say(message, seconds = 4) {
    this.message = message;
    this.messageTimer = seconds;
  }

  startMission(index) {
    this.missionIndex = index;
    this.resetPlane();
    this.score = 0;
    this.fuel = this.mission.fuel;
    this.mode = 'flying';
    if (index === 2) {
      this.pos = vec(260, 330, 1980);
      this.yaw = -0.12;
      this.pitch = -0.03;
      this.speed = 52;
      this.throttle = 0.45;
      this.onGround = false;
      this.say('Inbound from the south. Crosswind from the west, fuel low.', 6);
    } else {
      this.say(index === 0
        ? 'Throttle up with SHIFT, rotate at 55 kt, follow the gold ring.'
        : 'Throttle up with SHIFT. First pad: Port Aurelia dock, north-east.', 6);
    }
    this.prevPos = { ...this.pos };
    this.events.push('start');
  }

  /** Current objective marker for HUD and minimap. */
  objective() {
    if (this.missionIndex === 0 && this.ringIndex < RINGS.length) {
      const ring = RINGS[this.ringIndex];
      return { x: ring.x, y: ring.y, z: ring.z, label: `RING ${this.ringIndex + 1}/${RINGS.length}` };
    }
    if (this.missionIndex === 1 && this.dropIndex < DROP_ZONES.length) {
      const pad = DROP_ZONES[this.dropIndex];
      return { x: pad.x, y: pad.y + 6, z: pad.z, label: pad.name.toUpperCase() };
    }
    return { x: RUNWAY.x, y: RUNWAY.y + 8, z: RUNWAY.z, label: 'HOME FIELD RWY 36' };
  }

  dropCrate() {
    if (this.missionIndex !== 1 || this.cratesLeft <= 0 || this.onGround) return;
    const basis = flightBasis(this.yaw, this.pitch, this.roll);
    this.cratesLeft -= 1;
    this.crates.push({
      pos: vec(this.pos.x, this.pos.y - 3, this.pos.z),
      vel: add(scale(basis.forward, this.speed * 0.92), vec(0, -2, 0)),
      landed: false,
      scored: false,
    });
    this.events.push('drop');
    this.say(`Crate away. ${this.cratesLeft} left aboard.`, 3);
  }

  finish(title, lines, won) {
    this.mode = won ? 'done' : 'crashed';
    this.resultTitle = title;
    this.resultLines = lines;
    if (won && this.score > this.best[this.missionIndex]) this.best[this.missionIndex] = this.score;
    this.events.push(won ? 'complete' : 'crash');
  }

  completeMission(extraLines) {
    const timeBonus = Math.max(0, Math.round((this.mission.par - this.time) * 6));
    const fuelBonus = Math.round(this.fuel * 8);
    const hullBonus = Math.round(this.hull * 6);
    this.score += timeBonus + fuelBonus + hullBonus;
    this.finish('Sortie complete', [
      ...extraLines,
      `Time bonus ${timeBonus} · Fuel bonus ${fuelBonus} · Hull bonus ${hullBonus}`,
      `Final score ${this.score.toLocaleString('en-US')}`,
    ], true);
  }

  crash(reason) {
    this.hull = 0;
    this.shake = 1;
    this.finish('Aircraft down', [
      reason,
      `Score kept ${this.score.toLocaleString('en-US')} · Press R to fly it again`,
    ], false);
  }

  step(dt, input) {
    if (this.mode !== 'flying') return;
    this.time += dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;
    this.prevPos = { ...this.pos };

    if (input.throttleDelta) this.throttle = clamp(this.throttle + input.throttleDelta * dt, 0, 1);
    if (input.throttleSet !== null && input.throttleSet !== undefined) {
      this.throttle = clamp(input.throttleSet, 0, 1);
    }
    const engine = this.fuel > 0 ? this.throttle : 0;
    this.fuel = Math.max(0, this.fuel - engine * dt * 0.42);
    if (this.fuel === 0 && !this.fuelWarned) {
      this.fuelWarned = true;
      this.say('Fuel exhausted. Glide for the nearest flat ground.', 6);
      this.events.push('warn');
    }

    if (this.onGround) this.stepGround(dt, input, engine);
    else this.stepAir(dt, input, engine);

    this.updateCrates(dt);
    this.checkObjectives();
    this.shake = Math.max(0, this.shake - dt * 1.6);
  }

  stepGround(dt, input, engine) {
    const brake = input.brake ? 9 : 0;
    this.speed = Math.max(0, this.speed + (engine * 15 - this.speed * 0.16 - brake) * dt);
    // Nose-wheel steering with the stick, stronger as speed builds.
    this.yaw += input.roll * dt * clamp(this.speed * 0.02, 0, 0.8);
    this.roll = lerp(this.roll, input.roll * 0.06, dt * 5);
    const rotating = input.pitch > 0.25 && this.speed > 25;
    this.pitch = lerp(this.pitch, rotating ? 0.24 : 0, dt * 3.2);
    const forward = vec(Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.pos = add(this.pos, scale(forward, this.speed * dt));
    const ground = heightAt(this.pos.x, this.pos.z);
    this.pos.y = ground + GEAR_HEIGHT;
    this.verticalSpeed = 0;
    this.stalled = false;
    if (ground < 1.5 && this.speed > 4) {
      this.crash('You rolled into the sea. The harbour master is not amused.');
      return;
    }
    if (this.speed > 29 && this.pitch > 0.13) {
      this.onGround = false;
      this.say('Airborne. Gear is fixed, pride is optional.', 3);
      this.events.push('takeoff');
      return;
    }
    // Mission endings that happen rolling to a stop.
    if (this.speed < 2.5 && this.time > 8) {
      if (this.missionIndex === 2 && this.touchdownSink > 0
        && Math.abs(this.pos.x) < 36 && Math.abs(this.pos.z) < RUNWAY.halfLength) {
        this.gradeLanding();
      } else if (this.objectivesDone && this.onRunway) {
        this.completeMission(['Home safe with the job done.']);
      }
    }
  }

  stepAir(dt, input, engine) {
    const authority = clamp(this.speed / 42, 0.35, 1.25);
    const targetRoll = input.roll * 1.08;
    this.roll = lerp(this.roll, targetRoll, 1 - Math.exp(-dt * 3.4));
    this.pitch += input.pitch * 0.62 * authority * dt;
    // Gentle pitch stability toward the trimmed attitude for the throttle.
    const trim = lerp(-0.06, 0.1, engine);
    if (Math.abs(input.pitch) < 0.08) this.pitch = lerp(this.pitch, trim, dt * 0.55);
    this.pitch = clamp(this.pitch, -0.95, 0.95);

    this.stalled = this.speed < STALL_SPEED;
    if (this.stalled) {
      this.pitch -= dt * 0.85;
      this.roll += Math.sin(this.time * 9) * dt * 0.5;
      this.shake = Math.max(this.shake, 0.35);
    }

    const turnRate = (Math.tan(clamp(this.roll, -1.2, 1.2)) * 9.81) / Math.max(this.speed, 20);
    this.yaw = wrapAngle(this.yaw + turnRate * dt * 0.92);
    this.gForce = clamp(1 / Math.max(Math.cos(this.roll), 0.35), 1, 3.2);

    const drag = 0.0034 * this.speed * this.speed + Math.abs(this.roll) * 1.6;
    this.speed = clamp(
      this.speed + (engine * 16.5 - drag - Math.sin(this.pitch) * 8.6) * dt,
      6, 92,
    );

    const basis = flightBasis(this.yaw, this.pitch, this.roll);
    let velocity = add(scale(basis.forward, this.speed), this.windVector());
    if (this.stalled) velocity = add(velocity, vec(0, -7.5, 0));
    this.verticalSpeed = velocity.y;
    this.pos = add(this.pos, scale(velocity, dt));

    const distFromHome = Math.hypot(this.pos.x, this.pos.z);
    if (distFromHome > WORLD_RADIUS && !this.boundsWarned) {
      this.boundsWarned = true;
      this.say('Edge of the chart. Turn back toward the islands.', 5);
      this.events.push('warn');
    }
    if (distFromHome < WORLD_RADIUS - 250) this.boundsWarned = false;

    const ground = heightAt(this.pos.x, this.pos.z);
    if (this.pos.y - GEAR_HEIGHT <= ground) this.touchGround(ground);
  }

  touchGround(ground) {
    const sink = -this.verticalSpeed;
    this.touchdownSink = Math.max(sink, 0.1);
    const flatEnough = slopeAt(this.pos.x, this.pos.z) < 0.34 || this.onRunway;
    const gentle = sink < 6.5 && Math.abs(this.roll) < 0.42 && this.speed < 46;
    if (ground < 1.5) {
      this.crash('Ditched in the sea. The crates float better than the plane.');
      return;
    }
    if (!flatEnough || !gentle) {
      const why = sink >= 6.5
        ? `Arrived at ${sink.toFixed(1)} m/s of sink. The gear folded.`
        : 'Touched down banked, fast or on a slope. The island objected.';
      this.crash(why);
      return;
    }
    if (sink > 3.4) {
      const damage = Math.round((sink - 3.4) * 14);
      this.hull = Math.max(1, this.hull - damage);
      this.shake = 0.7;
      this.say(`Heavy touchdown. Hull ${this.hull}%.`, 4);
      this.events.push('thud');
    } else {
      this.say(this.onRunway ? 'Smooth touchdown on runway 36.' : 'Down safely off-field.', 4);
      this.events.push('land');
    }
    this.pos.y = ground + GEAR_HEIGHT;
    this.pitch = Math.max(this.pitch, 0);
    this.onGround = true;
    if (this.missionIndex === 2 && !this.onRunway) {
      this.say('Down, but not on the runway. Take off and try the strip.', 5);
    }
  }

  gradeLanding() {
    const sink = this.touchdownSink;
    let grade = 'Firm';
    let points = 900;
    if (sink < 1.6) { grade = 'Silk'; points = 2400; }
    else if (sink < 2.8) { grade = 'Smooth'; points = 1800; }
    else if (sink < 4.2) { grade = 'Solid'; points = 1300; }
    this.score += points + Math.round(this.fuel * 10);
    this.completeMission([`${grade} landing, sink ${sink.toFixed(1)} m/s at touchdown.`]);
  }

  updateCrates(dt) {
    for (const crate of this.crates) {
      if (crate.landed) continue;
      crate.vel.y = Math.max(crate.vel.y - 9.81 * dt, -9.5);
      const wind = this.windVector();
      crate.vel.x = lerp(crate.vel.x, wind.x * 1.15, dt * 0.55);
      crate.vel.z = lerp(crate.vel.z, wind.z * 1.15, dt * 0.55);
      crate.pos = add(crate.pos, scale(crate.vel, dt));
      const ground = heightAt(crate.pos.x, crate.pos.z);
      if (crate.pos.y <= ground + 1.2) {
        crate.pos.y = Math.max(ground, 0) + 1.2;
        crate.landed = true;
        this.scoreCrate(crate);
      }
    }
  }

  scoreCrate(crate) {
    if (crate.scored) return;
    crate.scored = true;
    const pad = DROP_ZONES[this.dropIndex];
    if (!pad) return;
    const dist = Math.hypot(crate.pos.x - pad.x, crate.pos.z - pad.z);
    let points = 0;
    let verdict = 'Missed the pad entirely.';
    if (dist <= 13) { points = 1600; verdict = 'Bullseye on the red centre.'; }
    else if (dist <= 26) { points = 1100; verdict = 'On the white ring.'; }
    else if (dist <= 46) { points = 650; verdict = 'On the pad, just.'; }
    else if (dist <= 90) { points = 250; verdict = 'Close enough to carry in.'; }
    this.score += points;
    this.events.push(points > 0 ? 'ring' : 'thud');
    this.dropIndex += 1;
    if (this.dropIndex >= DROP_ZONES.length) {
      this.objectivesDone = true;
      this.say(`${verdict} All crates delivered. Land at Home Field.`, 6);
    } else {
      this.say(`${verdict} Next: ${DROP_ZONES[this.dropIndex].name}.`, 6);
    }
  }

  checkObjectives() {
    if (this.missionIndex !== 0 || this.onGround) return;
    const ring = RINGS[this.ringIndex];
    if (!ring) return;
    const normal = vec(Math.sin(ring.yaw), 0, -Math.cos(ring.yaw));
    const before = (this.prevPos.x - ring.x) * normal.x + (this.prevPos.z - ring.z) * normal.z;
    const after = (this.pos.x - ring.x) * normal.x + (this.pos.z - ring.z) * normal.z;
    const radial = Math.hypot(this.pos.x - ring.x, this.pos.y - ring.y, this.pos.z - ring.z);
    if (before <= 0 && after > 0 && radial < ring.radius + 6) {
      const centreBonus = Math.round(clamp(1 - radial / ring.radius, 0, 1) * 500);
      this.score += 1000 + centreBonus;
      this.ringIndex += 1;
      this.events.push('ring');
      if (this.ringIndex >= RINGS.length) {
        this.objectivesDone = true;
        this.say('Course complete. Bring her home to runway 36.', 6);
      } else {
        this.say(`Ring ${this.ringIndex} clear, +${1000 + centreBonus}. Next ring marked gold.`, 4);
      }
    }
  }
}
