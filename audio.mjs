// Each voice describes its offset, duration, frequency sweep, waveform, and level.
const cues = {
  start: [
    [0, 0.13, 392, 392, 'triangle', 0.21],
    [0.065, 0.14, 523, 523, 'triangle', 0.19],
    [0.125, 0.15, 587, 587, 'sine', 0.21],
    [0.195, 0.24, 784, 784, 'triangle', 0.18],
  ],
  jump: [[0, 0.10, 245, 523, 'triangle', 0.20]],
  shot: [
    [0, 0.07, 740, 299, 'triangle', 0.16],
    [0, 0.05, 2800, 1150, 'noise', 0.13],
  ],
  block: [
    [0, 0.065, 342, 166, 'triangle', 0.10],
    [0, 0.038, 1480, 820, 'noise', 0.06],
  ],
  freeze: [
    [0, 0.12, 3900, 1750, 'noise', 0.25],
    [0.025, 0.14, 988, 988, 'sine', 0.19],
    [0.070, 0.19, 1480, 1480, 'sine', 0.13],
  ],
  roll: [
    [0, 0.24, 125, 64, 'triangle', 0.28],
    [0.02, 0.22, 1100, 320, 'noise', 0.27],
    [0.11, 0.10, 240, 300, 'sine', 0.16],
  ],
  hit: [
    [0, 0.10, 172, 79, 'triangle', 0.26],
    [0, 0.08, 1200, 610, 'noise', 0.21],
    [0.035, 0.15, 690, 690, 'sine', 0.15],
  ],
  hurt: [
    [0, 0.20, 320, 120, 'triangle', 0.29],
    [0.025, 0.14, 226, 88, 'square', 0.10],
  ],
  pickup: [
    [0, 0.105, 659, 659, 'sine', 0.24],
    [0.055, 0.16, 1047, 1047, 'triangle', 0.17],
  ],
  potion: [
    [0, 0.115, 496, 640, 'sine', 0.20],
    [0.060, 0.13, 675, 950, 'triangle', 0.19],
    [0.124, 0.18, 1320, 1320, 'sine', 0.16],
  ],
  clear: [
    [0, 0.14, 440, 440, 'triangle', 0.20],
    [0.08, 0.15, 587, 587, 'triangle', 0.21],
    [0.16, 0.15, 698, 698, 'triangle', 0.21],
    [0.24, 0.25, 880, 880, 'triangle', 0.19],
    [0.24, 0.23, 294, 294, 'sine', 0.15],
  ],
  boss: [
    [0, 0.23, 110, 93, 'square', 0.14],
    [0.09, 0.20, 880, 230, 'noise', 0.21],
    [0.22, 0.31, 117, 55, 'triangle', 0.33],
  ],
  'hazard-warn': [
    [0, 0.11, 440, 540, 'sine', 0.18],
    [0.12, 0.13, 560, 690, 'triangle', 0.13],
  ],
  'hazard-fire': [
    [0, 0.15, 740, 260, 'triangle', 0.16],
    [0.02, 0.11, 2100, 680, 'noise', 0.11],
  ],
  win: [
    [0, 0.16, 587, 587, 'triangle', 0.20],
    [0.09, 0.16, 784, 784, 'triangle', 0.20],
    [0.18, 0.17, 988, 988, 'triangle', 0.19],
    [0.29, 0.21, 880, 880, 'triangle', 0.19],
    [0.45, 0.34, 1175, 1175, 'triangle', 0.20],
    [0.45, 0.32, 392, 392, 'sine', 0.21],
    [0.45, 0.29, 587, 587, 'sine', 0.15],
  ],
  lose: [
    [0, 0.19, 392, 392, 'triangle', 0.21],
    [0.125, 0.19, 311, 311, 'triangle', 0.21],
    [0.25, 0.32, 220, 196, 'triangle', 0.26],
    [0.25, 0.29, 110, 98, 'sine', 0.20],
  ],
};

