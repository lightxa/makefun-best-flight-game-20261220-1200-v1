// Minimal WebGL renderer for vertex-coloured meshes: one shader with
// hemisphere plus sun lighting, distance fog into the golden horizon,
// emissive lamps and rings, and animated sparkle on the sea.

import { SUN_DIRECTION } from './world.js';

const VERTEX_SHADER = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aGlow;
uniform mat4 uModel;
uniform mat4 uViewProj;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vGlow;
varying float vDepth;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  vColor = aColor;
  vGlow = aGlow;
  vec4 clip = uViewProj * world;
  vDepth = clip.w;
  gl_Position = clip;
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vGlow;
varying float vDepth;
uniform vec3 uSunDir;
uniform vec3 uFogColor;
uniform float uTime;
void main() {
  vec3 color = vColor;
  if (vGlow > 1.5 && vGlow < 2.5) {
    gl_FragColor = vec4(color, 1.0);
    return;
  }
  vec3 n = normalize(vNormal);
  float sun = max(dot(n, normalize(uSunDir)), 0.0);
  float hemi = 0.55 + 0.45 * n.y;
  vec3 lit = color * (0.58 * hemi + 1.02 * sun);
  lit += color * vec3(0.22, 0.12, 0.04) * sun;
  if (vGlow > 0.5 && vGlow < 1.5) {
    lit = color * 1.25;
  }
  if (vGlow > 2.5) {
    float sparkle = sin(vWorld.x * 0.16 + uTime * 1.7) * sin(vWorld.z * 0.13 - uTime * 1.3);
    float glint = smoothstep(0.9, 1.0, sparkle) * 0.3;
    float lanes = smoothstep(0.75, 1.0, sin(vWorld.x * 0.012 + vWorld.z * 0.02)) * 0.12;
    lit = color * (0.72 + lanes) + vec3(1.0, 0.82, 0.55) * glint;
  }
  float fog = smoothstep(850.0, 5200.0, vDepth);
  gl_FragColor = vec4(mix(lit, uFogColor, fog * 0.92), 1.0);
}
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL is not available in this browser.');
    this.gl = gl;
    this.canvas = canvas;
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    this.program = program;
    this.attribs = {
      pos: gl.getAttribLocation(program, 'aPos'),
      normal: gl.getAttribLocation(program, 'aNormal'),
      color: gl.getAttribLocation(program, 'aColor'),
      glow: gl.getAttribLocation(program, 'aGlow'),
    };
    this.uniforms = {
      model: gl.getUniformLocation(program, 'uModel'),
      viewProj: gl.getUniformLocation(program, 'uViewProj'),
      sunDir: gl.getUniformLocation(program, 'uSunDir'),
      fogColor: gl.getUniformLocation(program, 'uFogColor'),
      time: gl.getUniformLocation(program, 'uTime'),
    };
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  /** Upload a Float32Array mesh once; returns a drawable handle. */
  upload(vertices) {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    return { buffer, count: vertices.length / 10 };
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.floor(window.innerWidth * dpr);
    const height = Math.floor(window.innerHeight * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
    return { width, height, aspect: width / height };
  }

  beginFrame(viewProj, time) {
    const gl = this.gl;
    gl.useProgram(this.program);
    gl.clearColor(0.98, 0.83, 0.62, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(this.uniforms.viewProj, false, viewProj);
    gl.uniform3f(this.uniforms.sunDir, SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z);
    gl.uniform3f(this.uniforms.fogColor, 0.98, 0.83, 0.62);
    gl.uniform1f(this.uniforms.time, time);
    const stride = 10 * 4;
    for (const [name, size, offset] of [
      ['pos', 3, 0], ['normal', 3, 12], ['color', 3, 24], ['glow', 1, 36],
    ]) {
      gl.enableVertexAttribArray(this.attribs[name]);
      this.attribLayout = this.attribLayout || {};
      this.attribLayout[name] = { size, offset, stride };
    }
  }

  draw(mesh, modelMatrix, options = {}) {
    const gl = this.gl;
    if (options.depthWrite === false) gl.depthMask(false);
    if (options.cull === false) gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    for (const name of ['pos', 'normal', 'color', 'glow']) {
      const layout = this.attribLayout[name];
      gl.vertexAttribPointer(this.attribs[name], layout.size, gl.FLOAT, false, layout.stride, layout.offset);
    }
    gl.uniformMatrix4fv(this.uniforms.model, false, modelMatrix);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    if (options.cull === false) gl.enable(gl.CULL_FACE);
    if (options.depthWrite === false) gl.depthMask(true);
  }
}
