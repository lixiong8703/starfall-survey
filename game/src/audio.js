// Starfall Survey — every sound is synthesized with WebAudio. No audio
// files are loaded. The context is created on the first user gesture.
export function createAudio() {
  return {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    engineOn: false,
  };
}

function ensureCtx(audio) {
  if (!audio.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}

export function unlockAudio(audio) {
  ensureCtx(audio);
}

function tone(audio, freq, seconds, type, volume, when = 0, slideTo = null) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

export function playScanPulse(audio) {
  tone(audio, 880, 0.12, 'sine', 0.12);
  tone(audio, 1320, 0.18, 'sine', 0.1, 0.08);
}

export function playCollect(audio) {
  tone(audio, 660, 0.09, 'triangle', 0.14);
  tone(audio, 990, 0.14, 'triangle', 0.12, 0.07);
}

export function playThud(audio) {
  tone(audio, 120, 0.25, 'sawtooth', 0.2, 0, 55);
}

export function playDiscoveryHorn(audio) {
  tone(audio, 523, 0.22, 'triangle', 0.16);
  tone(audio, 659, 0.22, 'triangle', 0.16, 0.16);
  tone(audio, 784, 0.4, 'triangle', 0.18, 0.32);
}

export function playTick(audio) {
  tone(audio, 1100, 0.05, 'square', 0.05);
}

export function setEngine(audio, thrusting, power) {
  if (audio.muted) thrusting = false;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (thrusting && !audio.engineOn) {
    audio.engineOsc = ctx.createOscillator();
    audio.engineGain = ctx.createGain();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 55;
    audio.engineGain.gain.value = 0.02;
    audio.engineOsc.connect(audio.engineGain);
    audio.engineGain.connect(ctx.destination);
    audio.engineOsc.start();
    audio.engineOn = true;
  }
  if (audio.engineOn) {
    if (!thrusting) {
      try { audio.engineOsc.stop(); } catch (e) { /* already stopped */ }
      audio.engineOn = false;
      audio.engineOsc = null;
      audio.engineGain = null;
    } else {
      audio.engineOsc.frequency.value = 55 + power * 45;
      audio.engineGain.gain.value = 0.015 + power * 0.03;
    }
  }
}
