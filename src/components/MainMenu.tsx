import { useEffect, useState } from 'react';
import { Award, BookOpen, Briefcase, ChevronLeft, Lock, Play, Settings, Target, Trophy, Zap, Footprints, Hand, CircleDot, Swords, Flag } from 'lucide-react';
import { SlotAvatar } from './ProfilePicker';
import { CLUB_TIERS, isUnlockedId, skillLevel, SKILLS, UNLOCKS, type ClubTier, type PlayerProfile, type RecordId } from '../data/progression';
import type { DifficultyMode } from '../types/stadium';

export type PlayModeId = 'career' | 'duel' | 'match' | 'derby' | 'practice' | 'targets' | 'clutch' | 'fielding' | 'pitchtarget' | 'baserun';

const PLAY_MODES: { id: PlayModeId; label: string; desc: string; icon: typeof Play; unlock?: string; record?: RecordId; lowerBetter?: boolean; unit?: string }[] = [
  { id: 'career', label: 'Career', desc: '12 story chapters from tryouts to the title game.', icon: Flag },
  { id: 'match', label: 'Quick Game', desc: 'Three innings at the plate against Toledo.', icon: Play, record: 'match', unit: 'pts' },
  { id: 'duel', label: "Pitcher's Duel", desc: 'You pitch. Outthink a lineup that learns.', icon: Swords, record: 'duel', unit: 'K' },
  { id: 'derby', label: 'Home Run Derby', desc: 'Two minutes. Every homer scores its distance.', icon: Trophy, unlock: 'mg-derby', record: 'derby', unit: 'ft' },
  { id: 'targets', label: 'Target Blitz', desc: 'Land hits inside the glowing outfield ring. Combos multiply.', icon: Target, unlock: 'mode_targets', record: 'targets', unit: 'pts' },
  { id: 'clutch', label: '9th-Inning Clutch', desc: 'Bottom 9th, down two, two on. Walk it off.', icon: Zap, unlock: 'mode_clutch', record: 'clutch', unit: 'pts' },
  { id: 'practice', label: 'Batting Practice', desc: 'No score. Coaching on every swing.', icon: Target, unlock: 'mg-practice' },
  { id: 'fielding', label: 'Outfield Catch', desc: 'Read fly balls and run them down.', icon: Hand, unlock: 'mg-fielding', record: 'fielding', unit: 'pts' },
  { id: 'pitchtarget', label: 'Pitching Targets', desc: 'Hit the catcher\'s mitt with every pitch.', icon: CircleDot, unlock: 'mg-pitchtarget', record: 'pitchtarget', unit: 'pts' },
  { id: 'baserun', label: 'Base-Running Race', desc: 'Home to home. Cut every bag clean.', icon: Footprints, unlock: 'mg-baserun', record: 'baserun', lowerBetter: true, unit: 's' },
];

interface MainMenuProps {
  open: boolean;
  profile: PlayerProfile;
  canResume: boolean;
  onResume: () => void;
  onPlay: (id: PlayModeId) => void;
  onRunClub: (tier: ClubTier) => void;
  onOpenScreen: (s: 'progress' | 'playbook' | 'settings') => void;
  onOpenPlayers: () => void;
  slotColor: string;
  difficulty: DifficultyMode;
  onDifficulty: (d: DifficultyMode) => void;
}

const DIFFICULTIES: { id: DifficultyMode; label: string; unlock?: string }[] = [
  { id: 'easy', label: 'Rookie' },
  { id: 'allstar', label: 'All-Star' },
  { id: 'pro', label: 'Pro', unlock: 'diff_pro' },
];

