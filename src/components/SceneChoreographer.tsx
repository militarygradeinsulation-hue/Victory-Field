import { ArrowRight, Flame, MessageSquare, Sparkles, Trophy } from 'lucide-react';
import type { StoryScenario } from '../types/franchise';

export interface SceneBannerEvent {
  id: number;
  eyebrow: string;
  headline: string;
  subline?: string;
  accent: 'gold' | 'crimson' | 'emerald' | 'sky';
  kind: 'scene' | 'celebration' | 'story';
}

interface SceneChoreographerProps {
  banner: SceneBannerEvent | null;
  pendingScenario: StoryScenario | null;
  storyCount: number;
  seasonDay: number;
  fillPct: number;
  reducedMotion: boolean;
  showStoryCard: boolean;
  onOpenScenario: () => void;
}

const ACCENT_STYLES: Record<
  SceneBannerEvent['accent'],
  { bar: string; text: string; glow: string; border: string }
> = {
  gold: {
    bar: 'from-[#d4a34b] via-[#fbbf24] to-[#b51e2e]',
    text: 'text-[#fde68a]',
    glow: 'rgba(212, 163, 75, 0.35)',
    border: 'border-[#d4a34b]/60',
  },
  crimson: {
    bar: 'from-[#b51e2e] via-[#f43f5e] to-[#fbbf24]',
    text: 'text-rose-200',
    glow: 'rgba(225, 29, 72, 0.38)',
    border: 'border-rose-400/60',
  },
  emerald: {
    bar: 'from-emerald-500 via-teal-300 to-[#fbbf24]',
    text: 'text-emerald-200',
    glow: 'rgba(16, 185, 129, 0.35)',
    border: 'border-emerald-400/60',
  },
  sky: {
    bar: 'from-sky-500 via-cyan-300 to-[#d4a34b]',
    text: 'text-sky-200',
    glow: 'rgba(56, 189, 248, 0.35)',
    border: 'border-sky-400/60',
  },
};

export function SceneChoreographer({
  banner,
  pendingScenario,
  storyCount,
  seasonDay,
  fillPct,
  reducedMotion,
  showStoryCard,
  onOpenScenario,
}: SceneChoreographerProps) {
  const accent = banner ? ACCENT_STYLES[banner.accent] : ACCENT_STYLES.gold;

  return (
    <>
      {/* Dramatic Full-Width Scene Cut Shutter & Celebration Banner */}
      {banner && (
        <div
          key={banner.id}
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center overflow-hidden"
        >
          {/* Diagonal Broadcast Wipe Shutter on Scene Cut */}
          {!reducedMotion && banner.kind !== 'story' && (
            <div
              className={`absolute inset-y-[-20%] left-[-45%] w-[60%] bg-gradient-to-r ${accent.bar} opacity-25 vf-scene-wipe`}
            />
          )}

          {/* Kinetic Center / Upper-Third Title Card */}
          <div
            className={`${
              banner.kind === 'scene' ? 'self-start mt-[max(4.6rem,calc(env(safe-area-inset-top)+4.1rem))]' : 'mb-14'
            } relative mx-4 max-w-lg rounded-2xl border ${accent.border} px-6 py-3.5 text-center shadow-2xl ${
              reducedMotion ? '' : 'vf-banner-pop'
            }`}
            style={{
              backgroundColor: 'rgba(8, 15, 28, 0.90)',
              boxShadow: `0 18px 48px rgba(0,0,0,0.65), 0 0 36px ${accent.glow}`,
            }}
          >
            <div className={`mx-auto mb-1.5 h-1 w-24 rounded-full bg-gradient-to-r ${accent.bar}`} />
            <div className={`flex items-center justify-center gap-1.5 text-[10px] font-extrabold tracking-[0.22em] uppercase ${accent.text}`}>
              {banner.kind === 'celebration' ? (
                <Trophy className="h-3 w-3" />
              ) : banner.kind === 'story' ? (
                <Sparkles className="h-3 w-3" />
              ) : (
                <Flame className="h-3 w-3" />
              )}
              <span>{banner.eyebrow}</span>
            </div>
            <div
              className="mt-0.5 text-3xl sm:text-5xl font-black uppercase leading-none tracking-tight text-white drop-shadow"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {banner.headline}
            </div>
            {banner.subline && (
              <p className="mt-1 text-xs font-medium text-slate-200/90">
                {banner.subline}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Active Storyline Pulse Card (Right Side — keeps narratives active during play) */}
      {showStoryCard && pendingScenario && (
        <div
          className={`pointer-events-auto fixed right-2.5 top-[max(3.85rem,calc(env(safe-area-inset-top)+3.35rem))] z-15 w-[212px] sm:right-4 sm:w-[244px] ${
            reducedMotion ? '' : 'vf-story-float'
          }`}
        >
          <button
            type="button"
            onClick={onOpenScenario}
            className="group w-full rounded-xl border border-[#d4a34b]/45 p-3 text-left shadow-xl transition hover:border-[#fbbf24] hover:translate-y-[-1px] cursor-pointer"
            style={{ backgroundColor: 'rgba(10, 17, 30, 0.90)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-[#fbbf24] uppercase">
                <span className={`h-2 w-2 rounded-full bg-[#ef4444] ${reducedMotion ? '' : 'animate-pulse'}`} />
                Active Storyline
              </span>
              <span className="font-mono text-[10px] text-slate-400">Day {seasonDay}</span>
            </div>

            <div className="mt-1.5 flex items-start gap-2">
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#d4a34b]/20 text-[#fbbf24]">
                <MessageSquare className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide truncate">
                  {pendingScenario.chapterTag}
                </div>
                <div
                  className="text-sm font-bold leading-snug text-white line-clamp-2"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {pendingScenario.title}
                </div>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <span className="font-mono text-[10px] text-slate-300 tabular-nums">
                {storyCount} decided · {fillPct}% fill
              </span>
              <span className="flex items-center gap-1 text-[11px] font-bold text-[#fbbf24] group-hover:translate-x-0.5 transition-transform">
                <span>Play</span>
                <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </button>
        </div>
      )}
    </>
  );
}
