// The courier plane, built from tapered boxes so it reads as a built machine:
// cream fuselage with a vermilion cheatline, teal wings, glass canopy, spatted
// wheels, nav lights and a separate spinning propeller mesh. Local axes match
// flightBasis: x right, y up, nose toward -z, origin at the centre of mass.

import { MeshBuilder, hexColor, shade, GLOW_LIT } from './geometry.js';

const CREAM = hexColor('#f3ead8');
const VERMILION = hexColor('#d84f35');
const TEAL = hexColor('#27837c');
const DARK = hexColor('#2c3844');
const GLASS = hexColor('#9fd4e8');
const TYRE = hexColor('#22262c');

export function buildAircraft() {
  const m = new MeshBuilder();
  // Fuselage: engine cowling, cabin, tapering tail cone.
  m.taperedBox(0, -5.6, 0.95, 0.95, 0.1, -3.4, 1.15, 1.15, 0.25, VERMILION);
  m.taperedBox(0, -3.4, 1.15, 1.15, 0.25, 0.6, 1.25, 1.3, 0.35, CREAM);
  m.taperedBox(0, 0.6, 1.25, 1.3, 0.35, 5.8, 0.32, 0.55, 0.95, CREAM);
  // Cheatline stripes down both flanks.
  m.box(-1.22, 0.05, -0.6, 0.1, 0.42, 6.4, VERMILION);
  m.box(1.22, 0.05, -0.6, 0.1, 0.42, 6.4, VERMILION);
  m.box(0, 1.52, -0.4, 1.7, 0.22, 4.6, TEAL);
  // Canopy glass and frame.
  m.sphere(0, 1.35, -1.7, 1.05, GLASS, GLOW_LIT, 0.78, 6, 10);
  m.box(0, 1.95, -1.7, 0.24, 0.3, 2.0, DARK);
  m.box(0, 1.55, -2.75, 1.5, 0.24, 0.24, DARK);
  // High wing with vermilion tips and aileron shading.
  m.box(0, 1.78, -1.15, 15.6, 0.34, 2.5, TEAL);
  m.box(-7.15, 1.8, -1.15, 1.5, 0.4, 2.5, VERMILION);
  m.box(7.15, 1.8, -1.15, 1.5, 0.4, 2.5, VERMILION);
  m.box(-4.6, 1.99, -0.35, 4.6, 0.08, 0.8, shade(TEAL, 0.78));
  m.box(4.6, 1.99, -0.35, 4.6, 0.08, 0.8, shade(TEAL, 0.78));
  // Wing struts down to the fuselage.
  for (const side of [-1, 1]) {
    m.triangle([side * 1.1, -0.7, -1.9], [side * 4.4, 1.62, -1.9], [side * 4.4, 1.62, -1.55], DARK);
    m.triangle([side * 1.1, -0.7, -0.5], [side * 4.4, 1.62, -0.5], [side * 4.4, 1.62, -0.85], DARK);
  }
  // Tailplane, fin and rudder stripe.
  m.box(0, 1.05, 5.35, 5.6, 0.26, 1.7, TEAL);
  m.box(-2.55, 1.07, 5.35, 0.9, 0.32, 1.7, VERMILION);
  m.box(2.55, 1.07, 5.35, 0.9, 0.32, 1.7, VERMILION);
  m.taperedBox(0, 3.6, 0.16, 0.7, 1.5, 6.1, 0.16, 1.55, 2.1, VERMILION);
  m.box(0, 2.5, 5.7, 0.38, 1.5, 0.8, CREAM);
  // Exhaust, intake and landing light.
  m.cylinder(0.85, -0.75, -0.55, -4.7, 0.22, DARK, 6);
  m.box(0, -0.55, -5.65, 1.1, 0.5, 0.18, DARK);
  m.sphere(0, 0.15, -5.72, 0.34, hexColor('#fff2b8'), GLOW_LIT, 1, 5, 8);
  // Fixed gear: legs, wheel spats and tyres, plus a tail wheel.
  for (const side of [-1, 1]) {
    m.triangle([side * 0.9, -0.9, -2.2], [side * 2.15, -2.5, -2.0], [side * 2.15, -2.5, -1.6], DARK);
    m.sphere(side * 2.15, -2.85, -1.85, 0.72, VERMILION, 0, 1.05, 6, 9);
    m.cylinder(side * 2.15, -3.55, -3.5, -1.85, 0.62, TYRE, 9);
    m.box(side * 2.15, -3.35, -1.85, 0.55, 0.9, 1.15, TYRE);
  }
  m.box(0, -0.15, 5.6, 0.3, 0.9, 0.3, DARK);
  m.box(0, -0.72, 5.6, 0.34, 0.55, 0.55, TYRE);
  // Navigation lights: port red, starboard green, tail white.
  m.sphere(-7.95, 1.8, -1.15, 0.3, hexColor('#ff4a3d'), GLOW_LIT, 1, 4, 6);
  m.sphere(7.95, 1.8, -1.15, 0.3, hexColor('#3dff7a'), GLOW_LIT, 1, 4, 6);
  m.sphere(0, 1.0, 6.25, 0.26, hexColor('#ffffff'), GLOW_LIT, 1, 4, 6);
  return m.build();
}

/** Two-blade propeller with a spinner; spun around z by the renderer. */
export function buildPropeller() {
  const m = new MeshBuilder();
  m.box(0, 0, 0, 0.34, 4.5, 0.16, DARK);
  m.box(0, 2.05, 0.02, 0.38, 0.45, 0.2, hexColor('#f2c14e'));
  m.box(0, -2.05, 0.02, 0.38, 0.45, 0.2, hexColor('#f2c14e'));
  m.sphere(0, 0, -0.35, 0.52, VERMILION, 0, 1, 6, 9);
  return m.build();
}

/** Cargo crate with a striped parachute canopy, dropped in mission two. */
export function buildCrate() {
  const m = new MeshBuilder();
  const wood = hexColor('#a9743f');
  m.box(0, 0, 0, 2.4, 2.0, 2.4, wood);
  m.box(0, 0, 0, 2.55, 0.35, 2.55, shade(wood, 0.75));
  m.box(0, 0, 0, 0.35, 2.1, 2.55, shade(wood, 0.8));
  m.sphere(0, 5.2, 0, 4.6, hexColor('#e8e2d4'), 0, 0.42, 5, 12);
  m.sphere(0, 5.45, 0, 3.1, VERMILION, 0, 0.42, 5, 12);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    m.triangle([sx * 3.6, 4.6, sz * 3.6], [sx * 1.1, 1.0, sz * 1.1], [sx * 1.3, 1.0, sz * 0.9], DARK);
  }
  return m.build();
}

/** Cockpit coaming and nose, drawn in first-person view over the world. */
export function buildCockpitNose() {
  const m = new MeshBuilder();
  m.taperedBox(0, -9.5, 0.5, 0.5, -1.3, -2.6, 1.3, 0.95, -1.5, CREAM);
  m.box(0, -0.78, -3.4, 1.5, 0.24, 3.4, VERMILION);
  m.box(-1.55, -0.9, -2.4, 0.5, 1.7, 4.6, DARK);
  m.box(1.55, -0.9, -2.4, 0.5, 1.7, 4.6, DARK);
  m.box(0, -1.85, -2.2, 3.6, 0.5, 4.8, shade(DARK, 0.8));
  return m.build();
}
