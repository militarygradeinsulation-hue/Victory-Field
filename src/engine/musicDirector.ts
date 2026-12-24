export type MusicChannelMode = 'soundtrack' | 'radio';

export type MusicSceneMood =
  | 'pregame'
  | 'batting'
  | 'clutch'
  | 'celebration'
  | 'concessions'
  | 'suite'
  | 'sunset'
  | 'cutscene';

export interface MusicTrackMeta {
  id: string;
  title: string;
  artist: string;
  url: string;
  moods: MusicSceneMood[];
  shortLabel: string;
}

/**
 * Real public-domain recordings bundled locally under /assets/music/
 * (zero hotlink/CORS failures, zero paid API keys, 16+ minutes of varied real instruments).
 */
export const BALLPARK_PLAYLIST: MusicTrackMeta[] = [
  {
    id: 'ballgame_organ',
    title: 'Take Me Out to the Ball Game',
    artist: 'Stadium Organ (Public Domain)',
    url: '/assets/music/ballgame_organ.mp3',
    moods: ['batting', 'pregame', 'clutch'],
    shortLabel: 'Ball Game Organ',
  },
  {
    id: 'washington_post',
    title: 'The Washington Post March',
    artist: 'USAF Band of the Rockies',
    url: '/assets/music/washington_post.mp3',
    moods: ['pregame', 'celebration', 'cutscene'],
    shortLabel: 'Pep Band March',
  },
  {
    id: 'crows_nest_jazz',
    title: "Crow's Nest (Big Band Jazz)",
    artist: 'USAF Dimensions in Blue',
    url: '/assets/music/crows_nest_jazz.mp3',
    moods: ['suite', 'sunset', 'cutscene'],
    shortLabel: 'Suite Jazz',
  },
  {
    id: 'the_entertainer',
    title: 'The Entertainer (Ragtime)',
    artist: 'Scott Joplin · 1902',
    url: '/assets/music/the_entertainer.mp3',
    moods: ['concessions', 'sunset'],
    shortLabel: 'Concourse Ragtime',
  },
  {
    id: 'stars_stripes',
    title: 'Stars & Stripes Forever',
    artist: 'USAF Band of the West',
    url: '/assets/music/stars_stripes.mp3',
    moods: ['celebration', 'batting', 'clutch'],
    shortLabel: 'Victory Brass',
  },
];

export interface MusicDirectorSnapshot {
  enabled: boolean;
  channel: MusicChannelMode;
  autoMatch: boolean;
  currentTrack: MusicTrackMeta;
  mood: MusicSceneMood;
}

/**
 * Dual-deck crossfading Adaptive Music Director:
 * - Plays real bundled public-domain baseball/brass/jazz/ragtime MP3s
 * - Smoothly crossfades between tracks (1.6s ramp)
 * - Auto-matches music mood to gameplay scenes (with anti-thrash cooldown)
 * - Auto-rotates without repeating the last song when a track finishes
 * - Automatically ducks softly when announcer voice or suite ambience is active
 */
export class BallparkMusicDirector {
  private enabled = false;
  private channel: MusicChannelMode = 'soundtrack';
  private autoMatch = true;
  private mood: MusicSceneMood = 'pregame';
  private duckedForVoice = false;
  private duckedForSuite = false;
  private currentIdx = 0;
  private lastPlayedId = '';
  private lastAutoSwitchAt = 0;
  private activeDeck: 0 | 1 = 0;
  private decks: [HTMLAudioElement | null, HTMLAudioElement | null] = [null, null];
  private fadeTimer: number | null = null;
  private deckVolumes: [number, number] = [0, 0];
  private opSeq = 0;
  private hasManualSelection = false;
  private onChange?: (snap: MusicDirectorSnapshot) => void;

  constructor(onChange?: (snap: MusicDirectorSnapshot) => void) {
    this.onChange = onChange;
  }

  /** Player's music volume (0..1), from Settings. */
  private master = 0.8;
  public setVolume(v: number) {
    this.master = Math.max(0, Math.min(1, v / 0.55 * 0.8));
    this.decks.forEach((d, id) => {
      if (d) d.volume = Math.max(0, Math.min(1, this.deckVolumes[id as 0 | 1] * this.master));
    });
  }