const melody = [
  74, 0, 69, 72, 77, 76, 0, 69,
  72, 0, 67, 69, 74, 72, 0, 67,
  70, 0, 65, 69, 74, 72, 0, 65,
  69, 0, 64, 67, 74, 73, 0, 69,
];
const bass = [50, 48, 46, 45];
const harmony = [65, 64, 62, 64];
const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function createAudio() {
  let context;
  let master;
  let music;
  let noise;
  let muted = false;
  let musicActive = false;
  let musicTimer = null;
  let musicStep = 0;
  let nextMusicAt = 0;
  let pendingCue;
  let queueUntil = 0;
  let unlockAttempt = 0;
  const musicVoices = new Set();
  const lastPlayed = new Map();

  function voice(time, duration, from, to, wave, volume, output = master) {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.linearRampToValueAtTime(volume, time + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    envelope.connect(output);

    let source;
    let filter;
    let pitch;
    if (wave === 'noise') {
      if (!noise) {
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.25), context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      source = context.createBufferSource();
      source.buffer = noise;
      filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.85;
      source.connect(filter);
      filter.connect(envelope);
      pitch = filter.frequency;
    } else {
      source = context.createOscillator();
      source.type = wave;
      source.connect(envelope);
      pitch = source.frequency;
    }

    pitch.setValueAtTime(from, time);
    if (from !== to) pitch.exponentialRampToValueAtTime(to, time + duration);
    if (output === music) musicVoices.add(source);
    source.onended = () => {
      musicVoices.delete(source);
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
    };
    source.start(time);
    source.stop(time + duration + 0.005);
  }

  function scheduleMusic() {
    const now = context.currentTime;
    if (nextMusicAt < now + 0.012) nextMusicAt = now + 0.022;
    while (nextMusicAt < now + 0.13) {
      const step = musicStep % 8;
      const measure = Math.floor(musicStep / 8);
      const note = melody[musicStep];
      if (note) {
        const pitch = frequency(note);
        voice(nextMusicAt, step === 4 ? 0.24 : 0.16, pitch, pitch, 'triangle', 0.13, music);
      }
      if (step === 0 || step === 4) {
        const root = frequency(bass[measure] + (step === 4 ? 7 : 0));
        voice(nextMusicAt, 0.34, root, root, 'sine', 0.20, music);
      }
      if (step === 2 || step === 6) {
        const pitch = frequency(harmony[measure]);
        voice(nextMusicAt, 0.18, pitch, pitch, 'sine', 0.10, music);
      }
      nextMusicAt += 0.178;
      musicStep = (musicStep + 1) % melody.length;
    }
  }

  function syncMusic() {
    if (!context) return;
    if (musicActive && !muted && context.state === 'running') {
      if (musicTimer !== null) return;
      const now = context.currentTime;
      music.gain.setTargetAtTime(0.27, now, 0.015);
      nextMusicAt = now + 0.045;
      scheduleMusic();
      musicTimer = setInterval(scheduleMusic, 45);
    } else if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
      const now = context.currentTime;
      music.gain.setTargetAtTime(0, now, 0.007);
      for (const source of musicVoices) source.stop(now + 0.027);
      musicVoices.clear();
    }
  }

  function play(cue, value) {
    if (muted || !context || !Object.hasOwn(cues, cue)) return;
    if (context.state !== 'running') {
      if (performance.now() < queueUntil) pendingCue = [cue, value];
      return;
    }
    const now = context.currentTime;
    if (now - (lastPlayed.get(cue) ?? -1) < 0.035) return;
    lastPlayed.set(cue, now);

    const combo = Number.isFinite(value) ? Math.max(1, Math.min(7, value)) : 1;
    const transpose = cue === 'hit' || cue === 'roll' || cue === 'freeze'
      ? 2 ** ((combo - 1) / 12)
      : 1;
    for (const [offset, duration, from, to, wave, volume] of cues[cue]) {
      const ratio = wave === 'noise' ? 1 : transpose;
      voice(now + 0.004 + offset, duration, from * ratio, to * ratio, wave, volume);
    }
  }

  function syncState() {
    if (context.state === 'running') {
      const queued = pendingCue;
      pendingCue = undefined;
      if (queued && performance.now() < queueUntil) play(...queued);
      queueUntil = 0;
    }
    syncMusic();
  }

  async function unlock() {
    const attempt = ++unlockAttempt;
    try {
      if (!context || context.state === 'closed') {
        const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioContextClass) return false;
        const opened = new AudioContextClass();
        master = opened.createGain();
        master.gain.value = muted ? 0 : 0.37;
        music = opened.createGain();
        music.gain.value = 0;
        music.connect(master);
        const limiter = opened.createDynamicsCompressor();
        limiter.threshold.value = -15;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.006;
        master.connect(limiter);
        limiter.connect(opened.destination);
        context = opened;
        noise = undefined;
        lastPlayed.clear();
        opened.addEventListener('statechange', () => {
          if (context === opened) syncState();
        });
      }
      if (context.state !== 'running') {
        queueUntil = performance.now() + 350;
        await context.resume();
      }
      syncState();
      return context.state === 'running';
    } catch {
      if (attempt === unlockAttempt) {
        pendingCue = undefined;
        queueUntil = 0;
      }
      return false;
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (muted) pendingCue = undefined;
    if (!context) return;
    if (context.state !== 'closed') master.gain.setTargetAtTime(muted ? 0 : 0.37, context.currentTime, 0.01);
    syncMusic();
  }

  function setMusic(active) {
    musicActive = Boolean(active);
    syncMusic();
  }

  return { unlock, setMuted, setMusic, play };
}
