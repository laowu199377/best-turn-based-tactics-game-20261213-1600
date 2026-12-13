// Synthesised sound: every effect is WebAudio oscillators and filtered noise, composed
// for this game — no audio files, nothing fetched. The context wakes on first input.

let ctx = null;
let master = null;
let muted = false;

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  } catch { return false; }
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.2, freq = 1200, delay = 0, q = 0.8 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, { type: 'triangle', gain: 0.12 }); },
  cursor() { tone(440, 0.04, { type: 'triangle', gain: 0.05 }); },
  step() { noise(0.06, { gain: 0.07, freq: 500 }); },
  confirm() { tone(523, 0.09, { type: 'triangle', gain: 0.14 }); tone(784, 0.12, { type: 'triangle', gain: 0.14, delay: 0.07 }); },
  cancel() { tone(392, 0.1, { type: 'triangle', gain: 0.1, slideTo: 262 }); },
  swing() { noise(0.14, { gain: 0.16, freq: 2200, q: 2 }); },
  bow() { tone(900, 0.16, { type: 'sawtooth', gain: 0.05, slideTo: 300 }); noise(0.1, { gain: 0.1, freq: 3000 }); },
  hit() { noise(0.16, { gain: 0.3, freq: 700 }); tone(140, 0.18, { type: 'square', gain: 0.14, slideTo: 70 }); },
  crit() { noise(0.22, { gain: 0.34, freq: 900 }); tone(1180, 0.2, { type: 'square', gain: 0.1, slideTo: 2400 }); tone(180, 0.25, { gain: 0.2, slideTo: 60 }); },
  miss() { noise(0.18, { gain: 0.12, freq: 3200, q: 3 }); },
  magic() { tone(520, 0.35, { type: 'sine', gain: 0.16, slideTo: 1560 }); tone(780, 0.35, { gain: 0.08, slideTo: 2340, delay: 0.05 }); },
  nova() { noise(0.5, { gain: 0.36, freq: 300 }); tone(90, 0.55, { gain: 0.3, slideTo: 40 }); tone(660, 0.3, { type: 'sawtooth', gain: 0.06, slideTo: 110 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, { type: 'sine', gain: 0.13, delay: i * 0.09 })); },
  death() { tone(320, 0.5, { type: 'triangle', gain: 0.18, slideTo: 55 }); noise(0.3, { gain: 0.14, freq: 400 }); },
  hornPlayer() { tone(392, 0.34, { type: 'sawtooth', gain: 0.07 }); tone(587, 0.42, { type: 'sawtooth', gain: 0.07, delay: 0.12 }); },
  hornEnemy() { tone(233, 0.4, { type: 'sawtooth', gain: 0.09 }); tone(220, 0.5, { type: 'sawtooth', gain: 0.09, delay: 0.14 }); },
  seize() { tone(587, 0.4, { type: 'sawtooth', gain: 0.08 }); tone(880, 0.55, { type: 'sawtooth', gain: 0.08, delay: 0.14 }); noise(0.3, { gain: 0.08, freq: 2600, delay: 0.1 }); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.16, delay: i * 0.15 })); },
  defeat() { [392, 370, 349, 262].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.15, delay: i * 0.2 })); },
};