  public setOnChange(cb: (snap: MusicDirectorSnapshot) => void) {
    this.onChange = cb;
    this.emit();
  }

  public getSnapshot(): MusicDirectorSnapshot {
    return {
      enabled: this.enabled,
      channel: this.channel,
      autoMatch: this.autoMatch,
      currentTrack: BALLPARK_PLAYLIST[this.currentIdx] ?? BALLPARK_PLAYLIST[0],
      mood: this.mood,
    };
  }

  private emit() {
    this.onChange?.(this.getSnapshot());
  }

  private getTargetVolume(): number {
    if (!this.enabled) return 0;
    if (this.duckedForVoice) return 0.08;
    if (this.duckedForSuite) return 0.16;
    return 0.28;
  }

  private ensureDeck(idx: 0 | 1): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.decks[idx]) {
      const el = new Audio();
      el.preload = 'auto';
      el.loop = false;
      el.volume = 0;
      el.addEventListener('ended', () => {
        if (idx === this.activeDeck && this.enabled) {
          this.nextTrack(true);
        }
      });
      this.decks[idx] = el;
    }
    return this.decks[idx];
  }

  private stopDeckImmediate(idx: 0 | 1) {
    const deck = this.decks[idx];
    this.deckVolumes[idx] = 0;
    if (deck) {
      deck.pause();
      deck.volume = 0;
      try {
        deck.currentTime = 0;
      } catch {
        // ignore if metadata not loaded
      }
    }
  }

  public async setEnabled(on: boolean) {
    if (!on) {
      this.enabled = false;
      this.opSeq += 1;
      this.fadeOutAll();
      this.emit();
      return;
    }

    const deck = this.ensureDeck(this.activeDeck);
    if (!deck) {
      this.enabled = true;
      this.emit();
      return;
    }

    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    // Always silence the inactive deck first so two tracks can never overlap
    const otherId: 0 | 1 = this.activeDeck === 0 ? 1 : 0;
    this.stopDeckImmediate(otherId);

    const wasEnabled = this.enabled;
    this.enabled = true;

    const targetTrack =
      this.hasManualSelection || deck.src
        ? BALLPARK_PLAYLIST[this.currentIdx] ?? BALLPARK_PLAYLIST[0]
        : (() => {
            const initial = this.pickTrackForMood(this.mood);
            this.currentIdx = initial;
            this.lastPlayedId = BALLPARK_PLAYLIST[initial].id;
            return BALLPARK_PLAYLIST[initial];
          })();

    const desiredSrc = new URL(targetTrack.url, window.location.href).href;
    const needsLoad = !deck.src || deck.src !== desiredSrc;
    if (needsLoad) {
      deck.src = targetTrack.url;
      deck.currentTime = 0;
    }

    // Already enabled and actively playing the desired track: just ensure target volume
    if (wasEnabled && !needsLoad && !deck.paused) {
      this.animateVolumes(this.activeDeck, this.getTargetVolume(), 0);
      this.emit();
      return;
    }

    const op = ++this.opSeq;
    const deckId = this.activeDeck;
    deck.volume = 0;
    this.deckVolumes[deckId] = 0;
    this.emit();

    try {
      await deck.play();
    } catch {
      // autoplay blocked until next gesture
      return;
    }

    if (op !== this.opSeq || !this.enabled || this.activeDeck !== deckId) {
      deck.pause();
      deck.volume = 0;
      this.deckVolumes[deckId] = 0;
      return;
    }
    this.animateVolumes(deckId, this.getTargetVolume(), 0);
  }

  public setChannel(channel: MusicChannelMode) {
    if (this.channel === channel) return;
    this.channel = channel;
    this.emit();
  }

  public setAutoMatch(on: boolean) {
    this.autoMatch = on;
    this.emit();
  }

  public setDuckedForVoice(ducked: boolean) {
    if (this.duckedForVoice === ducked) return;
    this.duckedForVoice = ducked;
    if (this.enabled) {
      this.animateVolumes(this.activeDeck, this.getTargetVolume(), 0);
    }
  }

  public setDuckedForSuite(inSuite: boolean) {
    if (this.duckedForSuite === inSuite) return;
    this.duckedForSuite = inSuite;
    if (this.enabled) {
      this.animateVolumes(this.activeDeck, this.getTargetVolume(), 0);
    }
  }

  public setSceneMood(nextMood: MusicSceneMood, force = false) {
    if (this.mood === nextMood && !force) return;
    this.mood = nextMood;
    if (!this.enabled || !this.autoMatch || this.channel === 'radio') {
      this.emit();
      return;
    }

    const current = BALLPARK_PLAYLIST[this.currentIdx];
    // Already playing a track suited to this scene mood
    if (current && current.moods.includes(nextMood) && !force) {
      this.emit();
      return;
    }

    const now = Date.now();
    // Anti-thrash cooldown (14s) unless it's a forced big celebration / game mode switch
    if (!force && now - this.lastAutoSwitchAt < 14000) {
      this.emit();
      return;
    }

    const picked = this.pickTrackForMood(nextMood);
    if (picked !== this.currentIdx) {
      this.lastAutoSwitchAt = now;
      this.crossfadeTo(picked);
    } else {
      this.emit();
    }
  }

  private pickTrackForMood(mood: MusicSceneMood): number {
    const candidates = BALLPARK_PLAYLIST
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => t.moods.includes(mood));
    const pool = candidates.length > 0 ? candidates : BALLPARK_PLAYLIST.map((t, i) => ({ t, i }));
    const nonRepeat = pool.filter(({ t }) => t.id !== this.lastPlayedId);
    const pickFrom = nonRepeat.length > 0 ? nonRepeat : pool;
    return pickFrom[Math.floor(Math.random() * pickFrom.length)].i;
  }

  public nextTrack(preferCurrentMood = false) {
    let nextIdx: number;
    if (preferCurrentMood && this.autoMatch) {
      nextIdx = this.pickTrackForMood(this.mood);
    } else {
      nextIdx = (this.currentIdx + 1) % BALLPARK_PLAYLIST.length;
    }
    if (nextIdx === this.currentIdx && BALLPARK_PLAYLIST.length > 1) {
      nextIdx = (this.currentIdx + 1) % BALLPARK_PLAYLIST.length;
    }
    this.hasManualSelection = !preferCurrentMood;
    this.crossfadeTo(nextIdx);
  }

  public selectTrackById(trackId: string) {
    const idx = BALLPARK_PLAYLIST.findIndex((t) => t.id === trackId);
    if (idx >= 0) {
      this.hasManualSelection = true;
      this.crossfadeTo(idx);
    }
  }

  public crossfadeTo(trackIdx: number) {
    const safeIdx = ((trackIdx % BALLPARK_PLAYLIST.length) + BALLPARK_PLAYLIST.length) % BALLPARK_PLAYLIST.length;
    const track = BALLPARK_PLAYLIST[safeIdx];
    this.currentIdx = safeIdx;
    this.lastPlayedId = track.id;

    if (!this.enabled) {
      this.emit();
      return;
    }

    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    // Stop both decks cleanly so two songs never play simultaneously
    const prevDeckId = this.activeDeck;
    this.stopDeckImmediate(prevDeckId);

    const nextDeckId: 0 | 1 = prevDeckId === 0 ? 1 : 0;
    const nextDeck = this.ensureDeck(nextDeckId);
    if (!nextDeck) return;

    this.activeDeck = nextDeckId;
    const op = ++this.opSeq;
    nextDeck.src = track.url;
    nextDeck.currentTime = 0;
    nextDeck.volume = 0;
    this.deckVolumes[nextDeckId] = 0;
    this.emit();

    void nextDeck
      .play()
      .then(() => {
        if (op !== this.opSeq || !this.enabled || this.activeDeck !== nextDeckId) {
          nextDeck.pause();
          nextDeck.volume = 0;
          this.deckVolumes[nextDeckId] = 0;
          return;
        }
        this.animateVolumes(nextDeckId, this.getTargetVolume(), 0);
      })
      .catch(() => {
        // autoplay blocked
      });
  }

  private fadeOutAll() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    const target: [number, number] = [0, 0];
    this.runFade(target, () => {
      this.stopDeckImmediate(0);
      this.stopDeckImmediate(1);
    });
  }

  private animateVolumes(activeId: 0 | 1, activeTarget: number, otherTarget: number) {
    const targets: [number, number] = activeId === 0 ? [activeTarget, otherTarget] : [otherTarget, activeTarget];
    this.runFade(targets, () => {
      const inactiveId: 0 | 1 = activeId === 0 ? 1 : 0;
      if (otherTarget === 0) {
        this.stopDeckImmediate(inactiveId);
      }
    });
  }

  private runFade(targets: [number, number], onDone?: () => void) {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    const steps = 8;
    const stepMs = 40; // ~320ms smooth volume ramp with zero overlapping tracks
    const starts: [number, number] = [this.deckVolumes[0], this.deckVolumes[1]];
    let count = 0;
    this.fadeTimer = window.setInterval(() => {
      count += 1;
      const p = Math.min(1, count / steps);
      const ease = p * p * (3 - 2 * p);
      for (const id of [0, 1] as const) {
        const vol = starts[id] + (targets[id] - starts[id]) * ease;
        this.deckVolumes[id] = Math.max(0, Math.min(1, vol));
        const deck = this.decks[id];
        if (deck) deck.volume = Math.max(0, Math.min(1, this.deckVolumes[id] * this.master));
      }
      if (p >= 1) {
        if (this.fadeTimer !== null) {
          window.clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
        onDone?.();
      }
    }, stepMs);
  }

  public dispose() {
    this.opSeq += 1;
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    this.decks.forEach((d) => {
      if (d) {
        d.pause();
        d.src = '';
      }
    });
    this.decks = [null, null];
  }
}

