// The score, written as notes and played with Web Audio oscillators: a calm title cue, a race
// groove with layers that fade in for the last lap, for riding a rut and for a boost, and a
// results cue that resolves home. It is loaded on the first key or click, after everything
// else, plays through the sound effects' master gain (so M mutes it), and sits low under them.

const MUSIC_VOLUME = 0.32;
const LOOK_AHEAD = 0.35;

// D Dorian, as MIDI notes. Chords are written as roots plus intervals.
const TITLE_CHORDS = [
  [50, 57, 62, 65],
  [46, 53, 58, 62],
  [48, 55, 60, 64],
  [45, 52, 57, 60],
];
const RACE_BASS = [38, 38, 50, 38, 41, 41, 53, 41, 43, 43, 55, 43, 36, 36, 48, 45];
const RUT_LINE = [62, null, 65, null, 69, null, 67, 65, 64, null, 62, null, 60, null, 64, null];
const LAST_LAP_LEAD = [74, 72, 69, 72, 74, 77, 76, 72, 74, 72, 69, 67, 69, 72, 74, 79];
const RESOLVE = [
  [43, 55, 59, 62, 67],
  [45, 57, 61, 64, 69],
  [50, 57, 62, 66, 69, 74],
];

let ctx = null;
let out = null;
let layers = null;
let scene = 'off';
let step = 0;
let nextTime = 0;
let timer = null;
let resolvedAt = -1;

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function layer(level) {
  const g = ctx.createGain();
  g.gain.value = level;
  g.connect(out);
  return g;
}

/** One note: an oscillator through a soft envelope into a layer. */
function note(dest, midi, t, len, type, peak, attack = 0.01) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = hz(midi);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + len + 0.05);
}

/** A soft drum: a falling sine for the kick, filtered noise for the hat. */
function drum(dest, t, kind) {
  if (kind === 'kick') {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.25);
    return;
  }
  const len = 0.05;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 7000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(dest);
  src.start(t);
}

/** Schedules one sixteenth of whatever the scene plays. */
function playStep(t, dur) {
  if (scene === 'title') {
    // Slow broken chords, one chord a bar.
    const chord = TITLE_CHORDS[Math.floor(step / 16) % TITLE_CHORDS.length];
    if (step % 16 === 0) for (const m of chord) note(layers.pad, m - 12, t, dur * 16, 'sine', 0.05, 0.6);
    if (step % 2 === 0) note(layers.pad, chord[(step / 2) % chord.length] + 12, t, dur * 3, 'triangle', 0.05, 0.02);
    return;
  }
  if (scene === 'race') {
    const i = step % 16;
    note(layers.base, RACE_BASS[i], t, dur * 0.9, 'triangle', 0.22);
    if (i % 4 === 0) drum(layers.base, t, 'kick');
    if (i % 4 === 2) drum(layers.base, t, 'hat');
    if (RUT_LINE[i] !== null) note(layers.rut, RUT_LINE[i], t, dur * 1.8, 'sine', 0.09, 0.03);
    note(layers.lastLap, LAST_LAP_LEAD[i], t, dur * 0.8, 'square', 0.035);
    drum(layers.boost, t, 'hat');
    if (i % 2 === 0) note(layers.boost, RACE_BASS[i] + 36, t, dur * 0.5, 'sawtooth', 0.025);
    return;
  }
  if (scene === 'results' && resolvedAt >= 0) {
    // Three slow chords that land on the tonic, then a held D major that fades.
    const at = step - resolvedAt;
    const k = Math.floor(at / 8);
    if (at % 8 === 0 && k < RESOLVE.length) {
      const last = k === RESOLVE.length - 1;
      for (const m of RESOLVE[k]) note(layers.pad, m, t, dur * (last ? 40 : 8), 'sine', 0.06, last ? 0.08 : 0.04);
    }
  }
}

function tick() {
  const bpm = scene === 'title' ? 72 : scene === 'results' ? 80 : 116;
  const dur = 60 / bpm / 4;
  while (nextTime < ctx.currentTime + LOOK_AHEAD) {
    playStep(nextTime, dur);
    nextTime += dur;
    step += 1;
  }
}

/** Starts the scheduler on the shared context; quiet until a scene is set. */
export function startMusic(audio, master) {
  if (ctx || !audio || !master) return;
  ctx = audio;
  out = ctx.createGain();
  out.gain.value = MUSIC_VOLUME;
  out.connect(master);
  layers = { pad: layer(1), base: layer(1), rut: layer(0), lastLap: layer(0), boost: layer(0) };
  nextTime = ctx.currentTime + 0.1;
  timer = setInterval(tick, 100);
}

/**
 * Picks the cue for the screen ('title', 'race', 'results' or 'off') and fades the race layers
 * toward what is happening: { lastLap, rut, boost }, each true or false.
 */
export function setMusicScene(next, state) {
  if (!ctx) return;
  if (next !== scene) {
    scene = next;
    step = 0;
    resolvedAt = next === 'results' ? 0 : -1;
  }
  const now = ctx.currentTime;
  // Each layer only gets a new target when its state flips, not every frame.
  const fade = (g, on) => {
    const want = on ? 1 : 0;
    if (g.want === want) return;
    g.want = want;
    g.gain.setTargetAtTime(want, now, 0.4);
  };
  const racing = scene === 'race';
  fade(layers.base, racing);
  fade(layers.pad, !racing);
  fade(layers.rut, racing && state && state.rut);
  fade(layers.lastLap, racing && state && state.lastLap);
  fade(layers.boost, racing && state && state.boost);
}

/** Stops scheduling, for a page that is being torn down. */
export function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
}
