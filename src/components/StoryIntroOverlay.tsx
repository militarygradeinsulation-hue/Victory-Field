import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, MapPin, Trophy, Users } from 'lucide-react';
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
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Victory Field Owner Storyline Intro"
        className="vf-glass-warm vf-rise-in w-full max-w-[620px] rounded-2xl overflow-hidden shadow-2xl"
      >
        <div className="relative px-5 pt-5 pb-4 sm:px-7 sm:pt-6">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#d4a34b]/10 via-[#b51e2e]/5 to-transparent" />
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#b51e2e]/15 blur-3xl" />

          <div className="relative flex items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-[#d4a34b]/20 blur-md" />
                <IndyOriginalCrest className="relative h-11 w-11 shrink-0" />
              </div>
              <div className="min-w-0">
                <div className="vf-kicker text-[#d4a34b]/90">
                  Indianapolis Indians <span className="text-white/35 mx-1.5">|</span> Est. 1902
                </div>
                <h2
                  className="mt-1 text-2xl sm:text-[2rem] font-black uppercase leading-[0.92] tracking-tight text-[#f6f1e8]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {step === 0
                    ? <><span className="block">Your City.</span><span className="block text-[#f0c36a]">Your Ballpark.</span></>
                    : step === 1
                      ? <><span className="block">Build a</span><span className="block text-[#f0c36a]">Summer Dynasty.</span></>
                      : <><span className="block">Set the</span><span className="block text-[#f0c36a]">Opening Mandate.</span></>}
                </h2>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-mono text-[11px] text-slate-400 tabular-nums">CHAPTER 0{step + 1} / 03</div>
              <div className="mt-2 flex gap-1 justify-end">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`h-1 rounded-full transition-all ${i <= step ? 'w-6 bg-[#d4a34b]' : 'w-2 bg-white/15'}`} />
                ))}
              </div>
            </div>
          </div>

          {step === 0 && (
            <div className="relative mt-4 space-y-4 text-sm text-slate-200 leading-relaxed">
              <p className="text-[15px] sm:text-base text-slate-100/95 leading-relaxed max-w-[34rem]">
                Downtown Indianapolis is quiet on summer nights. Your ownership group just took over{' '}
                <span className="text-[#f0c36a] font-semibold">Victory Field</span> at 501 W. Maryland St., the red-brick crown of the White River. The skyline is ready. The seats are not.
              </p>
              <div className="rounded-xl border border-amber-300/15 bg-amber-400/[0.06] px-4 py-3 text-[13px] text-amber-50/90">
                <span className="font-semibold text-amber-200">The boardroom brief:</span> opening homestand attendance has dropped to{' '}
                <span className="font-mono text-[#fbbf24]">4,120 / 14,230</span>. Win back the city, one night at a time.
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-slate-400">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" /> Starting Cash
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#fbbf24]">$115K</div>
                </div>
                <div className="rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-slate-400">
                    <Users className="h-3 w-3 text-sky-300" /> Capacity
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">14,230</div>
                </div>
                <div className="rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-slate-400">
                    <Trophy className="h-3 w-3 text-[#d4a34b]" /> The Goal
                  </div>
                  <div className="mt-1 text-sm font-bold text-emerald-300 leading-tight">Sellouts. Profit. Legacy.</div>
                </div>
              </div>
              <p className="text-[12px] text-slate-400 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#d4a34b]/80" />
                Every fan you win fills a real seat in the 3D bowl behind this window.
              </p>
            </div>
          )}

          {step === 1 && (
            <div className="relative mt-4 space-y-0 text-sm text-slate-200">
              <div className="group flex gap-3 border-b border-white/8 py-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#d4a34b]/15 font-mono text-[11px] font-bold text-[#f0c36a]">01</div>
                <div>
                  <div className="font-semibold text-white">Run the front office</div>
                  <p className="mt-1 text-[13px] text-slate-300 leading-relaxed">
                    Open <span className="text-[#f0c36a] font-medium">Office</span> to set ticket prices, hire staff, launch campaigns, and book promotions like Fireworks Night and Rowdie appearances.
                  </p>
                </div>
              </div>
              <div className="group flex gap-3 border-b border-white/8 py-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#d4a34b]/15 font-mono text-[11px] font-bold text-[#f0c36a]">02</div>
                <div>
                  <div className="font-semibold text-white">Make the calls that shape the season</div>
                  <p className="mt-1 text-[13px] text-slate-300 leading-relaxed">
                    Tourism directors, your manager, investors, and ops leads will bring real tradeoffs. Your choices move attendance, weather plans, sponsors, and morale.
                  </p>
                </div>
              </div>
              <div className="group flex gap-3 pt-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#d4a34b]/15 font-mono text-[11px] font-bold text-[#f0c36a]">03</div>
                <div>
                  <div className="font-semibold text-white">Step onto the field</div>
                  <p className="mt-1 text-[13px] text-slate-300 leading-relaxed">
                    Hit <span className="text-[#f0c36a] font-medium">Bat</span> anytime to take the at-bat yourself. Big hits spark crowd buzz, and buzz sells tickets.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="relative mt-4 space-y-3">
              <div className="flex items-start gap-3 rounded-xl border border-white/8 bg-white/[0.03] p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d4a34b] to-[#a86a1a] text-[11px] font-black text-slate-950 shadow-lg">
                  EB
                </div>
                <div className="text-[13px] text-slate-200 leading-relaxed">
                  <div className="font-semibold text-white">
                    Elena Brooks <span className="text-slate-400 font-normal">/ VP of Marketing</span>
                  </div>
                  <p className="mt-1.5 text-slate-200/90">
                    "Gates open in an hour, boss. The city is watching. How do we launch your first homestand at Victory Field?"
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                {OPENING_MANDATES.map((m, idx) => (
                  <button
                    key={m.id}
                    onClick={() => onSelectMandate(m)}
                    className="group w-full rounded-xl border border-white/10 bg-gradient-to-r from-white/[0.05] to-transparent px-4 py-3 text-left hover:border-[#d4a34b]/60 hover:from-[#d4a34b]/[0.10] transition-all duration-200 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2.5">
                        <span className="font-mono text-[10px] text-slate-500">0{idx + 1}</span>
                        <span className="text-sm font-semibold text-white group-hover:text-[#f6e6bf] transition-colors">{m.label}</span>
                      </span>
                      <CheckCircle2 className="h-4 w-4 text-[#d4a34b]/70 group-hover:text-[#f0c36a] shrink-0 transition-colors" />
                    </div>
                    <div className="mt-1 pl-6 font-mono text-[11px] text-slate-400">{m.sublabel}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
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
                className="vf-btn-primary flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold tracking-wide uppercase cursor-pointer"
              >
                <span>
                  {step === 0
                    ? 'See How It Works'
                    : isReplay
                      ? 'Back to Ballpark'
                      : 'Make the Call'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
