import { useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Target,
  X,
} from 'lucide-react';
import { estimateProjectedDemand, formatMoney } from '../data/franchiseData';
import { COMPANY_TIER_CONFIG, type ProgressionState } from '../data/progression';
import type { FranchiseState } from '../types/franchise';

interface GuidedWalkthroughOverlayProps {
  open: boolean;
  onClose: () => void;
  franchise: FranchiseState;
  weather: string;
  progression: ProgressionState;
  onToggleCoachTips: () => void;
  onCompleteGuide: (guideId: 'baseball' | 'company') => void;
}

type GuideTrack = 'baseball' | 'company';

export function GuidedWalkthroughOverlay({
  open,
  onClose,
  franchise,
  weather,
  progression,
  onToggleCoachTips,
  onCompleteGuide,
}: GuidedWalkthroughOverlayProps) {
  const [track, setTrack] = useState<GuideTrack>('baseball');
  const [stepIdx, setStepIdx] = useState(0);

  const proj = useMemo(() => estimateProjectedDemand(franchise, weather), [franchise, weather]);
  const tierSpec = COMPANY_TIER_CONFIG[franchise.companyTier ?? 'minor_league'];

  const baseballSteps = useMemo(
    () => [
      {
        title: '01. Read the Pitcher & Work the Count',
        kicker: 'Plate Discipline',
        body: 'Watch the release point on the mound and the scouting note after each pitch. Pitches outside the white strike box are balls — taking four walks puts traffic on base and drains opposing pitcher command.',
        actionHint: 'Tip: Start in Batting Practice or Easy difficulty to see pitches revealed straight out of the pitcher’s hand.',
      },
      {
        title: '02. Master the Timing Bar & Aim Reticle',
        kicker: 'Sweet Spot Contact',
        body: 'Wait until the moving pitch dot hits the bright gold center of the timing bar before tapping Swing or pressing Spacebar. On All-Star and Pro difficulties, drag the aim circle inside the strike zone slightly below center to lift fly balls.',
        actionHint: 'Tip: Upgrade Contact and Eye in Career Perks to widen both your timing sweet spot and early pitch read.',
      },
      {
        title: '03. Use Spray Aim & Target Blitz Combos',
        kicker: 'Directional Power',
        body: 'Use LF, CF, and RF aim zones to pull or push pitches away from fielders. In Target Blitz, matching your spray direction to the lit golden outfield ring earns 250x combo multipliers plus bonus XP.',
        actionHint: 'Tip: Left-field and right-field foul corners at Victory Field are only 320 ft away — faster home runs than 402 ft dead center.',
      },
      {
        title: '04. Pitch Backward in Pitcher’s Duel',
        kicker: 'Mound Strategy',
        body: 'When playing Pitcher’s Duel, mix speeds and locations rather than repeating heaters over the middle. Tap a corner target, then stop the command meter cleanly in the middle band to paint edges and preserve stamina.',
        actionHint: 'Tip: Throw a fastball up in the zone, then drop a changeup or splitter just below the knees for swinging strikeouts.',
      },
    ],
    [],
  );

  const companySteps = useMemo(
    () => [
      {
        title: '01. Ticket Pricing & Demand Elasticity',
        kicker: `Live Ceiling: $${proj.idealPrice}`,
        body: `Your current ticket price is $${franchise.ticketPrice}, while your fan reputation supports an ideal price around $${proj.idealPrice}. Pricing too high triggers sticker shock and drops projected attendance (${proj.seats.toLocaleString()} seats, ${proj.fillPct}% fill); pricing near or slightly under ideal builds steady sellout momentum.`,
        actionHint: `Active tier (${tierSpec.label}): price sensitivity is ${(tierSpec.priceSensitivity * 100).toFixed(1)}% demand drop per dollar above ceiling.`,
      },
      {
        title: '02. Fixed Payroll vs. Variable Concourse Margin',
        kicker: `Live Payroll: ${formatMoney(proj.payroll)} · Spend/Fan: $${proj.spendPerFan.toFixed(2)}`,
        body: `Staff salaries are fixed every simulated game day (${formatMoney(proj.payroll)}), whereas ticket sales and concourse food/merch ($${proj.spendPerFan.toFixed(2)} per fan) scale with attendance. Never over-hire expensive specialists before marketing buzz fills the seats to pay for them.`,
        actionHint: 'Tip: Hiring Concessions Director Priya Patel raises per-fan spend across every single fan walking through the gates.',
      },
      {
        title: '03. Watch Live Concourse Queues & Inventory Bleed',
        kicker: 'Game-Day Operations',
        body: 'Between innings, busy stands burn through stock and build long queues. When inventory drops below 20% or wait times pass 8 minutes, fans stop buying and Buzz drops. Shift spare ushers to bottleneck stands or rush a restock cart promptly.',
        actionHint: 'Tip: Toggle the 3D Ops Heatmap inside Owner Hub > Ops to spot red bottleneck stands directly on the stadium plaza.',
      },
      {
        title: '04. Sponsorship Cash vs. Investor Equity Dilution',
        kicker: `Equity Sold: ${franchise.equitySoldPct}%`,
        body: `Sponsor deals pay cash bonuses and recurring per-game income with zero ownership loss once you meet Reputation and Fill % targets. Investor offers give large lump sums early, but permanently share future profits (${franchise.equitySoldPct}% currently shared).`,
        actionHint: 'Tip: Use Executive Skill points on Deal Maker to multiply all active sponsor game-day payouts by +8% per rank.',
      },
      {
        title: '05. Choose Your Company Complexity Tier',
        kicker: `Current Tier: ${tierSpec.label}`,
        body: 'Rookie eases capital pressure and crisis tempo while you learn. Minor League mirrors balanced Triple-A economics. Pro Executive tightens starting cash and accelerates ticket elasticity and pop-up crises in exchange for +35% XP progression.',
        actionHint: 'Tip: Switch tiers or start a fresh season anytime from the Play & Run Company tab in Modes.',
      },
    ],
    [franchise.ticketPrice, franchise.equitySoldPct, proj, tierSpec],
  );

  if (!open) return null;

  const steps = track === 'baseball' ? baseballSteps : companySteps;
  const clampedIdx = Math.min(stepIdx, steps.length - 1);
  const current = steps[clampedIdx];
  const isCompleted = progression.guidesCompleted.includes(track);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Victory Field Coaching and Guides"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 bg-slate-950/60">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-amber-400" />
              Interactive Ballpark &amp; Front Office Guide
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Step-by-step coaching tailored to your live game and stadium economics.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleCoachTips}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                progression.coachTipsOn
                  ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                  : 'border border-white/15 bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Coach Tips {progression.coachTipsOn ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Guides"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Track Selector */}
        <div className="flex items-center gap-2 border-b border-white/10 px-5 py-2.5 bg-slate-900">
          <button
            type="button"
            onClick={() => {
              setTrack('baseball');
              setStepIdx(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              track === 'baseball'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Target className="h-3.5 w-3.5" />
            Baseball &amp; Minigames
            {progression.guidesCompleted.includes('baseball') && <CheckCircle2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setTrack('company');
              setStepIdx(0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              track === 'company'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            Running the Company
            {progression.guidesCompleted.includes('company') && <CheckCircle2 className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Progress Steps Row */}
          <div className="flex items-center gap-1.5">
            {steps.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  idx === clampedIdx
                    ? track === 'baseball'
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                    : idx < clampedIdx
                      ? 'bg-white/40'
                      : 'bg-white/10'
                }`}
                aria-label={`Lesson ${idx + 1}`}
              />
            ))}
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-5 space-y-3">
            <div className="text-xs font-semibold text-amber-300 tabular-nums">
              Lesson {clampedIdx + 1} of {steps.length} · {current.kicker}
            </div>
            <h3 className="text-lg font-bold text-white">{current.title}</h3>
            <p className="text-sm leading-relaxed text-slate-300">{current.body}</p>
            <div className="rounded-lg border border-white/10 bg-slate-900/90 px-3.5 py-2.5 text-xs text-emerald-200 flex items-start gap-2">
              <Lightbulb className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
              <span>{current.actionHint}</span>
            </div>
          </div>

          {track === 'company' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="rounded-lg border border-white/10 bg-slate-950/40 p-2.5">
                <div className="text-[11px] text-slate-400">Ticket Price</div>
                <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                  ${franchise.ticketPrice} <span className="text-[11px] text-slate-400">/ ${proj.idealPrice}</span>
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-950/40 p-2.5">
                <div className="text-[11px] text-slate-400">Projected Fill</div>
                <div className="text-sm font-bold text-emerald-300 tabular-nums mt-0.5">
                  {proj.fillPct}% ({proj.seats.toLocaleString()})
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-950/40 p-2.5">
                <div className="text-[11px] text-slate-400">Spend / Fan</div>
                <div className="text-sm font-bold text-amber-300 tabular-nums mt-0.5">
                  ${proj.spendPerFan.toFixed(2)}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-950/40 p-2.5">
                <div className="text-[11px] text-slate-400">Fixed Payroll</div>
                <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                  {formatMoney(proj.payroll)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3.5 bg-slate-950/60">
          <button
            type="button"
            disabled={clampedIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 hover:bg-white/10 transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <div className="flex items-center gap-2">
            {clampedIdx < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
              >
                Next Lesson
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onCompleteGuide(track)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                  isCompleted
                    ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isCompleted ? 'Guide Completed' : 'Complete Guide (+75 XP)'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