export function MainMenu({ open, profile, canResume, onResume, onPlay, onRunClub, onOpenScreen, onOpenPlayers, slotColor, difficulty, onDifficulty }: MainMenuProps) {
  const [section, setSection] = useState<'home' | 'play' | 'club'>('home');
  useEffect(() => {
    if (open) setSection('home');
  }, [open]);
  if (!open) return null;
  const totalLvl = SKILLS.reduce((a, s) => a + skillLevel(profile.skillXp[s.id]).level, 0);
  const unlockedCount = UNLOCKS.filter((u) => isUnlockedId(profile, u.id)).length;
  const reqFor = (id: string) => UNLOCKS.find((u) => u.id === id)?.req ?? '';

  return (
    <div className="fixed inset-0 z-[70] flex flex-col overflow-y-auto" role="dialog" aria-label="Main menu">
      {/* Gradient keeps text readable over the live flyover */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050b16]/92 via-[#050b16]/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#050b16]/80 to-transparent" />

      <div className="relative z-10 flex min-h-full flex-col px-5 py-6 sm:px-10 sm:py-10 lg:px-14">
        <header className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#d4a34b]">Victory Field · Indianapolis</div>
            <h1 className="mt-1 text-4xl font-black uppercase leading-none tracking-tight text-[#f8f4ec] sm:text-6xl">
              Victory <span className="text-[#f2b33d]">Field</span>
            </h1>
          </div>
          <button onClick={onOpenPlayers} aria-label={`Player ${profile.name}. Switch or add players`} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-right backdrop-blur hover:border-white/30 cursor-pointer">
            <SlotAvatar slot={{ name: profile.name, color: slotColor }} size={34} />
            <div className="leading-tight">
              <div className="text-sm font-semibold text-white">{profile.name}</div>
              <div className="text-[11px] text-slate-300">
                Lv {totalLvl} · {unlockedCount}/{UNLOCKS.length} unlocked · Switch player
              </div>
            </div>
          </button>
        </header>

        <main className="mt-6 flex max-w-xl flex-1 flex-col gap-3 sm:mt-10">
          {section === 'home' && (
            <>
              <p className="max-w-md text-sm text-slate-200 sm:text-base">Two ways to play. Get on the field yourself, or run the club from the front office. Skills you earn in one carry into everything.</p>
              {canResume && (
                <button onClick={onResume} className="flex items-center justify-center gap-2 rounded-xl bg-white/12 px-4 py-3 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/20 cursor-pointer">
                  <Play className="h-4 w-4" aria-hidden="true" /> Resume
                </button>
              )}
              <button onClick={() => setSection('play')} className="group flex items-center gap-4 rounded-2xl bg-gradient-to-r from-[#b51e2e] to-[#d9354a] p-4 text-left shadow-[0_12px_40px_rgba(181,30,46,0.45)] hover:brightness-110 cursor-pointer sm:p-5">
                <Zap className="h-9 w-9 shrink-0 text-white" aria-hidden="true" />
                <div>
                  <div className="text-xl font-black uppercase tracking-wide text-white">Play Ball</div>
                  <div className="text-sm text-white/85">Bat, pitch, field and run. Career, quick games, Target Blitz, Clutch and five skill games.</div>
                </div>
              </button>
              <button onClick={() => setSection('club')} className="group flex items-center gap-4 rounded-2xl bg-gradient-to-r from-[#14284b] to-[#1f3d6e] p-4 text-left shadow-[0_12px_40px_rgba(20,40,75,0.5)] ring-1 ring-[#d4a34b]/40 hover:brightness-110 cursor-pointer sm:p-5">
                <Briefcase className="h-9 w-9 shrink-0 text-[#f2b33d]" aria-hidden="true" />
                <div>
                  <div className="text-xl font-black uppercase tracking-wide text-white">Run the Club</div>
                  <div className="text-sm text-white/85">Tickets, food, staff, sponsors and the books. Rookie, Minor League or Pro.</div>
                </div>
              </button>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {([
                  ['progress', 'Progress', Award],
                  ['playbook', 'Playbook', BookOpen],
                  ['settings', 'Settings', Settings],
                ] as const).map(([id, label, Icon]) => (
                  <button key={id} onClick={() => onOpenScreen(id)} className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-black/40 px-3 py-2.5 text-sm font-medium text-white ring-1 ring-white/12 backdrop-blur hover:bg-white/12 cursor-pointer">
                    <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                  </button>
                ))}
              </div>
            </>
          )}

          {section === 'play' && (
            <>
              <button onClick={() => setSection('home')} className="flex w-fit items-center gap-1 text-sm text-slate-300 hover:text-white cursor-pointer">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back
              </button>
              <h2 className="text-2xl font-black uppercase text-white">Play Ball</h2>
              <div role="radiogroup" aria-label="On-field difficulty" className="flex items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-300">Pitching</span>
                {DIFFICULTIES.map((d) => {
                  const lockedD = !!d.unlock && !isUnlockedId(profile, d.unlock);
                  return (
                    <button
                      key={d.id}
                      role="radio"
                      aria-checked={difficulty === d.id}
                      disabled={lockedD}
                      title={lockedD ? `Locked: ${reqFor(d.unlock!)}` : undefined}
                      onClick={() => onDifficulty(d.id)}
                      className={`flex min-h-[40px] items-center gap-1 rounded-lg px-3 text-sm font-semibold ring-1 ${difficulty === d.id ? 'bg-[#b51e2e] text-white ring-[#b51e2e]' : lockedD ? 'cursor-not-allowed bg-black/40 text-slate-500 ring-white/10' : 'cursor-pointer bg-black/40 text-slate-200 ring-white/15 hover:bg-white/12'}`}
                    >
                      {lockedD && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                      {d.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {PLAY_MODES.map((m) => {
                  const locked = !!m.unlock && !isUnlockedId(profile, m.unlock);
                  const rec = m.record ? profile.records[m.record] : undefined;
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      disabled={locked}
                      onClick={() => onPlay(m.id)}
                      className={`flex items-start gap-3 rounded-xl p-3 text-left ring-1 backdrop-blur min-h-[44px] ${locked ? 'cursor-not-allowed bg-black/45 ring-white/10 opacity-70' : 'cursor-pointer bg-black/45 ring-white/15 hover:bg-white/12'}`}
                    >
                      {locked ? <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" /> : <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#f2b33d]" aria-hidden="true" />}
                      <div className="min-w-0">
                        <div className="font-semibold text-white">{m.label}</div>
                        <div className="text-xs text-slate-300">{locked ? `Locked: ${reqFor(m.unlock!)}` : m.desc}</div>
                        {rec && rec.plays > 0 && (
                          <div className="mt-1 text-[11px] font-semibold text-emerald-300">
                            Best {m.lowerBetter ? rec.best.toFixed(2) : Math.round(rec.best).toLocaleString()} {m.unit} · {rec.plays} played
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {section === 'club' && (
            <>
              <button onClick={() => setSection('home')} className="flex w-fit items-center gap-1 text-sm text-slate-300 hover:text-white cursor-pointer">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back
              </button>
              <h2 className="text-2xl font-black uppercase text-white">Run the Club</h2>
              <p className="text-sm text-slate-300">Pick how much of the front office you run. You can switch any time from the menu.</p>
              <div className="grid gap-2">
                {(['rookie', 'minor_league', 'pro'] as ClubTier[]).map((t) => {
                  const def = CLUB_TIERS[t];
                  const unlockId = t === 'pro' ? 'tier_pro' : null;
                  const locked = !!unlockId && !isUnlockedId(profile, unlockId);
                  return (
                    <button
                      key={t}
                      disabled={locked}
                      onClick={() => onRunClub(t)}
                      className={`rounded-xl p-4 text-left ring-1 backdrop-blur ${locked ? 'cursor-not-allowed bg-black/45 opacity-70 ring-white/10' : 'cursor-pointer bg-black/45 ring-white/15 hover:bg-white/12'} ${profile.clubTier === t ? 'ring-2 ring-[#d4a34b]' : ''}`}
                    >
                      <div className="flex items-center gap-2">
                        {locked && <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />}
                        <span className="text-lg font-bold text-white">{def.label}</span>
                        {profile.clubTier === t && <span className="rounded bg-[#d4a34b] px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-950">Current</span>}
                      </div>
                      <div className="text-sm text-slate-300">{locked ? `Locked: ${reqFor(unlockId!)}` : def.tagline}</div>
                      {!locked && (
                        <ul className="mt-2 grid gap-0.5 text-xs text-slate-200 sm:grid-cols-2">
                          {def.summaryPoints.map((b) => (
                            <li key={b}>• {b}</li>
                          ))}
                        </ul>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </main>
        <footer className="relative z-10 mt-6 text-[11px] text-slate-400">Fan-made game. Not affiliated with any team or league. Player and sponsor names are fictional.</footer>
      </div>
    </div>
  );
}
