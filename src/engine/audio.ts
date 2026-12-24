/**
 * Studio-grade zero-dependency Web Audio stadium engine for Victory Field:
 * - Procedural outdoor ballpark reverb (ConvolverNode slapback impulse response)
 * - Multi-formant living crowd murmur with dual LFO ebb/flow + organic applause/woo micro-events (NO flat white noise)
 * - 3 switchable full-arrangement ballpark music tracks (Organ, Walk-Up Funk, 7th Inning Waltz) with drawbar organ, bass & drums
 * - Multi-layer sweet-spot bat crack, Doppler pitch whoosh, leather mitt pop, firework whistle/boom/crackle,
 *   crowd gasps, broadcast scene-cut whooshes, storyline stingers, umpire chimes, rain/thunder, & traffic horns.
 */

export type MusicTrackId = 'organ' | 'funk' | 'stretch' | 'menu' | 'office' | 'night';

/** Every track is original procedural music made here in Web Audio, except the waltz, which follows a public-domain 1908 tune. */
export const MUSIC_TRACK_LABELS: Record<MusicTrackId, string> = {
  menu: 'Title Theme',
  organ: 'Ballpark Organ',
  funk: 'Walk-Up Funk',
  stretch: '7th Inning Waltz',
  office: 'Front Office Groove',
  night: 'Night Lights',
};

const MUSIC_TRACK_ORDER: MusicTrackId[] = ['menu', 'organ', 'funk', 'stretch', 'office', 'night'];

export class BallparkAudio {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private musicEnabled = false;
  private musicTrack: MusicTrackId = 'organ';
  private musicTimer: number | null = null;
  private crowdEventTimer: number | null = null;
  private musicStep = 0;
  /** 0 calm .. 1 big moment: adds drum and lead layers and opens the filter */
  private musicIntensity = 0.4;
  private musicVolume = 0.55;
  private musicLP: BiquadFilterNode | null = null;
  private lastVendorAt = 0;
  private crowdBaseLevel = 0.08;
  /** Short-lived excitement after big plays; decays back to the resting bed. */
  private excitement = 0;
  private lastCheerAt = 0;
  private lastHornAt = 0;
  private ambienceGain: GainNode | null = null;
  private ambienceLP: BiquadFilterNode | null = null;
  private cityGain: GainNode | null = null;
  private moodTimer: number | null = null;
  private cityTimer: number | null = null;

  private masterGain: GainNode | null = null;
  private reverbBus: ConvolverNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private crowdBus: GainNode | null = null;
  private crowdSwelGain: GainNode | null = null;
  private crowdFormantMid: BiquadFilterNode | null = null;
  private crowdFormantHigh: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkBuffer: AudioBuffer | null = null;
  private murmurBuffer: AudioBuffer | null = null;
  private lfoOscs: OscillatorNode[] = [];

  public isEnabled() {
    return this.enabled;
  }

  public isMusicEnabled() {
    return this.musicEnabled;
  }

  public getMusicTrack(): MusicTrackId {
    return this.musicTrack;
  }

  public setMusicTrack(track: MusicTrackId) {
    this.musicTrack = track;
    this.musicStep = 0;
    if (this.enabled && this.musicEnabled) {
      this.stopMusicLoop();
      this.startMusicLoop();
    }
  }

  public cycleMusicTrack(): MusicTrackId {
    const idx = MUSIC_TRACK_ORDER.indexOf(this.musicTrack);
    const next = MUSIC_TRACK_ORDER[(idx + 1) % MUSIC_TRACK_ORDER.length];
    this.setMusicTrack(next);
    return next;
  }

