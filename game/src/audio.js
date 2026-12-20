// Synthesised sound: a puttering mail-plane engine that follows the
// throttle, ring chimes, buoy bells and landing thuds. No audio files.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = "sawtooth";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  }

  function tone(freq, dur, type = "sine", gain = 0.16, slide = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    unlock: ensure,
    toggleMute() { muted = !muted; return muted; },
    engine(throttle, speed, flying) {
      if (!ctx || !engine) return;
      const target = muted || !flying ? 0 : 0.028 + throttle * 0.05;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
      engine.frequency.setTargetAtTime(52 + throttle * 74 + speed * 0.22, ctx.currentTime, 0.1);
    },
    event(name) {
      if (!ctx) return;
      if (name === "ring") { tone(880, 0.28); tone(1318, 0.4, "sine", 0.12); }
      else if (name === "centre") { tone(1046, 0.3); tone(1568, 0.5, "sine", 0.14); tone(2093, 0.6, "sine", 0.08); }
      else if (name === "buoy") { tone(659, 0.5, "triangle", 0.2); tone(988, 0.7, "triangle", 0.1); }
      else if (name === "landed") { tone(392, 0.5, "triangle", 0.18); tone(523, 0.7, "triangle", 0.16); tone(784, 1.0, "triangle", 0.14); }
      else if (name === "crash") { tone(120, 0.7, "sawtooth", 0.22, -80); }
    },
  };
}
