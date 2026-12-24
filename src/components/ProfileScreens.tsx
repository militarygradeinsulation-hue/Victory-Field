import { useState } from 'react';
import { X, Lock, Check, BookOpen, Award, Settings as Cog, PlayCircle } from 'lucide-react';
import { EXEC_SKILLS, getRankForXp, isUnlockedId, skillLevel, SKILLS, UNLOCKS, type GameSettings, type GraphicsLevel, type PlayerProfile } from '../data/progression';
import { BALLPARK_PLAYLIST } from '../engine/musicDirector';
import type { ExecSkillId } from '../types/franchise';
import type { CutsceneId } from '../types/stadium';
import { LESSONS, TUTORIALS } from '../data/coach';

export type ProfileScreen = 'progress' | 'playbook' | 'settings';

export const MUSIC_CHOICES: { id: string; label: string; unlock?: string }[] = [
  { id: 'auto', label: 'Auto (matches the scene)' },
  { id: 'menu', label: 'Title Theme' },
  { id: 'organ', label: 'Ballpark Organ', unlock: 'music-organ' },
  { id: 'funk', label: 'Walk-Up Funk' },
  { id: 'stretch', label: '7th Inning Waltz' },
  { id: 'office', label: 'Front Office Groove', unlock: 'music-office' },
  { id: 'night', label: 'Night Lights', unlock: 'music-night' },
  // recorded ballpark playlist (public-domain recordings)
  ...BALLPARK_PLAYLIST.map((t) => ({ id: t.id, label: `${t.shortLabel} (recorded)` })),
];

export const CAMERA_CHOICES: { id: string; label: string; unlock?: string }[] = [
  { id: 'broadcast', label: 'Broadcast (auto)' },
  { id: 'centerfield', label: 'Center field', unlock: 'cam-centerfield' },
  { id: 'highhome', label: 'High home' },
  { id: 'dugout', label: 'Dugout rail', unlock: 'cam-dugout' },
  { id: 'blimp', label: 'Blimp', unlock: 'cam_helicopter' },
  { id: 'follow', label: 'Follow the ball' },
];

export const UNIFORM_CHOICES: { id: string; label: string; unlock?: string }[] = [
  { id: 'home', label: 'Home whites' },
  { id: 'throwback', label: 'Throwback cream', unlock: 'cos-throwback' },
  { id: 'alt', label: 'Navy alternate', unlock: 'cos-alt' },
];

interface Props {
  screen: ProfileScreen | null;
  profile: PlayerProfile;
  lowPower: boolean;
  onClose: () => void;
  onChangeScreen: (s: ProfileScreen) => void;
  onUpdateSettings: (patch: Partial<GameSettings & { coach: boolean }>) => void;
  onRename: (name: string) => void;
  onStartTutorial: (id: string) => void;
  onUpgradeExecSkill?: (id: ExecSkillId) => void;
  onPlayCutscene?: (id: CutsceneId) => void;
  onLaunchFireworks?: () => void;
  onPlayOrgan?: () => void;
}

const CINEMA: { id: CutsceneId; label: string; unlock?: string }[] = [
  { id: 'opening_flyover', label: 'Opening flyover' },
  { id: 'intro', label: 'Downtown intro' },
  { id: 'homerun_showcase', label: 'Home run sweep' },
  { id: 'sellout_sweep', label: 'Sellout night' },
  { id: 'fireworks_finale', label: 'Fireworks finale', unlock: 'fx_fireworks' },
];

