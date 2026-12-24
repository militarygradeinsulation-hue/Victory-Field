import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { BookOpen, Play, Upload, Volume2, VolumeX } from 'lucide-react';
import { IndyOriginalCrest } from './SvgAssets';
import {
  fadeOutAndStopAudio,
  resolveIntroAudioSource,
  saveCustomIntroAudio,
  type IntroAudioSource,
} from '../engine/introAudio';

const INTRO_HERO_SRC = '/assets/aistudio/31735311-8ec7-4087-a0a4-f5239c23d4a5_33b33f9d.png';

interface AnimatedIntroSplashProps {
  open: boolean;
  hasSeenStory: boolean;
  reducedMotion: boolean;
  onPlay: () => void;
  onOpenStory: () => void;
  onSkip: () => void;
  onEnableAudio?: () => void;
}

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

export function AnimatedIntroSplash({
  open,
  hasSeenStory,
  reducedMotion,
  onPlay,
  onOpenStory,
  onSkip,
  onEnableAudio,
}: AnimatedIntroSplashProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const introAudioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exiting, setExiting] = useState(false);
  const [exitAction, setExitAction] = useState<'play' | 'story' | 'skip' | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [soundPrimed, setSoundPrimed] = useState(false);
  const [introMuted, setIntroMuted] = useState(false);
  const [introTrack, setIntroTrack] = useState<IntroAudioSource | null>(null);
  const [introPlaying, setIntroPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [phaseReady, setPhaseReady] = useState(false);

  const tryPlayIntro = useCallback(() => {
    const audio = introAudioRef.current;
    if (!audio || !audio.src || introMuted || !open) return;
    audio.muted = false;
    audio.volume = 0.62;
    const promise = audio.play();
    if (promise && typeof promise.then === 'function') {
      promise
        .then(() => {
          setIntroPlaying(true);
          setSoundPrimed(true);
          setAutoplayBlocked(false);
        })
        .catch(() => {
          setAutoplayBlocked(true);
        });
    }
  }, [introMuted, open]);

  // Resolve and load custom track, /assets/music/intro_theme.mp3, or bundled opening anthem
  useEffect(() => {
    if (!open) {
      if (introAudioRef.current) {
        introAudioRef.current.pause();
        introAudioRef.current.currentTime = 0;
      }
      setIntroPlaying(false);
      setAutoplayBlocked(false);
      return;
    }

    let cancelled = false;
    const load = async () => {
      const resolved = await resolveIntroAudioSource();
      if (cancelled || !resolved) return;

      if (objectUrlRef.current && objectUrlRef.current !== resolved.url) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      objectUrlRef.current = resolved.isObjectUrl ? resolved.url : null;
      setIntroTrack(resolved);

      const el = introAudioRef.current;
      if (!el) return;
      const absoluteNext = new URL(resolved.url, window.location.href).href;
      if (el.src !== absoluteNext) {
        el.src = resolved.url;
        el.currentTime = 0;
        el.load();
      }
      el.loop = true;
      el.volume = 0.62;
      if (!introMuted) {
        el.muted = false;
        el.play()
          .then(() => {
            if (!cancelled) {
              setIntroPlaying(true);
              setSoundPrimed(true);
              setAutoplayBlocked(false);
            }
          })
          .catch(() => {
            if (!cancelled) {
              setAutoplayBlocked(true);
            }
          });
      }
    };
    void load();

    return () => {
      cancelled = true;
    };
  }, [open, introMuted]);

  // Keep mute toggle synced with the intro audio element
  useEffect(() => {
    const audio = introAudioRef.current;
    if (!audio) return;
    audio.muted = introMuted;
    if (introMuted) {
      audio.pause();
      setAutoplayBlocked(false);
    } else if (open && introTrack) {
      tryPlayIntro();
    }
  }, [introMuted, open, introTrack, tryPlayIntro]);

  // Unlock intro autoplay immediately on the very first user gesture anywhere in the window
  useEffect(() => {
    if (!open || !introTrack || introMuted || introPlaying) return;
    const unlock = () => {
      tryPlayIntro();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('click', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [open, introTrack, introMuted, introPlaying, tryPlayIntro]);

  // Clean up audio element & blob URL on unmount
  useEffect(() => {
    return () => {
      if (introAudioRef.current) {
        introAudioRef.current.pause();
        introAudioRef.current.removeAttribute('src');
        introAudioRef.current.load();
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const handleUploadIntroTrack = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await saveCustomIntroAudio(file);
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    const nextTrack: IntroAudioSource = {
      url,
      label: file.name,
      isObjectUrl: true,
      source: 'custom',
    };
    setIntroTrack(nextTrack);
    setIntroMuted(false);
    setSoundPrimed(true);
    setAutoplayBlocked(false);
    const el = introAudioRef.current;
    if (!el) return;
    el.muted = false;
    el.src = url;
    el.currentTime = 0;
    el.volume = 0.62;
    el.play()
      .then(() => setIntroPlaying(true))
      .catch(() => setAutoplayBlocked(true));
  };

  // Trigger staggered entrance beat & focus splash for keyboard shortcuts when opened
  useEffect(() => {
    if (!open) {
      setExiting(false);
      setExitAction(null);
      setPhaseReady(false);
      return;
    }
    dialogRef.current?.focus({ preventScroll: true });
    const raf = window.requestAnimationFrame(() => setPhaseReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  // Smooth mouse/touch parallax drift (gentle, GPU-only transforms)
  useEffect(() => {
    if (!open || reducedMotion) {
      setParallax({ x: 0, y: 0 });
      return;
    }
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;

    const handleMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      targetX = Math.max(-1, Math.min(1, nx));
      targetY = Math.max(-1, Math.min(1, ny));
    };

    const tick = () => {
      curX += (targetX - curX) * 0.055;
      curY += (targetY - curY) * 0.055;
      setParallax({ x: curX, y: curY });
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.cancelAnimationFrame(rafId);
    };
  }, [open, reducedMotion]);

  // 2D Canvas atmospheric embers, golden sparks & drifting stadium dust motes
  useEffect(() => {
    if (!open || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = ['#fbbf24', '#f59e0b', '#fb7185', '#fef3c7', '#ef4444'];
    const makeEmber = (spawnBottom = false): Ember => {
      const x = spawnBottom
        ? Math.random() * width * 0.85
        : Math.random() * width;
      const y = spawnBottom
        ? height * (0.72 + Math.random() * 0.32)
        : Math.random() * height;
      const speed = 0.25 + Math.random() * 0.75;
      return {
        x,
        y,
        vx: (0.28 + Math.random() * 0.52) * speed,
        vy: -(0.22 + Math.random() * 0.65) * speed,
        size: 1.1 + Math.random() * 2.6,
        alpha: 0.22 + Math.random() * 0.58,
        life: 0,
        maxLife: 180 + Math.random() * 260,
        color: palette[Math.floor(Math.random() * palette.length)],
      };
    };

    const embers: Ember[] = Array.from({ length: 58 }, () => makeEmber(false));
    let rafId = 0;

    const frame = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < embers.length; i++) {
        const p = embers[i];
        p.life += 1;
        p.x += p.vx + Math.sin(p.life * 0.035 + i) * 0.18;
        p.y += p.vy;

        const progress = p.life / p.maxLife;
        const fade = progress < 0.15 ? progress / 0.15 : progress > 0.8 ? (1 - progress) / 0.2 : 1;
        const a = Math.max(0, p.alpha * fade);

        if (p.life >= p.maxLife || p.y < -16 || p.x > width + 24) {
          embers[i] = makeEmber(true);
          continue;
        }

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 3.1);
        grad.addColorStop(0, p.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 3.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [open, reducedMotion]);

  if (!open) return null;

  const triggerExit = (action: 'play' | 'story' | 'skip') => {
    if (exiting) return;
    if (action === 'play' && (soundPrimed || !introMuted)) {
      onEnableAudio?.();
    }
    const delay = reducedMotion ? 160 : 620;
    if (introAudioRef.current) {
      fadeOutAndStopAudio(introAudioRef.current, Math.max(200, delay));
    }
    setExitAction(action);
    setExiting(true);
    window.setTimeout(() => {
      if (action === 'play') onPlay();
      else if (action === 'story') onOpenStory();
      else onSkip();
    }, delay);
  };

  // Keep keyboard quick-start snappy & unlock intro audio on first keypress
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (introTrack && !introMuted && !introPlaying) {
      tryPlayIntro();
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerExit('play');
    } else if (e.key === 'Escape') {
      triggerExit('skip');
    }
  };

  const layerTransform = reducedMotion
    ? 'scale(1)'
    : `translate3d(${(-parallax.x * 16).toFixed(2)}px, ${(-parallax.y * 10).toFixed(2)}px, 0)`;

  const flareTransform = reducedMotion
    ? 'none'
    : `translate3d(${(-parallax.x * 26).toFixed(2)}px, ${(-parallax.y * 16).toFixed(2)}px, 0)`;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Victory Field Cinematic Intro"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={() => {
        if (introTrack && !introMuted && !introPlaying) {
          tryPlayIntro();
        }
      }}
      className={`pointer-events-auto fixed inset-0 z-[70] overflow-hidden bg-[#060f1e] select-none outline-none transition-all ${
        exiting
          ? exitAction === 'skip'
            ? 'duration-300 opacity-0 scale-[1.03]'
            : 'duration-700 opacity-0 scale-[1.08]'
          : 'duration-500 opacity-100 scale-100'
      }`}
    >
      <audio
        ref={introAudioRef}
        autoPlay
        loop
        playsInline
        preload="auto"
        onPlay={() => {
          setIntroPlaying(true);
          setAutoplayBlocked(false);
        }}
        onPause={() => setIntroPlaying(false)}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => void handleUploadIntroTrack(e)}
      />
      {/* Animated Hero Artwork Container (Parallax + Ken Burns) */}
      <div
        className="absolute inset-0 will-change-transform"
        style={{ transform: layerTransform }}
      >
        <img
          src={INTRO_HERO_SRC}
          alt="Victory Field Indianapolis sunset ballpark and batter"
          className={`h-full w-full object-cover object-[66%_center] sm:object-center will-change-transform ${
            reducedMotion ? 'scale-[1.02]' : 'vf-intro-kenburns'
          }`}
        />

        {/* Animated Warm Sunset Sunbeam Sweep over Skyline */}
        {!reducedMotion && (
          <div
            className="pointer-events-none absolute inset-0 vf-intro-sunbeam mix-blend-screen"
            style={{
              background:
                'linear-gradient(112deg, transparent 18%, rgba(251, 191, 36, 0.16) 44%, rgba(244, 63, 94, 0.11) 52%, transparent 74%)',
            }}
          />
        )}

        {/* Left-Tower Stadium Floodlight Pulse & Anamorphic Flare (~30.5%, 39%) */}
        <div
          className={`pointer-events-none absolute left-[30.2%] top-[39.2%] h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen ${
            reducedMotion ? 'opacity-35' : 'vf-intro-flare-a'
          }`}
          style={{
            transform: flareTransform,
            background:
              'radial-gradient(circle, rgba(255,244,204,0.88) 0%, rgba(251,191,36,0.42) 26%, rgba(245,158,11,0.12) 55%, rgba(0,0,0,0) 72%)',
          }}
        />
        {!reducedMotion && (
          <div
            className="pointer-events-none absolute left-[30.2%] top-[39.2%] h-[2px] w-72 -translate-x-1/2 -translate-y-1/2 mix-blend-screen vf-intro-streak"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(254,243,199,0.75) 50%, transparent 100%)',
            }}
          />
        )}

        {/* Right-Tower Stadium Floodlight Pulse (~89.2%, 18.5%) */}
        <div
          className={`pointer-events-none absolute left-[89.2%] top-[19%] h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen ${
            reducedMotion ? 'opacity-30' : 'vf-intro-flare-b'
          }`}
          style={{
            transform: flareTransform,
            background:
              'radial-gradient(circle, rgba(255,244,204,0.85) 0%, rgba(251,191,36,0.38) 28%, rgba(244,63,94,0.12) 56%, rgba(0,0,0,0) 74%)',
          }}
        />

        {/* Subtle Metallic Helmet & Bat Glint Sweep */}
        {!reducedMotion && (
          <div
            className="pointer-events-none absolute right-0 top-0 h-full w-[55%] overflow-hidden mix-blend-screen"
          >
            <div
              className="absolute -inset-y-10 left-0 w-36 vf-intro-sheen"
              style={{
                background:
                  'linear-gradient(105deg, transparent 0%, rgba(255,245,214,0.22) 50%, transparent 100%)',
              }}
            />
          </div>
        )}
      </div>

      {/* Live Canvas Floating Sunset Embers & Stadium Dust */}
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      )}

      {/* Subtle Diagonal Crimson Broadcast Wipe on Initial Reveal */}
      {!reducedMotion && (
        <div
          className="pointer-events-none absolute inset-y-[-20%] left-[-30%] w-[55%] vf-intro-wipe"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(181,30,46,0.52) 48%, rgba(212,163,75,0.45) 54%, transparent 100%)',
          }}
        />
      )}

      {/* Readability Scrim Anchored Only Over the Left Brush Space & Bottom Edge */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(6,15,30,0.92) 0%, rgba(6,15,30,0.68) 32%, rgba(6,15,30,0.14) 58%, rgba(6,15,30,0.08) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40"
        style={{
          background: 'linear-gradient(0deg, rgba(6,15,30,0.82) 0%, rgba(6,15,30,0) 100%)',
        }}
      />

      {/* Thin Subtle Top Broadcast Framing Line */}
      <div className="pointer-events-none absolute inset-x-6 top-6 flex items-center justify-between text-[11px] font-medium tracking-[0.2em] text-white/60 uppercase sm:inset-x-10 sm:top-8">
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#b51e2e]" />
          501 W. Maryland St. · Downtown Indy
        </span>
        <span className="hidden sm:inline font-mono text-amber-200/75">
          Est. 1996
        </span>
      </div>

      {/* Main Left-Aligned Broadcast Title Lockup (sits cleanly inside the dark brush space) */}
      <div className="relative z-10 flex h-full w-full flex-col justify-end px-6 pb-12 sm:justify-center sm:px-12 sm:pb-0 lg:px-16">
        <div className="max-w-lg">
          {/* Crest & League Eyebrow */}
          <div
            className={`flex items-center gap-3 transition-all duration-700 ease-out ${
              phaseReady ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <IndyOriginalCrest className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]" />
            <div className="leading-tight">
              <div className="text-[11px] font-bold tracking-[0.22em] text-[#d4a34b] uppercase">
                Victory Field · Indianapolis
              </div>
              <div className="text-xs font-medium text-white/75">
                Ballpark Ops &amp; Franchise Edition
              </div>
            </div>
          </div>

          {/* Monumental Display Headline */}
          <h1
            className={`mt-4 text-6xl font-black uppercase leading-[0.88] tracking-tight text-[#f8f4ec] drop-shadow-[0_10px_30px_rgba(0,0,0,0.75)] transition-all duration-700 delay-100 ease-out sm:text-7xl lg:text-[6.2rem] ${
              phaseReady ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-6'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Victory
            <span className="block bg-gradient-to-r from-[#fbbf24] via-[#f59e0b] to-[#ef4444] bg-clip-text text-transparent">
              Field
            </span>
          </h1>

          {/* Animated Red-Gold Brush Accent Bar */}
          <div
            className={`mt-4 h-1 rounded-full bg-gradient-to-r from-[#b51e2e] via-[#d4a34b] to-transparent transition-all duration-700 delay-200 ease-out ${
              phaseReady ? 'w-52 opacity-100' : 'w-0 opacity-0'
            }`}
          />

          {/* Crisp Tagline */}
          <p
            className={`mt-4 max-w-sm text-sm leading-relaxed text-slate-200/90 drop-shadow transition-all duration-700 delay-300 ease-out sm:text-base ${
              phaseReady ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            Pack the stands against the downtown skyline. Manage live bottlenecks, negotiate entertainers, and keep your investor board thrilled.
          </p>

          {/* Action Controls */}
          <div
            className={`mt-7 flex flex-wrap items-center gap-3 transition-all duration-700 delay-[420ms] ease-out ${
              phaseReady ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <button
              type="button"
              onClick={() => triggerExit('play')}
              className="group relative flex items-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-r from-[#b51e2e] to-[#d93848] px-7 py-3.5 text-sm font-extrabold tracking-wider text-white uppercase shadow-[0_12px_32px_rgba(181,30,46,0.48)] transition hover:brightness-110 active:scale-[0.98] cursor-pointer"
            >
              {!reducedMotion && (
                <span className="pointer-events-none absolute inset-y-0 -left-12 w-10 skew-x-[-20deg] bg-white/30 transition-transform duration-700 group-hover:translate-x-[260px]" />
              )}
              <Play className="h-4 w-4 fill-white" />
              <span>Play Ball</span>
            </button>

            {hasSeenStory ? (
              <button
                type="button"
                onClick={() => triggerExit('story')}
                className="flex items-center gap-2 rounded-xl border border-white/22 bg-[#0b1526]/75 px-4 py-3.5 text-xs font-semibold text-white transition hover:border-[#d4a34b]/65 hover:bg-[#13223b]/90 cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-[#d4a34b]" />
                <span>Opening Story</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!introTrack) {
                  fileInputRef.current?.click();
                  return;
                }
                if (autoplayBlocked && !introMuted && !introPlaying) {
                  tryPlayIntro();
                  onEnableAudio?.();
                  return;
                }
                const nextMuted = !introMuted;
                setIntroMuted(nextMuted);
                setSoundPrimed(!nextMuted);
                if (!nextMuted) onEnableAudio?.();
              }}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-3.5 text-xs font-medium transition cursor-pointer ${
                autoplayBlocked && !introMuted && !introPlaying
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-100 animate-pulse hover:bg-amber-500/30'
                  : 'border-white/18 bg-[#0b1526]/65 text-white/80 hover:border-white/40 hover:text-white'
              }`}
              title={
                introTrack
                  ? introMuted
                    ? 'Play intro theme'
                    : autoplayBlocked && !introPlaying
                      ? 'Tap to start intro audio'
                      : 'Mute intro theme'
                  : 'Load your intro audio file'
              }
              aria-label={
                introTrack
                  ? introMuted
                    ? 'Unmute intro audio'
                    : autoplayBlocked && !introPlaying
                      ? 'Start intro audio'
                      : 'Mute intro audio'
                  : 'Load intro audio file'
              }
            >
              {introTrack ? (
                introMuted ? (
                  <VolumeX className="h-4 w-4 text-white/60" />
                ) : autoplayBlocked && !introPlaying ? (
                  <Volume2 className="h-4 w-4 text-amber-300" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-300" />
                )
              ) : (
                <Upload className="h-4 w-4 text-[#d4a34b]" />
              )}
              <span className="hidden sm:inline">
                {introTrack
                  ? introMuted
                    ? 'Muted'
                    : autoplayBlocked && !introPlaying
                      ? 'Tap for Sound'
                      : 'Sound On'
                  : 'Intro Audio'}
              </span>
            </button>

            {introTrack && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl border border-white/14 bg-[#0b1526]/55 px-2.5 py-3.5 text-[11px] font-medium text-white/65 transition hover:border-[#d4a34b]/50 hover:text-white cursor-pointer"
                title={`Replace intro track (${introTrack.label})`}
                aria-label="Replace intro audio track"
              >
                <Upload className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Left Creator Credit */}
      <div className="pointer-events-auto absolute bottom-5 left-6 z-10 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-white/70 sm:bottom-7 sm:left-10 lg:left-16">
        <span>Built by Joseph Toney</span>
        <span aria-hidden="true" className="text-white/30">·</span>
        <a
          href="https://www.linkedin.com/in/thejosephtoney"
          target="_blank"
          rel="noopener noreferrer"
          className="text-amber-200/85 hover:text-amber-200 underline decoration-white/25 hover:decoration-amber-200 transition-colors"
        >
          linkedin.com/in/thejosephtoney
        </a>
        <span aria-hidden="true" className="text-white/30">·</span>
        <a
          href="https://businessforensics.tech"
          target="_blank"
          rel="noopener noreferrer"
          className="text-amber-200/85 hover:text-amber-200 underline decoration-white/25 hover:decoration-amber-200 transition-colors"
        >
          businessforensics.tech
        </a>
      </div>

      {/* Bottom Right Minimal Hint & Skip */}
      <div className="absolute bottom-5 right-6 z-10 flex items-center gap-4 text-[11px] font-medium text-white/55 sm:bottom-7 sm:right-10">
        <span className="hidden md:inline font-mono">Press Enter to start</span>
        <button
          type="button"
          onClick={() => triggerExit('skip')}
          className="rounded-lg border border-white/15 bg-black/35 px-3 py-1.5 text-white/75 transition hover:border-white/35 hover:text-white cursor-pointer"
        >
          Skip
        </button>
      </div>
    </div>
  );
}

