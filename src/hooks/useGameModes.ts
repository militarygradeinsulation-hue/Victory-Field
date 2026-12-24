import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { VictoryFieldEngine, GameEventKind } from '../engine/VictoryFieldEngine';
import type { MiniGameState } from '../engine/miniGames';
import type { CutsceneId } from '../engine/cinematics';
import type { MusicTrackId } from '../engine/audio';
import type { KidGameState } from '../types/stadium';
import {
  awardSkillXp,
  CLUB_TIERS,
  isUnlockedId,
  recordScore,
  skillLevel,
  SKILLS,
  type ClubTier,
  type GameSettings,
  type PlayerProfile,
  type ProgressionState,
  type RecordId,
  type UnlockDefinition,
  type XpAward,
} from '../data/progression';
import { closeProDay, loadProFinance, saveProFinance, startCapacityProject, takeLoan, type ProFinanceState } from '../data/clubTiers';
import { COACH_TRIGGERS, LESSONS, TUTORIALS, type CoachContext, type Tutorial } from '../data/coach';
import type { CoachTip, ToastItem } from '../components/CoachOverlay';
import type { PlayModeId } from '../components/MainMenu';
import type { ProfileScreen } from '../components/ProfileScreens';

export type PlayContext = 'menu' | 'club' | 'play';

/** Events the engine sends through App; a stable bus so the engine's callbacks never go stale. */
export interface ModesBus {
  mini: (s: MiniGameState) => void;
  cutscene: (id: CutsceneId | null, caption: string | null) => void;
  event: (k: GameEventKind) => void;
}

const TUTORIAL_FOR: Partial<Record<PlayModeId | ClubTier, string>> = {
  match: 'tut-batting',
  career: 'tut-batting',
  derby: 'tut-batting',
  practice: 'tut-batting',
  duel: 'tut-pitching',
  pitchtarget: 'tut-pitching',
  fielding: 'tut-fielding',
  baserun: 'tut-baserun',
  rookie: 'tut-club-rookie',
  minor_league: 'tut-club-minor',
  pro: 'tut-club-pro',
};

/** Music for the scene: an original synthesized theme, or the recorded ballpark playlist. */
export type MusicChoice = { source: 'synth'; id: MusicTrackId } | { source: 'recorded'; id: string | null };

interface Args {
  engineRef: React.MutableRefObject<VictoryFieldEngine | null>;
  kidGame: KidGameState;
  coachContext: () => CoachContext;
  hourOfDay: number;
  onToast: (msg: string) => void;
  /** The one progression state (owned by App, saved per local player). */
  progression: ProgressionState;
  progressionRef: React.MutableRefObject<ProgressionState>;
  commitProgression: (next: ProgressionState) => void;
  playerName: string;
  clubTier: ClubTier;
  onSelectClubTier: (t: ClubTier) => void;
}

