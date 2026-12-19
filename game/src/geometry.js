// Vertex-coloured triangle soup builder. Every mesh in the game is built with
// these primitives: boxes, tapered prisms, cones, cylinders, spheres, rings.
// Vertex layout: position xyz, normal xyz, colour rgb, glow flag.

export const GLOW_NONE = 0;
export const GLOW_LIT = 1; // emissive: lamps, rings, beacons
export const GLOW_SKY = 2; // unlit, unfogged: sky dome and sun
export const GLOW_WATER = 3; // animated sparkle in the shader

export function hexColor(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function shade(color, factor) {
  return [color[0] * factor, color[1] * factor, color[2] * factor];
}

export function mixColor(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export class MeshBuilder {
  constructor() {
    this.data = [];
  }

  vertex(x, y, z, nx, ny, nz, color, glow = GLOW_NONE) {
    this.data.push(x, y, z, nx, ny, nz, color[0], color[1], color[2], glow);
  }

  /** Flat-shaded quad from four corners, wound counter-clockwise outside. */
  quad(a, b, c, d, color, glow = GLOW_NONE) {
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = d[0] - a[0]; const vy = d[1] - a[1]; const vz = d[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    for (const p of [a, b, c, a, c, d]) this.vertex(p[0], p[1], p[2], nx, ny, nz, color, glow);
  }

  /** Quad whose a/b edge takes colorTop and c/d edge colorBottom (sky). */
  quadGradient(a, b, c, d, colorTop, colorBottom, glow = GLOW_NONE) {
    const corners = [[a, colorTop], [b, colorTop], [c, colorBottom],
      [a, colorTop], [c, colorBottom], [d, colorBottom]];
    for (const [p, color] of corners) this.vertex(p[0], p[1], p[2], 0, 1, 0, color, glow);
  }

  triangle(a, b, c, color, glow = GLOW_NONE) {
    this.quad(a, b, c, c, color, glow);
  }

  /** Axis-aligned box centred at (x,y,z) with full sizes, optional yaw. */
  box(x, y, z, sx, sy, sz, color, glow = GLOW_NONE, yaw = 0) {
    const hx = sx / 2; const hy = sy / 2; const hz = sz / 2;
    const c = Math.cos(yaw); const s = Math.sin(yaw);
    const corner = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const p = [
      corner(-hx, -hy, -hz), corner(hx, -hy, -hz), corner(hx, hy, -hz), corner(-hx, hy, -hz),
      corner(-hx, -hy, hz), corner(hx, -hy, hz), corner(hx, hy, hz), corner(-hx, hy, hz),
    ];
    const top = shade(color, 1.12);
    const side = shade(color, 0.92);
    const dark = shade(color, 0.72);
    this.quad(p[3], p[2], p[6], p[7], top, glow); // top
    this.quad(p[1], p[0], p[4], p[5], dark, glow); // bottom
    this.quad(p[0], p[1], p[2], p[3], side, glow); // north
    this.quad(p[5], p[4], p[7], p[6], shade(color, 0.82), glow); // south
    this.quad(p[4], p[0], p[3], p[7], shade(color, 0.86), glow); // west
    this.quad(p[1], p[5], p[6], p[2], color, glow); // east
  }

  /**
   * Tapered box along z: front section (at zFront, half sizes fw/fh, centre
   * height fy) to back section (zBack, bw/bh, by). The aircraft body and
   * wing roots are built from these.
   */
  taperedBox(x, zFront, fw, fh, fy, zBack, bw, bh, by, color, glow = GLOW_NONE) {
    const f = [
      [x - fw, fy - fh, zFront], [x + fw, fy - fh, zFront],
      [x + fw, fy + fh, zFront], [x - fw, fy + fh, zFront],
    ];
    const b = [
      [x - bw, by - bh, zBack], [x + bw, by - bh, zBack],
      [x + bw, by + bh, zBack], [x - bw, by + bh, zBack],
    ];
    this.quad(f[3], f[2], b[2], b[3], shade(color, 1.1), glow);
    this.quad(f[1], f[0], b[0], b[1], shade(color, 0.68), glow);
    this.quad(f[0], f[3], b[3], b[0], shade(color, 0.85), glow);
    this.quad(f[2], f[1], b[1], b[2], color, glow);
    this.quad(f[0], f[1], f[2], f[3], shade(color, 0.95), glow);
    this.quad(b[1], b[0], b[3], b[2], shade(color, 0.8), glow);
  }

  /** Vertical cone (trees, roofs, volcano) with a base ring. */
  cone(x, y, z, radius, height, color, segments = 8, glow = GLOW_NONE) {
    const apex = [x, y + height, z];
    for (let i = 0; i < segments; i += 1) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const p0 = [x + Math.cos(a0) * radius, y, z + Math.sin(a0) * radius];
      const p1 = [x + Math.cos(a1) * radius, y, z + Math.sin(a1) * radius];
      const lit = 0.8 + 0.35 * Math.max(0, Math.cos(a0 - 0.7));
      this.triangle(p0, p1, apex, shade(color, lit), glow);
    }
  }

  /** Vertical cylinder between y0 and y1 (trunks, lighthouse, beacon posts). */
  cylinder(x, y0, y1, z, radius, color, segments = 10, glow = GLOW_NONE, topRadius = null) {
    const rt = topRadius === null ? radius : topRadius;
    for (let i = 0; i < segments; i += 1) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const lit = 0.78 + 0.4 * Math.max(0, Math.cos(a0 - 0.7));
      const c = shade(color, lit);
      this.quad(
        [x + Math.cos(a0) * radius, y0, z + Math.sin(a0) * radius],
        [x + Math.cos(a1) * radius, y0, z + Math.sin(a1) * radius],
        [x + Math.cos(a1) * rt, y1, z + Math.sin(a1) * rt],
        [x + Math.cos(a0) * rt, y1, z + Math.sin(a0) * rt],
        c, glow,
      );
    }
    // top cap
    for (let i = 0; i < segments; i += 1) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      this.triangle(
        [x, y1, z],
        [x + Math.cos(a0) * rt, y1, z + Math.sin(a0) * rt],
        [x + Math.cos(a1) * rt, y1, z + Math.sin(a1) * rt],
        shade(color, 1.1), glow,
      );
    }
  }

  /** Low-poly sphere, squashed by sy (clouds, canopy, buoys). */
  sphere(x, y, z, radius, color, glow = GLOW_NONE, sy = 1, rings = 6, segments = 10) {
    for (let r = 0; r < rings; r += 1) {
      const phi0 = (r / rings) * Math.PI;
      const phi1 = ((r + 1) / rings) * Math.PI;
      for (let i = 0; i < segments; i += 1) {
        const a0 = (i / segments) * Math.PI * 2;
        const a1 = ((i + 1) / segments) * Math.PI * 2;
        const point = (phi, a) => [
          x + Math.sin(phi) * Math.cos(a) * radius,
          y + Math.cos(phi) * radius * sy,
          z + Math.sin(phi) * Math.sin(a) * radius,
        ];
        const lit = 0.82 + 0.3 * Math.cos(phi0);
        this.quad(point(phi1, a0), point(phi1, a1), point(phi0, a1), point(phi0, a0), shade(color, lit), glow);
      }
    }
  }

  /**
   * Torus ring facing local z (the flight rings), centred at origin so the
   * caller places it with a model matrix. Segment colours alternate so the
   * ring reads as striped gates even at a distance.
   */
  ring(radius, tube, colorA, colorB, segments = 28) {
    const sides = 6;
    for (let i = 0; i < segments; i += 1) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const color = i % 2 === 0 ? colorA : colorB;
      for (let j = 0; j < sides; j += 1) {
        const t0 = (j / sides) * Math.PI * 2;
        const t1 = ((j + 1) / sides) * Math.PI * 2;
        const point = (a, t) => {
          const rr = radius + Math.cos(t) * tube;
          return [Math.cos(a) * rr, Math.sin(a) * rr, Math.sin(t) * tube];
        };
        this.quad(point(a0, t0), point(a1, t0), point(a1, t1), point(a0, t1), color, GLOW_LIT);
      }
    }
  }

  /** Flat ground disc (drop targets, helipad style markers). */
  disc(x, y, z, radius, color, segments = 24, glow = GLOW_NONE) {
    for (let i = 0; i < segments; i += 1) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      this.triangle(
        [x, y, z],
        [x + Math.cos(a1) * radius, y, z + Math.sin(a1) * radius],
        [x + Math.cos(a0) * radius, y, z + Math.sin(a0) * radius],
        color, glow,
      );
    }
  }

  build() {
    return new Float32Array(this.data);
  }

  get vertexCount() {
    return this.data.length / 10;
  }
}
