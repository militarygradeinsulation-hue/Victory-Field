import { useEffect, useState } from 'react';
import { ArrowRight, MessageSquare, Sparkles, X } from 'lucide-react';
import type { ScenarioChoice, StoryScenario } from '../types/franchise';

interface ScenarioModalProps {
  scenario: StoryScenario | null;
  cash: number;
  onResolveChoice: (scenarioId: string, choice: ScenarioChoice) => void;
  onDismiss: () => void;
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function ScenarioModal({ scenario, cash, onResolveChoice, onDismiss }: ScenarioModalProps) {
  const [nodeId, setNodeId] = useState<string>('');

  useEffect(() => {
    if (scenario) {
      setNodeId(scenario.rootNodeId);
    }
  }, [scenario]);

  if (!scenario) return null;

  const node = scenario.nodes[nodeId] ?? scenario.nodes[scenario.rootNodeId];
  if (!node) return null;

  const handlePick = (choice: ScenarioChoice) => {
    if (choice.minCash && cash < choice.minCash) return;
    if (choice.nextNodeId && scenario.nodes[choice.nextNodeId]) {
      setNodeId(choice.nextNodeId);
      return;
    }
    onResolveChoice(scenario.id, choice);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={scenario.title}
        className="w-full max-w-[530px] overflow-hidden rounded-2xl border border-[#d4a34b]/50 shadow-2xl vf-banner-pop"
        style={{
          backgroundColor: 'rgba(9, 15, 28, 0.97)',
          boxShadow: `0 24px 60px rgba(0,0,0,0.72), 0 0 36px ${node.accentColor}26`,
        }}
      >
        {/* Top Broadcast Accent Strip */}
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg, ${node.accentColor} 0%, #d4a34b 60%, #b51e2e 100%)`,
          }}
        />

        <div className="p-4 sm:p-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#fbbf24]">
                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                <span>{scenario.chapterTag}</span>
                <span className="ml-1 inline-flex items-center gap-1 text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live Decision
                </span>
              </div>
              <h3
                className="text-xl sm:text-2xl font-black uppercase leading-tight text-[#f3efe6] mt-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {scenario.title}
              </h3>
            </div>
            <button
              onClick={onDismiss}
              aria-label="Defer conversation"
              title="Handle later"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Speaker & Dialogue */}
          <div
            key={node.id}
            className="mt-3.5 flex items-start gap-3 rounded-xl border border-white/8 bg-white/[0.04] p-3 vf-ticker-in"
          >
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-black text-slate-950 shadow-lg ring-2 ring-white/20"
              style={{ backgroundColor: node.accentColor }}
            >
              {getInitials(node.speaker)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">
                {node.speaker} <span className="font-normal text-slate-400">· {node.role}</span>
              </div>
              <p className="mt-1 text-sm text-slate-100 leading-relaxed">{node.text}</p>
            </div>
          </div>

          {/* Branching Decision Choices */}
          <div className="mt-4 space-y-2">
            {node.choices.map((c) => {
              const affordable = !c.minCash || cash >= c.minCash;
              return (
                <button
                  key={c.id}
                  disabled={!affordable}
                  onClick={() => handlePick(c)}
                  className={`group w-full rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                    affordable
                      ? 'border-white/14 bg-white/[0.05] hover:border-[#fbbf24]/80 hover:bg-white/[0.11] cursor-pointer'
                      : 'border-white/8 bg-white/[0.02] opacity-50 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white">{c.label}</span>
                    {!affordable ? (
                      <span className="font-mono text-[10px] font-semibold text-rose-300 shrink-0">
                        Need ${(c.minCash! / 1000).toFixed(0)}K
                      </span>
                    ) : c.effect ? (
                      <span className="flex items-center gap-1 rounded bg-[#d4a34b]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#fde68a] shrink-0">
                        <Sparkles className="h-2.5 w-2.5" />
                        3D Scene
                      </span>
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#fbbf24] group-hover:translate-x-0.5 transition shrink-0" />
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-300">{c.hint}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