export function useGameModes({ engineRef, kidGame, coachContext, hourOfDay, onToast, progression, progressionRef, commitProgression, playerName, clubTier, onSelectClubTier }: Args) {
  const profile: PlayerProfile = useMemo(
    () => ({ ...progression, name: playerName, clubTier, clubDays: progression.daysSimulated, settings: { ...progression.settings, coach: progression.coachTipsOn } }),
    [progression, playerName, clubTier],
  );
  const profileRef = progressionRef;
  const setProfile = commitProgression;
  const [menuOpen, setMenuOpen] = useState(false);
  const [screen, setScreen] = useState<ProfileScreen | null>(null);
  const [context, setContext] = useState<PlayContext>('menu');
  const [mini, setMini] = useState<MiniGameState>({ kind: null, phase: 'ready', round: 0, rounds: 0, score: 0, banner: '', hint: '' });
  const [cutscene, setCutscene] = useState<{ id: CutsceneId | null; caption: string | null }>({ id: null, caption: null });
  const [tutorial, setTutorial] = useState<Tutorial | null>(null);
  const [tutStep, setTutStep] = useState(0);
  const [tip, setTip] = useState<CoachTip | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [proFinance, setProFinance] = useState<ProFinanceState>(() => loadProFinance());
  const lastTipAt = useRef(0);
  const triggerAt = useRef<Record<string, number>>({});
  const prevKidPhase = useRef<string>('ready');
  const tutorialRef = useRef<{ t: Tutorial | null; step: number }>({ t: null, step: 0 });
  const tier = CLUB_TIERS[clubTier];

  useEffect(() => {
    const lv = (id: 'batting' | 'pitching' | 'fielding') => skillLevel(progression.skillXp[id]).level;
    engineRef.current?.setSkillLevels({ batting: lv('batting'), pitching: lv('pitching'), fielding: lv('fielding') });
  }, [progression.skillXp, engineRef]);
  useEffect(() => saveProFinance(proFinance), [proFinance]);
  useEffect(() => {
    tutorialRef.current = { t: tutorial, step: tutStep };
  }, [tutorial, tutStep]);

  const pushToast = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = `${t.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ ...t, id }, ...prev].slice(0, 5));
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 6000);
  }, []);

  /** One toast pipeline for every unlock and level-up in the game. */
  const announce = useCallback(
    (res: { newlyUnlocked: UnlockDefinition[]; levelUps?: { skill: string; level: number }[]; rankedUp?: boolean; newRankTitle?: string }) => {
      res.levelUps?.forEach((l) => pushToast({ kind: 'level', title: `${SKILLS.find((s) => s.id === l.skill)?.label} level ${l.level}`, text: 'Keep going: new unlocks open as your skills grow.' }));
      if (res.rankedUp && res.newRankTitle) pushToast({ kind: 'level', title: `Rank up: ${res.newRankTitle}`, text: 'You earned an Exec skill point. Spend it in Progress.' });
      res.newlyUnlocked.forEach((u) => pushToast({ kind: 'unlock', title: u.title, text: u.desc }));
      if (res.newlyUnlocked.length) engineRef.current?.playUnlockChime();
    },
    [pushToast, engineRef],
  );

  /**
   * Award skill XP. Quick games and club days are already counted by the front office
   * (games played, days simulated); mini-games count themselves here and earn account XP too.
   */
  const grant = useCallback(
    (awards: XpAward[], opts: { gamePlayed?: boolean; accountXp?: number } = {}) => {
      const res = awardSkillXp(profileRef.current, awards, { accountXp: opts.accountXp, stats: opts.gamePlayed ? { gamesPlayed: 1 } : undefined });
      profileRef.current = res.next;
      setProfile(res.next);
      announce(res);
    },
    [announce, profileRef, setProfile],
  );

  const record = useCallback(
    (id: RecordId, score: number, lowerIsBetter = false, label = '') => {
      const r = recordScore(profileRef.current, id, score, lowerIsBetter);
      profileRef.current = r.next;
      setProfile(r.next);
      if (r.newBest) pushToast({ kind: 'record', title: label || 'Personal best', text: lowerIsBetter ? `${score.toFixed(2)} s` : `${Math.round(score).toLocaleString()}` });
    },
    [pushToast, profileRef, setProfile],
  );

  // ---------- tutorials ----------
  const startTutorial = useCallback((id: string) => {
    const t = TUTORIALS.find((x) => x.id === id) ?? null;
    setTutorial(t);
    setTutStep(0);
    setScreen(null);
  }, []);
  const finishTutorial = useCallback(() => {
    const t = tutorialRef.current.t;
    if (t && !profileRef.current.tutorialsDone.includes(t.id)) {
      // finishing a tutorial the first time earns account XP
      const res = awardSkillXp({ ...profileRef.current, tutorialsDone: [...profileRef.current.tutorialsDone, t.id] }, [], { accountXp: 75, stats: { completedGuideId: t.id } });
      profileRef.current = res.next;
      setProfile(res.next);
      announce(res);
    }
    setTutorial(null);
    setTutStep(0);
  }, [announce, profileRef, setProfile]);
  const nextStep = useCallback(() => {
    const { t, step } = tutorialRef.current;
    if (!t) return;
    if (step + 1 >= t.steps.length) finishTutorial();
    else setTutStep(step + 1);
  }, [finishTutorial]);
  const maybeAutoTutorial = useCallback(
    (key: PlayModeId | ClubTier) => {
      const id = TUTORIAL_FOR[key];
      if (id && profileRef.current.coachTipsOn && !profileRef.current.tutorialsDone.includes(id)) window.setTimeout(() => startTutorial(id), 900);
    },
    [startTutorial, profileRef],
  );
  /** A tutorial step that waits for an action moves on when that action happens. */
  const notify = useCallback(
    (ev: string) => {
      const { t, step } = tutorialRef.current;
      if (t && t.steps[step]?.waitFor === ev) window.setTimeout(nextStep, 700);
    },
    [nextStep],
  );

  // ---------- engine events ----------
  const bus = useRef<ModesBus>({ mini: () => {}, cutscene: () => {}, event: () => {} });
  bus.current.mini = (s) => {
    setMini((prev) => {
      if (prev.phase !== 'finished' && s.phase === 'finished' && s.kind) {
        if (s.kind === 'fielding') {
          grant([{ skill: 'fielding', amount: (s.catches ?? 0) * 22 + (s.dives ?? 0) * 15 + 20 }], { gamePlayed: true, accountXp: 40 });
          record('fielding', s.score, false, 'Outfield Catch best');
        } else if (s.kind === 'pitchtarget') {
          grant([{ skill: 'pitching', amount: Math.round(s.score / 7) + 20 }], { gamePlayed: true, accountXp: 40 });
          record('pitchtarget', s.score, false, 'Pitching Targets best');
        } else {
          const t = s.score;
          grant([{ skill: 'fielding', amount: Math.max(15, Math.round(90 - t * 2)) }, { skill: 'batting', amount: 15 }], { gamePlayed: true, accountXp: 40 });
          record('baserun', t, true, 'Base-Running best');
        }
      }
      return s;
    });
  };
  bus.current.cutscene = (id, caption) => setCutscene({ id, caption });
  bus.current.event = (k) => {
    notify(k);
    if (k === 'homerun') engineRef.current?.setMusicIntensity(1);
  };

  // kid-game finish -> XP + records
  useEffect(() => {
    const was = prevKidPhase.current;
    prevKidPhase.current = kidGame.active ? kidGame.phase : 'ready';
    if (!kidGame.active || was === 'finished' || kidGame.phase !== 'finished') return;
    const st = kidGame.stats;
    if (kidGame.mode === 'duel') {
      const d = kidGame.duel;
      grant([{ skill: 'pitching', amount: (d?.k ?? 0) * 20 + kidGame.outs * 6 + 30 }]);
      record('duel', d?.k ?? 0, false, "Pitcher's Duel strikeouts");
    } else {
      const xp = (st?.h ?? kidGame.hits) * 12 + (st?.hr ?? kidGame.homeRuns) * 25 + Math.round(kidGame.score / 60) + 20;
      grant([{ skill: 'batting', amount: kidGame.mode === 'practice' ? Math.round(xp * 0.5) : xp }]);
      if (kidGame.mode === 'derby') record('derby', kidGame.score, false, 'Derby best');
      else if (kidGame.mode === 'match') record('match', kidGame.score, false, 'Quick Game best');
      else if (kidGame.mode === 'targets') record('targets', kidGame.score, false, 'Target Blitz best');
      else if (kidGame.mode === 'clutch') record('clutch', kidGame.score, false, 'Clutch best');
    }
  }, [kidGame.active, kidGame.phase, kidGame.mode, kidGame.score, kidGame.hits, kidGame.homeRuns, kidGame.outs, kidGame.duel, kidGame.stats, grant, record]);

  // ---------- settings -> engine ----------
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    e.setGraphicsLevel(profile.settings.graphics);
  }, [profile.settings.graphics, engineRef]);
  useEffect(() => {
    engineRef.current?.setCutscenesEnabled(profile.settings.cutscenes);
  }, [profile.settings.cutscenes, engineRef]);
  useEffect(() => {
    engineRef.current?.setMusicVolume(profile.settings.musicVolume);
  }, [profile.settings.musicVolume, engineRef]);
  useEffect(() => {
    engineRef.current?.setUniformSet(profile.settings.cosmetic);
  }, [profile.settings.cosmetic, engineRef]);
  useEffect(() => {
    if (!progression.coachTipsOn) {
      setTip(null);
      setTutorial(null);
    }
  }, [progression.coachTipsOn]);

  // music: a picked track wins; Auto follows the scene
  const night = hourOfDay < 6 || hourOfDay > 20;
  const autoTrack: MusicTrackId = useMemo(() => {
    if (menuOpen || context === 'menu') return 'menu';
    if (context === 'club') return isUnlockedId(profile, 'music-office') ? 'office' : 'organ';
    if (night && isUnlockedId(profile, 'music-night')) return 'night';
    return kidGame.active && kidGame.inning >= 7 ? 'stretch' : 'organ';
  }, [menuOpen, context, night, kidGame.active, kidGame.inning, profile]);
  const SYNTH_IDS = ['menu', 'organ', 'funk', 'stretch', 'office', 'night'];
  const picked = profile.settings.musicTrack;
  const musicChoice: MusicChoice = useMemo(() => {
    if (picked !== 'auto') return SYNTH_IDS.includes(picked) ? { source: 'synth', id: picked as MusicTrackId } : { source: 'recorded', id: picked };
    // Auto: originals on the menu, in the office and at night; the recorded playlist during day games
    if (autoTrack === 'organ' && context === 'play' && !night) return { source: 'recorded', id: null };
    return { source: 'synth', id: autoTrack };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked, autoTrack, context, night]);
  useEffect(() => {
    if (musicChoice.source === 'synth') engineRef.current?.setMusicTrack(musicChoice.id);
  }, [musicChoice, engineRef]);
  // adaptive intensity: late, close games and runners on push it up
  useEffect(() => {
    let v = context === 'club' ? 0.25 : 0.4;
    if (kidGame.active) {
      const close = Math.abs(kidGame.homeScore - kidGame.awayScore) <= 1;
      const late = kidGame.inning >= Math.max(2, kidGame.totalInnings);
      v = 0.35 + (close ? 0.2 : 0) + (late ? 0.2 : 0) + kidGame.bases.filter(Boolean).length * 0.08;
    }
    if (mini.kind) v = 0.6;
    engineRef.current?.setMusicIntensity(Math.min(1, v));
  }, [context, kidGame.active, kidGame.homeScore, kidGame.awayScore, kidGame.inning, kidGame.totalInnings, kidGame.bases, mini.kind, engineRef]);

  // ---------- coach triggers ----------
  useEffect(() => {
    if (!progression.coachTipsOn || menuOpen) return;
    const timer = window.setInterval(() => {
      if (tutorialRef.current.t || Date.now() - lastTipAt.current < 25000) return;
      const c = coachContext();
      for (const trg of COACH_TRIGGERS) {
        const baseball = trg.id === 'trg-twostrikes' || trg.id === 'trg-ahead';
        if (baseball !== (context === 'play')) continue;
        if (trg.id === 'trg-debt' && !tier.proFinance) continue;
        const last = triggerAt.current[trg.id] ?? 0;
        if (Date.now() - last < trg.cooldownSec * 1000) continue;
        const text = trg.test(c);
        if (!text) continue;
        triggerAt.current[trg.id] = Date.now();
        lastTipAt.current = Date.now();
        const lesson = LESSONS.find((l) => l.id === trg.lessonId);
        setTip({ id: trg.id, title: lesson?.title ?? 'Tip', text, lessonBody: lesson?.body });
        if (lesson && !profileRef.current.lessonsSeen.includes(lesson.id)) {
          const next = { ...profileRef.current, lessonsSeen: [...profileRef.current.lessonsSeen, lesson.id] };
          profileRef.current = next;
          setProfile(next);
        }
        window.setTimeout(() => setTip((cur) => (cur?.id === trg.id ? null : cur)), 16000);
        break;
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [progression.coachTipsOn, menuOpen, context, coachContext, tier.proFinance, profileRef, setProfile]);

  // ---------- actions ----------
  const openMenu = useCallback(() => {
    engineRef.current?.stopMiniGame();
    engineRef.current?.startMenuFlyover();
    setMenuOpen(true);
    setTutorial(null);
    setTip(null);
  }, [engineRef]);

  const closeMenu = useCallback(() => {
    engineRef.current?.stopMenuFlyover();
    setMenuOpen(false);
  }, [engineRef]);

  const playMode = useCallback(
    (id: PlayModeId, start: { kid: (mode: 'match' | 'derby' | 'practice' | 'duel' | 'targets' | 'clutch') => void; career: () => void }) => {
      closeMenu();
      setContext('play');
      const e = engineRef.current;
      if (!e) return;
      if (id === 'fielding' || id === 'pitchtarget' || id === 'baserun') e.startMiniGame(id);
      else if (id === 'career') start.career();
      else start.kid(id);
      const cam = profileRef.current.settings.camera;
      if (cam !== 'broadcast' && (id === 'match' || id === 'duel')) window.setTimeout(() => e.setBroadcastCam(cam), 4200);
      maybeAutoTutorial(id);
    },
    [closeMenu, engineRef, maybeAutoTutorial],
  );

  const runClub = useCallback(
    (t: ClubTier) => {
      closeMenu();
      setContext('club');
      engineRef.current?.stopMiniGame();
      engineRef.current?.exitKidGame();
      if (t !== clubTier) {
        onSelectClubTier(t);
        onToast(`${CLUB_TIERS[t].label} club: ${CLUB_TIERS[t].tagline}`);
      }
      maybeAutoTutorial(t);
    },
    [closeMenu, engineRef, maybeAutoTutorial, onToast, clubTier, onSelectClubTier],
  );

  const updateSettings = useCallback(
    (patch: Partial<GameSettings & { coach: boolean }>) => {
      const { coach, ...rest } = patch;
      const cur = profileRef.current;
      const next: ProgressionState = { ...cur, coachTipsOn: coach ?? cur.coachTipsOn, settings: { ...cur.settings, ...rest } };
      profileRef.current = next;
      setProfile(next);
      if (patch.camera && context === 'play') engineRef.current?.setBroadcastCam(patch.camera);
    },
    [context, engineRef, profileRef, setProfile],
  );

  const rename = useCallback(
    (name: string) => {
      engineRef.current?.setPlayerName(name);
    },
    [engineRef],
  );

  /** A club game day: tier tuning, Pro books and XP. Returns the cash and seat changes for App. */
  const closeClubDay = useCallback(
    (summary: { day: number; ticketRev: number; concessionRev: number; sponsorRev: number; payroll: number; net: number; fillPct: number }, opsLoss: number, buzz: number) => {
      // the front office already applies the tier's demand, payroll and loss rules to the day
      const t = CLUB_TIERS[clubTier];
      const revenue = summary.ticketRev + summary.concessionRev + summary.sponsorRev;
      let cashDelta = 0;
      let seats = 0;
      let note: string | undefined;
      if (t.proFinance) {
        const r = closeProDay(proFinanceRef.current, summary.day, Math.round(revenue), Math.round(summary.payroll), opsLoss);
        proFinanceRef.current = r.state;
        setProFinance(r.state);
        cashDelta += r.cashDelta;
        seats = r.seatsAdded;
        note = r.note;
      }
      const net = summary.net + cashDelta;
      grant(
        [
          { skill: 'operations', amount: 18 + Math.round(summary.fillPct / 6) },
          { skill: 'finance', amount: net > 0 ? 14 + Math.min(40, Math.round(net / 4000)) : 6 },
          { skill: 'marketing', amount: 8 + Math.round(buzz / 10) },
        ],
      );
      notify('gameday');
      return { cashDelta, seats, note, net };
    },
    [grant, notify, clubTier],
  );
  const proFinanceRef = useRef(proFinance);
  useEffect(() => {
    proFinanceRef.current = proFinance;
  }, [proFinance]);

  const proTakeLoan = useCallback((id: string, day: number) => {
    const r = takeLoan(proFinanceRef.current, id, day);
    proFinanceRef.current = r.state;
    setProFinance(r.state);
    return r.cash;
  }, []);
  const proStartProject = useCallback((id: string) => {
    const r = startCapacityProject(proFinanceRef.current, id);
    proFinanceRef.current = r.state;
    setProFinance(r.state);
    return r.cost;
  }, []);

  return {
    profile,
    tier,
    menuOpen,
    openMenu,
    closeMenu,
    screen,
    setScreen,
    context,
    setContext,
    mini,
    cutscene,
    tutorial,
    tutStep,
    nextStep,
    prevStep: () => setTutStep((s) => Math.max(0, s - 1)),
    finishTutorial,
    startTutorial,
    tip,
    dismissTip: () => setTip(null),
    toasts,
    dismissToast: (id: string) => setToasts((p) => p.filter((t) => t.id !== id)),
    bus,
    grant,
    announce,
    pushToast,
    notify,
    musicChoice,
    playMode,
    runClub,
    updateSettings,
    rename,
    closeClubDay,
    proFinance,
    proTakeLoan,
    proStartProject,
  };
}
