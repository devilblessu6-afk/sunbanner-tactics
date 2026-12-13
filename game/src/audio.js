// Sunbanner Tactics — tiny WebAudio sound effects, synthesised on the fly.
// No audio files, no network: every blip is an oscillator with an envelope.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  select: () => tone(660, 0.08, 'triangle', 0.08),
  move: () => tone(330, 0.12, 'sine', 0.07, 440),
  hit: () => { tone(180, 0.16, 'square', 0.1, 90); tone(720, 0.07, 'triangle', 0.06); },
  miss: () => tone(900, 0.14, 'sine', 0.06, 1400),
  heal: () => { tone(523, 0.14, 'sine', 0.09); tone(784, 0.18, 'sine', 0.09, null, 0.1); },
  boom: () => tone(120, 0.35, 'sawtooth', 0.14, 45),
  guard: () => tone(392, 0.16, 'triangle', 0.1),
  turn: () => { tone(440, 0.1, 'triangle', 0.08); tone(587, 0.12, 'triangle', 0.08, null, 0.09); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, null, i * 0.13)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.26, 'triangle', 0.1, null, i * 0.16)),
  toggleMute: () => { muted = !muted; return muted; },
  get muted() { return muted; },
};
