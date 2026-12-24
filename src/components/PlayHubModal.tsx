import { useState } from 'react';
import {
  Award,
  Briefcase,
  Camera,
  Check,
  Clapperboard,
  Disc3,
  Flame,
  GraduationCap,
  Lock,
  Music,
  Newspaper,
  Play,
  Radio,
  RefreshCw,
  Sparkles,
  Target,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  COMPANY_TIER_CONFIG,
  EXEC_SKILLS,
  UNLOCK_CATALOG,
  getRankForXp,
  type ProgressionState,
} from '../data/progression';
import { formatMoney } from '../data/franchiseData';
import { BALLPARK_PLAYLIST, type MusicChannelMode, type MusicDirectorSnapshot } from '../engine/musicDirector';
import type { CompanyDifficulty, ExecSkillId, FranchiseState } from '../types/franchise';
import type { CutsceneId, DifficultyMode, PlayableGameMode } from '../types/stadium';

interface PlayHubModalProps {
  open: boolean;
  onClose: () => void;
  progression: ProgressionState;
  franchise: FranchiseState;
  activeDifficulty: DifficultyMode;
  musicSnapshot: MusicDirectorSnapshot;
  onStartGameMode: (mode: PlayableGameMode, diff: DifficultyMode) => void;
  onOpenCareer: () => void;
  onOpenOwnerHub: () => void;
  onOpenGuides: () => void;
  onSelectCompanyTier: (tier: CompanyDifficulty, resetSeason: boolean) => void;
  onUpgradeExecSkill: (skillId: ExecSkillId) => void;
  onPlayCutscene: (id: CutsceneId) => void;
  onLaunchFireworks: () => void;
  onSelectTrack: (trackId: string) => void;
  onToggleMusic: () => void;
  onToggleAutoMatchMusic: () => void;
  onPlayOrgan: () => void;
  onSelectMusicChannel?: (channel: MusicChannelMode) => void;
  onTriggerRadioBreak?: () => void;
  onRefreshRadioNews?: () => void;
  radioLiveCount?: number;
  radioSyncing?: boolean;
}

type HubTab = 'modes' | 'progression' | 'studio';

interface TeamModeCard {
  id: PlayableGameMode;
  title: string;
  subtitle: string;
  summary: string;
  unlockId?: string;
}

const TEAM_MODES: TeamModeCard[] = [
  {
    id: 'match',
    title: '3-Inning Match',
    subtitle: 'Full innings · Baserunning',
    summary: 'Play three innings against Toledo with live counts, steals, sac flies, and walk-off drama.',
  },
  {
    id: 'derby',
    title: 'Home Run Derby',
    subtitle: '10 swings · Streak multiplier',
    summary: 'Aim LF, CF, or RF and crush bonus target rings to stack home run streak multipliers.',
  },
  {
    id: 'targets',
    title: 'Target Blitz',
    subtitle: '12 pitches · Shifting bullseye',
    summary: 'Hunt the glowing gold outfield ring as it moves across Indy alleys for 250x combo points.',
    unlockId: 'mode_targets',
  },
  {
    id: 'clutch',
    title: '9th-Inning Clutch',
    subtitle: 'Bot 9th · Down 3–5 · 2 on',
    summary: 'Step up in the bottom of the 9th with runners on 1st & 2nd against a pro closer for the walk-off.',
    unlockId: 'mode_clutch',
  },
  {
    id: 'duel',
    title: "Pitcher's Duel",
    subtitle: 'Mound command · 4 pitches',
    summary: 'Take the mound yourself: pick pitch types, spot the corner target, and stop the command meter.',
  },
  {
    id: 'practice',
    title: 'Batting Practice',
    subtitle: 'Unscored · Coach zone',
    summary: 'Dial in swing timing and aim reticle placement with helpful feedback after every pitch.',
  },
];

