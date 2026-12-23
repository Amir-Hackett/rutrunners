// The game loop and its screens: title (with a live race running behind it), countdown and race,
// pause, and results. The race rules step at a fixed rate; drawing follows the screen's refresh.
// ?shot=... stages a screenshot scene from a seeded run and holds it.

import { STEP } from './core/tuning.js';
import { buildTrack } from './track/buildTrack.js';
import { TRACKS } from './track/trackLayouts.js';
import { depthAt } from './snow/snowField.js';
import { createRace, stepRace } from './race/raceRules.js';
import { tellRaceStory } from './race/raceStory.js';
import { createCup, cupOver, nextTrack, recordRace, standings } from './race/cupStandings.js';
import { attachControls, clearItemQueue, readDriving, takePresses } from './input/controls.js';
import { audioParts, sfx, startAudio, toggleMute, updateKartSound } from './audio/synthSound.js';
import { stageShot } from './shots/shotDirector.js';
import { createCamera, followKart, frameGrid, parkAtFinish } from './render/camera.js';
import { createSnowPainter } from './render/snowRenderer.js';
import { buildScenery } from './render/sceneryRenderer.js';
import { createEffects, emitFromRace, updateEffects } from './render/effectsRenderer.js';
import { drawWorld } from './render/frameRenderer.js';
import { createChaseCamera, followFrom } from './render/chaseCamera.js';
import { drawCountdown, drawHud } from './render/hudRenderer.js';
import { createChaseView, drawChaseView } from './render/chaseView.js';
import { drawFinish, drawPause, drawStandings, drawTitle } from './render/screenRenderer.js';
import { CUPS } from './track/trackLayouts.js';
import { DRIVERS } from './rivals/driverRoster.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const view = { w: 1280, h: 720 };

const game = {
  screen: 'title',
  paused: false,
  trackIndex: Number(params.get('track') || 0) % TRACKS.length,
  cupIndex: 0,
  cup: null,
  track: null,
  race: null,
  painter: null,
  scenery: null,
  fx: createEffects(),
  camera: createCamera(),
  // The chase view, or null where WebGL2 is missing (then the top-down view draws instead).
  chase: params.get('view') === 'top' ? null : createChaseView(),
  chaseCam: createChaseCamera(),
  time: 0,
  story: null,
  ui: { flash: null },
  prev: null,
  frozen: false,
  backwardsT: 0,
};

