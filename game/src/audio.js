'use strict';
/* Tideglass Reach — generated audio.
   No audio files: waves, chimes, footsteps, splashes and the boss rumble are
   synthesised with WebAudio. Everything is lazy (created on first input, as
   browsers require) and the N key mutes the whole mix. */
(function (TR) {

const Audio = {
  ctx: null, master: null, muted: false, waveGain: null, started: false,
};
TR.Audio = Audio;

Audio.ensure = function () {
  if (Audio.ctx) {
    if (Audio.ctx.state === 'suspended') Audio.ctx.resume();
    return true;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    Audio.ctx = new AC();
    Audio.master = Audio.ctx.createGain();
    Audio.master.gain.value = Audio.muted ? 0 : 0.55;
    Audio.master.connect(Audio.ctx.destination);
    Audio.startWaves();
    Audio.started = true;
    return true;
  } catch (e) {
    return false;
  }
};

Audio.toggleMute = function () {
  Audio.muted = !Audio.muted;
  if (Audio.master) Audio.master.gain.value = Audio.muted ? 0 : 0.55;
  return Audio.muted;
};

/* A looping filtered-noise swell stands in for surf. The gain breathes on a
   slow LFO and follows how close the player is to water. */
Audio.startWaves = function () {
  const ctx = Audio.ctx;
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 520;
  Audio.waveGain = ctx.createGain();
  Audio.waveGain.gain.value = 0.10;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.045;
  lfo.connect(lfoGain); lfoGain.connect(Audio.waveGain.gain);
  src.connect(filter); filter.connect(Audio.waveGain); Audio.waveGain.connect(Audio.master);
  src.start(); lfo.start();
};
Audio.setShoreLevel = function (level) {
  if (!Audio.waveGain) return;
  const target = 0.04 + TR.clamp(level, 0, 1) * 0.16;
  Audio.waveGain.gain.setTargetAtTime(target, Audio.ctx.currentTime, 0.6);
};

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!Audio.ctx || Audio.muted) return;
  const ctx = Audio.ctx;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(Audio.master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, freq, vol, delay) {
  if (!Audio.ctx || Audio.muted) return;
  const ctx = Audio.ctx;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(Audio.master);
  src.start(t0);
}

Audio.footstep = function (surface) {
  if (surface === 'sand') noiseBurst(0.09, 900, 0.05);
  else if (surface === 'snow') noiseBurst(0.12, 1600, 0.06);
  else if (surface === 'wood') tone(140 + Math.random() * 40, 0.08, 'triangle', 0.05);
  else noiseBurst(0.08, 600, 0.045);
};
Audio.hoof = function () { tone(90 + Math.random() * 30, 0.09, 'triangle', 0.09); noiseBurst(0.05, 500, 0.04); };
Audio.splash = function () { noiseBurst(0.28, 1100, 0.12); };
Audio.pickup = function () { tone(880, 0.16, 'sine', 0.14); tone(1318, 0.24, 'sine', 0.12, null, 0.07); };
Audio.chime = function () {
  tone(659, 0.7, 'sine', 0.16); tone(988, 0.9, 'sine', 0.13, null, 0.12);
  tone(1318, 1.1, 'sine', 0.10, null, 0.24);
};
Audio.questDone = function () {
  [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.15, null, i * 0.11); });
};
Audio.flare = function () { tone(1200, 0.22, 'sawtooth', 0.05, 300); noiseBurst(0.18, 2400, 0.07); };
Audio.hurt = function () { tone(220, 0.25, 'square', 0.07, 110); };
Audio.enemyDown = function () { tone(400, 0.35, 'triangle', 0.13, 80); noiseBurst(0.2, 700, 0.08); };
Audio.talk = function () { tone(660 + Math.random() * 120, 0.09, 'sine', 0.07); };
Audio.mount = function () { tone(392, 0.18, 'triangle', 0.12); tone(587, 0.26, 'triangle', 0.11, null, 0.09); };
Audio.glide = function () { noiseBurst(0.7, 1500, 0.08); };
Audio.thunder = function () { noiseBurst(1.4, 160, 0.22); tone(55, 1.2, 'sine', 0.18, 38); };
Audio.bossHit = function () { tone(180, 0.4, 'sawtooth', 0.10, 60); noiseBurst(0.3, 900, 0.12); };
Audio.win = function () {
  [523, 659, 784, 1046, 784, 1046, 1318].forEach(function (f, i) {
    tone(f, 0.8, 'triangle', 0.15, null, i * 0.16);
  });
};
Audio.gull = function () { tone(1400, 0.18, 'sine', 0.035, 900); tone(1500, 0.16, 'sine', 0.03, 1000, 0.22); };
Audio.bell = function () { tone(784, 1.6, 'sine', 0.10); tone(1175, 1.2, 'sine', 0.05); };

})(window.TR);
