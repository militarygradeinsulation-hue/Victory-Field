import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { OPENING_MANDATES, type OpeningMandate } from '../data/scenarioData';
import { IndyOriginalCrest } from './SvgAssets';

interface StoryIntroOverlayProps {
  open: boolean;
  isReplay?: boolean;
  onSelectMandate: (mandate: OpeningMandate) => void;
  onSkip: () => void;
}

export function StoryIntroOverlay({ open, isReplay, onSelectMandate, onSkip }: StoryIntroOverlayProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  if (!open) return null;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Victory Field Owner Storyline Intro"
        className="w-full max-w-[540px] rounded-xl border border-[#d4a34b]/40 p-5 sm:p-6 shadow-2xl"
        style={{ backgroundColor: 'rgba(11, 18, 32, 0.96)' }}
      >
        {/* Top Row */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <IndyOriginalCrest className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#d4a34b]">
                Indy’s Original Home Team · Est. 1902
              </div>
              <h2
                className="text-xl sm:text-2xl font-bold leading-none text-[#f3efe6] mt-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {step === 0
                  ? 'Welcome to the Owner’s Box'
                  : step === 1
                    ? 'How You Build the Franchise'
                    : 'Make Your Opening Day Call'}
              </h2>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-400 shrink-0 tabular-nums">
            {step + 1}/3
          </span>
        </div>

        {/* Body */}
        {step === 0 && (
          <div className="mt-4 space-y-3 text-sm text-slate-200 leading-relaxed">
            <p>
              Downtown Indianapolis wants its summer pulse back. Your ownership group just acquired Victory Field at{' '}
              <span className="text-white font-medium">501 W. Maryland St.</span>—famous for its red-brick arches and skyline view, but opening homestand sales have slumped to{' '}
              <span className="font-mono text-[#fbbf24]">4,120 / 14,230 seats (29%)</span>.
            </p>
            <p className="text-slate-300 text-xs sm:text-sm">
              Watch the actual 3D stands behind this window: every fan you win over in business meetings and promotions physically fills a seat in the bowl.
            </p>
            <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center tabular-nums">
              <div>
                <div className="text-[11px] text-slate-400">Starting Cash</div>
                <div className="font-mono text-sm font-bold text-[#fbbf24]">$115K</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Capacity</div>
                <div className="font-mono text-sm font-bold text-white">14,230</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Goal</div>
                <div className="font-mono text-sm font-bold text-emerald-400">Sellouts & Profit</div>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="mt-4 space-y-3 text-xs sm:text-sm text-slate-200">
            <div className="border-b border-white/10 pb-2.5">
              <div className="font-semibold text-white">1. Office, Staff & Promos</div>
              <p className="mt-0.5 text-slate-300">
                Open <span className="text-[#fbbf24] font-medium">Office</span> to tune ticket prices, hire marketing & sales pros, launch ad campaigns, and book Fireworks or Rowdie Nights.
              </p>
            </div>
            <div className="border-b border-white/10 pb-2.5">
              <div className="font-semibold text-white">2. Conversations Shape Your Season</div>
              <p className="mt-0.5 text-slate-300">
                Tourism officials, Coach Hank, investors, and staff will bring tough tradeoffs to your desk. Your choices trigger real weather shifts, sponsors, win odds, and 3D shows.
              </p>
            </div>
            <div>
              <div className="font-semibold text-white">3. Step Into the Batter’s Box Anytime</div>
              <p className="mt-0.5 text-slate-300">
                Hit <span className="text-[#fbbf24] font-medium">Bat</span> to swing for the fences yourself—every double and home run sparks stadium buzz and extra walk-up revenue.
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#d4a34b] text-xs font-bold text-slate-950">
                EB
              </div>
              <div className="text-xs sm:text-sm text-slate-200 leading-snug">
                <div className="font-semibold text-white">
                  Elena Brooks <span className="text-slate-400 font-normal">· VP of Marketing</span>
                </div>
                <p className="mt-1 text-slate-300">
                  “Gates open in an hour, Boss. How do we launch your first homestand at Victory Field?”
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {OPENING_MANDATES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => onSelectMandate(m)}
                  className="w-full rounded-lg border border-white/14 bg-white/5 px-3.5 py-2.5 text-left hover:border-[#d4a34b]/70 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{m.label}</span>
                    <CheckCircle2 className="h-4 w-4 text-[#d4a34b] shrink-0" />
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-300">{m.sublabel}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
          <button
            onClick={onSkip}
            className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            {isReplay ? 'Close story' : 'Skip intro'}
          </button>

          {step < 2 && (
            <button
              onClick={() => {
                if (isReplay && step === 1) onSkip();
                else setStep((s) => (s === 0 ? 1 : 2));
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#d4a34b] px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-[#e3b55f] transition-colors cursor-pointer"
            >
              <span>
                {step === 0
                  ? 'See How It Works'
                  : isReplay
                    ? 'Back to Ballpark'
                    : 'Opening Decision'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
