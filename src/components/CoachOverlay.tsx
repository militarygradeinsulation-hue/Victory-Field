import { GraduationCap, Lightbulb, X, ChevronRight, ChevronLeft, Unlock, TrendingUp, SkipForward } from 'lucide-react';
import type { Tutorial } from '../data/coach';

export interface CoachTip {
  id: string;
  title: string;
  text: string;
  lessonBody?: string;
}

export interface ToastItem {
  id: string;
  kind: 'unlock' | 'level' | 'record';
  title: string;
  text: string;
}

interface CoachProps {
  tutorial: Tutorial | null;
  step: number;
  onNext: () => void;
  onBack: () => void;
  onClose: () => void;
  tip: CoachTip | null;
  onDismissTip: () => void;
}

/** Tutorial card (top-center) and triggered lesson tips (bottom-left). */
export function CoachOverlay({ tutorial, step, onNext, onBack, onClose, tip, onDismissTip }: CoachProps) {
  const s = tutorial?.steps[step];
  return (
    <>
      {tutorial && s && (
        <div className="fixed left-1/2 top-16 z-[65] w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl bg-[#0b1628]/95 p-4 text-white shadow-2xl ring-1 ring-[#d4a34b]/50 backdrop-blur" role="dialog" aria-live="polite" aria-label="Coach tutorial">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#d4a34b]">
            <GraduationCap className="h-4 w-4" aria-hidden="true" /> Coach · {tutorial.title}
            <span className="ml-auto text-slate-400">
              {step + 1}/{tutorial.steps.length}
            </span>
            <button onClick={onClose} aria-label="Close tutorial" className="-mr-1 flex h-8 w-8 items-center justify-center rounded text-slate-300 hover:bg-white/10 cursor-pointer">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-1 text-lg font-bold">{s.title}</div>
          <p className="mt-1 text-sm text-slate-200">{s.body}</p>
          {s.waitFor && <p className="mt-1 text-[11px] text-emerald-300">Try it now. This moves on when you do.</p>}
          <div className="mt-3 flex items-center gap-2">
            <button onClick={onBack} disabled={step === 0} className="flex min-h-[44px] items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/10 disabled:opacity-40 cursor-pointer">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back
            </button>
            <button onClick={onNext} className="ml-auto flex min-h-[44px] items-center gap-1 rounded-lg bg-[#b51e2e] px-4 py-2 text-sm font-semibold hover:brightness-110 cursor-pointer">
              {step + 1 >= tutorial.steps.length ? 'Done' : 'Next'} <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {tip && (
        <div className="fixed bottom-24 left-3 z-[64] w-[min(88vw,360px)] rounded-xl bg-[#0b1628]/95 p-3 text-white shadow-xl ring-1 ring-amber-400/40 backdrop-blur" role="status" aria-live="polite">
          <div className="flex items-start gap-2">
            <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">Coach · {tip.title}</div>
              <p className="mt-0.5 text-sm text-slate-100">{tip.text}</p>
              {tip.lessonBody && <p className="mt-1 text-xs text-slate-400">{tip.lessonBody}</p>}
            </div>
            <button onClick={onDismissTip} aria-label="Dismiss tip" className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded text-slate-300 hover:bg-white/10 cursor-pointer">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Unlock / level-up / record toasts, stacked top-right. */
export function UnlockToasts({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <div className="fixed right-3 top-16 z-[66] flex w-[min(86vw,320px)] flex-col gap-2" aria-live="polite">
      {items.slice(0, 4).map((t) => (
        <button key={t.id} onClick={() => onDismiss(t.id)} className="flex items-start gap-2 rounded-xl bg-gradient-to-r from-[#14284b] to-[#1f3d6e] p-3 text-left text-white shadow-xl ring-1 ring-[#d4a34b]/60 cursor-pointer">
          {t.kind === 'unlock' ? <Unlock className="mt-0.5 h-5 w-5 shrink-0 text-[#f2b33d]" aria-hidden="true" /> : <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#f2b33d]">{t.kind === 'unlock' ? 'Unlocked' : t.kind === 'level' ? 'Level up' : 'New best'}</div>
            <div className="text-sm font-semibold">{t.title}</div>
            <div className="text-xs text-slate-300">{t.text}</div>
          </div>
        </button>
      ))}
    </div>
  );
}

/** Caption + skip during cutscenes, with letterbox bars (drawn here so they show on Low graphics too). */
export function CutsceneOverlay({ caption, active, onSkip, letterbox }: { caption: string | null; active: boolean; onSkip: () => void; letterbox: boolean }) {
  if (!active) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[62]">
      {letterbox && (
        <>
          <div className="absolute inset-x-0 top-0 h-[8.5vh] bg-black" />
          <div className="absolute inset-x-0 bottom-0 h-[8.5vh] bg-black" />
        </>
      )}
      {caption && (
        <div className="absolute bottom-[11vh] left-1/2 -translate-x-1/2 rounded-lg bg-black/55 px-5 py-2 text-center text-lg font-black uppercase tracking-[0.18em] text-white backdrop-blur sm:text-2xl" aria-live="polite">
          {caption}
        </div>
      )}
      <button onClick={onSkip} className="pointer-events-auto absolute right-4 top-[10vh] flex min-h-[44px] items-center gap-1.5 rounded-lg bg-black/55 px-3 py-2 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-black/75 cursor-pointer">
        Skip <SkipForward className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
