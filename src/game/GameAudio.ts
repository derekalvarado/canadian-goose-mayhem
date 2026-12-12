const HONK_URL = `${import.meta.env.BASE_URL}audio/canada-goose-honk.mp3`;

// 3 more recorded variants (pat2-4) sit alongside this one in
// public/audio/footsteps/ but are unused for now — pinned to a single
// variant while its timing/tone is still being evaluated. See
// assets/audio/README.md for source/license.
const FOOTSTEP_URL = `${import.meta.env.BASE_URL}audio/footsteps/goose-footstep-pat1.mp3`;

// A seamless loop of wood dragged on concrete (WAV so it loops without a gap).
// See assets/audio/README.md for source/license.
const GUITAR_DRAG_URL = `${import.meta.env.BASE_URL}audio/guitar/guitar-drag-loop.wav`;
/** How loud the guitar scrape plays at full drag speed, right beside the listening goose. */
const SCRAPE_LEVEL = 0.085;

// The street musician's tune: a fingerpicked acoustic melody, looped so its last
// chord rings into the next play-through (WAV so it loops without a gap).
// See assets/audio/README.md for source/license.
const STREET_MUSIC_URL = `${import.meta.env.BASE_URL}audio/guitar/street-guitar-loop.wav`;
/** How loud the street musician's tune plays right beside the listening goose. */
const STREET_MUSIC_LEVEL = 0.15;

/** Browser audio output consumes gameplay events; it never decides gameplay. */
export class GameAudio {
  private context: AudioContext | undefined;
  private readonly buffers = new Map<string, Promise<AudioBuffer>>();
  private paused = false;
  private generation = 0;

  constructor() {
    window.addEventListener("keydown", this.unlock);
    window.addEventListener("pointerdown", this.unlock);
  }

