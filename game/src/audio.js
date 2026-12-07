// Sunset Strikers: suara synth WebAudio.
// Semua bunyi dibuat dari osilator dan noise di kode, tanpa aset luar:
// tendangan, peluit kickoff dan akhir, serta sorakan penonton.

const AudioSys = {
  ctx: null,
  enabled: true,
};

function ensureAudio() {
  if (AudioSys.ctx) {
    if (AudioSys.ctx.state === 'suspended') AudioSys.ctx.resume();
    return;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) { AudioSys.enabled = false; return; }
    AudioSys.ctx = new Ctor();
  } catch (err) {
    AudioSys.enabled = false;
  }
}

function playTone(freqStart, freqEnd, seconds, type, volume, when) {
  if (!AudioSys.enabled || !AudioSys.ctx) return;
  const ctx = AudioSys.ctx;
  const t0 = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freqStart, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function playNoise(seconds, volume, filterFreq, when) {
  if (!AudioSys.enabled || !AudioSys.ctx) return;
  const ctx = AudioSys.ctx;
  const t0 = ctx.currentTime + (when || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
}

// Bunyi tendangan: dentuman pendek yang turun nadanya.
function soundKick(power) {
  playTone(170, 55, 0.12, 'sine', 0.25 + 0.35 * (power || 0.5));
  playNoise(0.06, 0.12, 500);
}

// Bunyi umpan: ketukan ringan.
function soundPass() {
  playTone(240, 120, 0.07, 'triangle', 0.16);
}

// Peluit: satu tiupan untuk kickoff, tiga untuk akhir laga.
function soundWhistle(blasts) {
  const n = blasts || 1;
  for (let i = 0; i < n; i++) {
    playTone(2350, 2250, 0.28, 'square', 0.10, i * 0.38);
    playTone(2470, 2370, 0.28, 'square', 0.06, i * 0.38);
  }
}

// Sorakan penonton: noise panjang yang membengkak lalu reda.
function soundCheer() {
  playNoise(1.6, 0.30, 1000);
  playNoise(1.1, 0.18, 1400, 0.15);
}

// Klik menu: bunyi pendek penanda.
function soundClick() {
  playTone(660, 520, 0.06, 'triangle', 0.12);
}
