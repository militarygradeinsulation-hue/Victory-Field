export type CommentatorPersona = 'pbp' | 'analyst' | 'hint';

export type VoiceEngineStatus = 'human-ai' | 'browser-fallback' | 'muted' | 'error';

export type VoiceStylePreset =
  | 'Warm Broadcaster'
  | 'Excited Play-by-Play'
  | 'Calm Advisor'
  | 'Crisp Analyst';

export const VOICE_STYLE_PROMPTS: Record<VoiceStylePreset, string> = {
  'Warm Broadcaster': 'Warm, natural, friendly minor-league baseball radio broadcaster with relaxed human cadence',
  'Excited Play-by-Play': 'Energetic, joyful baseball announcer calling a thrilling live stadium moment naturally',
  'Calm Advisor': 'Calm, encouraging, conversational executive mentor speaking naturally and clearly',
  'Crisp Analyst': 'Articulate, insightful sports business analyst with natural pacing and warmth',
};

export const AVAILABLE_AI_VOICES = [
  { id: 'Fenrir', label: 'Fenrir', role: 'Warm Play-by-Play' },
  { id: 'Puck', label: 'Puck', role: 'Upbeat Host' },
  { id: 'Kore', label: 'Kore', role: 'Clear Analyst' },
  { id: 'Zephyr', label: 'Zephyr', role: 'Calm Advisor' },
  { id: 'Charon', label: 'Charon', role: 'Classic Booth Baritone' },
] as const;

export interface CommentaryLine {
  id: number;
  speaker: string;
  persona: CommentatorPersona;
  text: string;
  ts: number;
}

const PERSONA_NAMES: Record<CommentatorPersona, string> = {
  pbp: 'Jack (Play-by-Play)',
  analyst: 'Maya (Ops Analyst)',
  hint: 'Suite Advisor',
};

const DEFAULT_PERSONA_VOICE: Record<CommentatorPersona, string> = {
  pbp: 'Fenrir',
  analyst: 'Kore',
  hint: 'Zephyr',
};

/**
 * Dual-booth ballpark commentator powered by server-side Gemini 3.8 Human TTS
 * (/api/tts) with intelligent natural-voice browser fallback when offline or
 * rate-limited.
 */
export class BallparkCommentator {
  private voiceEnabled = false;
  private counter = 0;
  private lastSpokenAt = 0;
  private onCaption?: (line: CommentaryLine) => void;
  private onStatus?: (status: VoiceEngineStatus, detail?: string) => void;
  private currentAudio: HTMLAudioElement | null = null;
  private currentObjectUrl: string | null = null;
  private abortController: AbortController | null = null;
  private clipCache = new Map<string, string>(); // key -> base64 wav
  private personaVoices: Record<CommentatorPersona, string> = { ...DEFAULT_PERSONA_VOICE };
  private stylePreset: VoiceStylePreset = 'Warm Broadcaster';
  private activeEngineStatus: VoiceEngineStatus = 'muted';

  constructor(
    onCaption?: (line: CommentaryLine) => void,
    onStatus?: (status: VoiceEngineStatus, detail?: string) => void,
  ) {
    this.onCaption = onCaption;
    this.onStatus = onStatus;
  }

  public setOnCaption(cb: (line: CommentaryLine) => void) {
    this.onCaption = cb;
  }

  public setOnStatus(cb: (status: VoiceEngineStatus, detail?: string) => void) {
    this.onStatus = cb;
  }

  public setVoiceEnabled(on: boolean) {
    this.voiceEnabled = on;
    if (!on) {
      this.cancel();
      this.emitStatus('muted');
    } else {
      this.emitStatus('human-ai');
    }
  }

  public isVoiceEnabled() {
    return this.voiceEnabled;
  }

  public getStatus(): VoiceEngineStatus {
    return this.activeEngineStatus;
  }

  public getConfig() {
    return {
      personaVoices: { ...this.personaVoices },
      stylePreset: this.stylePreset,
    };
  }

  public setVoiceForPersona(persona: CommentatorPersona, voiceId: string) {
    this.personaVoices[persona] = voiceId;
  }

  public setStylePreset(preset: VoiceStylePreset) {
    this.stylePreset = preset;
  }

  private emitStatus(status: VoiceEngineStatus, detail?: string) {
    this.activeEngineStatus = status;
    this.onStatus?.(status, detail);
  }