  public async setEnabled(on: boolean) {
    this.enabled = on;
    if (on && !this.ctx) {
      this.init();
    }
    if (this.ctx && this.masterGain) {
      if (on && this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume();
        } catch {
          // ignore autoplay restriction
        }
      }
      this.masterGain.gain.setTargetAtTime(on ? 0.44 : 0, this.ctx.currentTime, 0.14);
    }
    if (on) {
      this.startCrowdLifeLoop();
      if (this.musicEnabled) this.startMusicLoop();
    } else {
      this.stopMusicLoop();
      this.stopCrowdLifeLoop();
    }
  }

  public setMusicEnabled(on: boolean) {
    this.musicEnabled = on;
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(on ? 0.4 * this.musicVolume : 0, this.ctx.currentTime, 0.22);
    }
    if (this.enabled && on) this.startMusicLoop();
    else this.stopMusicLoop();
  }

  private createStadiumImpulse(ctx: AudioContext): AudioBuffer {
    const sr = ctx.sampleRate;
    const duration = 1.25;
    const length = Math.floor(sr * duration);
    const impulse = ctx.createBuffer(2, length, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / sr;
        // Fast open-air decay + subtle bowl slapback echo around 180ms and 340ms
        const env = Math.pow(1 - t / duration, 2.7) * 0.55;
        const slap1 = Math.exp(-Math.pow((t - 0.18) / 0.025, 2)) * 0.28;
        const slap2 = Math.exp(-Math.pow((t - 0.36) / 0.035, 2)) * 0.14;
        data[i] = (Math.random() * 2 - 1) * (env + slap1 + slap2);
      }
    }
    return impulse;
  }

  private init() {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;

    // Gentle soft-clip compressor so big cheers + fireworks + organ never distort
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 4.2;
    comp.attack.value = 0.008;
    comp.release.value = 0.16;
    this.masterGain.connect(comp);
    comp.connect(ctx.destination);

    // Outdoor Stadium Slapback Reverb Bus
    this.reverbBus = ctx.createConvolver();
    this.reverbBus.buffer = this.createStadiumImpulse(ctx);
    this.reverbSendGain = ctx.createGain();
    this.reverbSendGain.gain.value = 0.2;
    this.reverbSendGain.connect(this.reverbBus);
    this.reverbBus.connect(this.masterGain);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? 0.4 * this.musicVolume : 0;
    this.musicLP = ctx.createBiquadFilter();
    this.musicLP.type = 'lowpass';
    this.musicLP.frequency.value = 2200 + this.musicIntensity * 9000;
    this.musicLP.connect(this.musicGain);
    this.musicGain.connect(this.masterGain);
    this.musicGain.connect(this.reverbSendGain);

    const sr = ctx.sampleRate;

    // 1) Crisp white noise buffer (for claps, snare, crisp transient layers)
    const whiteLen = sr * 1.6;
    this.noiseBuffer = ctx.createBuffer(1, whiteLen, sr);
    const wData = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < whiteLen; i++) {
      wData[i] = Math.random() * 2 - 1;
    }

    // 2) Paul Kellet true pink-noise buffer (much warmer than white noise for rain & wind)
    const pinkLen = sr * 3.0;
    this.pinkBuffer = ctx.createBuffer(1, pinkLen, sr);
    const pData = this.pinkBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pinkLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
      b6 = white * 0.115926;
    }

    // 3) Organic amplitude-modulated vocal-chatter murmur buffer (sounds like distant human crowd cadence!)
    const murLen = sr * 13;
    this.murmurBuffer = ctx.createBuffer(2, murLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const mData = this.murmurBuffer.getChannelData(ch);
      let lp1 = 0;
      let lp2 = 0;
      let env = 0.5;
      let phaseA = ch * 1.4;
      let phaseB = ch * 2.1;
      for (let i = 0; i < murLen; i++) {
        // Syllable rates wander slowly and differently per channel so the loop never repeats audibly
        phaseA += (2 * Math.PI * (2.3 + Math.sin(i / (sr * (2.7 + ch * 0.9))) * 0.8 + Math.sin(i / (sr * 7.3)) * 0.5)) / sr;
        phaseB += (2 * Math.PI * (3.7 + Math.cos(i / (sr * (1.9 + ch * 0.6))) * 1.1)) / sr;
        // Syllable-rate stochastic chatter modulation so it NEVER sounds like flat hiss
        const chatterMod = 0.42 + 0.34 * Math.sin(phaseA) + 0.24 * Math.sin(phaseB);
        if (i % 180 === 0) env = env * 0.7 + (0.5 + Math.random() * 0.5) * 0.3;
        const w = Math.random() * 2 - 1;
        lp1 = 0.84 * lp1 + w * 0.16;
        lp2 = 0.92 * lp2 + lp1 * 0.12;
        mData[i] = (lp1 - lp2 * 0.55) * chatterMod * env * 2.3;
      }
    }

    // Multi-formant living crowd bus (4 sculpted vowel/presence bands + slow independent LFO breath)
    this.crowdBus = ctx.createGain();
    this.crowdBus.gain.value = 0.0;
    this.crowdSwelGain = ctx.createGain();
    this.crowdSwelGain.gain.value = 1.0;

    // Gentle low-cut so there's no muddy rumble
    const crowdHP = ctx.createBiquadFilter();
    crowdHP.type = 'highpass';
    crowdHP.frequency.value = 165;

    const crowdLP = ctx.createBiquadFilter();
    crowdLP.type = 'lowpass';
    crowdLP.frequency.value = 2850;

    // Layer A: Warm chest/bowl hubbub (stereo murmur)
    const srcA = ctx.createBufferSource();
    srcA.buffer = this.murmurBuffer;
    srcA.loop = true;
    const fLow = ctx.createBiquadFilter();
    fLow.type = 'bandpass';
    fLow.frequency.value = 265;
    fLow.Q.value = 1.35;
    const gLow = ctx.createGain();
    gLow.gain.value = 0.48;
    srcA.connect(fLow).connect(gLow).connect(this.crowdSwelGain);
    srcA.start(0, Math.random() * 12);

    // Layer B: Human throat/chatter vowel formant ("oh/ah") with slow LFO sway
    const srcB = ctx.createBufferSource();
    srcB.buffer = this.murmurBuffer;
    srcB.loop = true;
    srcB.playbackRate.value = 0.91;
    const fMid = ctx.createBiquadFilter();
    fMid.type = 'bandpass';
    fMid.frequency.value = 640;
    fMid.Q.value = 2.0;
    this.crowdFormantMid = fMid;
    const gMid = ctx.createGain();
    gMid.gain.value = 0.36;
    srcB.connect(fMid).connect(gMid).connect(this.crowdSwelGain);
    srcB.start(0, Math.random() * 12);

    // Layer C: Upper vocal presence / excited voices ("ey/ah") with slow drift
    const srcC = ctx.createBufferSource();
    srcC.buffer = this.murmurBuffer;
    srcC.loop = true;
    srcC.playbackRate.value = 1.13;
    const fHigh = ctx.createBiquadFilter();
    fHigh.type = 'bandpass';
    fHigh.frequency.value = 1260;
    fHigh.Q.value = 2.3;
    this.crowdFormantHigh = fHigh;
    const gHigh = ctx.createGain();
    gHigh.gain.value = 0.16;
    srcC.connect(fHigh).connect(gHigh).connect(this.crowdSwelGain);
    srcC.start(0, Math.random() * 12);

    // Slow prime-ratio LFOs keep the crowd feeling organically alive (never static!)
    const lfo1 = ctx.createOscillator();
    lfo1.frequency.value = 0.17;
    const lfo1Amt = ctx.createGain();
    lfo1Amt.gain.value = 70;
    lfo1.connect(lfo1Amt).connect(fMid.frequency);
    lfo1.start();

    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.11;
    const lfo2Amt = ctx.createGain();
    lfo2Amt.gain.value = 110;
    lfo2.connect(lfo2Amt).connect(fHigh.frequency);
    lfo2.start();

    const lfoBreath = ctx.createOscillator();
    lfoBreath.frequency.value = 0.09;
    const lfoBreathAmt = ctx.createGain();
    lfoBreathAmt.gain.value = 0.0;
    lfoBreath.connect(lfoBreathAmt).connect(this.crowdSwelGain.gain);
    lfoBreath.start();

    this.lfoOscs = [lfo1, lfo2, lfoBreath];

    this.crowdSwelGain.connect(crowdHP).connect(crowdLP).connect(this.crowdBus);
    // Ambience bus: crowd + city bed. Ducked and muffled in the suite, so quiet places sound quiet.
    this.ambienceLP = ctx.createBiquadFilter();
    this.ambienceLP.type = 'lowpass';
    this.ambienceLP.frequency.value = 16000;
    this.ambienceGain = ctx.createGain();
    this.ambienceGain.gain.value = 1;
    this.ambienceLP.connect(this.ambienceGain);
    this.ambienceGain.connect(this.masterGain);
    this.crowdBus.connect(this.ambienceLP);
    this.crowdBus.connect(this.reverbSendGain);
    this.crowdBus.gain.value = this.crowdBaseLevel;

    // Distant downtown bed: a low, soft rumble of traffic that drifts up and down on its own
    const citySrc = ctx.createBufferSource();
    citySrc.buffer = this.pinkBuffer;
    citySrc.loop = true;
    citySrc.playbackRate.value = 0.6;
    const cityLP = ctx.createBiquadFilter();
    cityLP.type = 'lowpass';
    cityLP.frequency.value = 280;
    const cityHP = ctx.createBiquadFilter();
    cityHP.type = 'highpass';
    cityHP.frequency.value = 45;
    this.cityGain = ctx.createGain();
    this.cityGain.gain.value = 0.05;
    citySrc.connect(cityHP).connect(cityLP).connect(this.cityGain).connect(this.ambienceLP);
    citySrc.start(0, Math.random() * 2.5);

    // Warm pink-noise rain / breeze bed (much softer & more natural than white noise)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.pinkBuffer;
    rainSrc.loop = true;
    const rainBP = ctx.createBiquadFilter();
    rainBP.type = 'bandpass';
    rainBP.frequency.value = 1100;
    rainBP.Q.value = 0.55;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainBP).connect(this.rainGain).connect(this.ambienceLP);
    rainSrc.start();
  }

  /**
   * Background ballpark life. Events come at irregular gaps, are sparse when the park is thin,
   * and stay well under the bed so they read as far-off fans, not a sound effect on a timer.
   * A separate slow "mood" drifts the bed level so the crowd has lulls and busier spells.
   */
  private startCrowdLifeLoop() {
    if (this.crowdEventTimer !== null) return;
    const tick = () => {
      this.crowdEventTimer = window.setTimeout(tick, 4500 + Math.random() * 11000);
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      const fill = Math.max(0, Math.min(1, (this.crowdBaseLevel - 0.035) / 0.085));
      if (Math.random() > 0.35 + fill * 0.45) return; // often nothing happens
      const r = Math.random();
      if (r < 0.5) {
        this.spawnApplauseBurst(3 + Math.floor(Math.random() * (3 + fill * 6)), 0.035 + fill * 0.04, 1.2 + Math.random());
      } else if (r < 0.94) {
        this.spawnVocalSwell(0.04 + fill * 0.05, 460 + Math.random() * 120, 700 + Math.random() * 200, 1.6 + Math.random());
      } else if (Math.random() < 0.5) {
        this.spawnDistantWoo(0.025 + Math.random() * 0.015);
      } else {
        this.playVendorCall();
      }
    };
    this.crowdEventTimer = window.setTimeout(tick, 3000 + Math.random() * 5000);
    this.startMoodDrift();
    this.startCityLife();
  }

  private stopCrowdLifeLoop() {
    if (this.crowdEventTimer !== null) {
      window.clearTimeout(this.crowdEventTimer);
      this.crowdEventTimer = null;
    }
    if (this.moodTimer !== null) {
      window.clearTimeout(this.moodTimer);
      this.moodTimer = null;
    }
    if (this.cityTimer !== null) {
      window.clearTimeout(this.cityTimer);
      this.cityTimer = null;
    }
  }

  /** The resting crowd level wanders between quiet lulls and busier stretches. */
  private startMoodDrift() {
    if (this.moodTimer !== null) return;
    const drift = () => {
      this.moodTimer = window.setTimeout(drift, 6000 + Math.random() * 12000);
      if (!this.ctx || !this.crowdBus || !this.cityGain) return;
      const now = this.ctx.currentTime;
      // Do not fight a cheer that is still settling
      if (now - this.lastCheerAt < 6) return;
      this.excitement *= 0.5;
      const r = Math.random();
      const mood = r < 0.18 ? 0.45 + Math.random() * 0.2 : r < 0.85 ? 0.75 + Math.random() * 0.25 : 1.05 + Math.random() * 0.15;
      this.crowdBus.gain.setTargetAtTime(this.crowdBaseLevel * mood * (1 + this.excitement * 0.4), now, 2.5 + Math.random() * 3);
      this.cityGain.gain.setTargetAtTime(0.03 + Math.random() * 0.035, now, 4 + Math.random() * 4);
    };
    this.moodTimer = window.setTimeout(drift, 5000);
  }

  /** Rare, far-off cars passing on the streets around the park. */
  private startCityLife() {
    if (this.cityTimer !== null) return;
    const pass = () => {
      this.cityTimer = window.setTimeout(pass, 14000 + Math.random() * 32000);
      if (!this.enabled || !this.ctx || !this.pinkBuffer || !this.ambienceLP) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dur = 3 + Math.random() * 3;
      const src = ctx.createBufferSource();
      src.buffer = this.pinkBuffer;
      src.playbackRate.value = 0.7 + Math.random() * 0.3;
      const bp = ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.setValueAtTime(260, now);
      bp.frequency.linearRampToValueAtTime(520 + Math.random() * 200, now + dur * 0.5);
      bp.frequency.linearRampToValueAtTime(240, now + dur);
      const g = ctx.createGain();
      const peak = 0.03 + Math.random() * 0.03;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + dur * 0.5);
      g.gain.linearRampToValueAtTime(0.0001, now + dur);
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        pan.pan.setValueAtTime(-0.7 * dir, now);
        pan.pan.linearRampToValueAtTime(0.7 * dir, now + dur);
        src.connect(bp).connect(g).connect(pan).connect(this.ambienceLP);
      } else {
        src.connect(bp).connect(g).connect(this.ambienceLP);
      }
      src.start(now, Math.random() * 2);
      src.stop(now + dur + 0.1);
    };
    this.cityTimer = window.setTimeout(pass, 8000 + Math.random() * 12000);
  }

  private spawnApplauseBurst(count: number, vol: number, spreadSec: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const t = now + Math.random() * spreadSec;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      // Distinct palm-cupped handclap resonances (850Hz–2200Hz)
      bp.frequency.value = 880 + Math.random() * 1280;
      bp.Q.value = 2.6 + Math.random() * 2.2;
      const g = ctx.createGain();
      const peak = vol * (0.45 + Math.random() * 0.75);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.032 + Math.random() * 0.032);

      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = (Math.random() * 2 - 1) * 0.85;
        src.connect(bp).connect(g).connect(pan).connect(this.masterGain);
        if (this.reverbSendGain) g.connect(this.reverbSendGain);
      } else {
        src.connect(bp).connect(g).connect(this.masterGain);
      }
      src.start(t);
      src.stop(t + 0.08);
    }
  }

  private spawnVocalSwell(vol: number, startHz: number, peakHz: number, dur: number) {
    if (!this.ctx || !this.masterGain || !this.murmurBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.murmurBuffer;
    src.playbackRate.value = 0.88 + Math.random() * 0.34;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(startHz, now);
    f.frequency.exponentialRampToValueAtTime(peakHz, now + dur * 0.38);
    f.frequency.exponentialRampToValueAtTime(startHz * 0.9, now + dur);
    f.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f).connect(g).connect(this.masterGain);
    if (this.reverbSendGain) g.connect(this.reverbSendGain);
    src.start(now, Math.random() * 2.0);
    src.stop(now + dur + 0.08);
  }

  private spawnDistantWoo(vol: number) {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const base = 420 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.42);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = base * 1.3;
    bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() * 2 - 1) * 0.8;
      osc.connect(bp).connect(g).connect(pan).connect(this.masterGain);
    } else {
      osc.connect(bp).connect(g).connect(this.masterGain);
    }
    if (this.reverbSendGain) g.connect(this.reverbSendGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  // --- Rich Multi-Rank Ballpark Music Sequencer (3 Tracks) ---

  public setMusicVolume(v: number) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.musicGain && this.musicEnabled) this.musicGain.gain.setTargetAtTime(0.4 * this.musicVolume, this.ctx.currentTime, 0.2);
  }

  /** Adaptive intensity: the game raises it for rallies, late innings and big moments. */
  public setMusicIntensity(v: number) {
    this.musicIntensity = Math.max(0, Math.min(1, v));
    if (this.ctx && this.musicLP) this.musicLP.frequency.setTargetAtTime(2200 + this.musicIntensity * 9000, this.ctx.currentTime, 0.8);
  }

  /** Soft detuned pad chord (two saws per note, slow attack, lowpassed). */
  private triggerPad(freqs: number[], startTime: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, startTime);
    out.gain.linearRampToValueAtTime(vol, startTime + Math.min(0.9, dur * 0.35));
    out.gain.setValueAtTime(vol, startTime + dur * 0.7);
    out.gain.linearRampToValueAtTime(0.0001, startTime + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    lp.Q.value = 0.4;
    out.connect(lp).connect(this.musicLP ?? this.musicGain);
    freqs.forEach((f) => {
      [-6, 6].forEach((cents) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = cents;
        const g = ctx.createGain();
        g.gain.value = 0.18 / freqs.length;
        o.connect(g).connect(out);
        o.start(startTime);
        o.stop(startTime + dur + 0.05);
      });
    });
  }

  /** Plucked / electric-piano style tone: sine body with a short FM bite. */
  private triggerKeys(freq: number, startTime: number, dur: number, vol: number, bright = 1) {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const car = ctx.createOscillator();
    car.type = 'sine';
    car.frequency.value = freq;
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.value = freq * 2;
    const modG = ctx.createGain();
    modG.gain.setValueAtTime(freq * 1.4 * bright, startTime);
    modG.gain.exponentialRampToValueAtTime(freq * 0.05, startTime + 0.35);
    mod.connect(modG).connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    car.connect(g).connect(this.musicLP ?? this.musicGain);
    car.start(startTime);
    mod.start(startTime);
    car.stop(startTime + dur + 0.05);
    mod.stop(startTime + dur + 0.05);
  }

  /** Home run stinger: organ run up into a held major chord. */
  public playHomeRunStinger() {
    if (!this.enabled || !this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime + 0.05;
    const wasOff = !this.musicEnabled;
    if (wasOff) this.musicGain.gain.setTargetAtTime(0.4 * this.musicVolume, now, 0.05);
    [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => this.triggerDrawbarOrgan(f, now + i * 0.06, 0.12, 0.13));
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => this.triggerDrawbarOrgan(f, now + 0.42, 1.6, 0.08));
    this.triggerDrumKick(now + 0.42, 0.3);
    if (wasOff) this.musicGain.gain.setTargetAtTime(0, now + 2.4, 0.4);
  }

  private startMusicLoop() {
    if (this.musicTimer !== null || !this.ctx || !this.musicGain) return;

    if (this.musicTrack === 'menu') {
      // Title Theme: D major, I-vi-IV-V with a rising pluck arpeggio and a soft kick (92 bpm, 8th steps)
      const prog = [
        [146.83, 293.66, 369.99, 440.0],
        [123.47, 246.94, 293.66, 369.99],
        [98.0, 196.0, 246.94, 293.66],
        [110.0, 220.0, 277.18, 329.63],
      ];
      const lead = [587.33, 0, 659.25, 739.99, 0, 880, 739.99, 0, 659.25, 0, 587.33, 493.88, 0, 587.33, 0, 0];
      this.musicTimer = window.setInterval(() => {
        if (!this.enabled || !this.musicEnabled || !this.ctx || !this.musicGain) return;
        const now = this.ctx.currentTime;
        const s = this.musicStep % 32;
        const bar = Math.floor(s / 8) % 4;
        const ch = prog[bar];
        if (s % 8 === 0) {
          this.triggerPad(ch.slice(1), now, 2.7, 0.22);
          this.triggerBassNote(ch[0], now, 1.2, 0.24);
        }
        this.triggerKeys(ch[1 + (s % 3)] * 2, now, 0.45, 0.05 + this.musicIntensity * 0.03, 0.6);
        if (this.musicIntensity > 0.35 && s % 4 === 0) this.triggerDrumKick(now, 0.16);
        if (this.musicIntensity > 0.55 && s % 2 === 1) this.triggerHiHat(now, 0.03);
        const m = lead[this.musicStep % 16];
        if (m > 0 && this.musicStep % 64 >= 32) this.triggerKeys(m, now, 0.7, 0.07, 1.1);
        this.musicStep = (this.musicStep + 1) % 64;
      }, 326);
      return;
    }

    if (this.musicTrack === 'office') {
      // Front Office Groove: laid-back 7th chords, soft hats, round bass (78 bpm swing)
      const chords = [
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [164.81, 196.0, 246.94, 293.66], // Em7
        [146.83, 174.61, 220.0, 261.63], // Dm7
        [196.0, 246.94, 293.66, 349.23], // G7
      ];
      this.musicTimer = window.setInterval(() => {
        if (!this.enabled || !this.musicEnabled || !this.ctx || !this.musicGain) return;
        const now = this.ctx.currentTime;
        const s = this.musicStep % 64;
        const bar = Math.floor(s / 16) % 4;
        const ch = chords[bar];
        if (s % 16 === 0 || s % 16 === 10) ch.forEach((f) => this.triggerKeys(f, now, 1.8, 0.045, 0.5));
        if (s % 8 === 0) this.triggerBassNote(ch[0] * 0.5, now, 0.6, 0.22);
        if (s % 8 === 6) this.triggerBassNote(ch[2] * 0.5, now, 0.3, 0.15);
        if (s % 2 === 1) this.triggerHiHat(now, 0.022 + this.musicIntensity * 0.02);
        if (this.musicIntensity > 0.3 && (s % 16 === 0 || s % 16 === 7)) this.triggerDrumKick(now, 0.14);
        if (this.musicIntensity > 0.3 && s % 16 === 8) this.triggerDrumSnare(now, 0.07);
        this.musicStep = (this.musicStep + 1) % 64;
      }, 192);
      return;
    }

    if (this.musicTrack === 'night') {
      // Night Lights: slow A minor pads with a bell melody (70 bpm)
      const prog = [
        [110.0, 220.0, 261.63, 329.63],
        [87.31, 174.61, 220.0, 261.63],
        [130.81, 261.63, 329.63, 392.0],
        [98.0, 196.0, 246.94, 293.66],
      ];
      const bell = [659.25, 0, 0, 587.33, 523.25, 0, 0, 0, 493.88, 0, 523.25, 0, 440.0, 0, 0, 0];
      this.musicTimer = window.setInterval(() => {
        if (!this.enabled || !this.musicEnabled || !this.ctx || !this.musicGain) return;
        const now = this.ctx.currentTime;
        const s = this.musicStep % 32;
        const ch = prog[Math.floor(s / 8) % 4];
        if (s % 8 === 0) {
          this.triggerPad(ch.slice(1), now, 3.6, 0.26);
          this.triggerBassNote(ch[0], now, 2.4, 0.2);
        }
        const b = bell[this.musicStep % 16];
        if (b > 0) this.triggerKeys(b, now, 1.6, 0.06, 1.6);
        if (this.musicIntensity > 0.5 && s % 4 === 0) this.triggerDrumKick(now, 0.12);
        this.musicStep = (this.musicStep + 1) % 64;
      }, 428);
      return;
    }

    if (this.musicTrack === 'funk') {
      // Energetic Stadium Walk-Up Funk (116 BPM feel -> 129ms 16th steps)
      const bass = [
        130.81, 0, 130.81, 155.56, 174.61, 0, 196.0, 0,
        130.81, 0, 155.56, 174.61, 196.0, 0, 233.08, 196.0,
      ];
      const brassStabs: (number[] | null)[] = [
        [261.63, 311.13, 392.0], null, null, null,
        null, null, [261.63, 311.13, 392.0], null,
        null, null, [293.66, 349.23, 440.0], null,
        [233.08, 293.66, 349.23], null, [261.63, 311.13, 392.0], null,
      ];
      this.musicTimer = window.setInterval(() => {
        if (!this.enabled || !this.musicEnabled || !this.ctx || !this.musicGain) return;
        const now = this.ctx.currentTime;
        const s = this.musicStep % 16;
        // Drums: punchy stadium kick, snappy snare, rhythmic claps & hats
        if (s === 0 || s === 6 || s === 8 || s === 10) this.triggerDrumKick(now, 0.34);
        if (s === 4 || s === 12) {
          this.triggerDrumSnare(now, 0.24);
          this.spawnApplauseBurst(3, 0.14, 0.03);
        }
        if (s % 2 === 0) this.triggerHiHat(now, s % 4 === 2 ? 0.12 : 0.07);
        // Funky bassline
        if (bass[s] > 0) this.triggerBassNote(bass[s], now, 0.18, 0.3);
        // Brass stabs
        const stab = brassStabs[s];
        if (stab) {
          stab.forEach((f) => this.triggerDrawbarOrgan(f, now, 0.18, 0.095));
        }
        this.musicStep = (this.musicStep + 1) % 16;
      }, 148);
      return;
    }

    if (this.musicTrack === 'stretch') {
      // Joyful 7th-Inning Waltz (Take Me Out to the Ballgame inspired, 3/4 groove!)
      const waltzChords = [
        [261.63, 329.63, 392.0], // C
        [261.63, 329.63, 392.0], // C
        [349.23, 440.0, 523.25], // F
        [293.66, 392.0, 493.88], // G
      ];
      const waltzMel = [
        261.63, 0, 523.25, 440.0, 392.0, 329.63,
        392.0, 0, 0, 293.66, 0, 0,
        261.63, 0, 523.25, 440.0, 392.0, 329.63,
        392.0, 0, 440.0, 493.88, 523.25, 0,
      ];
      this.musicTimer = window.setInterval(() => {
        if (!this.enabled || !this.musicEnabled || !this.ctx || !this.musicGain) return;
        const now = this.ctx.currentTime;
        const s = this.musicStep % waltzMel.length;
        const bar = Math.floor(s / 6) % waltzChords.length;
        const beat = s % 3;
        if (beat === 0) {
          this.triggerBassNote(waltzChords[bar][0] * 0.5, now, 0.34, 0.24);
          this.triggerDrumKick(now, 0.22);
        } else {
          waltzChords[bar].forEach((f) => this.triggerDrawbarOrgan(f, now, 0.16, 0.06));
          if (beat === 1) this.spawnApplauseBurst(2, 0.08, 0.03);
        }
        const m = waltzMel[s];
        if (m > 0) this.triggerDrawbarOrgan(m, now, 0.34, 0.16);
        this.musicStep = (this.musicStep + 1) % waltzMel.length;
      }, 255);
      return;
    }

    // Default: Classic Multi-Rank Hammond Drawbar Ballpark Organ with Swing Rhythm
    const chords = [
      [261.63, 329.63, 392.0, 523.25], // C
      [349.23, 440.0, 523.25, 698.46], // F
      [293.66, 392.0, 493.88, 587.33], // G7
      [261.63, 329.63, 392.0, 659.25], // Cmaj7
    ];
    const melody = [
      523.25, 0, 587.33, 659.25, 523.25, 392.0, 440.0, 0,
      698.46, 0, 659.25, 587.33, 523.25, 440.0, 392.0, 0,
      392.0, 493.88, 587.33, 0, 659.25, 587.33, 493.88, 0,
      523.25, 659.25, 783.99, 659.25, 523.25, 0, 0, 0,
    ];
    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || !this.musicEnabled || !this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % melody.length;
      const chordIdx = Math.floor(step / 8) % chords.length;

      // Walking bassline + kick/brush rhythm
      if (step % 2 === 0) {
        const bassNote = chords[chordIdx][(step / 2) % 4] * 0.5;
        this.triggerBassNote(bassNote, now, 0.25, 0.26);
        if (step % 4 === 0) this.triggerDrumKick(now, 0.2);
        else this.triggerDrumSnare(now, 0.1);
      }
      if (step % 2 === 1) {
        this.triggerHiHat(now, 0.055);
      }
      // Lush sustained Hammond chord pad on downbeat
      if (step % 8 === 0) {
        chords[chordIdx].slice(0, 3).forEach((freq) => {
          this.triggerDrawbarOrgan(freq, now, 1.35, 0.055);
        });
      }
      // Lead drawbar organ melody
      const melFreq = melody[step];
      if (melFreq > 0) {
        this.triggerDrawbarOrgan(melFreq, now, 0.24, 0.145);
      }
      this.musicStep = (this.musicStep + 1) % melody.length;
    }, 220);
  }

  /** Rich 3-harmonic Hammond drawbar organ note with subtle rotary shimmer */
  private triggerDrawbarOrgan(freq: number, startTime: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.001, startTime);
    out.gain.linearRampToValueAtTime(vol, startTime + 0.018);
    out.gain.setValueAtTime(vol * 0.86, startTime + dur * 0.65);
    out.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    out.connect(lp).connect((this.musicLP ?? this.musicGain));

    // Drawbars: 8' (fundamental), 4' (octave), 2-2/3' (fifth)
    const harmonics: [number, number, OscillatorType][] = [
      [1.0, 0.58, 'triangle'],
      [2.0, 0.26, 'sine'],
      [3.0, 0.11, 'sine'],
    ];
    harmonics.forEach(([mult, weight, type]) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * mult + (mult === 2 ? 0.8 : 0); // subtle Leslie chorus detune
      const hg = ctx.createGain();
      hg.gain.value = weight;
      osc.connect(hg).connect(out);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.04);
    });
  }

  private triggerBassNote(freq: number, startTime: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.02, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.04);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 440;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(lp).connect(g).connect((this.musicLP ?? this.musicGain));
    osc.start(startTime);
    osc.stop(startTime + dur + 0.04);
  }

  private triggerDrumKick(startTime: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, startTime);
    osc.frequency.exponentialRampToValueAtTime(44, startTime + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.16);
    osc.connect(g).connect((this.musicLP ?? this.musicGain));
    osc.start(startTime);
    osc.stop(startTime + 0.18);
  }

  private triggerDrumSnare(startTime: number, vol: number) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.09);
    n.connect(bp).connect(g).connect((this.musicLP ?? this.musicGain));
    n.start(startTime);
    n.stop(startTime + 0.1);
  }

  private triggerHiHat(startTime: number, vol: number) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.04);
    n.connect(hp).connect(g).connect((this.musicLP ?? this.musicGain));
    n.start(startTime);
    n.stop(startTime + 0.05);
  }

  private stopMusicLoop() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  // --- Crowd Level & Environmental Controls ---

  public setCrowdBaseLevel(fillPct: number) {
    this.crowdBaseLevel = 0.035 + Math.max(0, Math.min(1, fillPct)) * 0.085;
    if (this.ctx && this.crowdBus) {
      this.crowdBus.gain.setTargetAtTime(this.crowdBaseLevel, this.ctx.currentTime, 0.55);
    }
  }

  public setRainLevel(level: number) {
    if (!this.ctx || !this.rainGain) return;
    this.rainGain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.2, this.ctx.currentTime, 0.35);
  }

  // --- Rich Layered Baseball Sound Effects ---

  public playPitchWhoosh() {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1650, now);
    f.frequency.exponentialRampToValueAtTime(340, now + 0.19);
    f.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    n.connect(f).connect(g).connect(this.masterGain);
    n.start(now, Math.random() * 1.2);
    n.stop(now + 0.23);
  }

  public playMittPop() {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Deep leather pocket thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.085);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.72, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(og).connect(this.masterGain);
    if (this.reverbSendGain) og.connect(this.reverbSendGain);
    osc.start(now);
    osc.stop(now + 0.11);

    // Crisp leather slap transient
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100;
    f.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.44, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    n.connect(f).connect(g).connect(this.masterGain);
    n.start(now);
    n.stop(now + 0.06);
  }

  /** Realistic 3-layer sweet-spot ash/maple bat CRACK with stadium slapback echo */
  public playBatCrack(power = 0.85, quality: 'barrel' | 'jammed' | 'tip' = power >= 0.78 ? 'barrel' : power <= 0.5 ? 'jammed' : 'barrel') {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = Math.max(0.4, Math.min(1.0, power));
    // Every crack is a little different; jammed swings thud and buzz, off-the-end swings click thin
    const vary = 0.94 + Math.random() * 0.12;
    if (quality === 'jammed' || quality === 'tip') {
      const thin = quality === 'tip';
      const o = ctx.createOscillator();
      o.type = thin ? 'square' : 'triangle';
      o.frequency.setValueAtTime((thin ? 1450 : 240) * vary, now);
      o.frequency.exponentialRampToValueAtTime(thin ? 700 : 90, now + (thin ? 0.03 : 0.12));
      const g = ctx.createGain();
      g.gain.setValueAtTime(thin ? 0.22 : 0.6 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (thin ? 0.05 : 0.16));
      o.connect(g).connect(this.masterGain);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      o.start(now);
      o.stop(now + 0.18);
      if (!thin) {
        // the sting of a jammed bat: a low wooden buzz
        const bz = ctx.createOscillator();
        bz.type = 'sawtooth';
        bz.frequency.value = 62 * vary;
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.09, now + 0.01);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        const bl = ctx.createBiquadFilter();
        bl.type = 'lowpass';
        bl.frequency.value = 380;
        bz.connect(bl).connect(bg).connect(this.masterGain);
        bz.start(now);
        bz.stop(now + 0.24);
      }
      return;
    }

    // Layer 1: Hollow barrel wood resonance
    const wood = ctx.createOscillator();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime((660 + vol * 160) * vary, now);
    wood.frequency.exponentialRampToValueAtTime(195, now + 0.065);
    const woodG = ctx.createGain();
    woodG.gain.setValueAtTime(0.85 * vol, now);
    woodG.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    wood.connect(woodG).connect(this.masterGain);
    if (this.reverbSendGain) woodG.connect(this.reverbSendGain);
    wood.start(now);
    wood.stop(now + 0.1);

    // Layer 2: High sweet-spot snap ("CRACK!")
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const snapBP = ctx.createBiquadFilter();
    snapBP.type = 'bandpass';
    snapBP.frequency.value = (2350 + vol * 550) * vary;
    snapBP.Q.value = 2.8;
    const snapG = ctx.createGain();
    snapG.gain.setValueAtTime(0.95 * vol, now);
    snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    snap.connect(snapBP).connect(snapG).connect(this.masterGain);
    if (this.reverbSendGain) snapG.connect(this.reverbSendGain);
    snap.start(now);
    snap.stop(now + 0.055);

    // Layer 3: Solid ball compression thud
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(195, now);
    body.frequency.exponentialRampToValueAtTime(64, now + 0.07);
    const bodyG = ctx.createGain();
    bodyG.gain.setValueAtTime(0.62 * vol, now);
    bodyG.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    body.connect(bodyG).connect(this.masterGain);
    body.start(now);
    body.stop(now + 0.09);

    // Immediate surprised crowd intake on big contact
    if (vol >= 0.78) {
      window.setTimeout(() => this.spawnVocalSwell(0.28 * vol, 480, 1120, 0.9), 90);
    }
  }

  public playFoulPing() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1580, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g).connect(this.masterGain);
    if (this.reverbSendGain) g.connect(this.reverbSendGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playWallThud() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.7, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(g).connect(this.masterGain);
    if (this.reverbSendGain) g.connect(this.reverbSendGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  /**
   * A formant-synthesized shout so umpire calls sound like a voice, not a beep:
   * a buzzy source through three vowel filters that glide between vowels.
   */
  private shout(vowels: [number, number, number][], pitch: [number, number], dur: number, vol: number, dest?: AudioNode, consonant = 0) {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.01;
    const src = ctx.createOscillator();
    src.type = 'sawtooth';
    src.frequency.setValueAtTime(pitch[0], now);
    src.frequency.linearRampToValueAtTime(pitch[1], now + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.04);
    env.gain.setValueAtTime(vol, now + dur * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    const out = dest ?? this.masterGain;
    [0, 1, 2].forEach((k) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = k === 0 ? 6 : 9;
      vowels.forEach((v, i) => {
        const t = now + (i / Math.max(1, vowels.length - 1)) * dur * 0.8;
        if (i === 0) bp.frequency.setValueAtTime(v[k], t);
        else bp.frequency.linearRampToValueAtTime(v[k], t);
      });
      const g = ctx.createGain();
      g.gain.value = k === 0 ? 1 : k === 1 ? 0.6 : 0.3;
      src.connect(bp).connect(g).connect(env);
    });
    env.connect(out);
    if (this.reverbSendGain) env.connect(this.reverbSendGain);
    src.start(now);
    src.stop(now + dur + 0.05);
    if (consonant > 0 && this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3800;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(consonant, now - 0.005);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      n.connect(hp).connect(ng).connect(out);
      n.start(now - 0.005);
      n.stop(now + 0.08);
    }
  }

  /** Far-off vendor call, muffled through the crowd bus so it sits behind the action. */
  public playVendorCall() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastVendorAt < 30) return;
    this.lastVendorAt = now;
    const p = 150 + Math.random() * 40;
    this.shout([[700, 1200, 2500], [500, 1700, 2500], [450, 800, 2800]], [p * 1.25, p], 0.75, 0.05, this.ambienceLP ?? undefined, 0);
  }

  /** PA chime before announcements: four soft bell tones. */
  public playPaChime() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [659.25, 523.25, 587.33, 392.0].forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const o2 = this.ctx!.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * 2.76;
      const g = this.ctx!.createGain();
      const t = now + i * 0.42;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      const g2 = this.ctx!.createGain();
      g2.gain.value = 0.18;
      o.connect(g);
      o2.connect(g2).connect(g);
      g.connect(this.masterGain!);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      o.start(t);
      o2.start(t);
      o.stop(t + 1.5);
      o2.stop(t + 1.5);
    });
  }

  public playUmpireCall(kind: 'strike' | 'out' | 'safe') {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    // "Stee-rike!", "Out!", "Safe!" as formant shouts, pitch varied per call
    const p = 118 + Math.random() * 22;
    if (kind === 'strike') this.shout([[300, 2300, 3000], [270, 2300, 3000], [750, 1450, 2600], [400, 2000, 2550]], [p * 1.35, p * 0.95], 0.62, 0.11, undefined, 0.12);
    else if (kind === 'out') this.shout([[650, 1100, 2500], [700, 1000, 2400], [350, 800, 2400]], [p * 1.3, p * 0.85], 0.42, 0.11);
    else this.shout([[650, 1700, 2500], [450, 2000, 2600]], [p * 1.25, p], 0.48, 0.1, undefined, 0.14);
  }

  /** Realistic erupting stadium crowd roar + layered clapping shower + airhorn on HRs */
  public playCheer(intensity = 0.65) {
    if (!this.enabled || !this.ctx || !this.crowdBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Back-to-back cheers come out smaller; each one varies a little so none sound identical
    const sinceLast = now - this.lastCheerAt;
    const repeatDamp = sinceLast < 3 ? 0.55 : sinceLast < 8 ? 0.8 : 1;
    this.lastCheerAt = now;
    const amt = Math.max(0.2, Math.min(1.0, intensity)) * repeatDamp * (0.85 + Math.random() * 0.25);
    this.excitement = Math.min(1, this.excitement + amt * 0.5);

    // Lift the bed, then let it settle back slowly like a real crowd does
    this.crowdBus.gain.cancelScheduledValues(now);
    this.crowdBus.gain.setTargetAtTime(this.crowdBaseLevel + amt * 0.26, now, 0.2);
    this.crowdBus.gain.setTargetAtTime(this.crowdBaseLevel * (1 + this.excitement * 0.25), now + 1.8 + amt * 1.4, 1.6);
    if (this.crowdFormantMid) {
      this.crowdFormantMid.frequency.setTargetAtTime(840 + amt * 220, now, 0.25);
      this.crowdFormantMid.frequency.setTargetAtTime(640, now + 2.5, 1.1);
    }
    if (this.crowdFormantHigh) {
      this.crowdFormantHigh.frequency.setTargetAtTime(1620 + amt * 260, now, 0.25);
      this.crowdFormantHigh.frequency.setTargetAtTime(1260, now + 2.5, 1.1);
    }

    // Layered human roar swells
    this.spawnVocalSwell(0.22 * amt, 420, 900 + Math.random() * 160, 1.9 + Math.random() * 0.6);
    window.setTimeout(() => this.spawnVocalSwell(0.15 * amt, 520, 1100, 1.7), 140 + Math.random() * 120);

    // Authentic stereo handclap shower (sounds like real hands erupting!)
    this.spawnApplauseBurst(Math.round(10 + amt * 16), 0.16 * amt, 2.0 + Math.random() * 0.8);

    // Excited fan "woo!" voices scattered through the roar
    if (Math.random() < 0.5) this.spawnDistantWoo(0.05 * amt);
    if (amt >= 0.72) {
      window.setTimeout(() => this.spawnDistantWoo(0.05 * amt), 300 + Math.random() * 300);
      window.setTimeout(() => this.spawnApplauseBurst(10, 0.12 * amt, 1.6), 900 + Math.random() * 400);
    }
    // Stadium celebratory horn on home runs / sellouts
    if (amt >= 0.92) {
      this.playStadiumHorn();
    }
  }

  public playStadiumHorn() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Deep stadium celebration horn blast (detuned pair)
    [130.81, 196.0, 261.63].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = i === 0 ? 520 : 980;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.08, now + 0.08);
      g.gain.setValueAtTime(i === 0 ? 0.14 : 0.07, now + 0.65);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(lp).connect(g).connect(this.masterGain);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      osc.start(now);
      osc.stop(now + 1.2);
    });
  }

  public playCrowdGasp() {
    if (!this.enabled || !this.ctx) return;
    this.spawnVocalSwell(0.32, 340, 860, 0.72);
  }

  public playBoo() {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.murmurBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.murmurBuffer;
    src.playbackRate.value = 0.72;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(340, now);
    f.frequency.exponentialRampToValueAtTime(205, now + 1.1);
    f.Q.value = 2.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
    src.connect(f).connect(g).connect(this.masterGain);
    if (this.reverbSendGain) g.connect(this.reverbSendGain);
    src.start(now);
    src.stop(now + 1.4);
  }

  public playFireworkBoom() {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1) Quick ascending mortar whistle
    const wh = ctx.createOscillator();
    wh.type = 'sine';
    wh.frequency.setValueAtTime(620, now);
    wh.frequency.exponentialRampToValueAtTime(2150, now + 0.34);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.06, now + 0.06);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    wh.connect(wg).connect(this.masterGain);
    wh.start(now);
    wh.stop(now + 0.38);

    // 2) Deep booming detonation
    const boomT = now + 0.38;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, boomT);
    sub.frequency.exponentialRampToValueAtTime(32, boomT + 0.55);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.65, boomT);
    sg.gain.exponentialRampToValueAtTime(0.001, boomT + 0.7);
    sub.connect(sg).connect(this.masterGain);
    if (this.reverbSendGain) sg.connect(this.reverbSendGain);
    sub.start(boomT);
    sub.stop(boomT + 0.75);

    // 3) Burst whoosh + sparkling crackle pops
    const burst = ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;
    const blp = ctx.createBiquadFilter();
    blp.type = 'lowpass';
    blp.frequency.setValueAtTime(1400, boomT);
    blp.frequency.exponentialRampToValueAtTime(240, boomT + 0.7);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.45, boomT);
    bg.gain.exponentialRampToValueAtTime(0.001, boomT + 0.75);
    burst.connect(blp).connect(bg).connect(this.masterGain);
    if (this.reverbSendGain) bg.connect(this.reverbSendGain);
    burst.start(boomT);
    burst.stop(boomT + 0.8);

    for (let i = 0; i < 8; i++) {
      const ct = boomT + 0.16 + Math.random() * 0.55;
      const cn = ctx.createBufferSource();
      cn.buffer = this.noiseBuffer;
      const chp = ctx.createBiquadFilter();
      chp.type = 'highpass';
      chp.frequency.value = 3400 + Math.random() * 2000;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.11, ct);
      cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.03);
      cn.connect(chp).connect(cg).connect(this.masterGain);
      cn.start(ct);
      cn.stop(ct + 0.04);
    }
  }

  public playSceneWhoosh() {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(260, now);
    f.frequency.exponentialRampToValueAtTime(1600, now + 0.14);
    f.frequency.exponentialRampToValueAtTime(320, now + 0.36);
    f.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    n.connect(f).connect(g).connect(this.masterGain);
    if (this.reverbSendGain) g.connect(this.reverbSendGain);
    n.start(now, Math.random());
    n.stop(now + 0.42);
  }

  public playStoryStinger() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Warm cinematic broadcast brass/bell chord (Cmaj9 shimmer)
    const freqs = [261.63, 329.63, 392.0, 493.88, 587.33];
    freqs.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      const start = now + i * 0.055;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.095, start + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.95);
      osc.connect(g).connect(this.masterGain);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      osc.start(start);
      osc.stop(start + 1.0);
    });
  }

  public playTrafficHorn() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastHornAt < 25) return; // a horn now and then, never a pattern
    this.lastHornAt = now;
    const far = 0.4 + Math.random() * 0.6;
    const len = 0.18 + Math.random() * 0.3;
    [358, 454].forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520 + (1 - far) * 300;
      const g = this.ctx.createGain();
      const v = 0.02 * (1.2 - far);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(v, now + 0.03);
      g.gain.setValueAtTime(v, now + len);
      g.gain.exponentialRampToValueAtTime(0.001, now + len + 0.14);
      osc.connect(filter).connect(g).connect(this.masterGain);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      osc.start(now);
      osc.stop(now + len + 0.16);
    });
  }

  public playReplayStinger() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    this.playSceneWhoosh();
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.14, now + i * 0.045 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.26);
      osc.connect(g).connect(this.masterGain);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.28);
    });
  }

  public playThunder() {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.pinkBuffer) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.pinkBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(165, now);
    f.frequency.exponentialRampToValueAtTime(42, now + 2.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.95, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
    n.connect(f).connect(g).connect(this.masterGain);
    n.start(now);
    n.stop(now + 2.9);
  }

  public playOrganCharge() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes: [number, number, number][] = [
      [392.0, 0.0, 0.13],
      [523.25, 0.14, 0.13],
      [659.25, 0.28, 0.13],
      [783.99, 0.42, 0.24],
      [659.25, 0.68, 0.12],
      [783.99, 0.82, 0.58],
    ];
    notes.forEach(([freq, offset, dur]) => {
      if (!this.ctx || !this.masterGain) return;
      const out = this.ctx.createGain();
      out.gain.setValueAtTime(0.001, now + offset);
      out.gain.linearRampToValueAtTime(0.18, now + offset + 0.02);
      out.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      out.connect(this.masterGain);
      if (this.reverbSendGain) out.connect(this.reverbSendGain);

      [1.0, 2.0].forEach((mult, idx) => {
        const osc = this.ctx!.createOscillator();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.value = freq * mult;
        const lp = this.ctx!.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1950;
        const hg = this.ctx!.createGain();
        hg.gain.value = idx === 0 ? 0.68 : 0.34;
        osc.connect(lp).connect(hg).connect(out);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.05);
      });
    });
    window.setTimeout(() => this.playCheer(0.62), 1080);
  }

  public playChime() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [880, 1174.66, 1318.51].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now + i * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.34);
      osc.connect(g).connect(this.masterGain);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.36);
    });
  }

  public setSuiteAmbience(inSuite: boolean) {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    this.ambienceGain?.gain.setTargetAtTime(inSuite ? 0.35 : 1, now, 0.6);
    this.ambienceLP?.frequency.setTargetAtTime(inSuite ? 900 : 16000, now, 0.4);
  }

  public playWalkieAlert() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [1180, 1540, 1180].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.055, now + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.055);
      osc.connect(lp).connect(g).connect(this.masterGain);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.065);
    });
  }

  public playLevelUpFanfare() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = i < 3 ? 'triangle' : 'sawtooth';
      osc.frequency.value = freq;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      const g = this.ctx.createGain();
      const t = now + i * 0.075;
      const dur = i === notes.length - 1 ? 0.65 : 0.24;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(i === notes.length - 1 ? 0.16 : 0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(lp).connect(g).connect(this.masterGain);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });
  }

  /** Short original organ riffs for batter walk-ups; index picks the riff. */
  public playWalkupRiff(index = 0) {
    if (!this.enabled || !this.ctx || !this.musicGain) return;
    const riffs: [number, number, number][][] = [
      [[293.66, 0, 0.14], [369.99, 0.16, 0.14], [440, 0.32, 0.14], [587.33, 0.48, 0.4], [554.37, 0.92, 0.12], [587.33, 1.06, 0.5]],
      [[392, 0, 0.1], [392, 0.12, 0.1], [466.16, 0.24, 0.2], [392, 0.48, 0.1], [349.23, 0.6, 0.1], [392, 0.72, 0.5]],
      [[261.63, 0, 0.2], [329.63, 0.2, 0.2], [392, 0.4, 0.2], [493.88, 0.6, 0.2], [523.25, 0.8, 0.6]],
      [[220, 0, 0.12], [261.63, 0.14, 0.12], [293.66, 0.28, 0.12], [329.63, 0.42, 0.12], [392, 0.56, 0.24], [329.63, 0.84, 0.12], [392, 0.98, 0.5]],
      [[329.63, 0, 0.12], [392, 0.13, 0.12], [493.88, 0.26, 0.14], [659.25, 0.42, 0.34]],
    ];
    const r = riffs[((index % riffs.length) + riffs.length) % riffs.length];
    const now = this.ctx.currentTime + 0.05;
    const wasOff = !this.musicEnabled;
    if (wasOff && this.musicGain) this.musicGain.gain.setTargetAtTime(0.4 * this.musicVolume, now, 0.05);
    r.forEach(([f, t, d]) => this.triggerDrawbarOrgan(f, now + t, d + 0.05, 0.16));
    this.triggerBassNote(r[0][0] * 0.5, now, 0.5, 0.2);
    if (wasOff && this.musicGain) this.musicGain.gain.setTargetAtTime(0, now + 1.8, 0.3);
  }

  public playCutsceneSwoosh() {
    this.playSceneWhoosh();
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.45);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playFireworksLaunch() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 + Math.random() * 120, now);
    osc.frequency.exponentialRampToValueAtTime(1450 + Math.random() * 350, now + 0.36);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g).connect(this.masterGain);
    if (this.reverbSendGain) g.connect(this.reverbSendGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playStrikeoutPunch() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public triggerRallyClap() {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    [0, 0.14, 0.28, 0.52, 0.66].forEach((offset) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1650;
      bp.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
      src.connect(bp).connect(g).connect(this.masterGain);
      if (this.reverbSendGain) g.connect(this.reverbSendGain);
      src.start(now + offset);
      src.stop(now + offset + 0.075);
    });
  }

  public dispose() {
    this.stopMusicLoop();
    this.stopCrowdLifeLoop();
    this.lfoOscs.forEach((o) => {
      try {
        o.stop();
      } catch {
        // ignore
      }
    });
    this.lfoOscs = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
