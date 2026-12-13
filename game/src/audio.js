// WebAudio synth SFX: select, steps, steel, bow, ember magic, victory.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.08, 'triangle', 0.08); },
  step() { noise(0.05, 0.04); },
  sword() { noise(0.14, 0.14); tone(1180, 0.12, 'square', 0.04, 420); },
  bow() { tone(900, 0.16, 'sawtooth', 0.05, 240); noise(0.08, 0.06, 0.05); },
  magic() { tone(320, 0.35, 'sine', 0.12, 980); tone(640, 0.3, 'triangle', 0.08, 1440, 0.06); },
  miss() { noise(0.12, 0.07); tone(500, 0.14, 'sine', 0.05, 260); },
  death() { tone(220, 0.45, 'triangle', 0.14, 55); noise(0.3, 0.1); },
  turn() { tone(523, 0.12, 'triangle', 0.09); tone(784, 0.16, 'triangle', 0.09, null, 0.1); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.12, null, i * 0.15)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.12, null, i * 0.17)); },
};
