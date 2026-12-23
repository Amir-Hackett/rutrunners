// Every sound is made in code with Web Audio: an engine that climbs with speed, a hiss of powder
// under a drift, and short cues for the countdown, items, hits, boosts and laps. Nothing plays
// until the first key or click, and M mutes it all.

let audio = null;
let master = null;
let engine = null;
let hiss = null;
let muted = false;
const MASTER_VOLUME = 0.6;

export function startAudio() {
  if (audio) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = new Ctx();
  master = audio.createGain();
  master.gain.value = muted ? 0 : MASTER_VOLUME;
  master.connect(audio.destination);

  const osc = audio.createOscillator();
  osc.type = 'sawtooth';
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  const gain = audio.createGain();
  gain.gain.value = 0;
  osc.connect(filter).connect(gain).connect(master);
  osc.start();
  engine = { osc, gain, filter };

  const noise = audio.createBufferSource();
  noise.buffer = noiseBuffer(1.5);
  noise.loop = true;
  const band = audio.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 2600;
  band.Q.value = 0.8;
  const hg = audio.createGain();
  hg.gain.value = 0;
  noise.connect(band).connect(hg).connect(master);
  noise.start();
  hiss = { gain: hg, band };
}

function noiseBuffer(seconds) {
  const buf = audio.createBuffer(1, Math.floor(audio.sampleRate * seconds), audio.sampleRate);
  const data = buf.getChannelData(0);
  let s = 7;
  for (let i = 0; i < data.length; i += 1) {
    s = (s * 16807) % 2147483647;
    data[i] = (s / 2147483647) * 2 - 1;
  }
  return buf;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : MASTER_VOLUME;
  return muted;
}

/** The shared context and master gain, for the music to play through (null before first input). */
export function audioParts() {
  return { audio, master };
}

export function isMuted() {
  return muted;
}

/** Follow the player's kart: engine pitch from speed, hiss from drifting or deep snow. */
export function updateKartSound(kart, running) {
  if (!audio) return;
  const t = audio.currentTime;
  const speed = running ? kart.speed : 0;
  engine.osc.frequency.setTargetAtTime(55 + speed * 0.42 + (kart.boostT > 0 ? 40 : 0), t, 0.05);
  engine.filter.frequency.setTargetAtTime(500 + speed * 3, t, 0.05);
  engine.gain.gain.setTargetAtTime(running ? 0.05 + speed * 0.00012 : 0.02, t, 0.1);
  const powder = running && (kart.drift.active || kart.depth > 0.3) ? Math.min(0.12, 0.03 + kart.speed * 0.0003) : 0;
  hiss.gain.gain.setTargetAtTime(powder, t, 0.06);
  hiss.band.frequency.setTargetAtTime(kart.drift.active ? 3200 + kart.drift.tier * 600 : 1800, t, 0.05);
}

function tone(freq, dur, type = 'square', vol = 0.12, slideTo = null) {
  if (!audio || muted) return;
  const t = audio.currentTime;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function thump(dur, vol) {
  if (!audio || muted) return;
  const t = audio.currentTime;
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer(dur);
  const f = audio.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 900;
  const g = audio.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export const sfx = {
  countdown: () => tone(440, 0.18, 'square', 0.1),
  go: () => tone(880, 0.4, 'square', 0.12),
  pickup: () => {
    tone(660, 0.08, 'triangle', 0.12);
    setTimeout(() => tone(990, 0.12, 'triangle', 0.12), 70);
  },
  use: () => tone(300, 0.15, 'sawtooth', 0.08, 900),
  boost: (tier) => tone(200 + tier * 80, 0.45, 'sawtooth', 0.1, 900 + tier * 200),
  hit: () => {
    thump(0.35, 0.5);
    tone(220, 0.5, 'square', 0.08, 60);
  },
  heap: () => thump(0.5, 0.35),
  lap: () => {
    tone(784, 0.12, 'triangle', 0.14);
    setTimeout(() => tone(1175, 0.25, 'triangle', 0.14), 110);
  },
  finish: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.14), i * 120)),
};
