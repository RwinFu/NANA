// Small Web Audio synth: a soft arpeggiated loop plus a few sound effects.
// Everything is generated in code, so there are no audio files to download.
import { edition } from './memories.js';
import { assetUrl } from './guest.js';

// The loop is in C# minor, the key of the family song. The melody opens on C# then G#,
// the first two notes of the song, and moves through its E, D# and F# colour.
const CHORDS = edition.music?.chords ?? [
  [277.18, 329.63, 415.3, 554.37], // C#m: C# E G# C#
  [220.0, 277.18, 329.63, 440.0], // A: A C# E A
  [164.81, 207.65, 246.94, 329.63], // E: E G# B E
  [246.94, 311.13, 369.99, 493.88], // B: B D# F# B
];
const PATTERN = edition.music?.pattern ?? [0, 2, 1, 2, 3, 1, 2, 1];
// The song's detected beat is about 172 BPM. Its half-time pulse, about 86, is the one the loop follows.
const BPM = edition.music?.bpm ?? 86;
const STEP = 60 / BPM / 2; // eighth notes
const LOOKAHEAD_S = 0.25;
// The song from the family folder. Starts at the gate and keeps playing through the tour.
// assetUrl, not BASE_URL: the guest page sits one level deeper (see src/guest.js).
const SONG_URL = edition.songUrl ? assetUrl(edition.songUrl) : null;

