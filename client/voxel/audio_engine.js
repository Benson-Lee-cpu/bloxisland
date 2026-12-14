/**
 * Procedural Web Audio API Engine — Looped Island Adventure BGM + Dynamic Interactive SFX
 *
 * - 100% browser-native Web Audio API synthesis (zero external MP3 links, zero CORS errors).
 * - Automatically unlocks AudioContext cleanly on the first user gesture.
 * - Adaptive BGM sequencer: soft bass, plucked arpeggio, warm chords, gentle pulse,
 *   dynamically adapting filter tone, chord color, and tempo to Season & Time of Day.
 * - Synthesized SFX for car launch, NPC knockdown, stud crash, Bloxy Cola vend/drink boost,
 *   police siren/car horn, key/pet pickup, water splash, UI clicks, and season transitions.
 */

const SEASON_AUDIO_PROFILES = {
  spring: {
    bpm: 112,
    filterHz: 2600,
    arpWave: "triangle",
    // Bright Cmaj9 / Fmaj7 / Am9 / G6 progression (MIDI notes)
    chords: [
      [60, 64, 67, 71, 74],
      [65, 69, 72, 76, 79],
      [57, 60, 64, 67, 71],
      [55, 59, 62, 67, 71],
    ],
    bass: [48, 48, 53, 53, 45, 45, 43, 43],
  },
  summer: {
    bpm: 118,
    filterHz: 3200,
    arpWave: "sine",
    // Sunny uplifting Dmaj7 / Gmaj7 / Bm7 / A6
    chords: [
      [62, 66, 69, 73, 76],
      [67, 71, 74, 78, 81],
      [59, 62, 66, 69, 73],
      [57, 61, 64, 69, 73],
    ],
    bass: [50, 50, 55, 55, 47, 47, 45, 45],
  },
  autumn: {
    bpm: 102,
    filterHz: 1750,
    arpWave: "triangle",
    // Warm cozy Fmaj7 / Em7 / Dm9 / Cmaj7
    chords: [
      [65, 69, 72, 76, 79],
      [64, 67, 71, 74, 79],
      [62, 65, 69, 72, 76],
      [60, 64, 67, 71, 74],
    ],
    bass: [53, 53, 52, 52, 50, 50, 48, 48],
  },
  winter: {
    bpm: 96,
    filterHz: 2250,
    arpWave: "sine",
    // Crystalline celesta EbMaj7 / Cm9 / AbMaj7 / Bb6
    chords: [
      [63, 67, 70, 74, 79],
      [60, 63, 67, 70, 74],
      [56, 60, 63, 67, 72],
      [58, 62, 65, 67, 74],
    ],
    bass: [51, 51, 48, 48, 44, 44, 46, 46],
  },
};

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createTownAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let bgmFilter = null;
  let sfxGain = null;
  let noiseBuffer = null;

  let muted = false;
  let volume = 0.65;
  let bgmStarted = false;
  let schedulerId = null;
  let nextStepTime = 0;
  let stepIndex = 0;

  let currentSeason = "spring";
  let currentTimeOfDay = "huss";

  const BGM_STORAGE_KEY = "bloxisland_bgm_track";
  const BGM_TRACKS = [
    { id: "island", label: "Island Chill", bpm: 112, filterHz: 2600 },
    { id: "lofi", label: "Lo-Fi Sunset", bpm: 78, filterHz: 1480 },
    { id: "bossa", label: "Bossa Breeze", bpm: 112, filterHz: 2350 },
    { id: "midnight", label: "Midnight Synth", bpm: 92, filterHz: 1850 },
    { id: "in_this_town", label: "In This Town", bpm: 94, filterHz: 1750 },
  ];
  let currentBgmTrack = "island";
  let customAudioEl = null;
  let customTrackLabel = "Custom Audio";
  let customObjectUrl = null;
  try {
    const saved = typeof window !== "undefined" ? window.localStorage?.getItem(BGM_STORAGE_KEY) : null;
    if (saved && BGM_TRACKS.some((t) => t.id === saved)) {
      currentBgmTrack = saved;
    }
  } catch {
    // ignore storage errors
  }

  function ensureCustomAudio() {
    if (typeof window === "undefined") return null;
    if (!customAudioEl) {
      customAudioEl = new Audio();
      customAudioEl.loop = true;
      customAudioEl.preload = "auto";
      customAudioEl.volume = Math.min(1, volume * 0.6);
      customAudioEl.muted = muted;
    }
    return customAudioEl;
  }

  function loadCustomAudioFile(file) {
    if (!file) return null;
    const el = ensureCustomAudio();
    if (!el) return null;
    if (customObjectUrl) {
      try {
        URL.revokeObjectURL(customObjectUrl);
      } catch {
        // ignore
      }
    }
    customObjectUrl = URL.createObjectURL(file);
    customTrackLabel = String(file.name || "Custom Audio")
      .replace(/\.[^/.]+$/, "")
      .slice(0, 22);
    currentBgmTrack = "custom";
    el.src = customObjectUrl;
    el.muted = muted;
    el.volume = Math.min(1, volume * 0.6);
    el.play().catch(() => {});
    return getBgmTrack();
  }

  function ensureContext() {
    if (typeof window === "undefined") return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(ctx.destination);

      bgmFilter = ctx.createBiquadFilter();
      bgmFilter.type = "lowpass";
      bgmFilter.frequency.value = 2400;
      bgmFilter.Q.value = 0.8;

      bgmGain = ctx.createGain();
      bgmGain.gain.value = 0.34;
      bgmFilter.connect(bgmGain);
      bgmGain.connect(masterGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.78;
      sfxGain.connect(masterGain);

      // Shared white-noise buffer for gentle percussion, soda fizz, and pool splashes
      const len = Math.floor(ctx.sampleRate * 0.6);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      applyAtmosphereFilter();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function applyAtmosphereFilter() {
    if (!ctx || !bgmFilter) return;
    const prof = SEASON_AUDIO_PROFILES[currentSeason] || SEASON_AUDIO_PROFILES.spring;
    const trackMeta = BGM_TRACKS.find((t) => t.id === currentBgmTrack) || BGM_TRACKS[0];
    const baseHz = currentBgmTrack === "island" ? prof.filterHz : trackMeta.filterHz;
    const nightMul = currentTimeOfDay === "night" ? 0.58 : currentTimeOfDay === "sunset" || currentTimeOfDay === "huss" ? 0.82 : 1.0;
    const targetHz = Math.max(680, baseHz * nightMul);
    bgmFilter.frequency.setTargetAtTime(targetHz, ctx.currentTime, 0.35);
  }

  // ---------------- BGM Procedural Sequencer ----------------
  function playNote(freq, time, dur, type = "sine", peak = 0.05, attack = 0.02, detune = 0) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (detune) osc.detune.setValueAtTime(detune, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peak, time + attack);
    g.gain.exponentialRampToValueAtTime(0.0006, time + dur);
    osc.connect(g);
    g.connect(bgmFilter);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  function playSoftKick(time, peak = 0.1, startHz = 110, endHz = 42, dur = 0.14) {
    const kick = ctx.createOscillator();
    const kg = ctx.createGain();
    kick.type = "sine";
    kick.frequency.setValueAtTime(startHz, time);
    kick.frequency.exponentialRampToValueAtTime(endHz, time + dur * 0.75);
    kg.gain.setValueAtTime(0.0001, time);
    kg.gain.linearRampToValueAtTime(peak, time + 0.006);
    kg.gain.exponentialRampToValueAtTime(0.0006, time + dur);
    kick.connect(kg);
    kg.connect(bgmFilter);
    kick.start(time);
    kick.stop(time + dur + 0.02);
  }

  function playNoisePerc(time, hpHz, peak = 0.025, dur = 0.055, bpQ = 0) {
    if (!noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = bpQ > 0 ? "bandpass" : "highpass";
    filt.frequency.value = hpHz;
    if (bpQ > 0) filt.Q.value = bpQ;
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.0001, time);
    hg.gain.linearRampToValueAtTime(peak, time + 0.004);
    hg.gain.exponentialRampToValueAtTime(0.0005, time + dur);
    src.connect(filt);
    filt.connect(hg);
    hg.connect(bgmFilter);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  function scheduleLofiStep(time, step) {
    // Classic 78 BPM Chill Lo-Fi Hip-Hop: Fmaj9 -> Em7 -> Dm9 -> Cmaj9
    const chords = [
      [65, 69, 72, 76, 79],
      [64, 67, 71, 74, 79],
      [62, 65, 69, 72, 76],
      [60, 64, 67, 71, 74],
    ];
    const bass = [41, 40, 38, 36];
    const barIdx = Math.floor(step / 16) % chords.length;
    const beatInBar = step % 16;
    const chord = chords[barIdx];
    const swing = beatInBar % 2 === 1 ? 0.028 : 0;
    const t = time + swing;

    // Warm detuned Rhodes electric piano chords on beat 1 & 3 (syncopated)
    if (beatInBar === 0 || beatInBar === 10) {
      const dur = beatInBar === 0 ? 1.85 : 1.05;
      for (let i = 0; i < 4; i++) {
        const hz = midiToHz(chord[i]);
        playNote(hz, t, dur, "sine", 0.042, 0.025, -4);
        playNote(hz, t, dur, "triangle", 0.018, 0.03, 5);
      }
    }

    // Mellow sub-bass
    if (beatInBar === 0 || beatInBar === 7 || beatInBar === 10) {
      const bMidi = bass[barIdx] + (beatInBar === 7 ? 7 : 0);
      playNote(midiToHz(bMidi), t, 0.48, "sine", 0.13, 0.015);
    }

    // Gentle Rhodes top melody sparkles
    const melody = [-1, -1, 4, -1, 3, -1, -1, 2, -1, 4, -1, -1, 3, 2, 1, -1];
    const mDeg = melody[beatInBar];
    if (mDeg >= 0) {
      playNote(midiToHz(chord[mDeg] + 12), t, 0.36, "sine", 0.028, 0.015);
    }

    // Dusty Boom-Bap drums + vinyl crackle
    if (beatInBar === 0 || beatInBar === 7 || beatInBar === 10) {
      playSoftKick(t, 0.115, 98, 38, 0.16);
    }
    if (beatInBar === 4 || beatInBar === 12) {
      playNoisePerc(t, 1650, 0.042, 0.11, 1.1);
      playNote(185, t, 0.07, "triangle", 0.035, 0.004);
    }
    if (beatInBar % 2 === 0) {
      playNoisePerc(t, 5400, beatInBar % 4 === 0 ? 0.018 : 0.01, 0.04);
    }
    if (Math.random() < 0.25) {
      playNoisePerc(t + 0.03, 3200, 0.005, 0.018, 2.2);
    }
  }

  function scheduleBossaStep(time, step) {
    // 112 BPM Sunny Bossa Nova: Dm9 -> G13 -> Cmaj9 -> A7alt
    const chords = [
      [62, 65, 69, 72, 76],
      [67, 71, 74, 77, 81],
      [60, 64, 67, 71, 74],
      [57, 61, 64, 67, 73],
    ];
    const bass = [50, 43, 48, 45];
    const barIdx = Math.floor(step / 16) % chords.length;
    const beatInBar = step % 16;
    const chord = chords[barIdx];

    // Syncopated Bossa Nova nylon guitar comping pattern
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6 || beatInBar === 10 || beatInBar === 12) {
      const dur = beatInBar === 6 || beatInBar === 12 ? 0.38 : 0.22;
      for (let i = 0; i < 4; i++) {
        playNote(midiToHz(chord[i]), time + i * 0.01, dur, "triangle", 0.026, 0.008);
      }
    }

    // Classic Bossa root-fifth bass
    if (beatInBar === 0 || beatInBar === 6 || beatInBar === 8 || beatInBar === 14) {
      const bMidi = bass[barIdx] + (beatInBar === 6 || beatInBar === 14 ? 7 : 0);
      playNote(midiToHz(bMidi), time, 0.36, "triangle", 0.11, 0.012);
    }

    // Breezy flute/bell counter-melody
    const lead = [4, -1, -1, 3, -1, 2, -1, -1, 3, -1, 4, -1, 2, -1, 1, -1];
    const lDeg = lead[beatInBar];
    if (lDeg >= 0) {
      playNote(midiToHz(chord[lDeg] + 12), time, 0.32, "sine", 0.032, 0.02);
    }

    // Light Bossa rimshot & shaker
    if (beatInBar === 0 || beatInBar === 8) {
      playSoftKick(time, 0.075, 92, 42, 0.12);
    }
    if (beatInBar === 3 || beatInBar === 6 || beatInBar === 10 || beatInBar === 14) {
      playNote(820, time, 0.035, "triangle", 0.022, 0.002);
    }
    playNoisePerc(time, 7200, beatInBar % 2 === 0 ? 0.016 : 0.009, 0.035);
  }

  function scheduleMidnightStep(time, step) {
    // 92 BPM Dreamy Chillwave / Midnight Synth: Am9 -> Fmaj7 -> Cmaj7 -> G6
    const chords = [
      [57, 60, 64, 67, 71],
      [53, 57, 60, 64, 69],
      [60, 64, 67, 71, 74],
      [55, 59, 62, 64, 69],
    ];
    const bass = [45, 41, 48, 43];
    const barIdx = Math.floor(step / 16) % chords.length;
    const beatInBar = step % 16;
    const chord = chords[barIdx];

    // Lush analog detuned pad
    if (beatInBar === 0) {
      for (let i = 0; i < 4; i++) {
        const hz = midiToHz(chord[i]);
        playNote(hz, time, 2.45, "sawtooth", 0.014, 0.35, -7);
        playNote(hz, time, 2.45, "sine", 0.032, 0.35, 7);
      }
    }

    // Warm 8th-note synthwave sub-pulse
    if (beatInBar % 2 === 0) {
      playNote(midiToHz(bass[barIdx]), time, 0.24, "triangle", beatInBar % 4 === 0 ? 0.095 : 0.06, 0.01);
    }

    // Shimmering midnight arpeggio
    const arp = [0, 2, 4, 3, 2, 4, 1, 3, 0, 2, 4, 3, 4, 2, 1, 0];
    const deg = arp[beatInBar];
    playNote(midiToHz(chord[deg] + 12), time, 0.28, "sine", beatInBar % 4 === 0 ? 0.042 : 0.025, 0.012);

    // Soft four-on-the-floor pulse
    if (beatInBar % 4 === 0) {
      playSoftKick(time, 0.085, 105, 40, 0.13);
    }
    if (beatInBar === 4 || beatInBar === 12) {
      playNoisePerc(time, 2200, 0.024, 0.09, 0.9);
    }
  }

  function scheduleInThisTownStep(time, step) {
    // 94 BPM Dreamy Nostalgic Indie-Synth / Bedroom-Pop ("In This Town" storytelling vibe): Dmaj7 -> Bm7 -> Bbmaj7 -> Em7
    const chords = [
      [62, 66, 69, 73],
      [59, 62, 66, 69],
      [58, 62, 65, 69],
      [64, 67, 71, 74],
    ];
    const bass = [38, 35, 34, 40];
    const barIdx = Math.floor(step / 16) % chords.length;
    const beatInBar = step % 16;
    const chord = chords[barIdx];

    // Warm slightly-detuned tape/bedroom-pop synth keys
    if (beatInBar === 0 || beatInBar === 6 || beatInBar === 12) {
      const dur = beatInBar === 0 ? 1.45 : 0.72;
      for (let i = 0; i < chord.length; i++) {
        const hz = midiToHz(chord[i]);
        playNote(hz, time, dur, "sine", 0.036, 0.025, -5);
        playNote(hz, time, dur, "triangle", 0.016, 0.03, 6);
      }
    }

    // Soft round indie bassline
    if (beatInBar === 0 || beatInBar === 6 || beatInBar === 8 || beatInBar === 14) {
      playNote(midiToHz(bass[barIdx]), time, 0.44, "sine", 0.115, 0.018);
    }

    // Nostalgic bell-like keyboard melody motif
    const melody = [3, -1, 2, -1, 1, -1, 2, -1, 3, -1, 2, 1, 0, -1, 1, -1];
    const deg = melody[beatInBar];
    if (deg >= 0) {
      const mHz = midiToHz(chord[deg] + 12);
      playNote(mHz, time, 0.42, "sine", 0.034, 0.014, -3);
      playNote(mHz, time, 0.38, "triangle", 0.012, 0.014, 4);
    }

    // Gentle muted bedroom-pop kick & brushed snare/hat
    if (beatInBar === 0 || beatInBar === 10) {
      playSoftKick(time, 0.075, 92, 42, 0.14);
    }
    if (beatInBar === 4 || beatInBar === 12) {
      playNoisePerc(time, 2100, 0.018, 0.08, 1.2);
    }
    if (beatInBar % 4 === 2) {
      playNoisePerc(time, 5800, 0.01, 0.04);
    }
  }

  function scheduleBgmStep(time, step) {
    if (!ctx || !bgmFilter || muted || currentBgmTrack === "custom") return;
    if (currentBgmTrack === "lofi") {
      scheduleLofiStep(time, step);
      return;
    }
    if (currentBgmTrack === "bossa") {
      scheduleBossaStep(time, step);
      return;
    }
    if (currentBgmTrack === "midnight") {
      scheduleMidnightStep(time, step);
      return;
    }
    if (currentBgmTrack === "in_this_town") {
      scheduleInThisTownStep(time, step);
      return;
    }
    const prof = SEASON_AUDIO_PROFILES[currentSeason] || SEASON_AUDIO_PROFILES.spring;
    const barIdx = Math.floor(step / 16) % prof.chords.length;
    const beatInBar = step % 16;
    const chord = prof.chords[barIdx];
    const isNight = currentTimeOfDay === "night";

    // 1. Warm Soft Chord Pad on bar downbeat
    if (beatInBar === 0) {
      for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(midiToHz(chord[i]), time);
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(0.045, time + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0008, time + 2.2);
        osc.connect(g);
        g.connect(bgmFilter);
        osc.start(time);
        osc.stop(time + 2.25);
      }
    }

    // 2. Bouncy Soft Triangle Bassline on steps 0, 6, 8, 14
    if (beatInBar === 0 || beatInBar === 6 || beatInBar === 8 || beatInBar === 14) {
      const bassMidi = prof.bass[(barIdx * 2 + (beatInBar >= 8 ? 1 : 0)) % prof.bass.length] + (beatInBar === 6 || beatInBar === 14 ? 7 : 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(midiToHz(bassMidi), time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.11, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.34);
      osc.connect(g);
      g.connect(bgmFilter);
      osc.start(time);
      osc.stop(time + 0.36);
    }

    // 3. Sparkly Island Adventure Arpeggio Plucks
    const arpPattern = [0, -1, 2, 1, 3, -1, 4, 2, 1, -1, 3, 2, 4, -1, 2, 0];
    const arpDegree = arpPattern[beatInBar];
    if (arpDegree >= 0) {
      const midi = chord[arpDegree % chord.length] + (currentSeason === "winter" ? 12 : 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = prof.arpWave;
      osc.frequency.setValueAtTime(midiToHz(midi), time);
      const vel = beatInBar % 4 === 0 ? 0.072 : 0.048;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vel, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, time + (currentSeason === "winter" ? 0.42 : 0.24));
      osc.connect(g);
      g.connect(bgmFilter);
      osc.start(time);
      osc.stop(time + 0.45);
    }

    // 4. Gentle Rhythmic Pulse (soft kick on 0/8, light brush hi-hat on offbeats — softer at night)
    if (!isNight && (beatInBar === 0 || beatInBar === 8)) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = "sine";
      kick.frequency.setValueAtTime(112, time);
      kick.frequency.exponentialRampToValueAtTime(42, time + 0.09);
      kg.gain.setValueAtTime(0.0001, time);
      kg.gain.linearRampToValueAtTime(0.09, time + 0.006);
      kg.gain.exponentialRampToValueAtTime(0.0008, time + 0.12);
      kick.connect(kg);
      kg.connect(bgmFilter);
      kick.start(time);
      kick.stop(time + 0.14);
    }
    if (!isNight && noiseBuffer && (beatInBar === 4 || beatInBar === 12 || beatInBar === 10)) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 6200;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.0001, time);
      hg.gain.linearRampToValueAtTime(beatInBar === 10 ? 0.014 : 0.026, time + 0.004);
      hg.gain.exponentialRampToValueAtTime(0.0005, time + 0.055);
      src.connect(hp);
      hp.connect(hg);
      hg.connect(bgmFilter);
      src.start(time);
      src.stop(time + 0.06);
    }
  }

  function startBgmScheduler() {
    if (bgmStarted) return;
    const c = ensureContext();
    if (!c) return;
    bgmStarted = true;
    nextStepTime = c.currentTime + 0.06;
    schedulerId = window.setInterval(() => {
      if (!ctx || ctx.state !== "running") return;
      const prof = SEASON_AUDIO_PROFILES[currentSeason] || SEASON_AUDIO_PROFILES.spring;
      const trackMeta = BGM_TRACKS.find((t) => t.id === currentBgmTrack) || BGM_TRACKS[0];
      const baseBpm = currentBgmTrack === "island" ? prof.bpm : trackMeta.bpm;
      const nightTempoMul = currentTimeOfDay === "night" && currentBgmTrack === "island" ? 0.9 : 1.0;
      const sixteenthSec = 60 / (baseBpm * nightTempoMul) / 4;
      while (nextStepTime < ctx.currentTime + 0.18) {
        scheduleBgmStep(nextStepTime, stepIndex);
        nextStepTime += sixteenthSec;
        stepIndex = (stepIndex + 1) % 64;
      }
    }, 80);
  }

  // Unlock AudioContext cleanly on the first user gesture
  function unlockFromGesture() {
    const c = ensureContext();
    if (c && !bgmStarted) {
      startBgmScheduler();
    }
  }

  if (typeof window !== "undefined") {
    const onFirstGesture = () => {
      unlockFromGesture();
      if (ctx && ctx.state === "running") {
        window.removeEventListener("pointerdown", onFirstGesture);
        window.removeEventListener("keydown", onFirstGesture);
      }
    };
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    window.addEventListener("keydown", onFirstGesture, { passive: true });
  }

  // ---------------- Interactive Synthesized SFX ----------------
  let lastClackMs = 0;

  function playBlockCrash(intensity = 0.65) {
    if (muted) return;
    const nowMs = performance.now();
    if (nowMs - lastClackMs < 46) return;
    lastClackMs = nowMs;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    const f = 250 + Math.random() * 230;
    osc.frequency.setValueAtTime(f, t0);
    osc.frequency.exponentialRampToValueAtTime(f * 0.4, t0 + 0.09);
    const vol = Math.min(0.22, 0.06 + intensity * 0.13);
    g.gain.setValueAtTime(0.0005, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.1);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(t0);
    osc.stop(t0 + 0.11);
  }

  function playCarLaunch() {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    // Heavy sub thud
    const sub = c.createOscillator();
    const sg = c.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(165, t0);
    sub.frequency.exponentialRampToValueAtTime(34, t0 + 0.24);
    sg.gain.setValueAtTime(0.001, t0);
    sg.gain.linearRampToValueAtTime(0.36, t0 + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.26);
    sub.connect(sg);
    sg.connect(sfxGain);
    sub.start(t0);
    sub.stop(t0 + 0.28);

    // Classic descending Roblox-style synth "OOF" formant
    const oof = c.createOscillator();
    const bp = c.createBiquadFilter();
    const og = c.createGain();
    oof.type = "sawtooth";
    oof.frequency.setValueAtTime(248, t0 + 0.02);
    oof.frequency.exponentialRampToValueAtTime(110, t0 + 0.26);
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(510, t0 + 0.02);
    bp.Q.value = 2.4;
    og.gain.setValueAtTime(0.001, t0 + 0.02);
    og.gain.linearRampToValueAtTime(0.22, t0 + 0.045);
    og.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.28);
    oof.connect(bp);
    bp.connect(og);
    og.connect(sfxGain);
    oof.start(t0 + 0.02);
    oof.stop(t0 + 0.3);
  }

  function playNpcKnock() {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(210, t0);
    osc.frequency.exponentialRampToValueAtTime(72, t0 + 0.16);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.24, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.18);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(t0);
    osc.stop(t0 + 0.2);

    // Comical spring pop
    const pop = c.createOscillator();
    const pg = c.createGain();
    pop.type = "sine";
    pop.frequency.setValueAtTime(290, t0 + 0.02);
    pop.frequency.exponentialRampToValueAtTime(490, t0 + 0.12);
    pg.gain.setValueAtTime(0.001, t0 + 0.02);
    pg.gain.linearRampToValueAtTime(0.11, t0 + 0.04);
    pg.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.14);
    pop.connect(pg);
    pg.connect(sfxGain);
    pop.start(t0 + 0.02);
    pop.stop(t0 + 0.15);
  }

  function playColaVend() {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    // Metallic drop clunk + can clink
    const clunk = c.createOscillator();
    const cg = c.createGain();
    clunk.type = "square";
    clunk.frequency.setValueAtTime(160, t0);
    clunk.frequency.exponentialRampToValueAtTime(68, t0 + 0.09);
    cg.gain.setValueAtTime(0.001, t0);
    cg.gain.linearRampToValueAtTime(0.14, t0 + 0.006);
    cg.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.1);
    clunk.connect(cg);
    cg.connect(sfxGain);
    clunk.start(t0);
    clunk.stop(t0 + 0.11);

    const clink = c.createOscillator();
    const lg = c.createGain();
    clink.type = "sine";
    clink.frequency.setValueAtTime(1620, t0 + 0.07);
    clink.frequency.exponentialRampToValueAtTime(1280, t0 + 0.22);
    lg.gain.setValueAtTime(0.001, t0 + 0.07);
    lg.gain.linearRampToValueAtTime(0.14, t0 + 0.08);
    lg.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.23);
    clink.connect(lg);
    lg.connect(sfxGain);
    clink.start(t0 + 0.07);
    clink.stop(t0 + 0.24);
  }

  function playColaDrink() {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    // Fizzy soda hiss
    if (noiseBuffer) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 4600;
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.001, t0);
      ng.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.22);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(sfxGain);
      src.start(t0);
      src.stop(t0 + 0.24);
    }
    // Speed-boost powerup triad
    [587.3, 740, 880, 1174.7].forEach((freq, idx) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "triangle";
      const s = t0 + 0.09 + idx * 0.06;
      osc.frequency.setValueAtTime(freq, s);
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.13, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, s + 0.22);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(s);
      osc.stop(s + 0.24);
    });
  }

  function playHornSiren(isPolice = false) {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    if (isPolice) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sawtooth";
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1800;
      osc.frequency.setValueAtTime(640, t0);
      osc.frequency.linearRampToValueAtTime(1180, t0 + 0.22);
      osc.frequency.linearRampToValueAtTime(620, t0 + 0.44);
      osc.frequency.linearRampToValueAtTime(1180, t0 + 0.66);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.13, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.72);
      osc.connect(lp);
      lp.connect(g);
      g.connect(sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.75);
    } else {
      // Classic dual-tone car horn beep-beep
      [0, 0.17].forEach((off) => {
        [392, 493.88].forEach((freq) => {
          const osc = c.createOscillator();
          const g = c.createGain();
          osc.type = "sawtooth";
          const lp = c.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = 1400;
          osc.frequency.setValueAtTime(freq, t0 + off);
          g.gain.setValueAtTime(0.001, t0 + off);
          g.gain.linearRampToValueAtTime(0.085, t0 + off + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0008, t0 + off + 0.13);
          osc.connect(lp);
          lp.connect(g);
          g.connect(sfxGain);
          osc.start(t0 + off);
          osc.stop(t0 + off + 0.15);
        });
      });
    }
  }

  function playPickup() {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    [659.25, 880, 1318.5].forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      const s = t0 + i * 0.055;
      osc.frequency.setValueAtTime(freq, s);
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.14, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, s + 0.2);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(s);
      osc.stop(s + 0.22);
    });
  }

  function playSplash() {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain || !noiseBuffer) return;
    const t0 = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(950, t0);
    bp.frequency.exponentialRampToValueAtTime(2400, t0 + 0.18);
    bp.Q.value = 1.1;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.34);
    src.connect(bp);
    bp.connect(g);
    g.connect(sfxGain);
    src.start(t0);
    src.stop(t0 + 0.36);
  }

  function playUiClick() {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(760, t0);
    osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.045);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.09, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.055);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(t0);
    osc.stop(t0 + 0.06);
  }

  function playSeasonChange(seasonId = "spring") {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    const notesBySeason = {
      spring: [523.25, 659.25, 783.99, 1046.5],
      summer: [587.33, 739.99, 880.0, 1174.66],
      autumn: [440.0, 523.25, 659.25, 783.99],
      winter: [932.33, 1244.51, 1567.98, 1864.66],
    };
    const notes = notesBySeason[seasonId] || notesBySeason.spring;
    notes.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = seasonId === "winter" ? "sine" : "triangle";
      const s = t0 + i * 0.07;
      osc.frequency.setValueAtTime(freq, s);
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.11, s + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, s + 0.42);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(s);
      osc.stop(s + 0.45);
    });
  }

  function setAtmosphere({ season, timeOfDay } = {}) {
    if (season && SEASON_AUDIO_PROFILES[season]) currentSeason = season;
    if (timeOfDay) currentTimeOfDay = timeOfDay;
    applyAtmosphereFilter();
  }

  function setBgmTrack(trackId) {
    if (trackId === "custom" && customAudioEl && customAudioEl.src) {
      currentBgmTrack = "custom";
      customAudioEl.muted = muted;
      customAudioEl.volume = Math.min(1, volume * 0.6);
      customAudioEl.play().catch(() => {});
      return getBgmTrack();
    }
    const found = BGM_TRACKS.find((t) => t.id === trackId);
    if (!found) return getBgmTrack();
    if (customAudioEl) {
      customAudioEl.pause();
    }
    currentBgmTrack = found.id;
    stepIndex = 0;
    try {
      window.localStorage?.setItem(BGM_STORAGE_KEY, currentBgmTrack);
    } catch {
      // ignore
    }
    unlockFromGesture();
    applyAtmosphereFilter();
    return found;
  }

  function cycleBgmTrack() {
    const list = customAudioEl && customAudioEl.src
      ? [...BGM_TRACKS, { id: "custom", label: customTrackLabel }]
      : BGM_TRACKS;
    const idx = list.findIndex((t) => t.id === currentBgmTrack);
    const next = list[(idx + 1) % list.length];
    return setBgmTrack(next.id);
  }

  function getBgmTrack() {
    if (currentBgmTrack === "custom") {
      return { id: "custom", label: customTrackLabel };
    }
    return BGM_TRACKS.find((t) => t.id === currentBgmTrack) || BGM_TRACKS[0];
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    unlockFromGesture();
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.04);
    }
    if (customAudioEl) {
      customAudioEl.muted = muted;
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function setVolume(nextVol) {
    volume = Math.max(0, Math.min(1, Number(nextVol) || 0));
    if (volume > 0 && muted) muted = false;
    unlockFromGesture();
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.04);
    }
    if (customAudioEl) {
      customAudioEl.muted = muted;
      customAudioEl.volume = Math.min(1, volume * 0.6);
    }
    return volume;
  }

  let engineOsc = null;
  let engineSubOsc = null;
  let engineGain = null;
  let engineFilter = null;

  function setVehicleEngineSound(active, kind = "car", speedRatio = 0, throttle = 0) {
    if (!active || muted) {
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
      }
      return;
    }
    const c = ensureContext();
    if (!c || !sfxGain) return;
    if (!engineOsc) {
      engineOsc = c.createOscillator();
      engineSubOsc = c.createOscillator();
      engineFilter = c.createBiquadFilter();
      engineGain = c.createGain();
      engineOsc.type = "sawtooth";
      engineSubOsc.type = "triangle";
      engineFilter.type = "lowpass";
      engineGain.gain.value = 0.0001;
      engineOsc.connect(engineFilter);
      engineSubOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(sfxGain);
      engineOsc.start();
      engineSubOsc.start();
    }
    const now = c.currentTime;
    const spd = Math.max(0, Math.min(1.4, Number(speedRatio) || 0));
    const thr = Math.max(0, Math.min(1, Number(throttle) || 0));
    if (kind === "aircraft") {
      const baseHz = 62 + thr * 68 + spd * 44;
      engineOsc.frequency.setTargetAtTime(baseHz, now, 0.05);
      engineSubOsc.frequency.setTargetAtTime(baseHz * 0.5, now, 0.05);
      engineFilter.frequency.setTargetAtTime(360 + thr * 950, now, 0.06);
      engineGain.gain.setTargetAtTime(0.025 + thr * 0.045, now, 0.06);
    } else {
      const baseHz = 46 + spd * 92 + thr * 28;
      engineOsc.frequency.setTargetAtTime(baseHz, now, 0.04);
      engineSubOsc.frequency.setTargetAtTime(baseHz * 0.5, now, 0.04);
      engineFilter.frequency.setTargetAtTime(240 + spd * 780, now, 0.05);
      engineGain.gain.setTargetAtTime(0.02 + Math.min(0.055, spd * 0.045 + thr * 0.015), now, 0.05);
    }
  }

  function playSkid() {
    const c = ensureContext();
    if (!c || muted || !noiseBuffer || !sfxGain) return;
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1450, now);
    bp.Q.value = 3.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
    src.connect(bp);
    bp.connect(g);
    g.connect(sfxGain);
    src.start(now);
    src.stop(now + 0.24);
  }

  function playPlasticClack(intensity = 0.6) {
    if (muted) return;
    const nowMs = performance.now();
    if (nowMs - lastClackMs < 46) return;
    lastClackMs = nowMs;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    const f = 260 + Math.random() * 210;
    osc.frequency.setValueAtTime(f, t0);
    osc.frequency.exponentialRampToValueAtTime(f * 0.42, t0 + 0.085);
    const vol = Math.min(0.18, 0.05 + intensity * 0.11);
    g.gain.setValueAtTime(0.0005, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.095);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(t0);
    osc.stop(t0 + 0.1);
  }

  function playOofImpact(heavy = false) {
    if (muted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const t0 = c.currentTime;
    const thud = c.createOscillator();
    const tg = c.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(heavy ? 140 : 120, t0);
    thud.frequency.exponentialRampToValueAtTime(36, t0 + 0.18);
    tg.gain.setValueAtTime(0.0008, t0);
    tg.gain.linearRampToValueAtTime(heavy ? 0.28 : 0.18, t0 + 0.01);
    tg.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.2);
    thud.connect(tg);
    tg.connect(sfxGain);
    thud.start(t0);
    thud.stop(t0 + 0.21);

    const oof = c.createOscillator();
    const bp = c.createBiquadFilter();
    const og = c.createGain();
    oof.type = "sawtooth";
    oof.frequency.setValueAtTime(heavy ? 240 : 280, t0 + 0.02);
    oof.frequency.exponentialRampToValueAtTime(118, t0 + 0.22);
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(520, t0 + 0.02);
    bp.Q.value = 2.6;
    og.gain.setValueAtTime(0.0008, t0 + 0.02);
    og.gain.linearRampToValueAtTime(heavy ? 0.16 : 0.11, t0 + 0.045);
    og.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.24);
    oof.connect(bp);
    bp.connect(og);
    og.connect(sfxGain);
    oof.start(t0 + 0.02);
    oof.stop(t0 + 0.25);
  }

  function dispose() {
    if (schedulerId) {
      window.clearInterval(schedulerId);
      schedulerId = null;
    }
    if (engineOsc) {
      try {
        engineOsc.stop();
        engineSubOsc?.stop();
      } catch {
        // ignore
      }
      engineOsc = null;
      engineSubOsc = null;
      engineGain = null;
      engineFilter = null;
    }
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    unlockFromGesture,
    setAtmosphere,
    setBgmTrack,
    cycleBgmTrack,
    getBgmTrack,
    getBgmTracks: () => {
      const list = BGM_TRACKS.map((t) => ({ ...t }));
      if (customAudioEl && customAudioEl.src) {
        list.push({ id: "custom", label: customTrackLabel });
      }
      return list;
    },
    loadCustomAudioFile,
    setMuted,
    toggleMute,
    isMuted: () => muted,
    setVolume,
    getVolume: () => volume,
    playBlockCrash,
    playCarLaunch,
    playNpcKnock,
    playOofImpact,
    playPlasticClack,
    playColaVend,
    playColaDrink,
    playHornSiren,
    playPickup,
    playSplash,
    playSkid,
    setVehicleEngineSound,
    playUiClick,
    playSeasonChange,
    dispose,
  };
}
