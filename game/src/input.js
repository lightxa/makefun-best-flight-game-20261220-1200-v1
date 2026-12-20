// Keyboard and mouse controls. Arrows or WASD bank and pitch, Shift and
// Ctrl work the throttle, the mouse steers by offset from screen centre,
// the wheel trims power, C swaps camera, P pauses, Enter restarts.

import { clamp } from "./config.js";

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, wheel: 0 };

  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
    hooks.onKey(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    mouse.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    mouse.active = Math.hypot(mouse.x, mouse.y) > 0.14;
  });
  canvas.addEventListener("mouseleave", () => { mouse.active = false; });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    mouse.wheel += e.deltaY < 0 ? 0.09 : -0.09;
  }, { passive: false });
  canvas.addEventListener("mousedown", () => hooks.onKey("MouseDown"));

  return {
    read() {
      let pitch = 0, roll = 0, throttle = 0;
      if (keys.has("ArrowUp") || keys.has("KeyW")) pitch += 1;
      if (keys.has("ArrowDown") || keys.has("KeyS")) pitch -= 1;
      if (keys.has("ArrowLeft") || keys.has("KeyA")) roll -= 1;
      if (keys.has("ArrowRight") || keys.has("KeyD")) roll += 1;
      if (keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyR")) throttle += 1;
      if (keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyF")) throttle -= 1;
      if (keys.has("Space")) throttle -= 0.7;
      const pitchHeld = pitch !== 0 || mouse.active;
      if (mouse.active && pitch === 0 && roll === 0) {
        roll = clamp(mouse.x * 1.5, -1, 1);
        pitch = clamp(-mouse.y * 1.1, -1, 1);
      }
      const wheel = mouse.wheel;
      mouse.wheel = 0;
      return { pitch, roll, throttle: throttle + wheel * 6, pitchHeld };
    },
  };
}