/**
 * Procedural cinematic stingers/sfx for big moments (no external assets).
 * Uses WebAudio so it works offline and layers on top of the music director.
 */
export class BallparkSfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;

  private ensure() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  public setEnabled(on: boolean) { this.enabled = on; }

  private tone(freq: number, t: number, dur: number, type: OscillatorType, gain: number, slideTo?: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  private noise(t: number, dur: number, gain: number, hp = 800, lp = 6000) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain();
    const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = hp;
    const lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = lp;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hpf); hpf.connect(lpf); lpf.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  public play(name: 'homerun' | 'hit' | 'win' | 'loss' | 'click' | 'purchase' | 'milestone' | 'swing' | 'crowd') {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    switch (name) {
      case 'homerun':
        this.noise(t, 0.9, 0.18, 600, 5000);
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, t + i * 0.08, 0.35, 'sawtooth', 0.05, f * 1.01));
        [783.99, 1046.5].forEach((f, i) => this.tone(f, t + 0.45 + i * 0.06, 0.5, 'triangle', 0.06));
        break;
      case 'hit':
        this.noise(t, 0.12, 0.22, 1200, 7000);
        this.tone(180, t, 0.12, 'triangle', 0.08, 90);
        this.tone(880, t + 0.01, 0.18, 'sine', 0.04);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, 'triangle', 0.06));
        [261.63, 329.63, 392].forEach((f) => this.tone(f, t, 0.8, 'sine', 0.025));
        this.noise(t + 0.1, 0.6, 0.06, 1200, 6000);
        break;
      case 'loss':
        [392, 349.23, 311.13, 261.63].forEach((f, i) => this.tone(f, t + i * 0.16, 0.45, 'triangle', 0.04));
        break;
      case 'click':
        this.tone(1200, t, 0.04, 'sine', 0.03, 700);
        break;
      case 'purchase':
        [660, 990].forEach((f, i) => this.tone(f, t + i * 0.07, 0.16, 'sine', 0.05));
        break;
      case 'milestone':
        [440, 554.37, 659.25, 880].forEach((f, i) => this.tone(f, t + i * 0.09, 0.28, 'triangle', 0.05));
        break;
      case 'swing':
        this.noise(t, 0.08, 0.14, 900, 5000);
        this.tone(140, t, 0.08, 'sawtooth', 0.04, 70);
        break;
      case 'crowd':
        this.noise(t, 1.4, 0.12, 300, 2500);
        this.noise(t + 0.1, 1.1, 0.08, 800, 4000);
        break;
    }
  }
}
