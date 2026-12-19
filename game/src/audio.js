// Procedural WebAudio: engine hum tied to throttle, wind tied to airspeed,
// and small chimes for rings, drops and landings. Starts on first input,
// as browsers require, and never loads a file.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(ctx.destination);

      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();

      const noiseLength = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < noiseLength; i += 1) data[i] = Math.random() * 2 - 1;
      this.windSource = ctx.createBufferSource();
      this.windSource.buffer = buffer;
      this.windSource.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 700;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSource.connect(this.windFilter).connect(this.windGain).connect(this.master);
      this.windSource.start();
    } catch {
      this.ctx = null;
    }
  }

  update(game) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const flying = game.mode === 'flying';
    const rpm = flying ? 55 + game.throttle * 95 : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + game.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(flying ? 0.028 + game.throttle * 0.05 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(flying && !game.onGround ? Math.min(0.11, game.speed * 0.0016) : 0, t, 0.2);
    this.windFilter.frequency.setTargetAtTime(450 + game.speed * 9, t, 0.2);
  }

  tone(freq, delay, duration, gain = 0.12, type = 'sine') {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(amp).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  playEvent(name) {
    if (!this.ctx) return;
    if (name === 'ring') { this.tone(880, 0, 0.35); this.tone(1318, 0.09, 0.45); }
    if (name === 'complete') [659, 880, 1046, 1318].forEach((f, i) => this.tone(f, i * 0.13, 0.55));
    if (name === 'drop') this.tone(520, 0, 0.3, 0.08, 'triangle');
    if (name === 'land' || name === 'takeoff') this.tone(392, 0, 0.35, 0.09, 'triangle');
    if (name === 'thud' || name === 'crash') this.tone(82, 0, 0.6, 0.22, 'sine');
    if (name === 'warn') { this.tone(1174, 0, 0.16, 0.07, 'square'); this.tone(1174, 0.22, 0.16, 0.07, 'square'); }
    if (name === 'start') this.tone(659, 0, 0.25, 0.08, 'triangle');
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