  private readonly unlock = (): void => {
    if (this.paused || !window.AudioContext) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state === "suspended") void this.context.resume().catch(() => {});
      void this.loadBuffer(this.context, HONK_URL).catch(() => {});
      void this.loadBuffer(this.context, FOOTSTEP_URL).catch(() => {});
      void this.loadBuffer(this.context, GUITAR_DRAG_URL).then((buffer) => { this.dragBuffer = buffer; }).catch(() => {});
      void this.loadBuffer(this.context, STREET_MUSIC_URL).then((buffer) => { this.streetBuffer = buffer; }).catch(() => {});
    } catch {
      // Unavailable audio must not prevent gameplay.
    }
  };

  private loadBuffer(context: AudioContext, url: string): Promise<AudioBuffer> {
    let buffer = this.buffers.get(url);
    if (!buffer) {
      buffer = fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error(`Unable to load audio (${url}): ${response.status}`);
          return response.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data))
        .catch((error: unknown) => {
          this.buffers.delete(url);
          throw error;
        });
      this.buffers.set(url, buffer);
    }
    return buffer;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.generation += 1;
    if (!this.context) return;
    const operation = paused ? this.context.suspend() : this.context.resume();
    void operation.catch(() => {});
  }

  private async play(url: string, gainValue: number, playbackRate = 1): Promise<void> {
    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    try {
      const generation = this.generation;
      const context = this.context ??= new AudioContextClass();
      if (context.state === "suspended") await context.resume();
      const buffer = await this.loadBuffer(context, url);
      if (this.paused || generation !== this.generation || context.state !== "running") return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = playbackRate;
      gain.gain.value = gainValue;
      source.connect(gain);
      gain.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      source.start();
    } catch {
      // Loading or browser autoplay policy failures must not prevent gameplay.
    }
  }

  /** Two rising bell tones when a task is crossed off; synthesized, so no file to load. */
  playTaskComplete(): void {
    this.tones([[784, 0, 0.5], [1175, 0.13, 0.8]], 0.16, "triangle");
  }

  /** A bright counter-bell ding. */
  playBell(): void {
    this.tones([[1568, 0, 1.1], [2350, 0, 0.6], [3136, 0, 0.35]], 0.09, "sine");
  }

  private pianoChordIndex = 0;

  /** A playful upright-piano chord when the goose pecks a Pianos About Town street piano. */
  playPianoChord(): void {
    const chords: readonly (readonly number[])[] = [
      [261.63, 329.63, 392.0, 523.25],
      [349.23, 440.0, 523.25, 659.25],
      [293.66, 369.99, 440.0, 587.33],
      [392.0, 493.88, 587.33, 783.99],
    ];
    const chord = chords[this.pianoChordIndex % chords.length];
    this.pianoChordIndex += 1;
    this.tones(chord.map((freq, idx) => [freq, idx * 0.032, 0.72] as const), 0.11, "triangle");
  }

  /** A snapped wire twang followed by a wooden frame crashing onto the gallery floor. */
  playMasterpieceCrash(): void {
    this.tones([[587, 0, 0.11], [311, 0.05, 0.14], [148, 0.24, 0.22], [96, 0.27, 0.32], [118, 0.33, 0.18]], 0.15, "sawtooth");
  }

  /** A short "order up" pair of notes when the barista calls out an order. */
  playOrderCalled(): void {
    this.tones([[659, 0, 0.25], [523, 0.16, 0.35]], 0.07, "sine");
  }

  /** Two quick yaps from the small white dog; quieter the further away it is (`loudness` 0–1). */
  playDogBark(loudness = 1): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;
    for (const [start, pitch] of [[0, 1], [0.17, 1.12]] as const) {
      const oscillator = context.createOscillator(); const filter = context.createBiquadFilter(); const gain = context.createGain();
      oscillator.type = "sawtooth";
      oscillator.frequency.setValueAtTime(820 * pitch, now + start);
      oscillator.frequency.exponentialRampToValueAtTime(430 * pitch, now + start + 0.09);
      filter.type = "bandpass"; filter.frequency.value = 1300; filter.Q.value = 1.4;
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.11 * loudness, now + start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + 0.11);
      oscillator.connect(filter); filter.connect(gain); gain.connect(context.destination);
      oscillator.start(now + start); oscillator.stop(now + start + 0.14);
      oscillator.onended = () => { oscillator.disconnect(); filter.disconnect(); gain.disconnect(); };
    }
  }

  private tones(notes: readonly (readonly [frequency: number, start: number, length: number])[], volume: number, type: OscillatorType): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;
    for (const [frequency, start, length] of notes) this.note(context, context.destination, frequency, now + start, length, volume, type);
  }

  private runningContext(): AudioContext | undefined {
    if (this.paused || !this.context || this.context.state !== "running") return undefined;
    return this.context;
  }

  private note(context: AudioContext, output: AudioNode, frequency: number, at: number, length: number, volume: number, type: OscillatorType): void {
    const oscillator = context.createOscillator(); const gain = context.createGain();
    oscillator.type = type; oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain); gain.connect(output);
    oscillator.start(at); oscillator.stop(at + length + 0.05);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  private music?: { gain: GainNode; timer: number; nextBeat: number; beat: number };

  /**
   * The café radio: a soft, looping electric-piano tune synthesized on the fly.
   * Presentation follows the radio's on/off state; it never changes gameplay.
   */
  setCafeMusic(playing: boolean): void {
    if (!playing) {
      if (!this.music) return;
      const { gain, timer } = this.music; this.music = undefined;
      window.clearInterval(timer);
      const context = this.context;
      if (context) { gain.gain.setTargetAtTime(0, context.currentTime, 0.08); window.setTimeout(() => gain.disconnect(), 600); }
      return;
    }
    const context = this.runningContext();
    if (this.music || !context) return;
    const gain = context.createGain(); gain.gain.value = 0; gain.connect(context.destination);
    gain.gain.setTargetAtTime(1, context.currentTime, 0.4);
    const music = { gain, timer: 0, nextBeat: context.currentTime + 0.1, beat: 0 };
    const beatSeconds = 60 / 84;
    // Dmaj7 – Bm7 – Em7 – A7, two beats each, with a lazy pentatonic tune over the top.
    const chords = [[146.8, 185, 220, 277.2], [123.5, 146.8, 185, 220], [164.8, 196, 246.9, 293.7], [110, 138.6, 164.8, 196]];
    const melody = [587.3, 659.3, 740, 880, 987.8, 740, 659.3, 587.3, 493.9, 587.3, 659.3, 440, 587.3, 740, 659.3, 587.3];
    const schedule = () => {
      const now = context.currentTime;
      if (this.paused || context.state !== "running") { music.nextBeat = now + 0.1; return; }
      while (music.nextBeat < now + 0.3) {
        const beat = music.beat; const at = music.nextBeat;
        const chord = chords[Math.floor(beat / 2) % chords.length];
        if (beat % 2 === 0) {
          this.note(context, gain, chord[0] / 2, at, beatSeconds * 1.9, 0.05, "sine");
          for (const [index, frequency] of chord.entries()) this.note(context, gain, frequency, at + index * 0.02, beatSeconds * 1.7, 0.018, "triangle");
        }
        // Skip a few beats so the tune breathes.
        if (beat % 8 !== 7 && beat % 3 !== 2) this.note(context, gain, melody[beat % melody.length], at + beatSeconds * 0.5, beatSeconds * 0.9, 0.022, "sine");
        music.beat += 1; music.nextBeat += beatSeconds;
      }
    };
    music.timer = window.setInterval(schedule, 100);
    schedule();
    this.music = music;
  }

  private street?: { source: AudioBufferSourceNode; gain: GainNode };
  private streetBuffer?: AudioBuffer;

  /**
   * The street musician's guitar: a recorded fingerpicked tune on loop, louder
   * the closer the goose is (`loudness` 0–1, 0 stops it). Follows the musician's
   * playing state; each time he starts playing again, the tune starts from the top.
   */
  setStreetMusic(loudness: number): void {
    const context = this.context;
    if (loudness <= 0.001) {
      if (!this.street || !context) return;
      const { source, gain } = this.street; this.street = undefined;
      gain.gain.setTargetAtTime(0, context.currentTime, 0.08);
      window.setTimeout(() => { try { source.stop(); } catch { /* already stopped */ } source.disconnect(); gain.disconnect(); }, 600);
      return;
    }
    if (this.street) { if (context) this.street.gain.gain.setTargetAtTime(loudness * STREET_MUSIC_LEVEL, context.currentTime, 0.25); return; }
    const running = this.runningContext(); const buffer = this.streetBuffer;
    if (!running || !buffer) return;
    const source = running.createBufferSource(); source.buffer = buffer; source.loop = true;
    const gain = running.createGain(); gain.gain.value = 0;
    source.connect(gain); gain.connect(running.destination);
    source.start();
    gain.gain.setTargetAtTime(loudness * STREET_MUSIC_LEVEL, running.currentTime, 0.4);
    this.street = { source, gain };
  }

  /** A goose honking into a guitar: a jangled chord that sags out of tune. */
  playTwang(): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;
    for (const [index, frequency] of [98, 146.8, 196, 247, 330].entries()) {
      const oscillator = context.createOscillator(); const gain = context.createGain();
      oscillator.type = "sawtooth";
      oscillator.frequency.setValueAtTime(frequency * 1.03, now + index * 0.018);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.86, now + 0.9);
      gain.gain.setValueAtTime(0.0001, now + index * 0.018);
      gain.gain.exponentialRampToValueAtTime(0.05, now + index * 0.018 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(now + index * 0.018); oscillator.stop(now + 1.15);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    }
  }

  private scrape?: { source: AudioBufferSourceNode; gain: GainNode; nodes: AudioNode[] };
  private dragBuffer?: AudioBuffer;

  /** Wood scraping on paving while a goose drags the guitar (`loudness` 0–1, 0 stops it). */
  setScrape(loudness: number): void {
    const context = this.context;
    if (loudness <= 0.001) {
      if (!this.scrape || !context) return;
      const { source, gain, nodes } = this.scrape; this.scrape = undefined;
      gain.gain.setTargetAtTime(0, context.currentTime, 0.05);
      window.setTimeout(() => { try { source.stop(); } catch { /* already stopped */ } for (const node of nodes) node.disconnect(); }, 400);
      return;
    }
    if (this.scrape) {
      if (!context) return;
      // A rough, uneven grind: the level wobbles a little as it catches on the paving.
      this.scrape.gain.gain.setTargetAtTime(loudness * (SCRAPE_LEVEL + Math.random() * 0.02), context.currentTime, 0.04);
      return;
    }
    const running = this.runningContext(); const buffer = this.dragBuffer;
    if (!running || !buffer) return;
    // Each drag starts somewhere new in the loop, slightly higher or lower, so repeats don't sound identical.
    const source = running.createBufferSource(); source.buffer = buffer; source.loop = true;
    source.playbackRate.value = 0.92 + Math.random() * 0.16;
    // A hollow guitar body: boost its two boom notes, soften the hiss, and add a tiny echo off the inside of the box.
    const filter = (type: BiquadFilterType, frequency: number, q: number, boost = 0): BiquadFilterNode => {
      const node = running.createBiquadFilter(); node.type = type; node.frequency.value = frequency; node.Q.value = q; node.gain.value = boost; return node;
    };
    const airBoom = filter("peaking", 105, 5, 14); const topBoom = filter("peaking", 230, 3, 10); const soften = filter("lowpass", 2400, 0.7);
    const box = running.createDelay(0.02); box.delayTime.value = 0.0045;
    const boxFeedback = running.createGain(); boxFeedback.gain.value = 0.62;
    const boxDamping = filter("lowpass", 1800, 0.7);
    const boxLevel = running.createGain(); boxLevel.gain.value = 0.85;
    const gain = running.createGain(); gain.gain.value = 0;
    source.connect(airBoom); airBoom.connect(topBoom); topBoom.connect(soften);
    soften.connect(gain); soften.connect(box);
    box.connect(boxDamping); boxDamping.connect(boxFeedback); boxFeedback.connect(box); boxDamping.connect(boxLevel); boxLevel.connect(gain);
    gain.connect(running.destination);
    source.start(0, Math.random() * buffer.duration);
    gain.gain.setTargetAtTime(loudness * SCRAPE_LEVEL, running.currentTime, 0.05);
    this.scrape = { source, gain, nodes: [source, airBoom, topBoom, soften, box, boxDamping, boxFeedback, boxLevel, gain] };
  }

  private beerSpray?: { source: AudioBufferSourceNode; gain: GainNode; nodes: AudioNode[] };
  private tugCreakNextAt = 0;

  /** Crisp snap followed by a ringing iron-bar-on-paving clang and double bounce. */
  playTankBarPop(): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;

    const triggerMetalHit = (offset: number, volume: number, ringSeconds: number, pitchScale = 1): void => {
      const start = now + offset;
      // Sharp impact transient (high-passed noise click for iron striking stone).
      const clickLen = Math.max(1, Math.floor(context.sampleRate * 0.028));
      const noiseBuf = context.createBuffer(1, clickLen, context.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < clickLen; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickLen * 0.22));
      }
      const noise = context.createBufferSource();
      noise.buffer = noiseBuf;
      const hp = context.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      const noiseGain = context.createGain();
      noiseGain.gain.setValueAtTime(volume * 1.4, start);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.028);
      noise.connect(hp); hp.connect(noiseGain); noiseGain.connect(context.destination);
      noise.start(start);
      noise.onended = () => { noise.disconnect(); hp.disconnect(); noiseGain.disconnect(); };

      // Inharmonic steel-bar resonant modes (held steady in pitch for a true metallic clang).
      const modes: readonly (readonly [number, number, number, OscillatorType])[] = [
        [418, 0.36, 1.0, "triangle"],
        [726, 0.28, 0.85, "sine"],
        [1152, 0.26, 0.72, "square"],
        [1695, 0.22, 0.58, "sine"],
        [2270, 0.16, 0.45, "triangle"],
        [3240, 0.11, 0.32, "sine"],
      ];
      const master = context.createGain();
      master.gain.setValueAtTime(volume, start);
      const bodyFilter = context.createBiquadFilter();
      bodyFilter.type = "bandpass";
      bodyFilter.frequency.value = 1450 * pitchScale;
      bodyFilter.Q.value = 0.65;
      bodyFilter.connect(master);
      master.connect(context.destination);

      for (const [freq, weight, decayRatio, type] of modes) {
        const osc = context.createOscillator();
        const gain = context.createGain();
        const dur = ringSeconds * decayRatio;
        osc.type = type;
        osc.frequency.setValueAtTime(freq * pitchScale, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(weight, start + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(bodyFilter);
        osc.start(start);
        osc.stop(start + dur + 0.02);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      }
      window.setTimeout(() => { bodyFilter.disconnect(); master.disconnect(); }, (offset + ringSeconds + 0.15) * 1000);
    };

    // Quick snap as the bar pulls free, then heavy clang + two settling bounces on stone.
    triggerMetalHit(0.0, 0.16, 0.18, 1.22);
    triggerMetalHit(0.11, 0.34, 0.68, 1.0);
    triggerMetalHit(0.28, 0.21, 0.42, 1.03);
    triggerMetalHit(0.41, 0.11, 0.25, 0.99);
  }

  /** Periodic metallic creak/strain pulses while the goose tugs on the loose bar (`progress` 0..1). */
  pulseTankTug(progress: number): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;
    if (now < this.tugCreakNextAt) return;
    this.tugCreakNextAt = now + Math.max(0.24, 0.48 - progress * 0.2);
    const osc = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    osc.type = "sawtooth";
    const base = 140 + progress * 150;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.19);
    filter.type = "bandpass"; filter.frequency.value = 620 + progress * 480; filter.Q.value = 3.2;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045 + progress * 0.035, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(filter); filter.connect(gain); gain.connect(context.destination);
    osc.start(now); osc.stop(now + 0.22);
    osc.onended = () => { osc.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  /** Pressurized frothy beer spray loop while the spigot is blasting (`loudness` 0..1, 0 stops it). */
  setBeerSpray(loudness: number): void {
    const context = this.context;
    if (loudness <= 0.001) {
      if (!this.beerSpray || !context) return;
      const { source, gain, nodes } = this.beerSpray; this.beerSpray = undefined;
      gain.gain.setTargetAtTime(0, context.currentTime, 0.08);
      window.setTimeout(() => { try { source.stop(); } catch { /* already stopped */ } for (const node of nodes) node.disconnect(); }, 450);
      return;
    }
    if (this.beerSpray) {
      if (!context) return;
      this.beerSpray.gain.gain.setTargetAtTime(loudness * 0.16, context.currentTime, 0.06);
      return;
    }
    const running = this.runningContext();
    if (!running) return;
    const sampleRate = running.sampleRate;
    const buffer = running.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = running.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const bandpass = running.createBiquadFilter();
    bandpass.type = "bandpass"; bandpass.frequency.value = 1150; bandpass.Q.value = 0.85;
    const highpass = running.createBiquadFilter();
    highpass.type = "highpass"; highpass.frequency.value = 420;
    const gain = running.createGain();
    gain.gain.value = 0;
    source.connect(bandpass); bandpass.connect(highpass); highpass.connect(gain); gain.connect(running.destination);
    source.start();
    gain.gain.setTargetAtTime(loudness * 0.16, running.currentTime, 0.05);
    this.beerSpray = { source, gain, nodes: [source, bandpass, highpass, gain] };
  }

  /** Cartoon banana slip: quick rising whistle followed by a heavy butt-landing thump. */
  playJanitorSlip(): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;
    const whistle = context.createOscillator();
    const whistleGain = context.createGain();
    whistle.type = "sine";
    whistle.frequency.setValueAtTime(340, now);
    whistle.frequency.exponentialRampToValueAtTime(1180, now + 0.24);
    whistleGain.gain.setValueAtTime(0.0001, now);
    whistleGain.gain.exponentialRampToValueAtTime(0.11, now + 0.03);
    whistleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    whistle.connect(whistleGain); whistleGain.connect(context.destination);
    whistle.start(now); whistle.stop(now + 0.3);
    whistle.onended = () => { whistle.disconnect(); whistleGain.disconnect(); };

    const thumpStart = now + 0.34;
    const thump = context.createOscillator();
    const thumpGain = context.createGain();
    thump.type = "triangle";
    thump.frequency.setValueAtTime(155, thumpStart);
    thump.frequency.exponentialRampToValueAtTime(44, thumpStart + 0.18);
    thumpGain.gain.setValueAtTime(0.0001, thumpStart);
    thumpGain.gain.exponentialRampToValueAtTime(0.24, thumpStart + 0.012);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, thumpStart + 0.22);
    thump.connect(thumpGain); thumpGain.connect(context.destination);
    thump.start(thumpStart); thump.stop(thumpStart + 0.24);
    thump.onended = () => { thump.disconnect(); thumpGain.disconnect(); };
  }

  /** Splash burst when the splash pad soaks the janitor. */
  playJanitorSplash(): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;
    const len = Math.floor(context.sampleRate * 0.45);
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.42);
    filter.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
    source.connect(filter); filter.connect(gain); gain.connect(context.destination);
    source.start(now);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  /** Quick crinkly rattle when the janitor's trash bag spills open. */
  playTrashSpill(): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;
    for (let i = 0; i < 3; i += 1) {
      const start = now + i * 0.065;
      const len = Math.floor(context.sampleRate * 0.11);
      const buffer = context.createBuffer(1, len, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j = 0; j < len; j += 1) data[j] = (Math.random() * 2 - 1) * (1 - j / len);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = "highpass"; filter.frequency.value = 1800 + i * 420;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11 - i * 0.02, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
      source.connect(filter); filter.connect(gain); gain.connect(context.destination);
      source.start(start);
      source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    }
  }

  /** Crisp hollow plastic clack when the janitor sets out the wet floor sign. */
  playWetSignSet(): void {
    const context = this.runningContext(); if (!context) return;
    const now = context.currentTime;
    for (const [offset, freq, vol] of [[0, 460, 0.12], [0.07, 360, 0.09]] as const) {
      const start = now + offset;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, start + 0.06);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(vol, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.075);
      osc.connect(gain); gain.connect(context.destination);
      osc.start(start); osc.stop(start + 0.085);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    }
  }

  async playHonk(): Promise<void> {
    await this.play(HONK_URL, 0.72);
  }

  /** A light pitch wobble keeps the repeated cadence from sounding mechanical. */
  async playFootstep(): Promise<void> {
    await this.play(FOOTSTEP_URL, 0.4, 0.96 + Math.random() * 0.08);
  }
}