function resize() {
  view.w = canvas.width = Math.max(640, window.innerWidth);
  view.h = canvas.height = Math.max(400, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

function loadTrack(index) {
  game.trackIndex = index;
  game.track = buildTrack(index);
  game.painter = createSnowPainter(createRace(game.track).snow, game.track.sky);
  game.scenery = buildScenery(game.track);
}

function newRace(autopilot, seed = Math.floor(Math.random() * 1e6)) {
  game.race = createRace(game.track, { seed, autopilot });
  game.fx = createEffects();
  game.story = null;
  game.prev = snapshot(game.race);
  followKart(game.camera, game.race.karts[0], view, STEP, true);
  followFrom(game.chaseCam, game.race.karts[0], STEP, true, chaseMode(game.race));
}

function snapshot(race) {
  const p = race.karts[0];
  return { lap: race.trackers[0].laps, place: p.place, spins: p.stats.spins, item: p.item, boosts: p.stats.boosts, phase: race.phase, count: Math.ceil(race.countdown), progress: race.trackers[0].progress, tows: p.stats.tows, hits: p.stats.hitsLanded, cut: race.trackers[0].onCut };
}

function flash(text, color, t = 1.4) {
  game.ui.flash = { text, color, t };
  status.textContent = text;
}

/** Sounds and messages from what changed for the player this step. */
function react(race) {
  const now = snapshot(race);
  const was = game.prev;
  const p = race.karts[0];
  if (race.phase === 'countdown' && now.count !== was.count && now.count <= 3 && now.count > 0) sfx.countdown();
  if (was.phase === 'countdown' && now.phase === 'racing') {
    sfx.go();
    if (p.launch === 'good') flash('LAUNCH BOOST!', '#ffb21e', 1.2);
    else if (p.launch === 'bog') flash('TOO EARLY: BOGGED DOWN', '#ff8a8a', 1.2);
    else flash('GO!', '#ffb21e', 0.8);
  }
  if (now.lap > was.lap && !p.finished) {
    sfx.lap();
    flash(now.lap === race.laps - 1 ? 'FINAL LAP' : `LAP ${now.lap + 1}`, '#ffffff');
  }
  if (p.finished && !game.prevFinished) {
    sfx.finish();
    game.ui.flash = null;
    status.textContent = `Finished ${p.place}`;
  }
  game.prevFinished = p.finished;
  if (now.spins > was.spins) {
    sfx.hit();
    game.camera.shake = 0.6;
    const by = p.lastHit && p.lastHit.by >= 0 ? race.karts[p.lastHit.by].name.split(' ')[0] : '';
    flash(by ? `SPUN BY ${by.toUpperCase()}'S ${p.lastHit.item.toUpperCase()}` : 'SPUN OUT', '#ff8a8a');
  }
  if (now.hits > was.hits) flash('HIT!', '#ffb21e', 0.9);
  if (now.item && !was.item) sfx.pickup();
  if (!now.item && was.item) sfx.use();
  if (now.boosts > was.boosts) sfx.boost(p.boostTier);
  if (now.tows > was.tows) flash('TOWED BACK BY THE SWEEPER', '#8fd3ff', 2);
  if (now.cut >= 0 && now.cut !== was.cut) {
    const name = race.track.shortcuts[now.cut].name.toUpperCase();
    // Judge the lane by the snow a little way ahead, not the junction the kart is on.
    const ahead = depthAt(race.snow, p.x + Math.cos(p.heading) * 48, p.y + Math.sin(p.heading) * 48);
    if (p.ploughT > 0) flash(`PLOUGHING ${name} OPEN`, '#ff7a3d', 2.4);
    else if (ahead > 0.55) flash(`${name}: FRESH POWDER`, '#ff8a8a', 1.6);
    else flash(`${name}: RIDING THE RUTS`, '#69c8ff', 1.6);
  }
  if (race.phase === 'racing' && !p.finished) {
    game.backwardsT = now.progress < was.progress - 0.5 ? game.backwardsT + STEP : Math.max(0, game.backwardsT - STEP * 2);
    if (game.backwardsT > 1) flash('WRONG WAY', '#ff8a8a', 0.3);
  }
  game.prev = now;
}

function startRace() {
  newRace(false);
  game.screen = 'race';
  game.paused = false;
  clearItemQueue();
}

function handlePresses() {
  for (const key of takePresses()) {
    if (key === 'KeyM') {
      const m = toggleMute();
      status.textContent = m ? 'Sound off' : 'Sound on';
      continue;
    }
    if (game.screen === 'title') {
      if (key === 'Enter' || key === 'Click' || key === 'Space') startCup();
      else if (key === 'KeyC') {
        game.cupIndex = (game.cupIndex + 1) % CUPS.length;
        loadTrack(CUPS[game.cupIndex].tracks[0]);
        newRace(true);
      } else if (key === 'KeyT') {
        loadTrack((game.trackIndex + 1) % TRACKS.length);
        newRace(true);
      }
    } else if (game.screen === 'race') {
      if (key === 'KeyP' || key === 'Escape') game.paused = !game.paused;
      else if (game.paused && key === 'KeyR') startRace();
      else if (game.paused && key === 'KeyQ') toTitle();
    } else if (game.screen === 'results') {
      if (key === 'Enter' || key === 'Click') {
        game.won = recordRace(game.cup, game.race);
        game.table = standings(game.cup);
        game.screen = 'standings';
      } else if (key === 'KeyQ' || key === 'Escape') toTitle();
    } else if (game.screen === 'standings') {
      if (key === 'Enter' || key === 'Click') {
        if (cupOver(game.cup)) toTitle();
        else {
          loadTrack(nextTrack(game.cup));
          startRace();
        }
      } else if (key === 'KeyQ' || key === 'Escape') toTitle();
    }
  }
}

function startCup() {
  game.cup = createCup(game.cupIndex, DRIVERS);
  loadTrack(nextTrack(game.cup));
  startRace();
}

function toTitle() {
  game.screen = 'title';
  newRace(true);
}

function step() {
  const race = game.race;
  if (game.screen === 'race' && !game.paused) {
    stepRace(race, readDriving());
    react(race);
    if (race.karts[0].finished) {
      game.screen = 'results';
      status.textContent = `Finished ${race.karts[0].place} of ${race.karts.length}`;
    }
  } else if (game.screen === 'title') {
    stepRace(race);
    if (race.phase === 'results') newRace(true);
  } else if (game.screen === 'results') {
    stepRace(race);
  }
  // The results table fills in as the rest of the field crosses the line.
  if (game.screen === 'results' && (!game.story || race.frame % 30 === 0)) game.story = tellRaceStory(race);
  if (!game.paused) {
    emitFromRace(game.fx, race, STEP);
    updateEffects(game.fx, STEP);
    if (game.screen === 'results') parkAtFinish(game.camera, game.scenery, view);
    else if (game.screen === 'race' && race.phase === 'countdown') frameGrid(game.camera, race, game.scenery, view);
    else followKart(game.camera, race.karts[0], view, STEP);
    followFrom(game.chaseCam, race.karts[0], STEP, false, chaseMode(race));
  }
  if (game.ui.flash) game.ui.flash.t -= STEP;
}

function chaseMode(race) {
  if (race.phase === 'countdown') return 'grid';
  return race.karts[0].finished ? 'finish' : 'chase';
}

function draw() {
  const race = game.race;
  if (!drawChaseView(ctx, game.chase, race, view, game.chaseCam, game.fx, game.time)) {
    drawWorld(ctx, race, view, game.camera, game.painter, game.scenery, game.fx, game.time);
  }
  if (game.screen === 'title') {
    const cup = CUPS[game.cupIndex];
    drawTitle(ctx, view, { time: game.time, cupName: cup.name, cupTracks: cup.tracks.map((t) => TRACKS[t].name), laps: race.laps, cupCount: CUPS.length });
    return;
  }
  game.ui.results = game.screen === 'results' || game.screen === 'standings';
  // In the chase view the top-down snow drawing lives on as the minimap.
  game.ui.painter = game.chase ? game.painter : null;
  drawHud(ctx, race, view, game.ui);
  if (race.phase === 'countdown') drawCountdown(ctx, race, view);
  if (game.screen === 'results' && game.story) drawFinish(ctx, race, game.story, view, game.time, 'ENTER: cup standings  ·  Q: title');
  if (game.screen === 'standings') {
    const next = cupOver(game.cup) ? `${game.cup.name.toUpperCase()} WON BY ${game.table[0].id === 0 ? 'YOU' : race.karts[game.table[0].id].name.toUpperCase()}  ·  ENTER: title` : `ENTER: race ${game.cup.round + 1} of ${game.cup.tracks.length}, ${TRACKS[nextTrack(game.cup)].name}`;
    drawStandings(ctx, game.cup, game.table, game.won, race, view, game.time, next);
  }
  if (game.paused) drawPause(ctx, view);
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!game.frozen) {
    game.time += dt;
    handlePresses();
    acc += dt;
    while (acc >= STEP) {
      step();
      acc -= STEP;
    }
    if (game.race) updateKartSound(game.race.karts[0], game.screen === 'race' && !game.paused);
    if (music) music.setMusicScene(musicScene(), musicLayers());
  }
  draw();
  requestAnimationFrame(frame);
}

// The music module is fetched on the first key or click, after everything else has loaded, and a
// failure to load it never stops the game.
let music = null;
function startSound() {
  startAudio();
  if (music !== null) return;
  music = false;
  import('./audio/musicScore.js')
    .then((m) => {
      const { audio, master } = audioParts();
      m.startMusic(audio, master);
      music = m;
      game.musicLoaded = true;
    })
    .catch(() => {});
}

function musicScene() {
  if (game.paused) return 'off';
  if (game.screen === 'title') return 'title';
  if (game.screen === 'results' || game.screen === 'standings') return 'results';
  return game.race && game.race.phase !== 'countdown' ? 'race' : 'off';
}

function musicLayers() {
  const p = game.race && game.race.karts[0];
  if (!p) return null;
  return { lastLap: game.race.trackers[0].laps + 1 >= game.race.laps, rut: p.trail === 'rut', boost: p.boostT > 0 };
}

attachControls(canvas, startSound);
loadTrack(game.trackIndex);
// Read-only window onto the game for the automated play-test.
window.__rutrunners = game;

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(game.track, shot, Number(params.get('seed') || 1));
  game.race = staged.race;
  game.fx = createEffects();
  const warm = 120;
  const from = Math.max(0, staged.targetFrame - warm);
  game.prev = snapshot(game.race);
  for (let f = 0; f < staged.targetFrame; f += 1) {
    stepRace(game.race);
    react(game.race);
    if (game.ui.flash) game.ui.flash.t -= STEP;
    if (f >= from) {
      emitFromRace(game.fx, game.race, STEP);
      updateEffects(game.fx, STEP);
      if (game.race.phase === 'countdown') frameGrid(game.camera, game.race, game.scenery, view, f === from);
      else followKart(game.camera, game.race.karts[0], view, STEP, f === from);
      followFrom(game.chaseCam, game.race.karts[0], STEP, f === from, chaseMode(game.race));
    }
  }
  game.time = staged.targetFrame * STEP;
  game.screen = shot === 'finish' ? 'results' : 'race';
  if (game.screen === 'results') {
    game.story = tellRaceStory(game.race);
    parkAtFinish(game.camera, game.scenery, view, true);
  }
  game.frozen = true;
  window.__shot = { kind: shot, seed: staged.seed, frame: staged.targetFrame, t: game.race.t, place: game.race.karts[0].place };
} else {
  newRace(true);
}
requestAnimationFrame((now) => {
  last = now;
  frame(now);
  window.__ready = true;
});