export function PlayHubModal({
  open,
  onClose,
  progression,
  franchise,
  activeDifficulty,
  musicSnapshot,
  onStartGameMode,
  onOpenCareer,
  onOpenOwnerHub,
  onOpenGuides,
  onSelectCompanyTier,
  onUpgradeExecSkill,
  onPlayCutscene,
  onLaunchFireworks,
  onSelectTrack,
  onToggleMusic,
  onToggleAutoMatchMusic,
  onPlayOrgan,
  onSelectMusicChannel,
  onTriggerRadioBreak,
  onRefreshRadioNews,
  radioLiveCount = 0,
  radioSyncing = false,
}: PlayHubModalProps) {
  const [tab, setTab] = useState<HubTab>('modes');
  const [selectedDiff, setSelectedDiff] = useState<DifficultyMode>(activeDifficulty);

  if (!open) return null;

  const unlocked = new Set(progression.unlockedIds);
  const rank = getRankForXp(progression.xp);
  const activeTier = franchise.companyTier ?? 'minor_league';

  const getUnlockHint = (unlockId?: string) =>
    unlockId ? UNLOCK_CATALOG.find((u) => u.id === unlockId)?.unlockDesc ?? 'Earn XP to unlock' : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Play Modes and Ballpark Studio"
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-4 bg-slate-950/60">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-white">
              Victory Field Command Center
            </h2>
            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
              <span>Level {rank.level} · {rank.title}</span>
              <span aria-hidden="true"> · </span>
              <span>{progression.xp.toLocaleString()} XP</span>
              <span aria-hidden="true"> · </span>
              <span>{progression.skillPoints} Skill Point{progression.skillPoints === 1 ? '' : 's'}</span>
              <span aria-hidden="true"> · </span>
              <span>{unlocked.size}/{UNLOCK_CATALOG.length} Unlocked</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenGuides}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Guides &amp; Coach
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Play Hub"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 border-b border-white/10 px-5 py-2.5 bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('modes')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'modes'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            Play &amp; Run Company
          </button>
          <button
            type="button"
            onClick={() => setTab('progression')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'progression'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Unlocks &amp; Ranks ({unlocked.size}/{UNLOCK_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('studio')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'studio'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Clapperboard className="h-3.5 w-3.5" />
            Cutscenes &amp; Music
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {tab === 'modes' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* LEFT COLUMN: BE THE TEAM */}
              <section className="space-y-3 rounded-xl border border-white/10 bg-slate-950/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Target className="h-4 w-4 text-emerald-400" />
                      Be the Team — On-Field Play
                    </h3>
                    <p className="text-xs text-slate-400">
                      Step into the batter&apos;s box, command the mound, or chase targets.
                    </p>
                  </div>

                  {/* Difficulty Picker */}
                  <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-white/10">
                    {(['easy', 'allstar', 'pro'] as DifficultyMode[]).map((d) => {
                      const isLocked = d === 'pro' && !unlocked.has('diff_pro');
                      const label = d === 'easy' ? 'Easy' : d === 'allstar' ? 'All-Star' : 'Pro';
                      return (
                        <button
                          key={d}
                          type="button"
                          disabled={isLocked}
                          onClick={() => setSelectedDiff(d)}
                          title={isLocked ? getUnlockHint('diff_pro') : `Set difficulty to ${label}`}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            isLocked
                              ? 'text-slate-500 cursor-not-allowed'
                              : selectedDiff === d
                                ? 'bg-emerald-500 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {isLocked && <Lock className="h-3 w-3" />}
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!unlocked.has('diff_pro') && (
                  <p className="text-[11px] text-amber-300/90">
                    Pro on-field difficulty unlocks after {getUnlockHint('diff_pro').toLowerCase()}.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {TEAM_MODES.map((m) => {
                    const isLocked = Boolean(m.unlockId && !unlocked.has(m.unlockId));
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={isLocked}
                        onClick={() => {
                          onStartGameMode(m.id, selectedDiff);
                          onClose();
                        }}
                        className={`text-left rounded-xl border p-3 transition-colors ${
                          isLocked
                            ? 'border-white/10 bg-slate-900/40 opacity-65 cursor-not-allowed'
                            : 'border-white/10 bg-slate-900/90 hover:border-emerald-400/50 hover:bg-slate-800/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{m.title}</span>
                          {isLocked ? (
                            <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          ) : (
                            <Play className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-emerald-300/90 mt-0.5">{m.subtitle}</p>
                        <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                          {isLocked ? `Unlock: ${getUnlockHint(m.unlockId)}` : m.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Career Mode Link */}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCareer();
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-left hover:bg-amber-500/20 transition-colors"
                >
                  <div>
                    <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-amber-300" />
                      Career: Road to Victory Field (12 Chapters)
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Play from the Westside Sandlot to Triple-A Championship Night with batting perks.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-amber-200 whitespace-nowrap shrink-0">
                    Open Career
                  </span>
                </button>
              </section>

              {/* RIGHT COLUMN: RUN THE COMPANY */}
              <section className="space-y-4 rounded-xl border border-white/10 bg-slate-950/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-amber-400" />
                      Run the Company — Front Office Tiers
                    </h3>
                    <p className="text-xs text-slate-400 tabular-nums">
                      Treasury {formatMoney(franchise.cash)} · Day {franchise.day} · Fill {franchise.fillPct}%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOwnerHub();
                    }}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                  >
                    Open Owner Hub
                  </button>
                </div>

                {/* 3 Complexity Tiers */}
                <div className="space-y-2.5">
                  {(['rookie', 'minor_league', 'pro'] as CompanyDifficulty[]).map((tierId) => {
                    const spec = COMPANY_TIER_CONFIG[tierId];
                    const isLocked = tierId === 'pro' && !unlocked.has('tier_pro');
                    const isCurrent = activeTier === tierId;

                    return (
                      <div
                        key={tierId}
                        className={`rounded-xl border p-3 transition-colors ${
                          isCurrent
                            ? 'border-amber-400/60 bg-amber-500/10'
                            : isLocked
                              ? 'border-white/10 bg-slate-900/40 opacity-65'
                              : 'border-white/10 bg-slate-900/80'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white flex items-center gap-1.5">
                              {isLocked && <Lock className="h-3.5 w-3.5 text-amber-400" />}
                              {spec.label}
                              {isCurrent && (
                                <span className="text-[11px] font-semibold text-amber-300">
                                  · Active
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">{spec.tagline}</p>
                          </div>
                          {!isLocked && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {!isCurrent && (
                                <button
                                  type="button"
                                  onClick={() => onSelectCompanyTier(tierId, false)}
                                  className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/15 transition-colors whitespace-nowrap"
                                >
                                  Switch Tier
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onSelectCompanyTier(tierId, true)}
                                className="rounded-md border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                              >
                                New Season
                              </button>
                            </div>
                          )}
                        </div>
                        <ul className="mt-2 space-y-0.5 text-[11px] text-slate-300">
                          {isLocked ? (
                            <li className="text-amber-300">
                              Unlock requirement: {getUnlockHint('tier_pro')}
                            </li>
                          ) : (
                            spec.summaryPoints.map((pt) => <li key={pt}>· {pt}</li>)
                          )}
                        </ul>
                      </div>
                    );
                  })}
                </div>

                {/* Executive Skills */}
                <div className="border-t border-white/10 pt-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-white">
                      Executive Skills
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                      {progression.skillPoints} Point{progression.skillPoints === 1 ? '' : 's'} Available
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {EXEC_SKILLS.map((sk) => {
                      const lvl = progression.execSkills[sk.id] ?? 0;
                      const canUpgrade = progression.skillPoints > 0 && lvl < sk.maxLevel;
                      return (
                        <div
                          key={sk.id}
                          className="rounded-lg border border-white/10 bg-slate-900/70 p-2.5 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs font-semibold text-white">
                              <span>{sk.label}</span>
                              <span className="font-mono tabular-nums text-amber-300">
                                Lv {lvl}/{sk.maxLevel}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 leading-snug">{sk.desc}</p>
                          </div>
                          <button
                            type="button"
                            disabled={!canUpgrade}
                            onClick={() => onUpgradeExecSkill(sk.id)}
                            className={`w-full rounded-md py-1 text-[11px] font-semibold transition-colors ${
                              lvl >= sk.maxLevel
                                ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                                : canUpgrade
                                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                  : 'bg-white/5 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {lvl >= sk.maxLevel ? 'Maxed Out' : 'Upgrade (+1 Point)'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          )}

          {tab === 'progression' && (
            <div className="space-y-5">
              {/* Rank & Progress Bar */}
              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Level {rank.level} — {rank.title}
                    </div>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {progression.xp.toLocaleString()} XP total
                      {rank.nextMin > rank.currentMin
                        ? ` · ${(rank.nextMin - progression.xp).toLocaleString()} XP to Level ${rank.level + 1}`
                        : ' · Top Executive Rank Achieved'}
                    </p>
                  </div>
                  <div className="text-xs text-slate-300 tabular-nums">
                    Games {progression.gamesPlayed} · HRs {progression.homeRunsHit} · Targets {progression.targetsHit} · Sim Days {progression.daysSimulated}
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${rank.pct}%` }}
                  />
                </div>
              </div>

              {/* Unlock Checklist */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {UNLOCK_CATALOG.map((item) => {
                  const isUnlocked = unlocked.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                        isUnlocked
                          ? 'border-emerald-400/35 bg-emerald-500/10'
                          : 'border-white/10 bg-slate-950/40'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-2">
                          {isUnlocked ? (
                            <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Lock className="h-4 w-4 text-amber-400 shrink-0" />
                          )}
                          {item.title}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {item.kind.toUpperCase()} · {item.unlockDesc}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          isUnlocked ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {isUnlocked ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'studio' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Cutscenes & Fireworks */}
              <section className="space-y-3 rounded-xl border border-white/10 bg-slate-950/50 p-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Camera className="h-4 w-4 text-sky-400" />
                    Cinematic Cutscenes &amp; Stadium FX
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Launch choreographed multi-camera sweeps and 3D skyline fireworks shows anytime.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onPlayCutscene('opening_flyover');
                      onClose();
                    }}
                    className="rounded-xl border border-white/10 bg-slate-900/80 p-3 text-left hover:border-sky-400/50 transition-colors"
                  >
                    <div className="text-xs font-bold text-white">Opening Broadcast Flyover</div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Chopper panorama diving over center field down behind home plate.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onPlayCutscene('homerun_showcase');
                      onClose();
                    }}
                    className="rounded-xl border border-white/10 bg-slate-900/80 p-3 text-left hover:border-sky-400/50 transition-colors"
                  >
                    <div className="text-xs font-bold text-white">Home Run Showcase</div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Tees up a live launch and tracks the outfield arc back to the skyline.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onPlayCutscene('fireworks_finale');
                      onClose();
                    }}
                    className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-left hover:border-amber-400/60 transition-colors"
                  >
                    <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Fireworks Finale Sweep
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">
                      Sweeps the bowl while 9 synchronized 3D rockets detonate over center field.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onPlayCutscene('sellout_sweep');
                      onClose();
                    }}
                    className="rounded-xl border border-white/10 bg-slate-900/80 p-3 text-left hover:border-sky-400/50 transition-colors"
                  >
                    <div className="text-xs font-bold text-white">Sellout Night Celebration</div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Canal-to-press-box sweep with stadium wave and fireworks show.
                    </p>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onLaunchFireworks();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    Launch 3D Sky Fireworks
                  </button>
                  <button
                    type="button"
                    onClick={onPlayOrgan}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Play Organ Charge
                  </button>
                </div>
              </section>

              {/* Music Director & Local Indy Radio Playlist */}
              <section className="space-y-3 rounded-xl border border-white/10 bg-slate-950/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      {musicSnapshot.channel === 'radio' ? (
                        <Radio className="h-4 w-4 text-sky-400" />
                      ) : (
                        <Music className="h-4 w-4 text-emerald-400" />
                      )}
                      {musicSnapshot.channel === 'radio'
                        ? 'WVF 1070 AM · Local Indy Radio'
                        : 'Ballpark Music Director'}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {musicSnapshot.channel === 'radio'
                        ? 'Local Indianapolis music rotation with live city news, traffic, weather & sports breaks (never overlaps voices).'
                        : 'Adaptive soundtrack matching on-field action & Front Office scenes.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleMusic}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                        musicSnapshot.enabled
                          ? 'bg-emerald-500 text-slate-950'
                          : 'border border-white/15 bg-white/5 text-slate-300 hover:text-white'
                      }`}
                    >
                      {musicSnapshot.enabled ? 'Audio On' : 'Audio Off'}
                    </button>
                    {musicSnapshot.channel === 'soundtrack' && (
                      <button
                        type="button"
                        onClick={onToggleAutoMatchMusic}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          musicSnapshot.autoMatch
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                            : 'border border-white/15 bg-white/5 text-slate-400'
                        }`}
                      >
                        Auto-Mood {musicSnapshot.autoMatch ? 'On' : 'Off'}
                      </button>
                    )}
                  </div>
                </div>

                {/* One-or-the-Other Channel Selector */}
                {onSelectMusicChannel && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectMusicChannel('soundtrack')}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        musicSnapshot.channel === 'soundtrack'
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                          : 'border-white/10 bg-slate-900/70 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Music className="h-3.5 w-3.5" />
                      Ballpark Soundtrack
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectMusicChannel('radio')}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        musicSnapshot.channel === 'radio'
                          ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                          : 'border-white/10 bg-slate-900/70 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Radio className="h-3.5 w-3.5" />
                      Indy 1070 Local Radio
                    </button>
                  </div>
                )}

                {musicSnapshot.channel === 'radio' && (
                  <div className="rounded-xl border border-sky-400/30 bg-sky-950/25 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-sky-200">
                        On Air: Music + Local Indy News, I-65/West St Traffic &amp; Weather
                        {radioLiveCount > 0 ? ` · ${radioLiveCount} live feeds synced` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {onTriggerRadioBreak && (
                        <button
                          type="button"
                          onClick={onTriggerRadioBreak}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-300 transition-colors"
                        >
                          <Newspaper className="h-3.5 w-3.5" />
                          Play News &amp; Traffic Break
                        </button>
                      )}
                      {onRefreshRadioNews && (
                        <button
                          type="button"
                          disabled={radioSyncing}
                          onClick={onRefreshRadioNews}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300/35 bg-white/5 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-white/10 disabled:opacity-60 transition-colors"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${radioSyncing ? 'animate-spin' : ''}`} />
                          {radioSyncing ? 'Fetching Live Indy News…' : 'Sync Live Indy Headlines'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {BALLPARK_PLAYLIST.map((track) => {
                    const isPlaying = musicSnapshot.currentTrack.id === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => onSelectTrack(track.id)}
                        className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                          isPlaying
                            ? 'border-emerald-400/55 bg-emerald-500/15'
                            : 'border-white/10 bg-slate-900/80 hover:border-white/25'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate flex items-center gap-2">
                            <Disc3 className={`h-3.5 w-3.5 shrink-0 ${isPlaying ? 'text-emerald-400' : 'text-slate-400'}`} />
                            {track.title}
                          </div>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {track.artist} · Moods: {track.moods.join(', ')}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-300 shrink-0">
                          {isPlaying && musicSnapshot.enabled ? 'Playing' : 'Play'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
