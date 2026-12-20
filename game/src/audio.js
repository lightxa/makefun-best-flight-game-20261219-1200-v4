// audio.js — tiny WebAudio synth: engine hum, ring chime, parcel thud, warning beep.
// No audio files; everything is oscillators and filtered noise, made on first input.

let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function startAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = "sawtooth";
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
}

export function engineSound(throttle, speed, running) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.35, t, 0.08);
  engineGain.gain.setTargetAtTime(muted || !running ? 0 : 0.028 + throttle * 0.05, t, 0.1);
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function ringChime() { tone(880, 0.35, "sine", 0.16); tone(1318, 0.5, "sine", 0.12); }
export function parcelThud() { tone(120, 0.28, "triangle", 0.22, 55); }
export function warningBeep() { tone(1560, 0.14, "square", 0.05); }
export function fanfare() { [523, 659, 784, 1046].forEach((f, i) =>
  setTimeout(() => tone(f, 0.55, "triangle", 0.14), i * 150)); }
export function toggleMute() { muted = !muted; return muted; }