export function ProfileScreens({ screen, profile, lowPower, onClose, onChangeScreen, onUpdateSettings, onRename, onStartTutorial, onUpgradeExecSkill, onPlayCutscene, onLaunchFireworks, onPlayOrgan }: Props) {
  const [lessonOpen, setLessonOpen] = useState<string | null>(null);
  if (!screen) return null;
  const st = profile.settings;
  const lockable = <T extends { unlock?: string }>(c: T) => !c.unlock || isUnlockedId(profile, c.unlock);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" role="dialog" aria-label="Profile">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-[#0b1628] text-white shadow-2xl ring-1 ring-white/10 sm:rounded-2xl">
        <div className="flex items-center gap-1 border-b border-white/10 px-3 py-2">
          {([
            ['progress', 'Progress', Award],
            ['playbook', 'Playbook', BookOpen],
            ['settings', 'Settings', Cog],
          ] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => onChangeScreen(id)} className={`flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium cursor-pointer ${screen === id ? 'bg-[#b51e2e]' : 'text-slate-300 hover:bg-white/10'}`}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </button>
          ))}
          <button onClick={onClose} aria-label="Close" className="ml-auto flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-4">
          {screen === 'progress' && (
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                Player name
                <input defaultValue={profile.name} maxLength={16} onBlur={(e) => onRename(e.target.value.trim() || 'Rookie')} className="rounded-lg bg-white/8 px-3 py-2 text-sm text-white ring-1 ring-white/15" />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {SKILLS.map((s) => {
                  const lv = skillLevel(profile.skillXp[s.id]);
                  return (
                    <div key={s.id} className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
                      <div className="flex items-baseline justify-between">
                        <span className="font-semibold">{s.label}</span>
                        <span className="text-sm font-bold" style={{ color: s.color }}>Lv {lv.level}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">{s.desc}</div>
                      <div className="mt-2 h-2 overflow-hidden rounded bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={lv.need} aria-valuenow={lv.into} aria-label={`${s.label} progress`}>
                        <div className="h-full rounded" style={{ width: `${(lv.into / lv.need) * 100}%`, background: s.color }} />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">{lv.into} / {lv.need} XP to level {lv.level + 1}</div>
                    </div>
                  );
                })}
              </div>
              <div className="text-xs text-slate-300">{profile.gamesPlayed} games played · {profile.clubDays} club game days</div>
              {(() => {
                const rank = getRankForXp(profile.xp);
                return (
                  <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">Front office rank {rank.level}: {rank.title}</span>
                      <span className="text-xs text-slate-300">{profile.xp.toLocaleString()} XP</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={rank.pct} aria-label="Rank progress">
                      <div className="h-full rounded bg-[#d4a34b]" style={{ width: `${rank.pct}%` }} />
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm font-semibold">Exec skills</span>
                      <span className="text-xs text-amber-300">{profile.skillPoints} point{profile.skillPoints === 1 ? '' : 's'} to spend</span>
                    </div>
                    <ul className="mt-1.5 grid gap-1.5">
                      {EXEC_SKILLS.map((sk) => {
                        const lvl = profile.execSkills[sk.id] ?? 0;
                        const can = profile.skillPoints > 0 && lvl < sk.maxLevel;
                        return (
                          <li key={sk.id} className="flex items-center gap-2 rounded-lg bg-black/20 px-2.5 py-2">
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium">{sk.label} <span className="text-xs text-slate-400">{lvl}/{sk.maxLevel}</span></div>
                              <div className="text-[11px] text-slate-400">{sk.desc}</div>
                            </div>
                            <button disabled={!can || !onUpgradeExecSkill} onClick={() => onUpgradeExecSkill?.(sk.id)} className={`min-h-[40px] rounded-lg px-3 text-xs font-bold ${can ? 'bg-[#b51e2e] text-white cursor-pointer hover:brightness-110' : 'bg-white/8 text-slate-500 cursor-not-allowed'}`}>
                              Upgrade
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })()}
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#d4a34b]">Unlocks</h3>
              <ul className="grid gap-1.5">
                {UNLOCKS.map((u) => {
                  const on = isUnlockedId(profile, u.id);
                  return (
                    <li key={u.id} className={`flex items-start gap-2 rounded-lg px-3 py-2 ring-1 ${on ? 'bg-emerald-500/10 ring-emerald-400/25' : 'bg-white/4 ring-white/10'}`}>
                      {on ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" /> : <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />}
                      <div>
                        <div className="text-sm font-medium">{u.label}</div>
                        <div className="text-[11px] text-slate-400">{on ? u.desc : `To unlock: ${u.req}`}</div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {screen === 'playbook' && (
            <div className="flex flex-col gap-4">
              <h3 className="text-sm font-bold uppercase tracking-wide text-[#d4a34b]">Tutorials</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {TUTORIALS.map((t) => (
                  <button key={t.id} onClick={() => onStartTutorial(t.id)} className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-left ring-1 ring-white/10 hover:bg-white/10 min-h-[44px] cursor-pointer">
                    <PlayCircle className="h-5 w-5 shrink-0 text-[#f2b33d]" aria-hidden="true" />
                    <div>
                      <div className="text-sm font-medium">{t.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {t.topic === 'baseball' ? 'Baseball' : 'Business'} · {t.steps.length} steps{profile.tutorialsDone.includes(t.id) ? ' · done' : ''}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              {(['baseball', 'business'] as const).map((topic) => (
                <div key={topic}>
                  <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-[#d4a34b]">{topic === 'baseball' ? 'Baseball lessons' : 'Business lessons'}</h3>
                  <ul className="grid gap-1.5">
                    {LESSONS.filter((l) => l.topic === topic).map((l) => (
                      <li key={l.id}>
                        <button onClick={() => setLessonOpen(lessonOpen === l.id ? null : l.id)} aria-expanded={lessonOpen === l.id} className="w-full rounded-lg bg-white/5 px-3 py-2 text-left ring-1 ring-white/10 hover:bg-white/10 cursor-pointer">
                          <div className="flex items-center justify-between text-sm font-medium">
                            {l.title}
                            {profile.lessonsSeen.includes(l.id) && <span className="text-[10px] text-emerald-300">seen in play</span>}
                          </div>
                          {lessonOpen === l.id && <p className="mt-1 text-sm text-slate-300">{l.body}</p>}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {screen === 'settings' && (
            <div className="flex flex-col gap-4 text-sm">
              <Toggle label="Coach tips and tutorials" desc="Step-by-step help and short lessons when something happens." on={st.coach} onChange={(v) => onUpdateSettings({ coach: v })} />
              <Toggle label="Cutscenes" desc="Intro flyover, walk-ups, home run replays, inning flybys and recaps." on={st.cutscenes} onChange={(v) => onUpdateSettings({ cutscenes: v })} />
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 font-semibold">Graphics</legend>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['auto', 'low', 'high', 'ultra'] as GraphicsLevel[]).map((g) => (
                    <button key={g} onClick={() => onUpdateSettings({ graphics: g })} aria-pressed={st.graphics === g} className={`min-h-[44px] rounded-lg px-2 py-2 font-medium capitalize cursor-pointer ${st.graphics === g ? 'bg-[#b51e2e]' : 'bg-white/8 hover:bg-white/14'}`}>
                      {g}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  {lowPower
                    ? 'This device runs Low effects so it stays in 3D. High and Ultra still raise resolution where it can.'
                    : 'High adds bloom and color grading. Ultra adds ambient occlusion and depth of field in cutscenes.'}
                </p>
              </fieldset>
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Music volume</span>
                <input type="range" min={0} max={1} step={0.05} value={st.musicVolume} onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })} />
              </label>
              <Select label="Music" value={st.musicTrack} options={MUSIC_CHOICES} isOpen={lockable} onChange={(v) => onUpdateSettings({ musicTrack: v })} />
              <Select label="Default camera" value={st.camera} options={CAMERA_CHOICES} isOpen={lockable} onChange={(v) => onUpdateSettings({ camera: v })} />
              <Select label="Uniforms" value={st.cosmetic} options={UNIFORM_CHOICES} isOpen={lockable} onChange={(v) => onUpdateSettings({ cosmetic: v })} />
              {onPlayCutscene && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 font-semibold">Cinema</legend>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {CINEMA.map((c) => {
                      const open = lockable(c);
                      return (
                        <button key={c.id} disabled={!open} onClick={() => onPlayCutscene(c.id)} className={`flex min-h-[44px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold ${open ? 'bg-white/8 hover:bg-white/14 cursor-pointer' : 'bg-white/4 text-slate-500 cursor-not-allowed'}`}>
                          {open ? <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" /> : <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                          {c.label}
                        </button>
                      );
                    })}
                    {onLaunchFireworks && (
                      <button disabled={!isUnlockedId(profile, 'fx_fireworks')} onClick={onLaunchFireworks} className="min-h-[44px] rounded-lg bg-white/8 px-2 text-xs font-semibold hover:bg-white/14 cursor-pointer disabled:cursor-not-allowed disabled:text-slate-500">
                        Launch fireworks
                      </button>
                    )}
                    {onPlayOrgan && (
                      <button onClick={onPlayOrgan} className="min-h-[44px] rounded-lg bg-white/8 px-2 text-xs font-semibold hover:bg-white/14 cursor-pointer">
                        Organ charge
                      </button>
                    )}
                  </div>
                </fieldset>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Toggle({ label, desc, on, onChange }: { label: string; desc: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)} role="switch" aria-checked={on} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2.5 text-left ring-1 ring-white/10 cursor-pointer">
      <div>
        <div className="font-semibold">{label}</div>
        <div className="text-[11px] text-slate-400">{desc}</div>
      </div>
      <span className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? 'bg-emerald-500' : 'bg-slate-600'}`}>
        <span className={`h-5 w-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

function Select({ label, value, options, isOpen, onChange }: { label: string; value: string; options: { id: string; label: string; unlock?: string }[]; isOpen: (o: { unlock?: string }) => boolean; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="min-h-[44px] rounded-lg bg-white/8 px-3 py-2 text-white ring-1 ring-white/15">
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={!isOpen(o)} className="bg-[#0b1628]">
            {o.label}
            {!isOpen(o) ? ' (locked)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