export function createAudio() {
  let ctx = null;
  let engineNodes = null; // the motorbike's engine, while it runs
  let master = null;
  let duckGain = null;
  let sfx = null;
  let musicOn = true;
  let playing = false;
  let timer = null;
  let nextTime = 0;
  let step = 0;
  let song = null;
  const birthdayTrack=edition.id==='nocturnal-think';
  let level=birthdayTrack ? .62 : .7, quiet=false;
  let songActive = false;
  let loopEndTimer = null;
  let songRamp = null;
  let ambient = null; // the place's own sound, while she is in a photo (ambience)

  function ensureContext() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 2400;
    master.connect(lowpass);
    // the music dips under a film (the birds' return, src/birds.js) and comes back after it
    duckGain = ctx.createGain();
    duckGain.gain.value = 1;
    lowpass.connect(duckGain);
    duckGain.connect(ctx.destination);
    // Sound effects bypass the music gain so they still play when music is off.
    sfx = ctx.createGain();
    sfx.gain.value = 0.5;
    sfx.connect(ctx.destination);
    return ctx;
  }

  // Crossfade the local track over its final second without restarting on room changes.
  let incoming=null;
  function crossfadeTrack(){
    if(!birthdayTrack || !songActive || !song || !musicOn || song.paused)return;
    const left=song.duration-song.currentTime;
    if(!incoming && left>0 && left<1.1 && song.duration>3){
      const old=song;
      incoming=new Audio(SONG_URL);
      incoming.volume=0;
      const next=incoming;
      next.play().then(()=>{
        const from=performance.now(),duration=1000*Math.max(.1,old.duration-old.currentTime);
        window.cancelAnimationFrame(songRamp);
        function blend(now){
          if(!musicOn || song!==old){next.pause();incoming=null;return;}
          const u=Math.min(1,(now-from)/duration),volume=quiet ? .025 : level;
          old.volume=(1-u)*volume;
          next.volume=u*volume;
          if(u<1)window.requestAnimationFrame(blend);
          else {
            old.pause();old.removeEventListener('timeupdate',crossfadeTrack);
            song=next;song.loop=true;incoming=null;
            song.addEventListener('timeupdate',crossfadeTrack);
          }
        }
        blend(from);
      }).catch(()=>{incoming=null;});
    }
  }

  // Creates the song element once and starts downloading it early, so it plays right at the gate.
  function ensureSong() {
    if (!SONG_URL) return null;
    if (song) return song;
    song = new Audio(SONG_URL);
    song.loop = true;
    if(birthdayTrack)song.addEventListener('timeupdate',crossfadeTrack);
    song.preload = 'auto';
    song.volume = 0;
    song.load();
    return song;
  }

  // One second of white noise, made once and reused by every paper and wax sound.
  let noise = null;
  function noiseBuffer() {
    if (noise) return noise;
    const frames = Math.floor(ctx.sampleRate);
    noise = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let seed = 1;
    for (let i = 0; i < frames; i += 1) {
      // a tiny xorshift, so the same sound every visit rather than Math.random's hiss
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      data[i] = ((seed >>> 0) / 4294967296) * 2 - 1;
    }
    return noise;
  }

  // A short burst of filtered noise: the body of every non-tonal effect here.
  function noiseBurst(when, duration, freq, volume, q = 1, destination = sfx) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer();
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(freq, when);
    band.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + duration * 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    src.connect(band); band.connect(gain); gain.connect(destination);
    src.loop = duration > 0.95;
    src.start(when, 0, duration + 0.02);
    src.stop(when + duration + 0.04);
  }

  function tone(freq, when, duration, volume, dest) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  function scheduleStep(when) {
    const chordIndex = Math.floor(step / PATTERN.length) % CHORDS.length;
    const chord = CHORDS[chordIndex];
    const note = chord[PATTERN[step % PATTERN.length]];
    tone(note, when, 1.9, 0.16, master);
    if (step % PATTERN.length === 0) tone(chord[0] / 2, when, 2.6, 0.12, master);
    step += 1;
  }

  function pump() {
    if (!ctx || !playing) return;
    while (nextTime < ctx.currentTime + LOOKAHEAD_S) {
      scheduleStep(nextTime);
      nextTime += STEP;
    }
  }

  function startLoop() {
    const context = ensureContext();
    if (!context || playing) return;
    if (context.state === 'suspended') context.resume();
    playing = true;
    nextTime = context.currentTime + 0.05;
    timer = window.setInterval(pump, 80);
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(0.32, context.currentTime, 0.4);
  }

  function stopLoop() {
    if (!ctx) return;
    playing = false;
    window.clearInterval(timer);
    timer = null;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  }

  // Slowly lowers the synth loop, keeping the notes going, then stops the scheduler.
  function fadeLoopOut(seconds) {
    if (!ctx || !playing) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + seconds);
    window.clearTimeout(loopEndTimer);
    loopEndTimer = window.setTimeout(() => {
      playing = false;
      window.clearInterval(timer);
      timer = null;
    }, seconds * 1000 + 100);
  }

  // Eases the song's volume toward `to` over `seconds` (smoothstep, so it starts and ends softly).
  function rampSong(to, seconds) {
    if (!song) return;
    window.cancelAnimationFrame(songRamp);
    const from = song.volume;
    const t0 = performance.now();
    const frame = () => {
      const k = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      const e = k * k * (3 - 2 * k);
      song.volume = from + (to - from) * e;
      if (k < 1) songRamp = window.requestAnimationFrame(frame);
    };
    songRamp = window.requestAnimationFrame(frame);
  }

  return {
    get musicOn() {
      return musicOn;
    },
    // Where the music is, in beats (quarter notes) -- the birds dance on it (src/birds.js). Null when it is not
    // playing: the house's own loop is the only music with a beat it knows (a song file would need analysing).
    get beat() {
      if (!ctx || !playing || !musicOn || songActive) return null;
      return (step - (nextTime - ctx.currentTime) / STEP) / 2;
    },
    get songPlaying() {
      return !!song && !song.paused;
    },
    get songVolume() {
      return song ? song.volume : 0;
    },
    // Called from a user gesture (the start button) so browsers allow audio.
    unlock() {
      const context = ensureContext();
      if (context && context.state === 'suspended') context.resume();
      ensureSong();
      if (musicOn && !songActive) startLoop();
    },
    // Keep the 3D sound listener aligned with the actual game camera.
    setListener(position, forward, up = { x: 0, y: 1, z: 0 }) {
      if (!ctx || !position || !forward) return;
      const listener = ctx.listener;
      const now = ctx.currentTime;
      if (listener.positionX) {
        listener.positionX.setTargetAtTime(position.x, now, 0.045);
        listener.positionY.setTargetAtTime(position.y, now, 0.045);
        listener.positionZ.setTargetAtTime(position.z, now, 0.045);
        listener.forwardX.setTargetAtTime(forward.x, now, 0.045);
        listener.forwardY.setTargetAtTime(forward.y, now, 0.045);
        listener.forwardZ.setTargetAtTime(forward.z, now, 0.045);
        listener.upX.setTargetAtTime(up.x, now, 0.045);
        listener.upY.setTargetAtTime(up.y, now, 0.045);
        listener.upZ.setTargetAtTime(up.z, now, 0.045);
      } else if (listener.setPosition) {
        listener.setPosition(position.x, position.y, position.z);
        listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
      }
    },
    setMusic(on) {
      musicOn = on;
      if (songActive) {
        if (song) {
          if(on){song.volume=quiet ? .025 : level;song.play().catch(()=>{});}
          else {song.pause();incoming?.pause();}
        }
        return;
      }
      if (on) startLoop();
      else stopLoop();
    },
    // The edition track takes over from the synth.
    // Starts the song right away at the gate.
    // The synth loop fades out slowly while the song fades in, so the two overlap softly.
    preloadSong(){ensureSong();},
    musicLevel(next){
      if(next===level)return;
      level=next;
      if(songActive && !quiet)rampSong(level,1.1);
    },
    startSong() {
      if (!ensureSong()) {
        if (musicOn) startLoop();
        return;
      }
      songActive = true;
      fadeLoopOut(birthdayTrack ? .35 : 3.2);
      if (!musicOn) {song.volume=level;return;}
      song.volume = 0;
      song.currentTime = 0;
      song.play().catch(() => {
        songActive=false;
        window.clearTimeout(loopEndTimer);
        stopLoop();
        if(musicOn)startLoop();
      });
      rampSong(level, birthdayTrack ? .85 : 3.8);
    },
    // A soft four-chord music-box phrase over the quieted castle loop.
    endingNote(beat) {
      if (!musicOn || !ctx) return;
      const chord = [[196, 246.94, 293.66, 369.99], [146.83, 220, 293.66, 329.63],
        [164.81, 196, 246.94, 293.66], [130.81, 196, 246.94, 329.63]][Math.floor(beat / 8) % 4];
      const index = [0, 2, 1, 3, 2, 1, 3, 2][beat % 8];
      const note = chord[index] * (beat >= 106 && beat < 160 ? 4 : 2);
      tone(note, ctx.currentTime, 2.2, 0.075, sfx);
      if (beat % 4 === 0) tone(chord[0], ctx.currentTime, 3, 0.1, sfx);
    },
    chime(freq = 659.25) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      tone(freq, t, 0.9, 0.22, sfx);
      tone(freq * 1.5, t + 0.09, 1.1, 0.12, sfx);
    },
    // Distant thunder uses a real Web Audio PannerNode, so its rumble comes from a position in the garden.
    thunder(x = 0, y = 12, z = -18, delay = 0.55) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const when = context.currentTime + Math.max(0, delay);
      const spatial = context.createPanner ? context.createPanner() : context.createStereoPanner();
      if (spatial.panningModel) spatial.panningModel = 'HRTF';
      if (spatial.distanceModel) spatial.distanceModel = 'inverse';
      if ('refDistance' in spatial) spatial.refDistance = 5;
      if ('maxDistance' in spatial) spatial.maxDistance = 90;
      if ('rolloffFactor' in spatial) spatial.rolloffFactor = 1.15;
      if (spatial.positionX) {
        spatial.positionX.setValueAtTime(x, when);
        spatial.positionY.setValueAtTime(y, when);
        spatial.positionZ.setValueAtTime(z, when);
      } else if (spatial.setPosition) spatial.setPosition(x, y, z);
      else if (spatial.pan) spatial.pan.setValueAtTime(Math.max(-1, Math.min(1, x / 24)), when);
      spatial.connect(sfx);
      noiseBurst(when, 4.2, 92, 0.26, 0.28, spatial);
      noiseBurst(when + 0.08, 2.8, 245, 0.11, 0.5, spatial);
      const sub = context.createOscillator();
      const subGain = context.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(58, when);
      sub.frequency.exponentialRampToValueAtTime(29, when + 3.2);
      subGain.gain.setValueAtTime(0.0001, when);
      subGain.gain.exponentialRampToValueAtTime(0.12, when + 0.18);
      subGain.gain.exponentialRampToValueAtTime(0.0001, when + 3.7);
      sub.connect(subGain).connect(spatial);
      sub.start(when); sub.stop(when + 3.8);
    },
    caw() {
      const ctx=ensureContext();
      if(!ctx)return;
      const t=ctx.currentTime, osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.type='triangle';
      osc.frequency.setValueAtTime(660,t);
      for(let i=1;i<=18;i++)osc.frequency.linearRampToValueAtTime(660-i*17+(i%2)*83,t+i*.013);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.052,t+.038);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.27);
      osc.connect(gain).connect(sfx);
      osc.start(t);osc.stop(t+.28);
    },
    // A short, close purr for the house cats; it stays audible even with the music muted.
    catPurr(pan = 0) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const when = context.currentTime;
      const spatial = context.createStereoPanner ? context.createStereoPanner() : context.createGain();
      if ('pan' in spatial) spatial.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), when);
      spatial.connect(sfx);
      const src = context.createBufferSource();
      src.buffer = noiseBuffer();
      src.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 170;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.055, when + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.25);
      const tremolo = context.createOscillator();
      const depth = context.createGain();
      tremolo.frequency.value = 24;
      depth.gain.value = 0.018;
      tremolo.connect(depth).connect(gain.gain);
      src.connect(filter).connect(gain).connect(spatial);
      src.start(when); src.stop(when + 1.3);
      tremolo.start(when); tremolo.stop(when + 1.3);
    },
    shutter() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1400, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.06);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(gain);
      gain.connect(sfx);
      osc.start(t);
      osc.stop(t + 0.1);
    },
    // The four sounds of opening a sealed letter. All noise-shaped rather than tonal: wax and paper
    // are not notes. They are kept here, next to the other effects, so the envelope only says *when*.
    waxCrack() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      // a short, dry crackle: filtered noise with a fast decay
      for (let i = 0; i < 3; i += 1) {
        noiseBurst(t + i * 0.045, 0.05, 2600 - i * 500, 0.06, 0.6);
      }
    },
    waxSnap() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      // the break itself: a lower, rounder knock with a little body under it
      noiseBurst(t, 0.09, 900, 0.11, 1.4);
      tone(196, t, 0.12, 0.07, sfx);
      tone(146.83, t + 0.02, 0.16, 0.05, sfx);
    },
    flap() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      // paper being turned: a soft swish that opens upward
      const src = context.createBufferSource();
      src.buffer = noiseBuffer();
      const band = context.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(700, t);
      band.frequency.exponentialRampToValueAtTime(2400, t + 0.22);
      band.Q.value = 0.9;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      src.connect(band); band.connect(gain); gain.connect(sfx);
      src.start(t); src.stop(t + 0.34);
    },
    paper() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      // the sheet sliding out: a longer, quieter rustle with the folds in it
      for (let i = 0; i < 4; i += 1) {
        noiseBurst(t + i * 0.075, 0.075, 1800 + (i % 2) * 900, 0.035, 0.9);
      }
    },
    // The motorbike's engine: a single-cylinder thump that follows the real rpm (src/ride.js). Called every frame
    // while riding with on = true, and once with on = false to fade it out. A four-stroke single fires once every
    // two turns, so the beat is rpm / 120 per second; a sawtooth an octave above gives it the rasp, and a lowpass
    // that opens with the throttle gives it the bark.
    engine(on, rpm = 1500, throttle = 0) {
      const context = ctx;
      if (!context) return;
      if (!engineNodes) {
        if (!on) return;
        const fire = context.createOscillator();
        fire.type = 'sawtooth';
        const body = context.createOscillator();
        body.type = 'square';
        const thump = context.createOscillator(); // the firing pulse, as an amplitude wobble
        thump.type = 'sine';
        const thumpDepth = context.createGain();
        thumpDepth.gain.value = 0.5;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 3;
        const pulse = context.createGain();
        pulse.gain.value = 0.5;
        const level = context.createGain();
        level.gain.value = 0;
        fire.connect(filter);
        body.connect(filter);
        filter.connect(pulse);
        thump.connect(thumpDepth);
        thumpDepth.connect(pulse.gain);
        pulse.connect(level);
        level.connect(sfx);
        fire.start();
        body.start();
        thump.start();
        engineNodes = { fire, body, thump, filter, level };
      }
      const n = engineNodes;
      const now = context.currentTime;
      const beat = Math.max(8, rpm / 120);
      n.thump.frequency.setTargetAtTime(beat, now, 0.03);
      n.fire.frequency.setTargetAtTime(beat * 2, now, 0.03);
      n.body.frequency.setTargetAtTime(beat, now, 0.03);
      n.filter.frequency.setTargetAtTime(260 + throttle * 1400 + rpm * 0.08, now, 0.05);
      n.level.gain.setTargetAtTime(on ? 0.05 + throttle * 0.05 : 0, now, on ? 0.08 : 0.25);
      if (!on) {
        const nodes = n;
        engineNodes = null;
        setTimeout(() => { try { nodes.fire.stop(); nodes.body.stop(); nodes.thump.stop(); } catch { /* already stopped */ } }, 1500);
      }
    },
    // two notes at once, the way a small bike's horn sounds
    horn() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      [415, 520].forEach((f) => {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'square';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
        gain.gain.setValueAtTime(0.06, t + 0.32);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        osc.connect(gain);
        gain.connect(sfx);
        osc.start(t);
        osc.stop(t + 0.42);
      });
    },
    // The house "breaking" before the surprise: stuttering static that gets denser, a buzzing carrier that jumps
    // about, and a power-down at the end. `seconds` is the length of the glitch (GLITCH_SECONDS in surprise.js).
    glitch(seconds = 3.6) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const end = seconds - 0.45; // the blackout is silent
      for (let w = 0.1; w < end;) {
        const k = w / end;
        const len = 0.025 + Math.random() * (k < 0.25 ? 0.05 : 0.14);
        noiseBurst(t + w, len, 300 + Math.random() * 5200, 0.04 + 0.3 * k * k, 0.6);
        w += len + Math.random() * 0.16 * (1 - k) + 0.01;
      }
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      for (let w = 0.6; w < end; w += 0.06) osc.frequency.setValueAtTime(60 + Math.random() * 900, t + w);
      osc.frequency.setValueAtTime(220, t + end);
      osc.frequency.exponentialRampToValueAtTime(28, t + end + 0.35);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.setValueAtTime(0.0001, t + 0.6);
      gain.gain.exponentialRampToValueAtTime(0.05, t + end - 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + end + 0.4);
      osc.connect(gain);
      gain.connect(sfx);
      osc.start(t);
      osc.stop(t + end + 0.45);
      // a modem's chatter under it while the terminal types: quick high beeps
      for (let w = 0.55; w < end - 0.3; w += 0.05 + Math.random() * 0.06) {
        const beep = context.createOscillator();
        const bg = context.createGain();
        beep.type = 'square';
        beep.frequency.value = 1200 + Math.floor(Math.random() * 6) * 300;
        bg.gain.setValueAtTime(0.018, t + w);
        bg.gain.setValueAtTime(0.0001, t + w + 0.03);
        beep.connect(bg);
        bg.connect(sfx);
        beep.start(t + w);
        beep.stop(t + w + 0.035);
      }
    },
    // The "نمی‌بخشم" button's sounds (src/main.js, dodgeNo): a laser zap, an error buzz, a whoosh, a crack
    zap() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1800, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.22);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(gain); gain.connect(sfx);
      osc.start(t); osc.stop(t + 0.26);
      noiseBurst(t, 0.12, 3000, 0.12, 0.8);
    },
    denied() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      [0, 0.17].forEach((w) => {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'square';
        osc.frequency.value = 140;
        gain.gain.setValueAtTime(0.0001, t + w);
        gain.gain.exponentialRampToValueAtTime(0.09, t + w + 0.01);
        gain.gain.setValueAtTime(0.09, t + w + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + w + 0.14);
        osc.connect(gain); gain.connect(sfx);
        osc.start(t + w); osc.stop(t + w + 0.15);
      });
    },
    whoosh() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const src = context.createBufferSource();
      src.buffer = noiseBuffer();
      const band = context.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 2;
      band.frequency.setValueAtTime(300, t);
      band.frequency.exponentialRampToValueAtTime(4000, t + 0.35);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      src.connect(band); band.connect(gain); gain.connect(sfx);
      src.start(t, 0, 0.42); src.stop(t + 0.42);
    },
    crack() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      noiseBurst(t, 0.05, 5200, 0.4, 0.7);
      noiseBurst(t + 0.04, 0.09, 2400, 0.3, 1);
      noiseBurst(t + 0.1, 0.18, 700, 0.22, 1.2);
      [2600, 3400, 2100].forEach((f, i) => tone(f, t + 0.05 + i * 0.05, 0.12, 0.05, sfx));
    },
    // a cartoon "boing" and a two-note giggle: something silly is about to happen
    boing() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(720, t + 0.16);
      osc.frequency.exponentialRampToValueAtTime(260, t + 0.5);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      osc.connect(gain);
      gain.connect(sfx);
      osc.start(t);
      osc.stop(t + 0.62);
      [880, 1175, 880, 1175].forEach((f, i) => tone(f, t + 0.55 + i * 0.09, 0.14, 0.09, sfx));
    },
    // ---- Joli and Boomer (src/birds.js) ----
    echo(){
      if(!ctx || !sfx)return;
      // A distant pair of breathy, falling voices.
      for(let j=0;j<2;j++)for(let i=0;i<4;i++){
        const at=ctx.currentTime+.12+j*.29+i*.165;
        const f=(485-34*i)*(1+j*.21);
        const voice=ctx.createOscillator(),gain=ctx.createGain();
        voice.type='triangle';voice.frequency.setValueAtTime(f,at);
        voice.frequency.exponentialRampToValueAtTime(f*.73,at+.135);
        gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.034,at+.03);
        gain.gain.exponentialRampToValueAtTime(.0001,at+.19);
        voice.connect(gain);gain.connect(sfx);voice.start(at);voice.stop(at+.2);
      }
    },
    duck(on) {
      quiet=on;
      if(songActive)rampSong(on?.025:level,1.2);
      const context = ensureContext();
      if (!context || !duckGain) return;
      const t = context.currentTime;
      duckGain.gain.cancelScheduledValues(t);
      duckGain.gain.setValueAtTime(duckGain.gain.value, t);
      duckGain.gain.linearRampToValueAtTime(on ? 0.22 : 1, t + (on ? 1.2 : 2.5));
    },
    // the spirits coming up the hall: a slow choir of detuned sines that swells, a wind under it, and a shimmer
    // that rises to the moment they come back (`seconds` from now)
    spirits(seconds = 7) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const bus = context.createGain();
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.exponentialRampToValueAtTime(0.5, t + 2.2);
      bus.gain.setValueAtTime(0.5, t + seconds - 0.5);
      bus.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.3);
      // a soft echo, so it sounds like a big stone hall
      const delay = context.createDelay(1);
      delay.delayTime.value = 0.32;
      const back = context.createGain();
      back.gain.value = 0.42;
      bus.connect(sfx);
      bus.connect(delay); delay.connect(back); back.connect(delay); back.connect(sfx);
      // A minor, then up to the major chord just before the flash
      const chords = [[220, 261.63, 329.63, 440], [220, 277.18, 329.63, 554.37]];
      chords.forEach((chord, c) => {
        const from = t + (c ? seconds - 1.6 : 0);
        const to = c ? t + seconds + 0.3 : t + seconds - 1.2;
        chord.forEach((f) => [-4, 4].forEach((cents) => {
          const osc = context.createOscillator();
          const g = context.createGain();
          osc.type = 'sine';
          osc.frequency.value = f;
          osc.detune.value = cents;
          g.gain.setValueAtTime(0.0001, from);
          g.gain.exponentialRampToValueAtTime(0.045, from + (c ? 0.6 : 1.8));
          g.gain.setValueAtTime(0.045, to - 0.4);
          g.gain.exponentialRampToValueAtTime(0.0001, to);
          osc.connect(g); g.connect(bus);
          osc.start(from); osc.stop(to + 0.05);
        }));
      });
      // wind
      const src = context.createBufferSource();
      src.buffer = noiseBuffer();
      src.loop = true;
      const band = context.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 0.8;
      band.frequency.setValueAtTime(400, t);
      band.frequency.exponentialRampToValueAtTime(1800, t + seconds);
      const wind = context.createGain();
      wind.gain.setValueAtTime(0.0001, t);
      wind.gain.exponentialRampToValueAtTime(0.16, t + 2.5);
      wind.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.2);
      src.connect(band); band.connect(wind); wind.connect(bus);
      src.start(t); src.stop(t + seconds + 0.3);
      // a shimmer climbing to the flash
      for (let w = 1.2; w < seconds - 0.1; w += 0.16) {
        const k = w / seconds;
        tone(1320 + 1400 * k + Math.random() * 300, t + w, 0.5, 0.012 + 0.03 * k, bus);
      }
    },
    // a whisper in the dark: breath, and a faint high note gliding down
    whisper(i = 0) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      noiseBurst(t, 1.1, i ? 2600 : 2100, 0.12, 3);
      noiseBurst(t + 0.25, 0.9, i ? 3400 : 2900, 0.07, 4);
      const osc = context.createOscillator();
      const g = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i ? 1760 : 1568, t);
      osc.frequency.exponentialRampToValueAtTime(i ? 1320 : 1175, t + 1.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      osc.connect(g); g.connect(sfx);
      osc.start(t); osc.stop(t + 1.45);
    },
    // they are back: a deep swell, a bright rising arpeggio and a sparkle
    revive() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const boom = context.createOscillator();
      const bg = context.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(110, t);
      boom.frequency.exponentialRampToValueAtTime(55, t + 1.4);
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.32, t + 0.04);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      boom.connect(bg); bg.connect(sfx);
      boom.start(t); boom.stop(t + 1.65);
      noiseBurst(t, 0.6, 5000, 0.18, 0.6);
      [554.37, 659.25, 880, 1108.73, 1318.51, 1760].forEach((f, i) => {
        tone(f, t + 0.05 + i * 0.07, 1.8, 0.12, sfx);
        tone(f * 2, t + 0.08 + i * 0.07, 0.9, 0.03, sfx);
      });
      for (let i = 0; i < 14; i += 1) tone(2400 + Math.random() * 2600, t + 0.4 + Math.random() * 1.4, 0.25, 0.025, sfx);
    },
    // a cockatiel's whistle: a few quick rising-and-falling syllables with a flutter in them. Joli (0) a little lower
    // than Boomer (1).
    // their goodbye: a music box going up and up over `seconds`, as they climb into the vault
    farewell(seconds = 4.4) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const notes = [392.0, 493.88, 587.33, 739.99, 783.99, 987.77, 1174.66, 1479.98, 1567.98];
      notes.forEach((f, k) => {
        const when = t + (k / (notes.length - 1)) * seconds * 0.92;
        tone(f, when, 2.2, 0.075, sfx);
        tone(f * 2, when + 0.02, 1.4, 0.025, sfx);
      });
      noiseBurst(t, 0.95, 700, 0.05, 0.6); // a soft whoosh as they lift off
    },
    chirp(who = 0, syllables = 2) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const base = who ? 2350 : 1950;
      let w = 0;
      for (let k = 0; k < syllables; k += 1) {
        const len = 0.12 + Math.random() * 0.12;
        const osc = context.createOscillator();
        const g = context.createGain();
        const lfo = context.createOscillator();
        const depth = context.createGain();
        osc.type = 'sine';
        const lo = base * (0.85 + Math.random() * 0.2);
        const hi = lo * (1.3 + Math.random() * 0.3);
        // the classic wolf-whistle shape for the last one, a quick up-down otherwise
        osc.frequency.setValueAtTime(lo, t + w);
        osc.frequency.exponentialRampToValueAtTime(hi, t + w + len * 0.45);
        osc.frequency.exponentialRampToValueAtTime(k === syllables - 1 ? lo * 0.8 : lo * 1.05, t + w + len);
        lfo.frequency.value = 28 + Math.random() * 10;
        depth.gain.value = 90;
        lfo.connect(depth); depth.connect(osc.frequency);
        g.gain.setValueAtTime(0.0001, t + w);
        g.gain.exponentialRampToValueAtTime(0.07, t + w + 0.02);
        g.gain.setValueAtTime(0.07, t + w + len * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, t + w + len);
        osc.connect(g); g.connect(sfx);
        osc.start(t + w); osc.stop(t + w + len + 0.02);
        lfo.start(t + w); lfo.stop(t + w + len + 0.02);
        w += len + 0.04 + Math.random() * 0.06;
      }
    },
    // a handful of seeds scattered on the ground: a quick dry patter
    seeds() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      noiseBurst(t, 0.18, 1200, 0.08, 0.7); // the throw
      for (let k = 0; k < 16; k += 1) noiseBurst(t + 0.42 + Math.random() * 0.4, 0.018, 3800 + Math.random() * 3000, 0.06 + Math.random() * 0.05, 2);
    },
    // a beak picking up a seed
    peck() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      noiseBurst(t, 0.022, 3200 + Math.random() * 1200, 0.07, 3);
    },
    // ---- walking into a photo (src/memory-trips.js) ----
    // the door opening: a shimmer of bells gliding up (in) or down (out), a breath of air and a low bloom under it
    portal(out = false) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 1975.53, 2349.32];
      const seq = out ? [...notes].reverse() : notes;
      seq.forEach((f, k) => {
        const when = t + 0.15 + k * 0.13;
        tone(f, when, 1.6, 0.05, sfx);
        tone(f * 2.005, when + 0.015, 0.9, 0.016, sfx);
      });
      const src = context.createBufferSource();
      src.buffer = noiseBuffer();
      src.loop = true;
      const band = context.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 0.9;
      band.frequency.setValueAtTime(out ? 2600 : 500, t);
      band.frequency.exponentialRampToValueAtTime(out ? 500 : 2600, t + 1.8);
      const g = context.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.9);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      src.connect(band); band.connect(g); g.connect(sfx);
      src.start(t); src.stop(t + 2.3);
      const bloom = context.createOscillator();
      const bg = context.createGain();
      bloom.type = 'sine';
      bloom.frequency.setValueAtTime(out ? 196 : 131, t);
      bloom.frequency.exponentialRampToValueAtTime(out ? 131 : 196, t + 2);
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.12, t + 1.0);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      bloom.connect(bg); bg.connect(sfx);
      bloom.start(t); bloom.stop(t + 2.5);
    },
    // the sound of the place she is in: 'wind' (the ridge), 'fog' (a hush and drips), 'birds' (a breeze and song),
    // 'city' (a far hum and a car going by now and then), or null for none. It fades from one to the next.
    ambience(kind) {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      if (ambient) {
        const old = ambient;
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(old.gain.gain.value, t);
        old.gain.gain.linearRampToValueAtTime(0.0001, t + 1.2);
        window.clearTimeout(old.timer);
        old.stopped = true;
        window.setTimeout(() => old.nodes.forEach((n) => { try { n.stop(); } catch { /* already */ } }), 1400);
        ambient = null;
      }
      if (!kind) return;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(1, t + 2.5);
      gain.connect(sfx);
      const nodes = [];
      const bed = (type, freq, q, volume, wobble = 0) => {
        const src = context.createBufferSource();
        src.buffer = noiseBuffer();
        src.loop = true;
        const f = context.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        f.Q.value = q;
        const g = context.createGain();
        g.gain.value = volume;
        src.connect(f); f.connect(g); g.connect(gain);
        src.start(t);
        nodes.push(src);
        if (wobble) {
          const lfo = context.createOscillator();
          const depth = context.createGain();
          lfo.frequency.value = 0.09 + Math.random() * 0.05;
          depth.gain.value = volume * wobble;
          lfo.connect(depth); depth.connect(g.gain);
          const lfo2 = context.createOscillator();
          const depth2 = context.createGain();
          lfo2.frequency.value = 0.05;
          depth2.gain.value = freq * 0.35;
          lfo2.connect(depth2); depth2.connect(f.frequency);
          lfo.start(t); lfo2.start(t);
          nodes.push(lfo, lfo2);
        }
      };
      const me = { gain, nodes, timer: 0, stopped: false };
      const every = (min, max, fn) => {
        const next = () => {
          if (me.stopped) return;
          fn(context.currentTime);
          me.timer = window.setTimeout(next, (min + Math.random() * (max - min)) * 1000);
        };
        me.timer = window.setTimeout(next, (min + Math.random() * (max - min)) * 500);
      };
      if (kind === 'wind') {
        bed('bandpass', 420, 0.6, 0.16, 0.7);
        bed('bandpass', 1500, 1.2, 0.035, 0.9);
      } else if (kind === 'fog') {
        bed('lowpass', 700, 0.4, 0.07, 0.5);
        every(1.6, 4.5, (w) => tone(1700 + Math.random() * 1100, w, 0.18, 0.018, gain));
      } else if (kind === 'rain') {
        // A close, soft rain bed: low roof-and-leaf wash, with a finer hiss above it.
        bed('lowpass', 1450, 0.45, 0.12, 0.28);
        bed('highpass', 3200, 0.35, 0.035, 0.22);
        every(0.16, 0.42, (w) => {
          const drop = context.createBufferSource();
          drop.buffer = noiseBuffer();
          const filter = context.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 1900 + Math.random() * 1700;
          filter.Q.value = 1.4;
          const g = context.createGain();
          g.gain.setValueAtTime(0.0001, w);
          g.gain.exponentialRampToValueAtTime(0.006 + Math.random() * 0.006, w + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, w + 0.055);
          drop.connect(filter); filter.connect(g); g.connect(gain);
          drop.start(w); drop.stop(w + 0.07);
        });
      } else if (kind === 'birds') {
        bed('lowpass', 900, 0.3, 0.035, 0.6);
        every(1.2, 3.8, (w) => {
          const base = 2600 + Math.random() * 1600;
          const n = 2 + Math.floor(Math.random() * 4);
          for (let k = 0; k < n; k += 1) {
            const osc = context.createOscillator();
            const g = context.createGain();
            const at = w + k * (0.09 + Math.random() * 0.05);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), at);
            osc.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), at + 0.06);
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.018, at + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
            osc.connect(g); g.connect(gain);
            osc.start(at); osc.stop(at + 0.1);
          }
        });
      } else if (kind === 'city') {
        bed('lowpass', 260, 0.5, 0.12, 0.3);
        every(5, 11, (w) => {
          const src = context.createBufferSource();
          src.buffer = noiseBuffer();
          src.loop = true;
          const f = context.createBiquadFilter();
          f.type = 'bandpass';
          f.Q.value = 1.4;
          f.frequency.setValueAtTime(300, w);
          f.frequency.linearRampToValueAtTime(700, w + 1.6);
          f.frequency.linearRampToValueAtTime(260, w + 3.4);
          const g = context.createGain();
          g.gain.setValueAtTime(0.0001, w);
          g.gain.exponentialRampToValueAtTime(0.05, w + 1.6);
          g.gain.exponentialRampToValueAtTime(0.0001, w + 3.4);
          src.connect(f); f.connect(g); g.connect(gain);
          src.start(w); src.stop(w + 3.5);
        });
      }
      ambient = me;
    },
    fanfare() {
      const context = ensureContext();
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const t = context.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.12, 1.6, 0.2, sfx));
    },
    dispose() {
      stopLoop();
      if (ctx && ctx.state !== 'closed') ctx.close();
      ctx = null;
    },
  };
}
