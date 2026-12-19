// Keyboard and mouse flight controls. Mouse position relative to the screen
// centre acts as the stick once the mouse has moved; WASD and arrow keys
// override it while held. The wheel trims throttle in small steps.

import { clamp } from './math3d.js';

export class Input {
  constructor(canvas, callbacks) {
    this.keys = new Set();
    this.mouseStick = { x: 0, y: 0 };
    this.mouseActive = false;
    this.wheelThrottle = null;
    this.callbacks = callbacks;

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
      if (!event.repeat) callbacks.onKey(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (event) => {
      const nx = (event.clientX / window.innerWidth - 0.5) * 2;
      const ny = (event.clientY / window.innerHeight - 0.5) * 2;
      const dead = 0.07;
      this.mouseStick.x = Math.abs(nx) < dead ? 0 : clamp(nx * 1.25, -1, 1);
      this.mouseStick.y = Math.abs(ny) < dead ? 0 : clamp(ny * 1.25, -1, 1);
      this.mouseActive = true;
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheelThrottle = (this.wheelThrottle ?? callbacks.currentThrottle())
        + (event.deltaY < 0 ? 0.06 : -0.06);
      this.wheelThrottle = clamp(this.wheelThrottle, 0, 1);
    }, { passive: false });
    canvas.addEventListener('click', (event) => callbacks.onClick(event.clientX, event.clientY));
  }

  /** Stick and throttle intent for one physics step. */
  sample() {
    let roll = this.mouseActive ? this.mouseStick.x : 0;
    let pitch = this.mouseActive ? -this.mouseStick.y : 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) roll = -1;
    if (this.keys.has('d') || this.keys.has('arrowright')) roll = 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) pitch = 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) pitch = -1;
    let throttleDelta = 0;
    if (this.keys.has('shift')) throttleDelta += 0.55;
    if (this.keys.has('control')) throttleDelta -= 0.55;
    const throttleSet = this.wheelThrottle;
    this.wheelThrottle = null;
    return {
      roll,
      pitch,
      throttleDelta,
      throttleSet,
      brake: this.keys.has('b'),
    };
  }
}