  public cancel() {
    try {
      this.abortController?.abort();
      this.abortController = null;
      if (this.currentAudio) {
        this.currentAudio.pause();
        this.currentAudio.src = '';
        this.currentAudio = null;
      }
      if (this.currentObjectUrl) {
        URL.revokeObjectURL(this.currentObjectUrl);
        this.currentObjectUrl = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore cleanup errors
    }
  }

  public speak(
    text: string,
    persona: CommentatorPersona = 'pbp',
    opts?: { priority?: boolean; speakNow?: boolean },
  ) {
    const clean = text.trim();
    if (!clean) return;

    this.counter += 1;
    this.onCaption?.({
      id: this.counter,
      speaker: PERSONA_NAMES[persona],
      persona,
      text: clean,
      ts: Date.now(),
    });

    if (!this.voiceEnabled && !opts?.speakNow) return;

    const now = Date.now();
    if (!opts?.priority && now - this.lastSpokenAt < 3400) return;
    this.lastSpokenAt = now;

    void this.playHumanOrFallback(clean, persona, Boolean(opts?.priority));
  }

  public speakHint(text: string) {
    this.speak(text, 'hint', { priority: true, speakNow: this.voiceEnabled });
  }

  public async previewLine(text: string, persona: CommentatorPersona, overrideVoice?: string) {
    const clean = text.trim();
    if (!clean) return;
    await this.playHumanOrFallback(clean, persona, true, overrideVoice);
  }

  private async playHumanOrFallback(
    text: string,
    persona: CommentatorPersona,
    priority: boolean,
    overrideVoice?: string,
  ) {
    if (priority) {
      this.cancel();
    }

    const voice = overrideVoice || this.personaVoices[persona] || DEFAULT_PERSONA_VOICE[persona];
    const style =
      persona === 'hint'
        ? VOICE_STYLE_PROMPTS['Calm Advisor']
        : persona === 'analyst'
          ? VOICE_STYLE_PROMPTS['Crisp Analyst']
          : VOICE_STYLE_PROMPTS[this.stylePreset];
    const cacheKey = `${voice}|${style}|${text}`;

    try {
      let base64 = this.clipCache.get(cacheKey);
      let mimeType = 'audio/wav';

      if (!base64) {
        const ac = new AbortController();
        this.abortController = ac;
        const resp = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, persona, voice, style }),
          signal: ac.signal,
        });
        if (!resp.ok) {
          const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || `HTTP ${resp.status}`);
        }
        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) throw new Error('No audio returned');
        base64 = data.audioBase64;
        mimeType = data.mimeType || 'audio/wav';
        // Cap in-memory audio cache at 24 clips
        if (this.clipCache.size >= 24) {
          const firstKey = this.clipCache.keys().next().value;
          if (firstKey) this.clipCache.delete(firstKey);
        }
        this.clipCache.set(cacheKey, base64);
      }

      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.volume = 0.92;
      this.currentAudio = audio;
      this.currentObjectUrl = url;
      audio.onended = () => {
        if (this.currentObjectUrl === url) {
          URL.revokeObjectURL(url);
          this.currentObjectUrl = null;
          this.currentAudio = null;
        }
      };
      this.emitStatus('human-ai', `${voice} · ${this.stylePreset}`);
      await audio.play();
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'AI voice unavailable';
      this.emitStatus('browser-fallback', msg);
      this.speakBrowserFallback(text, persona, priority);
    }
  }

  private speakBrowserFallback(text: string, persona: CommentatorPersona, priority: boolean) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      if (priority) window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const english = voices.filter((v) => /^en[-_]/i.test(v.lang));
      // Strongly prefer neural/natural/Google/Samantha voices over robotic defaults
      const rank = (name: string) => {
        if (/natural|neural|aria|ava|guy|andrew|emma/i.test(name)) return 4;
        if (/google us english/i.test(name)) return 3;
        if (/samantha|daniel|karen|moira|alex|serena/i.test(name)) return 2;
        if (/espeak|festival|compact/i.test(name)) return -2;
        return 1;
      };
      const sorted = [...english].sort((a, b) => rank(b.name) - rank(a.name));
      if (sorted.length > 0) {
        utter.voice =
          persona === 'analyst' && sorted[1] ? sorted[1] : sorted[0];
      }
      utter.rate = persona === 'pbp' ? 1.0 : persona === 'analyst' ? 0.96 : 0.94;
      utter.pitch = persona === 'pbp' ? 0.97 : persona === 'analyst' ? 1.04 : 0.99;
      utter.volume = 0.88;
      window.speechSynthesis.speak(utter);
    } catch {
      // browser blocked speech
    }
  }
}
