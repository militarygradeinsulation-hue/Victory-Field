import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ProfilePicker, StorageNotice } from './components/ProfilePicker';
import { activeSlot } from './data/profileStore';
import { AnimatedIntroSplash } from './components/AnimatedIntroSplash';
import { BottomDock } from './components/BottomDock';
import { BroadcastTicker } from './components/BroadcastTicker';
import { FranchiseStudioModal, type StudioTab } from './components/FranchiseStudioModal';
import type { HistoricalPlaybackSnapshot } from './components/HistoricalGamesPanel';
import { KidsGameHud } from './components/KidsGameHud';
import { CareerHub, type CareerResult } from './components/CareerHub';
import { CoachOverlay, CutsceneOverlay, UnlockToasts } from './components/CoachOverlay';
import { MainMenu } from './components/MainMenu';
import { MiniGameHud } from './components/MiniGameHud';
import { PlayHubModal } from './components/PlayHubModal';
import { ProFinancePanel } from './components/ProFinancePanel';
import { ProfileScreens } from './components/ProfileScreens';
import { CAREER, PERK_MAX, loadCareer, saveCareer, xpLevel, type CareerLevel, type CareerSave, type PerkId } from './data/careerData';
import type { CoachContext } from './data/coach';
import type { HistoricalGame } from './data/historicalGames';
import { INDIANAPOLIS_LANDMARKS } from './data/landmarks';
import { LiveBusinessHud } from './components/LiveBusinessHud';
import { LiveOpsBanner } from './components/LiveOpsBanner';
import { NeighborhoodMapPanel } from './components/NeighborhoodMapPanel';
import { OwnerHubDrawer } from './components/OwnerHubDrawer';
import { ReviewAndGuideModal } from './components/ReviewAndGuideModal';
import { ScenarioModal } from './components/ScenarioModal';
import { StoryIntroOverlay } from './components/StoryIntroOverlay';
import { TopHud } from './components/TopHud';
import { VenueDrawer } from './components/VenueDrawer';
import { VictoryField2DBallpark } from './components/VictoryField2DBallpark';
import { useGameModes } from './hooks/useGameModes';
import {
  createInitialFranchiseState,
  estimateProjectedDemand,
  formatMoney,
  loadFranchiseState,
  saveFranchiseState,
  simulateGameDay,
  tickLiveStands,
} from './data/franchiseData';
import {
  COMPANY_TIER_CONFIG,
  awardProgressionXp,
  loadProgression,
  saveProgression,
  upgradeExecSkill,
  type ProgressionState,
} from './data/progression';
import {
  INITIAL_CHALLENGES,
  WEATHER_META,
  computeBaseTraffic,
  computeDailyBusinessPulse,
  formatGameClock,
  generateRandomBottleneck,
  getDayPeriodLabel,
  getMonthLabelForDay,
  getSeasonForDay,
  pickSeasonalWeather,
  type LossIssueItem,
} from './data/liveEvents';
import {
  INITIAL_ACADEMY_LESSONS,
  INITIAL_ENTERTAINERS,
  SEASON_SCHEDULE_2026,
  computeBoardConfidence,
  type AcademyLesson,
  type DecisionTrailEntry,
  type EntertainerAct,
} from './data/indySchedule';
import { buildIndyRadioSegment, type RadioSegmentKind } from './data/indyRadio';
import { pickNextScenario, type OpeningMandate } from './data/scenarioData';
import { VictoryFieldEngine } from './engine/VictoryFieldEngine';
import {
  BallparkCommentator,
  type CommentaryLine,
  type CommentatorPersona,
  type VoiceEngineStatus,
  type VoiceStylePreset,
} from './engine/commentator';
import {
  BALLPARK_PLAYLIST,
  BallparkMusicDirector,
  BallparkSfx,
  type MusicChannelMode,
  type MusicDirectorSnapshot,
  type MusicSceneMood,
} from './engine/musicDirector';
import type {
  ChallengeItem,
  CompanyDifficulty,
  ExecSkillId,
  FranchiseState,
  LiveOpsCrisis,
  LiveOpsCrisisKind,
  SavedAnalyticsView,
  ScenarioChoice,
  ScenarioExportPayload,
  ScoreHistoryEntry,
  StoryScenario,
} from './types/franchise';
import {
  DEFAULT_CAMERA_FOLLOW_PREFS,
  type CameraFollowPrefs,
  type CameraFollowStyle,
  type CameraPresetId,
  type CartItem,
  type CutsceneId,
  type DifficultyMode,
  type GameSnapshot,
  type InteractiveHitEvent,
  type KidGameState,
  type PlayableGameMode,
  type VenueDrawerTab,
  type WeatherMode,
} from './types/stadium';

const STORAGE_KEY = 'victory-field-cart-v1';
const CHALLENGES_KEY = 'victory-field-challenges-v1';
const SCORES_KEY = 'victory-field-scores-v1';
const TRAIL_KEY = 'vf-decision-trail-v1';
const ENTERTAINERS_KEY = 'vf-entertainers-v1';
const LESSONS_KEY = 'vf-academy-lessons-v1';
const LESSONS_DONE_KEY = 'vf-academy-done-v1';
const CAM_PREFS_KEY = 'vf-cam-follow-prefs-v1';

const INITIAL_GAME: GameSnapshot = {
  inning: 6,
  isTop: false,
  homeScore: 4,
  awayScore: 3,
  balls: 1,
  strikes: 2,
  outs: 1,
  bases: [true, false, false],
  lastCall: 'Play Ball — Bottom of the 6th at Victory Field',
  pitchCount: 74,
  crowdMood: 'Energized',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VictoryFieldEngine | null>(null);
  const weatherRef = useRef<WeatherMode>('clear');

  const [game, setGame] = useState<GameSnapshot>(INITIAL_GAME);
  const [franchise, setFranchise] = useState<FranchiseState>(() => loadFranchiseState());
  const franchiseRef = useRef<FranchiseState>(franchise);
  const [ownerOpen, setOwnerOpen] = useState<boolean>(false);
  const [autoSim, setAutoSim] = useState<boolean>(false);
  const [splashOpen, setSplashOpen] = useState<boolean>(true);
  const [playersOpen, setPlayersOpen] = useState(false);
  const [introOpen, setIntroOpen] = useState<boolean>(() => !franchise.introSeen);
  const [activeScenario, setActiveScenario] = useState<StoryScenario | null>(null);
  const [celebrationPulse, setCelebrationPulse] = useState<number>(0);

  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());
  const progressionRef = useRef<ProgressionState>(progression);
  const [playHubOpen, setPlayHubOpen] = useState<boolean>(false);
  const [cutsceneState, setCutsceneState] = useState<{ id: CutsceneId | null; label: string }>({
    id: null,
    label: '',
  });
  const [unlockBanner, setUnlockBanner] = useState<{ title: string; subtitle: string } | null>(null);

  const [careerOpen, setCareerOpen] = useState(false);
  const [careerSave, setCareerSave] = useState<CareerSave>(() => loadCareer());
  const [careerResult, setCareerResult] = useState<CareerResult | null>(null);
  const careerLevelRef = useRef<CareerLevel | null>(null);
  const updateCareer = useCallback((fn: (s: CareerSave) => CareerSave) => {
    setCareerSave((prev) => {
      const next = fn(prev);
      saveCareer(next);
      return next;
    });
  }, []);
  const [kidGame, setKidGame] = useState<KidGameState>({
    active: false,
    mode: 'derby',
    difficulty: 'easy',
    aim: 'cf',
    phase: 'ready',
    score: 0,
    bestScore: 0,
    homeRuns: 0,
    hits: 0,
    streak: 0,
    stars: 0,
    pitchesLeft: 10,
    totalPitches: 10,
    inning: 1,
    totalInnings: 3,
    homeScore: 0,
    awayScore: 0,
    outs: 0,
    strikes: 0,
    balls: 0,
    bases: [false, false, false],
    pitchKind: 'Fastball',
    timingProgress: 0,
    sweetStart: 0.56,
    sweetEnd: 0.96,
    lastBanner: 'Tap field or Space to pitch!',
    lastDistanceFt: 0,
    lastExitVeloMph: 0,
    lastPoints: 0,
    hitTargetBonus: false,
    paused: false,
  });
  const kidGameRef = useRef<KidGameState>(kidGame);
  useEffect(() => {
    kidGameRef.current = kidGame;
  }, [kidGame]);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('aerial');
  const [hourOfDay, setHourOfDay] = useState<number>(15.25);
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [playSpeed, setPlaySpeed] = useState<number>(1);
  const [audioOn, setAudioOn] = useState<boolean>(false);
  const [musicOn, setMusicOn] = useState<boolean>(false);
  const [voiceOn, setVoiceOn] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(true);
  const [mobileView, setMobileView] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = window.localStorage.getItem('vf.mobileView');
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // storage unavailable
    }
    return window.innerWidth < 768;
  });
  const [showDimensions, setShowDimensions] = useState<boolean>(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [quality, setQuality] = useState<'sharp' | 'fast'>('sharp');
  const [drawerTab, setDrawerTab] = useState<VenueDrawerTab>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [liveCrisis, setLiveCrisis] = useState<LiveOpsCrisis | null>(null);
  const [opsHeatmapVisible, setOpsHeatmapVisible] = useState<boolean>(false);
  const [followPrefs, setFollowPrefs] = useState<CameraFollowPrefs>(() => {
    try {
      const raw = localStorage.getItem(CAM_PREFS_KEY);
      return raw ? { ...DEFAULT_CAMERA_FOLLOW_PREFS, ...(JSON.parse(raw) as Partial<CameraFollowPrefs>) } : DEFAULT_CAMERA_FOLLOW_PREFS;
    } catch {
      return DEFAULT_CAMERA_FOLLOW_PREFS;
    }
  });
  const followStyle: CameraFollowStyle = followPrefs.style;
  const setFollowStyle = useCallback((style: CameraFollowStyle) => {
    setFollowPrefs((prev) => ({ ...prev, style }));
  }, []);
  const handleUpdateFollowPrefs = useCallback((patch: Partial<CameraFollowPrefs>) => {
    setFollowPrefs((prev) => ({ ...prev, ...patch }));
  }, []);
  const [mapOpen, setMapOpen] = useState<boolean>(false);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [studioOpen, setStudioOpen] = useState<boolean>(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('schedule');
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);
  const [replayState, setReplayState] = useState<{ active: boolean; label?: string }>({ active: false });
  const [replayUsed, setReplayUsed] = useState<boolean>(false);
  const [historicalPlayback, setHistoricalPlayback] = useState<HistoricalPlaybackSnapshot>({
    active: false,
    game: null,
    playIndex: 0,
    autoPlay: true,
    phase: 'idle',
  });
  const [trafficOffset, setTrafficOffset] = useState<number>(0);
  const [sessionConcessionEarned, setSessionConcessionEarned] = useState<number>(0);
  const [sessionLostCash, setSessionLostCash] = useState<number>(0);
  const [webglError, setWebglError] = useState<boolean>(false);
  const [caption, setCaption] = useState<CommentaryLine | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceEngineStatus>('muted');
  const [voiceConfig, setVoiceConfig] = useState<{
    personaVoices: Record<CommentatorPersona, string>;
    stylePreset: VoiceStylePreset;
  }>({
    personaVoices: { pbp: 'Fenrir', analyst: 'Kore', hint: 'Zephyr', radio: 'Puck' },
    stylePreset: 'Warm Broadcaster',
  });
  const commentatorRef = useRef<BallparkCommentator | null>(null);
  const sfxRef = useRef<BallparkSfx | null>(null);
  if (!sfxRef.current) sfxRef.current = new BallparkSfx();
  const musicDirectorRef = useRef<BallparkMusicDirector | null>(null);
  const [musicChannel, setMusicChannel] = useState<MusicChannelMode>('soundtrack');
  const [radioHeadlines, setRadioHeadlines] = useState<string[]>([]);
  const [radioSyncing, setRadioSyncing] = useState<boolean>(false);
  const radioTurnRef = useRef<number>(0);
  const radioFetchedRef = useRef<boolean>(false);
  const [musicSnapshot, setMusicSnapshot] = useState<MusicDirectorSnapshot>({
    enabled: false,
    channel: 'soundtrack',
    autoMatch: true,
    currentTrack: BALLPARK_PLAYLIST[0],
    mood: 'pregame',
  });
  const lastCrisisAtRef = useRef<number>(Date.now());
  const recentCrisisKindsRef = useRef<LiveOpsCrisisKind[]>([]);
  const lastWeatherShiftRef = useRef<number>(Date.now());
  const hourRef = useRef<number>(hourOfDay);
  const activeLossRateRef = useRef<number>(0);
  const bottleneckTourIdxRef = useRef<number>(0);
  const businessPulseIssuesRef = useRef<LossIssueItem[]>([]);
  const liveCrisisRef = useRef<LiveOpsCrisis | null>(liveCrisis);
  liveCrisisRef.current = liveCrisis;
  const proFinanceLoansCountRef = useRef<number>(0);
  const modesRef = useRef<ReturnType<typeof useGameModes> | null>(null);
  const selectTierRef = useRef<(tier: CompanyDifficulty, resetSeason: boolean) => void>(() => {});

  const [challenges, setChallenges] = useState<ChallengeItem[]>(() => {
    try {
      const raw = localStorage.getItem(CHALLENGES_KEY);
      return raw ? (JSON.parse(raw) as ChallengeItem[]) : INITIAL_CHALLENGES;
    } catch {
      return INITIAL_CHALLENGES;
    }
  });

  const [scoreHistory, setScoreHistory] = useState<ScoreHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(SCORES_KEY);
      return raw ? (JSON.parse(raw) as ScoreHistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [decisionTrail, setDecisionTrail] = useState<DecisionTrailEntry[]>(() => {
    try {
      const raw = localStorage.getItem(TRAIL_KEY);
      return raw ? (JSON.parse(raw) as DecisionTrailEntry[]) : [];
    } catch {
      return [];
    }
  });

  const [entertainers, setEntertainers] = useState<EntertainerAct[]>(() => {
    try {
      const raw = localStorage.getItem(ENTERTAINERS_KEY);
      return raw ? (JSON.parse(raw) as EntertainerAct[]) : INITIAL_ENTERTAINERS;
    } catch {
      return INITIAL_ENTERTAINERS;
    }
  });

  const [lessons, setLessons] = useState<AcademyLesson[]>(() => {
    try {
      const raw = localStorage.getItem(LESSONS_KEY);
      return raw ? (JSON.parse(raw) as AcademyLesson[]) : INITIAL_ACADEMY_LESSONS;
    } catch {
      return INITIAL_ACADEMY_LESSONS;
    }
  });

  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LESSONS_DONE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Initialize dual-booth commentator singleton (server-side human AI voice + natural fallback)
  useEffect(() => {
    const comm = new BallparkCommentator(
      (line) => setCaption(line),
      (status) => setVoiceStatus(status),
      (speaking) => musicDirectorRef.current?.setDuckedForVoice(speaking),
    );
    commentatorRef.current = comm;
    setVoiceConfig(comm.getConfig());
    comm.speak('Welcome to Victory Field in Indianapolis. Watch the clock and keep the stands humming!', 'pbp');
    return () => comm.cancel();
  }, []);

  // Listen for Case A Google Maps quota / auth failures
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    hourRef.current = hourOfDay;
  }, [hourOfDay]);

  useEffect(() => {
    try {
      localStorage.setItem(CHALLENGES_KEY, JSON.stringify(challenges));
    } catch {
      // ignore
    }
  }, [challenges]);

  useEffect(() => {
    try {
      localStorage.setItem(SCORES_KEY, JSON.stringify(scoreHistory));
    } catch {
      // ignore
    }
  }, [scoreHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(TRAIL_KEY, JSON.stringify(decisionTrail));
    } catch {
      // ignore
    }
  }, [decisionTrail]);

  useEffect(() => {
    try {
      localStorage.setItem(ENTERTAINERS_KEY, JSON.stringify(entertainers));
    } catch {
      // ignore
    }
  }, [entertainers]);

  useEffect(() => {
    try {
      localStorage.setItem(LESSONS_KEY, JSON.stringify(lessons));
    } catch {
      // ignore
    }
  }, [lessons]);

  useEffect(() => {
    try {
      localStorage.setItem(LESSONS_DONE_KEY, JSON.stringify(completedLessonIds));
    } catch {
      // ignore
    }
  }, [completedLessonIds]);

  const appendDecisionTrail = useCallback((entry: Omit<DecisionTrailEntry, 'id' | 'ts'>) => {
    setDecisionTrail((prev) =>
      [
        {
          ...entry,
          id: `trail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ts: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, 30),
    );
  }, []);

  const bumpChallenge = useCallback((id: string, delta = 1, absoluteValue?: number) => {
    setChallenges((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const nextProg = absoluteValue !== undefined ? Math.max(c.progress, absoluteValue) : c.progress + delta;
        return { ...c, progress: Math.min(c.target, nextProg), completed: nextProg >= c.target };
      }),
    );
  }, []);

  useEffect(() => {
    bumpChallenge('chal-fill-65', 0, franchise.fillPct);
  }, [franchise.fillPct, bumpChallenge]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    franchiseRef.current = franchise;
    saveFranchiseState(franchise);
    engineRef.current?.setAttendanceFill(franchise.fillPct / 100);
    engineRef.current?.setConcourseHealth(franchise.liveStands ?? [], opsHeatmapVisible);
  }, [franchise, opsHeatmapVisible]);

  useEffect(() => {
    engineRef.current?.setSuiteAmbience(ownerOpen);
  }, [ownerOpen]);

  useEffect(() => {
    engineRef.current?.setFollowPrefs(followPrefs);
    try {
      localStorage.setItem(CAM_PREFS_KEY, JSON.stringify(followPrefs));
    } catch {
      // ignore
    }
  }, [followPrefs]);

  useEffect(() => {
    try {
      localStorage.setItem('vf.mobileView', mobileView ? '1' : '0');
    } catch {
      // ignore
    }
  }, [mobileView]);

  useEffect(() => {
    progressionRef.current = progression;
    saveProgression(progression);
    setFranchise((prev) => {
      const same =
        prev.execSkills &&
        prev.execSkills.pricingSavvy === progression.execSkills.pricingSavvy &&
        prev.execSkills.opsEfficiency === progression.execSkills.opsEfficiency &&
        prev.execSkills.crowdMagnetism === progression.execSkills.crowdMagnetism &&
        prev.execSkills.dealMaker === progression.execSkills.dealMaker;
      if (same) return prev;
      return { ...prev, execSkills: { ...progression.execSkills } };
    });
  }, [progression]);

  const grantXp = useCallback(
    (
      xpDelta: number,
      statPatch?: Parameters<typeof awardProgressionXp>[2],
    ) => {
      const res = awardProgressionXp(progressionRef.current, xpDelta, statPatch);
      progressionRef.current = res.next;
      setProgression(res.next);
      if (res.newlyUnlocked.length > 0) {
        engineRef.current?.playUnlockCelebration();
        const first = res.newlyUnlocked[0];
        setUnlockBanner({
          title: `Unlocked: ${first.title}`,
          subtitle: `${res.next.xp.toLocaleString()} XP · Level ${res.next.level} ${res.newRankTitle}`,
        });
        window.setTimeout(() => setUnlockBanner(null), 5000);
      } else if (res.rankedUp) {
        engineRef.current?.playUnlockCelebration();
        setUnlockBanner({
          title: `Rank Up: Level ${res.next.level} · ${res.newRankTitle}`,
          subtitle: '+1 Executive Skill Point earned! Spend it in Modes.',
        });
        window.setTimeout(() => setUnlockBanner(null), 4600);
      }
    },
    [],
  );

  // Initialize dual-deck Adaptive Ballpark Music Director
  useEffect(() => {
    const director = new BallparkMusicDirector((snap) => setMusicSnapshot(snap));
    musicDirectorRef.current = director;
    return () => {
      director.dispose();
      musicDirectorRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    musicDirectorRef.current?.setDuckedForSuite(ownerOpen);
  }, [ownerOpen]);

  useEffect(() => {
    let mood: MusicSceneMood = 'pregame';
    if (cutsceneState.id) mood = 'cutscene';
    else if (kidGame.active && kidGame.mode === 'clutch') mood = 'clutch';
    else if (kidGame.active) mood = 'batting';
    else if (ownerOpen) mood = 'suite';
    else if (drawerTab === 'concessions' || drawerTab === 'store') mood = 'concessions';
    else if (hourOfDay >= 19 || hourOfDay < 6) mood = 'sunset';
    musicDirectorRef.current?.setSceneMood(mood);
  }, [cutsceneState.id, kidGame.active, kidGame.mode, ownerOpen, drawerTab, hourOfDay]);

  useEffect(() => {
    commentatorRef.current?.setVoiceEnabled(voiceOn);
  }, [voiceOn]);

  const traffic = useMemo(() => {
    const base = computeBaseTraffic(hourOfDay, weather);
    const level = Math.max(0.2, Math.min(1.0, base.level + trafficOffset));
    const delayMin = Math.round(level * 22);
    const label =
      level >= 0.82 ? 'Severe Gridlock' : level >= 0.6 ? 'Heavy Backup' : level >= 0.42 ? 'Moderate Slowdown' : 'Clear Roads';
    return { ...base, level, delayMin, label };
  }, [hourOfDay, weather, trafficOffset]);

  useEffect(() => {
    engineRef.current?.setTrafficLevel(traffic.level);
  }, [traffic.level]);

  useEffect(() => {
    engineRef.current?.setConstructionActive(liveCrisis?.kind === 'construction');
  }, [liveCrisis]);

  const monthLabel = getMonthLabelForDay(franchise.day);
  const monthLabelRef = useRef<string>(monthLabel);
  monthLabelRef.current = monthLabel;
  const gameRef = useRef<GameSnapshot>(game);
  gameRef.current = game;
  const radioHeadlinesRef = useRef<string[]>(radioHeadlines);
  radioHeadlinesRef.current = radioHeadlines;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const commitProgression = useCallback((next: ProgressionState) => {
    progressionRef.current = next;
    saveProgression(next);
    setProgression(next);
  }, []);

  const handleSelectClubTierFromModes = useCallback((tier: CompanyDifficulty) => {
    selectTierRef.current(tier, false);
  }, []);

  const coachContext = useCallback((): CoachContext => {
    const f = franchiseRef.current;
    const worst = (f.liveStands ?? []).reduce<{ name: string; q: number }>(
      (best, s) => (s.queueMin > best.q ? { name: s.name, q: s.queueMin } : best),
      { name: 'Main Gate', q: 0 },
    );
    return {
      fillPct: f.fillPct,
      maxQueueMin: worst.q,
      worstStand: worst.name,
      lossPerMin: activeLossRateRef.current,
      ticketPrice: f.ticketPrice,
      cash: f.cash,
      lastNet: f.history[0]?.net,
      crisisOpen: Boolean(liveCrisisRef.current),
      strikes: kidGameRef.current.strikes,
      balls: kidGameRef.current.balls,
      loanCount: proFinanceLoansCountRef.current,
    };
  }, []);

  const modes = useGameModes({
    engineRef,
    kidGame,
    coachContext,
    hourOfDay,
    onToast: showToast,
    progression,
    progressionRef,
    commitProgression,
    playerName: activeSlot().name,
    clubTier: franchise.companyTier ?? 'minor_league',
    onSelectClubTier: handleSelectClubTierFromModes,
  });
  modesRef.current = modes;
  proFinanceLoansCountRef.current = modes.proFinance.loans.length;

  useEffect(() => {
    const useSynthMusic =
      musicOn &&
      !splashOpen &&
      musicChannel === 'soundtrack' &&
      modes.musicChoice.source === 'synth' &&
      progression.settings.musicTrack !== 'auto';
    // Keep procedural synth & BallparkMusicDirector strictly mutually exclusive so music never overlaps
    engineRef.current?.setMusicEnabled(useSynthMusic);
    musicDirectorRef.current?.setChannel(musicChannel);
    void musicDirectorRef.current?.setEnabled(musicOn && !splashOpen && !useSynthMusic);
  }, [musicOn, musicChannel, splashOpen, modes.musicChoice.source, progression.settings.musicTrack]);

  const refreshLiveIndyRadio = useCallback(async (quiet = false) => {
    if (radioSyncing) return;
    radioFetchedRef.current = true;
    setRadioSyncing(true);
    try {
      const resp = await fetch('/api/indy-radio', { method: 'POST' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as { bulletins?: string[] };
      if (Array.isArray(data.bulletins) && data.bulletins.length > 0) {
        setRadioHeadlines(data.bulletins);
        if (!quiet) {
          showToast(`Synced ${data.bulletins.length} live Indianapolis headlines for WVF 1070`);
        }
      }
    } catch {
      if (!quiet) {
        showToast('Using live ballpark & Indianapolis local radio feeds');
      }
    } finally {
      setRadioSyncing(false);
    }
  }, [radioSyncing, showToast]);

  const trafficRef = useRef(traffic);
  trafficRef.current = traffic;

  const playIndyRadioBreak = useCallback(
    (priority = true, preferredKind?: RadioSegmentKind, forceVoice = false) => {
      const w = weatherRef.current;
      const t = trafficRef.current;
      const f = franchiseRef.current;
      const g = gameRef.current;
      const turn = radioTurnRef.current;
      radioTurnRef.current += 1;
      const seg = buildIndyRadioSegment(
        {
          hourOfDay: hourRef.current,
          weather: w,
          weatherLabel: WEATHER_META[w].label,
          trafficLabel: t.label,
          trafficDelayMin: t.delayMin,
          day: f.day,
          monthLabel: monthLabelRef.current,
          fillPct: f.fillPct,
          homeScore: g.homeScore,
          awayScore: g.awayScore,
          inning: g.inning,
          liveHeadlines: radioHeadlinesRef.current,
        },
        turn,
        preferredKind,
      );
      commentatorRef.current?.speak(seg.script, 'radio', { priority, speakNow: forceVoice });
    },
    [],
  );

  // Automatic timed Indy Radio news / traffic / weather / sports breaks (only when silent)
  useEffect(() => {
    if (!musicOn || musicChannel !== 'radio' || splashOpen || introOpen) return;
    const timer = window.setInterval(() => {
      if (cutsceneState.id || replayState.active) return;
      if (commentatorRef.current?.isSpeaking()) return;
      playIndyRadioBreak(false);
    }, 36000);
    return () => window.clearInterval(timer);
  }, [musicOn, musicChannel, splashOpen, introOpen, cutsceneState.id, replayState.active, playIndyRadioBreak]);

  const businessPulse = useMemo(
    () =>
      computeDailyBusinessPulse(
        franchise,
        traffic,
        weather,
        liveCrisis,
        sessionConcessionEarned,
        sessionLostCash,
      ),
    [franchise, traffic, weather, liveCrisis, sessionConcessionEarned, sessionLostCash],
  );

  useEffect(() => {
    activeLossRateRef.current = businessPulse.activeLossPerMin;
    businessPulseIssuesRef.current = businessPulse.issues;
  }, [businessPulse.activeLossPerMin, businessPulse.issues]);

  const boardReport = useMemo(
    () =>
      computeBoardConfidence(
        franchise.fillPct,
        franchise.buzz,
        franchise.reputation,
        franchise.cash,
        franchise.sponsors.filter((s) => s.active).length,
        franchise.equitySoldPct,
        businessPulse.activeLossPerMin,
      ),
    [
      franchise.fillPct,
      franchise.buzz,
      franchise.reputation,
      franchise.cash,
      franchise.sponsors,
      franchise.equitySoldPct,
      businessPulse.activeLossPerMin,
    ],
  );

  const clockText = formatGameClock(hourOfDay);
  const dayPeriodLabel = getDayPeriodLabel(hourOfDay);

  const handleRunGameDay = useCallback(() => {
    const { next, summary, triggeredEventEffect, isNewSellout } = simulateGameDay(
      franchiseRef.current,
      weatherRef.current,
    );
    franchiseRef.current = next;
    setFranchise(next);
    setSessionConcessionEarned(0);
    setSessionLostCash(0);
    engineRef.current?.setAttendanceFill(next.fillPct / 100);
    if (triggeredEventEffect) {
      engineRef.current?.triggerEventCelebration(triggeredEventEffect);
      if (triggeredEventEffect === 'fireworks') setHourOfDay(21.2);
    } else if (summary.won) {
      engineRef.current?.triggerWave();
    }
    engineRef.current?.playPurchaseChime();
    const tierSpec = COMPANY_TIER_CONFIG[next.companyTier ?? 'minor_league'];
    grantXp(Math.round(55 * tierSpec.xpMultiplier), {
      daysSimulated: 1,
      selloutsEarned: isNewSellout ? 1 : 0,
    });
    const proRes = modesRef.current?.closeClubDay(summary, activeLossRateRef.current, next.buzz);
    if (proRes && (proRes.cashDelta !== 0 || proRes.seats > 0)) {
      const adjusted: FranchiseState = {
        ...next,
        cash: Math.max(0, next.cash + proRes.cashDelta),
        capacity: next.capacity + proRes.seats,
      };
      franchiseRef.current = adjusted;
      setFranchise(adjusted);
    }
    if (isNewSellout && !autoSim) {
      engineRef.current?.playCutscene('sellout_sweep');
    }
    showToast(
      proRes?.note
        ? proRes.note
        : isNewSellout
          ? `SELLOUT! ${summary.ticketsSold.toLocaleString()} fans packed Victory Field!`
          : `Day ${summary.day}: ${summary.ticketsSold.toLocaleString()} fans (${summary.fillPct}%) · Net ${formatMoney(summary.net)}`,
    );

    const nextScn = pickNextScenario(next);
    if (nextScn && !autoSim) {
      window.setTimeout(() => {
        setActiveScenario((cur) => cur ?? nextScn);
      }, 650);
    }
  }, [showToast, autoSim, grantXp]);

  useEffect(() => {
    if (!autoSim || kidGame.active) return;
    const timer = window.setInterval(() => {
      handleRunGameDay();
    }, 2800);
    return () => window.clearInterval(timer);
  }, [autoSim, kidGame.active, handleRunGameDay]);

  // Always-ticking Game Clock + Natural Rush-Hour Progression
  useEffect(() => {
    if (splashOpen || introOpen || activeScenario || playSpeed === 0 || kidGame.paused) return;
    const timer = window.setInterval(() => {
      setHourOfDay((prev) => {
        const next = (prev + 0.045 * Math.max(0.5, playSpeed)) % 24;
        engineRef.current?.setHourOfDay(next);
        return next;
      });
      setTrafficOffset((off) => (Math.abs(off) < 0.02 ? 0 : off * 0.92));
    }, 2400);
    return () => window.clearInterval(timer);
  }, [splashOpen, introOpen, activeScenario, playSpeed, kidGame.paused]);

  // Natural Season-Based Weather Scheduler (slow, gradual shifts ~2.7 min apart)
  useEffect(() => {
    if (splashOpen || introOpen || activeScenario || playSpeed === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (now - lastWeatherShiftRef.current < 160000) return;
      lastWeatherShiftRef.current = now;
      const curSeason = getSeasonForDay(franchiseRef.current.day);
      const picked = pickSeasonalWeather(curSeason, weatherRef.current);
      if (picked === weatherRef.current) return;
      setWeather(picked);
      engineRef.current?.setWeather(picked);
      const meta = WEATHER_META[picked];
      commentatorRef.current?.speak(
        `${curSeason} weather update: ${meta.label}. Visibility ${meta.visibility}, road grip at ${Math.round(meta.roadFriction * 100)} percent.`,
        'analyst',
      );
      showToast(`${curSeason} shift: ${meta.label} (${meta.frictionLabel})`);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [splashOpen, introOpen, activeScenario, playSpeed, showToast]);

  // Live in-game concourse inventory, queue, cash loss & random bottleneck scheduler
  useEffect(() => {
    if (splashOpen || introOpen || activeScenario || kidGame.active || playSpeed === 0) return;
    const timer = window.setInterval(() => {
      const res = tickLiveStands(franchiseRef.current, weatherRef.current);
      const tickBleed = Math.min(480, Math.round(activeLossRateRef.current * 0.08));
      setSessionConcessionEarned((v) => v + res.cashEarned);
      if (tickBleed > 0) setSessionLostCash((v) => v + tickBleed);
      setFranchise((prev) => ({
        ...prev,
        cash: Math.max(0, prev.cash + res.cashEarned - tickBleed),
        buzz: Math.max(0, Math.min(100, prev.buzz + res.buzzDelta)),
        mascotEnergy: Math.max(0, Math.min(100, (prev.mascotEnergy ?? 70) + res.mascotDelta)),
        liveStands: res.stands,
      }));
      const now = Date.now();
      const crisisCooldownMs =
        COMPANY_TIER_CONFIG[franchiseRef.current.companyTier ?? 'minor_league'].crisisIntervalMs;
      if (!liveCrisis && now - lastCrisisAtRef.current > crisisCooldownMs) {
        lastCrisisAtRef.current = now;
        const crisis = generateRandomBottleneck(
          franchiseRef.current,
          hourRef.current,
          weatherRef.current,
          recentCrisisKindsRef.current,
        );
        recentCrisisKindsRef.current = [...recentCrisisKindsRef.current, crisis.kind].slice(-6);
        setLiveCrisis(crisis);
        engineRef.current?.playWalkieAlert();
        if (crisis.kind === 'traffic' || crisis.kind === 'construction') {
          engineRef.current?.playTrafficHorn();
          setTrafficOffset((v) => Math.min(0.42, v + 0.24));
        } else if (crisis.kind === 'no_show' && crisis.standId) {
          setFranchise((prev) => ({
            ...prev,
            liveStands: (prev.liveStands ?? []).map((s) =>
              s.id === crisis.standId
                ? { ...s, queueMin: Number(Math.min(14, s.queueMin + 2.4).toFixed(1)) }
                : s,
            ),
          }));
        } else if (crisis.kind === 'weather' && crisis.weatherEffect) {
          setWeather(crisis.weatherEffect);
          engineRef.current?.setWeather(crisis.weatherEffect);
        }
        commentatorRef.current?.speak(
          `${crisis.title}. ${crisis.hint ?? crisis.prompt}`,
          'analyst',
          { priority: true },
        );
      }
    }, 5500);
    return () => window.clearInterval(timer);
  }, [splashOpen, introOpen, activeScenario, kidGame.active, playSpeed, liveCrisis]);

  // Countdown tick for active live concourse / traffic / weather crisis
  useEffect(() => {
    if (!liveCrisis) return;
    const timer = window.setInterval(() => {
      setLiveCrisis((prev) => {
        if (!prev) return null;
        if (prev.secondsLeft <= 1) {
          engineRef.current?.playBoo();
          setFranchise((f) => ({
            ...f,
            buzz: Math.max(0, f.buzz - 2),
            mascotEnergy: Math.max(0, (f.mascotEnergy ?? 70) - 4),
            news: [`Missed alert: ${prev.title} slowed the crowd.`, ...f.news].slice(0, 6),
          }));
          appendDecisionTrail({
            day: franchiseRef.current.day,
            category: 'crisis',
            title: `Missed: ${prev.title}`,
            chosenLabel: 'Let alert expire',
            happened: 'Wait times climbed, fan buzz dipped -2, and mascot energy slipped -4 while active revenue leaked.',
            alternativeLabel: `Quick Response (-${formatMoney(prev.quickCost)})`,
            wouldHaveHappened: 'Would have cleared the bottleneck early, protected fan buzz (+2), and stopped the bleed sooner.',
            businessLesson: 'In live venue operations, delayed fixes compound — small upfront response costs beat lingering brand damage.',
            cashDelta: 0,
            buzzDelta: -2,
            boardDelta: -3,
          });
          commentatorRef.current?.speak(
            `We missed ${prev.title}. Check the Office Ops panel to stabilize lines.`,
            'hint',
          );
          return null;
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [liveCrisis, appendDecisionTrail]);

  useEffect(() => {
    if (!mountRef.current) return;
    let engine: VictoryFieldEngine | null = null;
    try {
      const created = new VictoryFieldEngine(mountRef.current, {
        onGameUpdate: (snapshot) => setGame(snapshot),
        onKidGameUpdate: (kg) => setKidGame(kg),
        onPresetChanged: (id) => setActivePreset(id),
        onAutoRotateChanged: (on) => setAutoRotate(on),
        onCommentary: (text, persona, priority) => {
          commentatorRef.current?.speak(text, persona ?? 'pbp', { priority });
        },
        onReplayChanged: (active, label) => {
          setReplayState({ active, label });
          if (active) {
            setReplayUsed(true);
            bumpChallenge('chal-replay', 1);
          }
        },
        onHistoricalUpdate: (state) => {
          setHistoricalPlayback(state);
        },
        onHomeRunHit: () => {
          setCelebrationPulse((p) => p + 1);
          sfxRef.current?.play('homerun');
          sfxRef.current?.play('crowd');
          bumpChallenge('chal-first-hr', 1);
          grantXp(45, { homeRunsHit: 1 });
          commentatorRef.current?.speak('Crushed! That ball is outta here!', 'pbp', { priority: true });
          window.setTimeout(() => engineRef.current?.triggerInstantReplay(), 900);
        },
        onTargetHit: (combo) => {
          grantXp(15 + combo * 5, { targetsHit: 1 });
        },
        onCutsceneChanged: (id, label) => {
          setCutsceneState({ id, label: label ?? '' });
        },
        onMiniGameUpdate: (st) => modesRef.current?.bus.current.mini(st),
        onCutscene: (id, cap) => modesRef.current?.bus.current.cutscene(id, cap),
        onGameEvent: (kind) => modesRef.current?.bus.current.event(kind),
        onContextLost: () => {
          setWebglError(true);
        },
        onContextRestored: () => {
          setWebglError(false);
        },
        onCareerFinished: ({ levelId, won, stars, objectives }) => {
          const level = CAREER.find((l) => l.id === levelId);
          if (!level) return;
          setCareerSave((prev) => {
            const best = prev.stars[levelId] ?? 0;
            const newStars = Math.max(0, stars - best);
            const xpGained = won ? Math.round(level.xp * (best === 0 ? 1 : 0.25) + newStars * 60) : 25;
            const before = xpLevel(prev.xp);
            const xp = prev.xp + xpGained;
            const pointsGained = xpLevel(xp) - before;
            const next = { ...prev, xp, points: prev.points + pointsGained, stars: { ...prev.stars, [levelId]: Math.max(best, stars) } };
            saveCareer(next);
            window.setTimeout(() => {
              setCareerResult({ level, won, stars, objectives, xpGained, pointsGained });
              setCareerOpen(true);
            }, 2600);
            return next;
          });
        },
        onRoundFinished: (entry) => {
          if (entry.mode === 'practice') return;
          const tierSpec = COMPANY_TIER_CONFIG[franchiseRef.current.companyTier ?? 'minor_league'];
          const baseXp =
            entry.mode === 'clutch' && entry.score > 0
              ? 110
              : 65 + Math.min(85, Math.round(entry.score / 25));
          grantXp(Math.round(baseXp * tierSpec.xpMultiplier), {
            gamesPlayed: 1,
            clutchWins: entry.mode === 'clutch' && entry.score > 0 ? 1 : 0,
          });
          setScoreHistory((prev) =>
            [
              {
                id: `score-${Date.now()}`,
                mode: entry.mode,
                difficulty: entry.difficulty,
                score: entry.score,
                homeRuns: entry.homeRuns,
                hits: entry.hits,
                dateIso: new Date().toISOString(),
              },
              ...prev,
            ].slice(0, 25),
          );
        },
        onBattingBoost: (buzzDelta, cashBonus, reason) => {
          setFranchise((prev) => ({
            ...prev,
            cash: prev.cash + cashBonus,
            buzz: Math.min(100, prev.buzz + buzzDelta),
            reputation: Math.min(100, prev.reputation + (buzzDelta >= 6 ? 1 : 0)),
            news: [`${reason} (+${buzzDelta} buzz, +${formatMoney(cashBonus)})`, ...prev.news].slice(0, 6),
          }));
        },
        onInteractiveHit: (hit: InteractiveHitEvent) => {
          if (hit.type === 'concessions') {
            setOwnerOpen(false);
            setDrawerTab('concessions');
            created.setCameraPreset('concessions');
            showToast(`Welcome to ${hit.name}`);
          } else if (hit.type === 'store') {
            setOwnerOpen(false);
            setDrawerTab('store');
            created.setCameraPreset('teamstore');
            showToast(`Browsing ${hit.name}`);
          } else if (hit.type === 'rowdie') {
            showToast('Rowdie fires the T-Shirt Cannon!');
          } else if (hit.type === 'dugout3b') {
            created.setCameraPreset('dugout3b');
            showToast('Indianapolis Indians Home Dugout');
          } else if (hit.type === 'dugout1b') {
            created.setCameraPreset('dugout1b');
            showToast('Visiting Team Dugout');
          } else if (hit.type === 'player') {
            setAutoRotate(false);
            showToast(`Viewing ${hit.name}`);
          } else if (hit.type === 'seat') {
            setAutoRotate(false);
            showToast('Seated in the Victory Field bowl');
          } else if (hit.type === 'field') {
            setAutoRotate(false);
            showToast('Standing on the Victory Field grass');
          }
        },
      });
      engine = created;
      engineRef.current = created;
      setWebglError(false);
      created.setAttendanceFill(franchise.fillPct / 100);
      created.setFollowPrefs(followPrefs);
      created.setConcourseHealth(franchise.liveStands ?? [], opsHeatmapVisible);
    } catch {
      setWebglError(true);
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyH') setDockCollapsed((c) => !c);
      if (e.code === 'KeyO') {
        setDrawerTab(null);
        setOwnerOpen((v) => !v);
      }
      if (e.code === 'KeyB') {
        setDrawerTab(null);
        setOwnerOpen(false);
        setAutoSim(false);
        engineRef.current?.toggleKidGame();
      }
      if (e.code === 'KeyR') {
        engineRef.current?.triggerInstantReplay();
      }
      if (e.code === 'KeyP') {
        engineRef.current?.setKidPaused(!Boolean(kidGameRef.current.paused));
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      engine?.dispose();
      engineRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPreset = (id: CameraPresetId) => {
    if (id === 'helicopter' && !progressionRef.current.unlockedIds.includes('cam_helicopter')) {
      showToast('Play 1 on-field round or earn 140 XP to unlock Helicopter Cam.');
      return;
    }
    setActivePreset(id);
    engineRef.current?.setCameraPreset(id);
  };

  const handleFocusLandmark = useCallback((landmarkId: string) => {
    setAutoRotate(false);
    engineRef.current?.focusLandmark(landmarkId);
    const found = INDIANAPOLIS_LANDMARKS.find((l) => l.id === landmarkId);
    if (found) {
      showToast(`3D Camera sweeping to ${found.shortName}`);
    }
  }, [showToast]);

  const handleChangeHour = (h: number) => {
    setHourOfDay(h);
    engineRef.current?.setHourOfDay(h);
  };

  const handleChangeWeather = (w: WeatherMode) => {
    setWeather(w);
    engineRef.current?.setWeather(w);
  };

  const handleChangeSpeed = (s: number) => {
    setPlaySpeed(s);
    engineRef.current?.setPlaySpeed(s);
  };

  const handleToggleAudio = () => {
    const next = !audioOn;
    setAudioOn(next);
    engineRef.current?.setAudioEnabled(next);
  };

  const handleAddToCart = (item: Omit<CartItem, 'quantity'>) => {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.id === item.id && x.variant === item.variant);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    engineRef.current?.playPurchaseChime();
    showToast(`Added ${item.name} to tray`);
  };

  const handleUpdateQty = (id: string, variant: string | undefined, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id && i.variant === variant ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    );
  };

  const handleCheckout = (pickupLocation: string) => {
    const saleTotal = Math.round(cart.reduce((s, i) => s + i.price * i.quantity, 0));
    setCart([]);
    if (saleTotal > 0) {
      setFranchise((prev) => ({
        ...prev,
        cash: prev.cash + saleTotal * 25,
        buzz: Math.min(100, prev.buzz + 1),
      }));
    }
    engineRef.current?.playOrganCharge();
    showToast(`Order ready at ${pickupLocation}`);
  };

  // --- Franchise Owner Actions ---
  const handleHireOrUpgradeStaff = (staffId: string) => {
    setFranchise((prev) => {
      const target = prev.staff.find((s) => s.id === staffId);
      if (!target || target.level >= target.maxLevel) return prev;
      const cost = target.hired ? target.upgradeCost * target.level : target.hireCost;
      if (prev.cash < cost) return prev;
      engineRef.current?.playPurchaseChime();
      showToast(target.hired ? `Promoted ${target.role} to Lv ${target.level + 1}!` : `Hired ${target.name} (${target.role})!`);
      return {
        ...prev,
        cash: prev.cash - cost,
        reputation: Math.min(100, prev.reputation + 2),
        buzz: Math.min(100, prev.buzz + (target.dept === 'marketing' || target.dept === 'events' ? 4 : 1)),
        staff: prev.staff.map((s) =>
          s.id === staffId ? { ...s, hired: true, level: s.level + 1 } : s,
        ),
        news: [
          target.hired
            ? `Promoted ${target.name} (${target.role}) to Level ${target.level + 1}.`
            : `Hired ${target.name} as ${target.role}!`,
          ...prev.news,
        ].slice(0, 6),
      };
    });
    modesRef.current?.notify('staff');
  };

  const handleLaunchCampaign = (campaignId: string) => {
    setFranchise((prev) => {
      const camp = prev.campaigns.find((c) => c.id === campaignId);
      if (!camp || camp.remainingDays > 0 || prev.cash < camp.cost) return prev;
      engineRef.current?.playPurchaseChime();
      showToast(`Launched ${camp.name} (+${camp.buzzBoost} buzz)!`);
      return {
        ...prev,
        cash: prev.cash - camp.cost,
        buzz: Math.min(100, prev.buzz + camp.buzzBoost),
        campaigns: prev.campaigns.map((c) =>
          c.id === campaignId ? { ...c, remainingDays: c.durationDays } : c,
        ),
        news: [`Launched ${camp.name} for ${camp.durationDays} games.`, ...prev.news].slice(0, 6),
      };
    });
  };

  const handleBookEvent = (eventId: string) => {
    setFranchise((prev) => {
      const evt = prev.events.find((e) => e.id === eventId);
      if (!evt || prev.pendingEventId || prev.cash < evt.cost) return prev;
      engineRef.current?.playOrganCharge();
      showToast(`Booked ${evt.name} for Game Day ${prev.day}!`);
      return {
        ...prev,
        cash: prev.cash - evt.cost,
        buzz: Math.min(100, prev.buzz + Math.round(evt.buzzBoost * 0.5)),
        pendingEventId: evt.id,
        news: [`Booked ${evt.name} — fans are buzzing!`, ...prev.news].slice(0, 6),
      };
    });
  };

  const handleSignSponsor = (sponsorId: string) => {
    const prev = franchiseRef.current;
    const sp = prev.sponsors.find((s) => s.id === sponsorId);
    if (!sp || sp.active) return;
    if (sp.tier === 'Flagship' && !progressionRef.current.unlockedIds.includes('deal_flagship')) {
      showToast('Sell out 1 game or earn 420 XP to unlock Flagship sponsors.');
      return;
    }
    if (prev.fillPct < sp.minFillPct || prev.reputation < sp.minRep) return;
    engineRef.current?.playOrganCharge();
    showToast(`Signed ${sp.name} (+${formatMoney(sp.signingBonus)} bonus)!`);
    const next: FranchiseState = {
      ...prev,
      cash: prev.cash + sp.signingBonus,
      reputation: Math.min(100, prev.reputation + 3),
      sponsors: prev.sponsors.map((s) => (s.id === sponsorId ? { ...s, active: true } : s)),
      news: [`New ${sp.tier} sponsor: ${sp.name} (${formatMoney(sp.payoutPerGame)}/game)!`, ...prev.news].slice(0, 6),
    };
    franchiseRef.current = next;
    setFranchise(next);
    appendDecisionTrail({
      day: prev.day,
      category: 'sponsor',
      title: `Sponsor Deal: ${sp.name}`,
      chosenLabel: `Sign ${sp.tier} partner (+${formatMoney(sp.signingBonus)})`,
      happened: `Added ${formatMoney(sp.signingBonus)} cash immediately, +${formatMoney(sp.payoutPerGame)}/game recurring revenue, and +3 reputation.`,
      alternativeLabel: 'Wait for higher seat fill',
      wouldHaveHappened: 'Would have missed guaranteed per-game income while keeping cash cushion tighter during slow weekday crowds.',
      businessLesson: 'Recurring sponsorship revenue smooths volatile game-day attendance and makes investors more confident.',
      cashDelta: sp.signingBonus,
      buzzDelta: 0,
      boardDelta: 5,
    });
  };

  const handleAcceptInvestor = (investorId: string) => {
    const prev = franchiseRef.current;
    const inv = prev.investors.find((i) => i.id === investorId);
    if (!inv || inv.accepted) return;
    if (prev.reputation < inv.minRep || prev.fillPct < inv.minFillPct) return;
    engineRef.current?.playOrganCharge();
    showToast(`${inv.firm} invested ${formatMoney(inv.investment)}!`);
    const next: FranchiseState = {
      ...prev,
      cash: prev.cash + inv.investment,
      equitySoldPct: prev.equitySoldPct + inv.equityPct,
      reputation: Math.min(100, prev.reputation + 4),
      investors: prev.investors.map((i) => (i.id === investorId ? { ...i, accepted: true } : i)),
      news: [`${inv.firm} joined ownership with ${formatMoney(inv.investment)}.`, ...prev.news].slice(0, 6),
    };
    franchiseRef.current = next;
    setFranchise(next);
    appendDecisionTrail({
      day: prev.day,
      category: 'investor',
      title: `Capital Raise: ${inv.firm}`,
      chosenLabel: `Accept ${formatMoney(inv.investment)} for ${inv.equityPct}% equity`,
      happened: `Cash surged +${formatMoney(inv.investment)} and reputation grew +4, bringing equity sold to ${next.equitySoldPct}%.`,
      alternativeLabel: 'Self-fund through operations',
      wouldHaveHappened: 'Would have preserved 100% of current ownership stake, though major upgrades and entertainers would take longer.',
      businessLesson: 'Raising capital accelerates growth, but dilution reduces long-term control — invest raised cash in high-ROI assets.',
      cashDelta: inv.investment,
      buzzDelta: 0,
      boardDelta: 3,
    });
  };

  const handleBuyUpgrade = (upgradeId: string) => {
    setFranchise((prev) => {
      const up = prev.upgrades.find((u) => u.id === upgradeId);
      if (!up || up.purchased || prev.cash < up.cost) return prev;
      engineRef.current?.triggerEventCelebration('wave');
      showToast(`Built ${up.name} at Victory Field!`);
      return {
        ...prev,
        cash: prev.cash - up.cost,
        reputation: Math.min(100, prev.reputation + up.repBoost),
        buzz: Math.min(100, prev.buzz + up.buzzBaseBoost),
        upgrades: prev.upgrades.map((u) => (u.id === upgradeId ? { ...u, purchased: true } : u)),
        news: [`Completed upgrade: ${up.name}!`, ...prev.news].slice(0, 6),
      };
    });
  };

  const handleReallocateShift = (standId: string, delta: number) => {
    setFranchise((prev) => {
      const target = (prev.liveStands ?? []).find((s) => s.id === standId);
      if (!target) return prev;
      if (delta > 0 && (prev.spareShifts <= 0 || target.staffAssigned >= 4)) return prev;
      if (delta < 0 && target.staffAssigned <= 0) return prev;
      const nextStands = prev.liveStands.map((s) =>
        s.id === standId
          ? {
              ...s,
              staffAssigned: s.staffAssigned + delta,
              queueMin: Number(Math.max(1.2, s.queueMin - delta * 1.4).toFixed(1)),
            }
          : s,
      );
      return {
        ...prev,
        spareShifts: prev.spareShifts - delta,
        liveStands: nextStands,
      };
    });
    engineRef.current?.playPurchaseChime();
    modesRef.current?.notify('staff');
  };

  const handleRestockStand = (standId: string, amountPct: number, cost: number) => {
    setFranchise((prev) => {
      if (prev.cash < cost) return prev;
      const nextStands = (prev.liveStands ?? []).map((s) =>
        s.id === standId
          ? {
              ...s,
              inventoryPct: Math.min(100, s.inventoryPct + amountPct),
              queueMin: Number(Math.max(1.4, s.queueMin - 0.8).toFixed(1)),
            }
          : s,
      );
      return {
        ...prev,
        cash: prev.cash - cost,
        buzz: Math.min(100, prev.buzz + 1),
        liveStands: nextStands,
      };
    });
    engineRef.current?.playPurchaseChime();
    showToast('Restock cart dispatched to concourse!');
  };

  const handleResolveCrisis = (mode: 'quick' | 'full') => {
    if (!liveCrisis) return;
    const cost = mode === 'full' ? liveCrisis.fullCost : liveCrisis.quickCost;
    const reward = (mode === 'full' ? liveCrisis.cashRewardFull : liveCrisis.cashRewardQuick) ?? 0;
    const netCashDelta = reward - cost;
    const buzzBoost = (mode === 'full' ? liveCrisis.buzzDeltaFull : liveCrisis.buzzDeltaQuick) ?? (mode === 'full' ? 3 : 2);
    const invBoost = mode === 'full' ? 68 : 38;
    const qDrop = mode === 'full' ? 4.2 : 2.2;
    const prev = franchiseRef.current;
    if (cost > 0 && prev.cash < cost) return;

    const nextStands = (prev.liveStands ?? []).map((s) =>
      s.id === liveCrisis.standId
        ? {
            ...s,
            inventoryPct: Math.min(100, s.inventoryPct + invBoost),
            queueMin: Number(Math.max(1.5, s.queueMin - qDrop).toFixed(1)),
          }
        : s,
    );
    const updated: FranchiseState = {
      ...prev,
      cash: Math.max(0, prev.cash + netCashDelta),
      buzz: Math.min(100, prev.buzz + buzzBoost),
      mascotEnergy: Math.min(100, (prev.mascotEnergy ?? 70) + 6),
      liveStands: nextStands,
      news: [`Resolved ${liveCrisis.title} (${mode === 'full' ? liveCrisis.fullLabel : liveCrisis.quickLabel}).`, ...prev.news].slice(0, 6),
    };
    if (liveCrisis.trafficDelta) {
      setTrafficOffset((v) => Math.max(-0.25, v + (liveCrisis.trafficDelta ?? 0)));
    }
    if (liveCrisis.kind === 'weather') {
      bumpChallenge('chal-weather-ops', 1);
    }
    if (liveCrisis.kind === 'entertainment') {
      engineRef.current?.playOrganCharge();
      engineRef.current?.triggerWave();
    }
    bumpChallenge('chal-resolve-3', 1);
    franchiseRef.current = updated;
    setFranchise(updated);
    const resolvedTitle = liveCrisis.title;
    const altCost = mode === 'full' ? liveCrisis.quickCost : liveCrisis.fullCost;
    const altReward = (mode === 'full' ? liveCrisis.cashRewardQuick : liveCrisis.cashRewardFull) ?? 0;
    const altNet = altReward - altCost;
    appendDecisionTrail({
      day: prev.day,
      category: 'crisis',
      title: `Resolved: ${resolvedTitle}`,
      chosenLabel: mode === 'full' ? liveCrisis.fullLabel : liveCrisis.quickLabel,
      happened:
        netCashDelta >= 0
          ? `Closed ${resolvedTitle} for +${formatMoney(netCashDelta)} net cash and +${buzzBoost} fan buzz.`
          : mode === 'full'
            ? `Restored stock heavily (+68%), cut queues sharply (-4.2 min), and boosted buzz +${buzzBoost}.`
            : `Stabilized operations, trimmed queues (-2.2 min), and protected fan buzz (+${buzzBoost}) at lower cost.`,
      alternativeLabel: mode === 'full' ? liveCrisis.quickLabel : liveCrisis.fullLabel,
      wouldHaveHappened:
        altNet >= 0
          ? `Would have netted ${formatMoney(altNet)} on the alternate package.`
          : `Would have cost ${formatMoney(Math.abs(altNet))} on the alternate option.`,
      businessLesson:
        'Live ballpark operations balance immediate revenue opportunities, queue speed, and fan energy without over-spending.',
      cashDelta: netCashDelta,
      buzzDelta: buzzBoost,
      boardDelta: mode === 'full' ? 3 : 2,
    });
    setLiveCrisis(null);
    engineRef.current?.playPurchaseChime();
    grantXp(30, { crisesResolved: 1 });
    modesRef.current?.notify('crisis');
    commentatorRef.current?.speak(
      `Nice move handling ${resolvedTitle}.`,
      'hint',
    );
    showToast(
      netCashDelta > 0
        ? `${resolvedTitle}: +${formatMoney(netCashDelta)} net!`
        : `Handled ${resolvedTitle} — ballpark flowing smoothly!`,
    );
  };

  const handleCrisisAssignShift = () => {
    if (!liveCrisis?.standId || franchiseRef.current.spareShifts <= 0) return;
    handleReallocateShift(liveCrisis.standId, 1);
    bumpChallenge('chal-resolve-3', 1);
    const resolvedName = liveCrisis.standName ?? 'stand';
    setLiveCrisis(null);
    modesRef.current?.notify('crisis');
    commentatorRef.current?.speak(`Reserve shift deployed to ${resolvedName}. Lines are moving again!`, 'hint');
    showToast(`Shifted reserve crew to ${resolvedName}!`);
  };

  const handleExportScenario = () => {
    const payload: ScenarioExportPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      gameClockHour: hourOfDay,
      weather,
      traffic,
      activeCrisis: liveCrisis,
      franchise: franchiseRef.current,
      challenges,
      scoreHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `victory-field-day-${franchiseRef.current.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported scenario snapshot to JSON!');
  };

  const handleImportScenario = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ScenarioExportPayload>;
      if (parsed.version !== 1 || !parsed.franchise) {
        showToast('Invalid scenario JSON file.');
        return;
      }
      franchiseRef.current = parsed.franchise;
      setFranchise(parsed.franchise);
      if (typeof parsed.gameClockHour === 'number') {
        setHourOfDay(parsed.gameClockHour);
        engineRef.current?.setHourOfDay(parsed.gameClockHour);
      }
      if (parsed.weather && parsed.weather in WEATHER_META) {
        const w = parsed.weather as WeatherMode;
        setWeather(w);
        engineRef.current?.setWeather(w);
      }
      if (parsed.activeCrisis !== undefined) setLiveCrisis(parsed.activeCrisis);
      if (Array.isArray(parsed.challenges)) setChallenges(parsed.challenges);
      if (Array.isArray(parsed.scoreHistory)) setScoreHistory(parsed.scoreHistory);
      showToast(`Loaded scenario: Day ${parsed.franchise.day} at ${formatGameClock(parsed.gameClockHour ?? hourOfDay)}`);
    } catch {
      showToast('Could not parse scenario JSON file.');
    }
  };

  const handleTriggerMascotSurge = () => {
    if ((franchiseRef.current.mascotEnergy ?? 0) < 55) return;
    setFranchise((prev) => ({
      ...prev,
      mascotEnergy: Math.max(10, (prev.mascotEnergy ?? 70) - 55),
      buzz: Math.min(100, prev.buzz + 5),
      news: ['Rowdie fired up Victory Field with a full-bowl hype wave!', ...prev.news].slice(0, 6),
    }));
    engineRef.current?.celebrateWithRowdie();
    engineRef.current?.triggerWave();
    showToast('Rowdie unleashed a Ballpark Hype Wave (+5 Buzz)!');
  };

  const handleSaveAnalyticsView = (view: Omit<SavedAnalyticsView, 'id'>) => {
    setFranchise((prev) => ({
      ...prev,
      savedViews: [...(prev.savedViews ?? []), { ...view, id: `view-${Date.now()}` }].slice(-6),
    }));
    engineRef.current?.playPurchaseChime();
    showToast(`Saved view preset: ${view.name}`);
  };

  const handleSelectCompanyTier = (tier: CompanyDifficulty, resetSeason: boolean) => {
    if (tier === 'pro' && !progressionRef.current.unlockedIds.includes('tier_pro')) {
      showToast('Simulate 4 game days or earn 300 XP to unlock Pro Executive tier.');
      return;
    }
    const spec = COMPANY_TIER_CONFIG[tier];
    if (resetSeason) {
      setAutoSim(false);
      setActiveScenario(null);
      setLiveCrisis(null);
      setSessionConcessionEarned(0);
      setSessionLostCash(0);
      const fresh = createInitialFranchiseState(tier, progressionRef.current.execSkills);
      fresh.introSeen = true;
      franchiseRef.current = fresh;
      setFranchise(fresh);
      engineRef.current?.setAttendanceFill(fresh.fillPct / 100);
      showToast(`Started new ${spec.label} season!`);
      return;
    }
    setFranchise((prev) => {
      const updated = { ...prev, companyTier: tier, execSkills: { ...progressionRef.current.execSkills } };
      franchiseRef.current = updated;
      return updated;
    });
    showToast(`Switched company tier to ${spec.label}`);
  };
  selectTierRef.current = handleSelectCompanyTier;

  const handleUpgradeExecSkill = (skillId: ExecSkillId) => {
    const nextProg = upgradeExecSkill(progressionRef.current, skillId);
    if (!nextProg) return;
    progressionRef.current = nextProg;
    setProgression(nextProg);
    engineRef.current?.playPurchaseChime();
    showToast(`Upgraded Executive Skill: ${skillId.replace(/([A-Z])/g, ' $1')}`);
  };

  const handleStartGameMode = (mode: PlayableGameMode, diff: DifficultyMode) => {
    setDrawerTab(null);
    setOwnerOpen(false);
    setAutoSim(false);
    if (!audioOn) {
      setAudioOn(true);
      engineRef.current?.setAudioEnabled(true);
    }
    careerLevelRef.current = null;
    engineRef.current?.setPerks(careerSave.perks);
    engineRef.current?.setPlayerName(careerSave.name);
    engineRef.current?.startKidGame(diff, mode);
  };

  const handleLaunchFireworks = () => {
    if (!progressionRef.current.unlockedIds.includes('fx_fireworks')) {
      showToast('Simulate 2 game days or earn 180 XP to unlock Skyline Fireworks.');
      return;
    }
    setHourOfDay(21.2);
    engineRef.current?.setHourOfDay(21.2);
    engineRef.current?.spawnFireworksShow(9);
    showToast('3D Skyline Fireworks launched over Victory Field!');
  };

  const handleSelectMusicChannel = (nextChannel: MusicChannelMode) => {
    setMusicChannel(nextChannel);
    musicDirectorRef.current?.setChannel(nextChannel);
    if (nextChannel === 'radio') {
      if (!audioOn) {
        setAudioOn(true);
        void engineRef.current?.setAudioEnabled(true);
      }
      if (!musicOn) {
        setMusicOn(true);
      }
      if (!voiceOn) {
        setVoiceOn(true);
        commentatorRef.current?.setVoiceEnabled(true);
      }
      if (!radioFetchedRef.current) {
        void refreshLiveIndyRadio(true);
      }
      playIndyRadioBreak(true, 'station_id', true);
      showToast('Tuned to WVF 1070 Indy Radio — Local Music, News & Traffic');
    } else {
      commentatorRef.current?.cancel();
      showToast('Switched to Ballpark Soundtrack');
    }
  };

  const handleToggleMusicChannel = () => {
    handleSelectMusicChannel(musicChannel === 'radio' ? 'soundtrack' : 'radio');
  };

  const handleTriggerRadioBreak = () => {
    if (!audioOn) {
      setAudioOn(true);
      void engineRef.current?.setAudioEnabled(true);
    }
    if (!voiceOn) {
      setVoiceOn(true);
      commentatorRef.current?.setVoiceEnabled(true);
    }
    if (musicChannel !== 'radio') {
      setMusicChannel('radio');
      musicDirectorRef.current?.setChannel('radio');
    }
    if (!musicOn) {
      setMusicOn(true);
    }
    playIndyRadioBreak(true, undefined, true);
  };

  const handleNextMusicTrack = () => {
    if (!audioOn) {
      setAudioOn(true);
      engineRef.current?.setAudioEnabled(true);
    }
    musicDirectorRef.current?.nextTrack();
    if (!musicOn) {
      setMusicOn(true);
    }
    showToast(musicChannel === 'radio' ? 'Next Indy Radio track' : 'Switched ballpark soundtrack');
  };

  const handleSelectMusicTrack = (trackId: string) => {
    if (!audioOn) {
      setAudioOn(true);
      engineRef.current?.setAudioEnabled(true);
    }
    musicDirectorRef.current?.selectTrackById(trackId);
    if (!musicOn) {
      setMusicOn(true);
    }
  };

  const handleResetFranchise = () => {
    setAutoSim(false);
    setActiveScenario(null);
    setLiveCrisis(null);
    setSessionConcessionEarned(0);
    setSessionLostCash(0);
    const fresh = createInitialFranchiseState(
      franchiseRef.current.companyTier ?? 'minor_league',
      progressionRef.current.execSkills,
    );
    franchiseRef.current = fresh;
    setFranchise(fresh);
    setIntroOpen(true);
    engineRef.current?.setAttendanceFill(fresh.fillPct / 100);
    showToast('Started a fresh franchise at Victory Field.');
  };

  const handleSelectOpeningMandate = (mandate: OpeningMandate) => {
    const prev = franchiseRef.current;
    const isReplay = prev.introSeen;
    let next: FranchiseState = {
      ...prev,
      introSeen: true,
    };
    if (!isReplay) {
      const nextMods = mandate.modifier
        ? [{ ...mandate.modifier, id: `mandate-${mandate.id}` }, ...(prev.activeModifiers ?? [])]
        : prev.activeModifiers ?? [];
      next = {
        ...next,
        cash: prev.cash + mandate.cashDelta,
        buzz: Math.max(0, Math.min(100, prev.buzz + mandate.buzzDelta)),
        reputation: Math.max(15, Math.min(100, prev.reputation + mandate.repDelta)),
        ticketPrice: mandate.ticketPrice,
        activeModifiers: nextMods,
        news: [mandate.newsLine, ...prev.news].slice(0, 6),
      };
      const proj = estimateProjectedDemand(next, weatherRef.current);
      next.ticketsSold = proj.seats;
      next.fillPct = proj.fillPct;
    }
    franchiseRef.current = next;
    setFranchise(next);
    setIntroOpen(false);
    setOwnerOpen(true);
    if (!isReplay) {
      appendDecisionTrail({
        day: next.day,
        category: 'pricing',
        title: `Opening Mandate: ${mandate.label}`,
        chosenLabel: `${mandate.label} ($${mandate.ticketPrice} tickets)`,
        happened: `Set Opening Day ticket price to $${mandate.ticketPrice}, shifting cash ${formatMoney(mandate.cashDelta)}, buzz ${mandate.buzzDelta >= 0 ? '+' : ''}${mandate.buzzDelta}, and projected seat fill to ${next.fillPct}%.`,
        alternativeLabel: 'Hold conservative baseline pricing',
        wouldHaveHappened: 'Would have kept initial cash reserve flat without the early buzz swing or ticket-volume strategy.',
        businessLesson: 'Your opening mandate signals positioning to fans and investors — volume drives concessions while premium pricing boosts margin.',
        cashDelta: mandate.cashDelta,
        buzzDelta: mandate.buzzDelta,
        boardDelta: mandate.repDelta,
      });
    }
    lastCrisisAtRef.current = Date.now();
    engineRef.current?.setAttendanceFill(next.fillPct / 100);
    engineRef.current?.triggerEventCelebration(mandate.effect);
    if (mandate.effect === 'fireworks') setHourOfDay(21.2);
    showToast(isReplay ? 'Back at the Owner’s Desk!' : mandate.newsLine);
  };

  const handleSkipIntro = () => {
    lastCrisisAtRef.current = Date.now();
    const prev = franchiseRef.current;
    if (!prev.introSeen) {
      const next = { ...prev, introSeen: true };
      franchiseRef.current = next;
      setFranchise(next);
    }
    setIntroOpen(false);
    // TV-style establishing sweep when the 3D park is first revealed
    window.setTimeout(() => engineRef.current?.playCinematicIntro(), 120);
  };

  const handleResolveScenarioChoice = (scenarioId: string, choice: ScenarioChoice) => {
    const prev = franchiseRef.current;
    const nextMods = choice.modifier
      ? [
          ...(prev.activeModifiers ?? []),
          { ...choice.modifier, id: `${scenarioId}-${choice.id}-${prev.day}` },
        ]
      : prev.activeModifiers ?? [];

    const nextWeather = choice.weatherOverride ?? weatherRef.current;
    if (choice.weatherOverride) {
      setWeather(choice.weatherOverride);
      engineRef.current?.setWeather(choice.weatherOverride);
    }

    const updated: FranchiseState = {
      ...prev,
      cash: prev.cash + (choice.cashDelta ?? 0),
      buzz: Math.max(0, Math.min(100, prev.buzz + (choice.buzzDelta ?? 0))),
      reputation: Math.max(15, Math.min(100, prev.reputation + (choice.repDelta ?? 0))),
      ticketPrice: choice.ticketPriceOverride ?? prev.ticketPrice,
      completedScenarioIds: Array.from(new Set([...(prev.completedScenarioIds ?? []), scenarioId])),
      activeModifiers: nextMods,
      storyDecisionsCount: (prev.storyDecisionsCount ?? 0) + 1,
      news: [choice.outcomeLine || `Completed executive meeting (${choice.label}).`, ...prev.news].slice(0, 6),
    };

    const proj = estimateProjectedDemand(updated, nextWeather);
    updated.ticketsSold = Math.max(updated.ticketsSold, proj.seats);
    updated.fillPct = Math.round((updated.ticketsSold / updated.capacity) * 100);

    const parentNode = activeScenario
      ? Object.values(activeScenario.nodes).find((n) => n.choices.some((c) => c.id === choice.id))
      : undefined;
    const altChoice = parentNode?.choices.find((c) => c.id !== choice.id);
    appendDecisionTrail({
      day: prev.day,
      category: 'scenario',
      title: activeScenario?.title ?? 'Executive Decision',
      chosenLabel: choice.label,
      happened: choice.outcomeLine || `Applied cash ${formatMoney(choice.cashDelta ?? 0)}, buzz ${(choice.buzzDelta ?? 0) >= 0 ? '+' : ''}${choice.buzzDelta ?? 0}.`,
      alternativeLabel: altChoice?.label ?? 'Defer decision',
      wouldHaveHappened: altChoice
        ? `${altChoice.label} (${altChoice.cashDelta ? formatMoney(altChoice.cashDelta) : '$0'} cash, ${(altChoice.buzzDelta ?? 0) >= 0 ? '+' : ''}${altChoice.buzzDelta ?? 0} buzz).`
        : 'Would have kept current trajectory without changing modifiers.',
      businessLesson: 'Every executive trade-off balances short-term cash, crowd demand, and long-term board confidence.',
      cashDelta: choice.cashDelta ?? 0,
      buzzDelta: choice.buzzDelta ?? 0,
      boardDelta: choice.repDelta ?? 0,
    });

    franchiseRef.current = updated;
    setFranchise(updated);
    setActiveScenario(null);
    engineRef.current?.setAttendanceFill(updated.fillPct / 100);
    engineRef.current?.playOrganCharge();
    showToast(choice.outcomeLine);

    if (choice.effect === 'bat') {
      setOwnerOpen(false);
      setDrawerTab(null);
      setAutoSim(false);
      if (!audioOn) {
        setAudioOn(true);
        engineRef.current?.setAudioEnabled(true);
      }
      engineRef.current?.startKidGame(kidGame.difficulty);
    } else if (choice.effect) {
      engineRef.current?.triggerEventCelebration(choice.effect);
      if (choice.effect === 'fireworks') setHourOfDay(21.2);
    }
  };

  const handleFocusIssueIn3D = useCallback((issue: LossIssueItem, openMapIfTraffic = false) => {
    if (issue.id.includes('construction') || /construction/i.test(issue.label)) {
      engineRef.current?.focusOnBottleneckTarget('construction');
    } else if (issue.category === 'Traffic') {
      engineRef.current?.focusOnBottleneckTarget('traffic');
      if (openMapIfTraffic) setMapOpen(true);
    } else if (issue.category === 'Parking') {
      engineRef.current?.focusOnBottleneckTarget('parking');
    } else if (issue.category === 'Concessions' || issue.category === 'Merch') {
      const stand = (franchiseRef.current.liveStands ?? []).find(
        (s) => issue.id === `issue-${s.id}` || s.name === issue.label,
      );
      setOpsHeatmapVisible(true);
      engineRef.current?.focusOnBottleneckTarget(
        issue.category === 'Merch' ? 'merch' : 'concessions',
        stand?.name,
      );
    } else if (issue.category === 'Entertainment') {
      engineRef.current?.focusOnBottleneckTarget('entertainment');
    } else {
      engineRef.current?.focusOnBottleneckTarget('weather');
    }
  }, []);

  const handleCycleNextIssue = useCallback(() => {
    const list = businessPulse.issues;
    if (list.length > 0) {
      const idx = bottleneckTourIdxRef.current % list.length;
      bottleneckTourIdxRef.current = idx + 1;
      const issue = list[idx];
      handleFocusIssueIn3D(issue, false);
      showToast(`Following: ${issue.label} (${issue.detail})`);
      return;
    }
    // Even with zero crises, let the user cycle live views (Traffic -> Parking -> Concessions)
    const fallback: ('traffic' | 'parking' | 'concessions')[] = ['traffic', 'parking', 'concessions'];
    const kind = fallback[bottleneckTourIdxRef.current % fallback.length];
    bottleneckTourIdxRef.current += 1;
    engineRef.current?.focusOnBottleneckTarget(kind);
    showToast(`Checking live ${kind} flow`);
  }, [businessPulse.issues, handleFocusIssueIn3D, showToast]);

  // Auto-follow live bottlenecks smoothly when Cam: Issues or Cam: Director (Both) is selected
  const activeCrisisId = liveCrisis?.id ?? null;
  useEffect(() => {
    if (followStyle !== 'bottlenecks' && followStyle !== 'tour') return;
    if (introOpen || ownerOpen || drawerTab || mapOpen || guideOpen || activeScenario || kidGame.active) return;

    const focusNow = () => {
      const list = businessPulseIssuesRef.current;
      if (liveCrisis) {
        if (liveCrisis.kind === 'construction') {
          engineRef.current?.focusOnBottleneckTarget('construction');
          return;
        }
        if (liveCrisis.kind === 'traffic') {
          engineRef.current?.focusOnBottleneckTarget('traffic');
          return;
        }
        if (liveCrisis.kind === 'weather') {
          engineRef.current?.focusOnBottleneckTarget('weather');
          return;
        }
        if (liveCrisis.standName) {
          setOpsHeatmapVisible(true);
          engineRef.current?.focusOnBottleneckTarget(
            liveCrisis.kind === 'merch_low' ? 'merch' : 'concessions',
            liveCrisis.standName,
          );
          return;
        }
      }
      if (list.length > 0) {
        const idx = bottleneckTourIdxRef.current % list.length;
        bottleneckTourIdxRef.current = idx + 1;
        handleFocusIssueIn3D(list[idx], false);
      } else {
        const fallback: ('traffic' | 'parking' | 'concessions')[] = ['traffic', 'parking', 'concessions'];
        const kind = fallback[bottleneckTourIdxRef.current % fallback.length];
        bottleneckTourIdxRef.current += 1;
        engineRef.current?.focusOnBottleneckTarget(kind);
      }
    };

    focusNow();
    const timer = window.setInterval(focusNow, followStyle === 'bottlenecks' ? 6800 : 8500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    followStyle,
    activeCrisisId,
    introOpen,
    ownerOpen,
    drawerTab,
    mapOpen,
    guideOpen,
    activeScenario,
    kidGame.active,
    handleFocusIssueIn3D,
  ]);

  const handleInspectIssue = (issue: LossIssueItem) => {
    handleFocusIssueIn3D(issue, false);
    if (issue.category === 'Entertainment') {
      engineRef.current?.celebrateWithRowdie();
      showToast('Firing up Rowdie to boost crowd energy!');
    } else {
      showToast(`Watching ${issue.label} — ${issue.detail}`);
    }
  };

  const handleNegotiateEntertainer = (
    actId: string,
    offerFee: number,
    perks: { vipSuite: boolean; radioPromo: boolean; revShare: boolean },
    targetDay: number,
  ): { status: 'accepted' | 'counter' | 'rejected'; message: string; counterFee?: number } => {
    const act = entertainers.find((a) => a.id === actId);
    if (!act) return { status: 'rejected', message: 'Entertainer not found.' };
    if (franchiseRef.current.cash < offerFee) {
      return {
        status: 'rejected',
        message: `Insufficient cash (${formatMoney(franchiseRef.current.cash)}) for a ${formatMoney(offerFee)} offer.`,
      };
    }

    const perkValue =
      (perks.vipSuite ? 1100 : 0) + (perks.radioPromo ? 950 : 0) + (perks.revShare ? 1400 : 0);
    const effectiveOffer = offerFee + perkValue;
    const savedVsAsk = act.askingFee - offerFee;

    if (effectiveOffer >= act.floorFee) {
      const prev = franchiseRef.current;
      const perkNames = [
        perks.vipSuite ? 'VIP Suite' : null,
        perks.radioPromo ? 'Radio Cross-Promo' : null,
        perks.revShare ? 'Merch Rev Split' : null,
      ].filter(Boolean);
      const next: FranchiseState = {
        ...prev,
        cash: prev.cash - offerFee,
        buzz: Math.min(100, prev.buzz + act.buzzBoost),
        ticketsSold: Math.min(prev.capacity, prev.ticketsSold + Math.round(act.seatsPull * 0.45)),
        fillPct: Math.min(
          100,
          Math.round(
            (Math.min(prev.capacity, prev.ticketsSold + Math.round(act.seatsPull * 0.45)) / prev.capacity) *
              100,
          ),
        ),
        news: [`Booked ${act.name} for Day ${targetDay} at ${formatMoney(offerFee)}!`, ...prev.news].slice(0, 6),
      };
      franchiseRef.current = next;
      setFranchise(next);
      setEntertainers((list) =>
        list.map((a) => (a.id === actId ? { ...a, hiredForDay: targetDay, agreedFee: offerFee } : a)),
      );
      engineRef.current?.playOrganCharge();
      showToast(`Signed ${act.name} for Day ${targetDay}!`);
      appendDecisionTrail({
        day: prev.day,
        category: 'entertainer',
        title: `Booked Act: ${act.name}`,
        chosenLabel: `Closed at ${formatMoney(offerFee)}${perkNames.length ? ` + ${perkNames.join(', ')}` : ''}`,
        happened: `Saved ${formatMoney(Math.max(0, savedVsAsk))} vs list fee, lifted buzz +${act.buzzBoost}, and pulled extra advance ticket buyers.`,
        alternativeLabel: `Pay asking fee (${formatMoney(act.askingFee)})`,
        wouldHaveHappened: `Would have spent ${formatMoney(Math.max(0, savedVsAsk))} more cash for the exact same stadium headliner.`,
        businessLesson: 'Creative non-cash perks (VIP access, radio trades, rev splits) unlock deals while protecting operating cash.',
        cashDelta: -offerFee,
        buzzDelta: act.buzzBoost,
        boardDelta: 4,
      });
      return {
        status: 'accepted',
        message: `${act.name} accepted for Day ${targetDay} at ${formatMoney(offerFee)}${
          perkNames.length ? ` plus ${perkNames.join(', ')}` : ''
        }!`,
      };
    }

    if (effectiveOffer >= act.floorFee * 0.78) {
      const counterFee = Math.max(offerFee + 500, Math.round(act.floorFee - perkValue * 0.65));
      return {
        status: 'counter',
        counterFee,
        message: `Close! Their agent countered at ${formatMoney(counterFee)} cash${
          perkValue > 0 ? ' with your perks included' : ' (try adding VIP or Radio perks to lower cash!)'
        }.`,
      };
    }

    appendDecisionTrail({
      day: franchiseRef.current.day,
      category: 'entertainer',
      title: `Missed Booking: ${act.name}`,
      chosenLabel: `Low offer ${formatMoney(offerFee)}`,
      happened: `Agent walked away because total value (${formatMoney(effectiveOffer)}) fell below their market floor.`,
      alternativeLabel: `Offer ~${formatMoney(Math.round(act.floorFee))} value`,
      wouldHaveHappened: `Would have booked a ${act.popularity}/100 popularity draw (+${act.seatsPull.toLocaleString()} seat potential).`,
      businessLesson: 'Anchoring too far below an entertainer’s floor risks losing the headliner against competing Indianapolis events.',
      cashDelta: 0,
      buzzDelta: 0,
      boardDelta: -1,
    });
    return {
      status: 'rejected',
      message: `${act.name}'s agent declined — total package was too far below their market floor (${formatMoney(act.floorFee)}).`,
    };
  };

  const handleCompleteLesson = (lessonId: string) => {
    setCompletedLessonIds((prev) => (prev.includes(lessonId) ? prev : [...prev, lessonId]));
    const les = lessons.find((l) => l.id === lessonId);
    if (les) {
      appendDecisionTrail({
        day: franchiseRef.current.day,
        category: 'academy',
        title: `Completed Lesson: ${les.title}`,
        chosenLabel: 'Mastered practice check',
        happened: `Reinforced "${les.topic}" with live Victory Field economics.`,
        alternativeLabel: 'Skip academy training',
        wouldHaveHappened: 'Would leave more operational decisions to guesswork during heavy city-event weekends.',
        businessLesson: les.objective,
        cashDelta: 0,
        buzzDelta: 1,
        boardDelta: 2,
      });
      setFranchise((prev) => ({
        ...prev,
        buzz: Math.min(100, prev.buzz + 1),
      }));
      showToast(`Completed "${les.title}" (+1 Buzz)`);
    }
  };

  const handleSaveLessonDraft = (
    lessonId: string,
    updated: Partial<Pick<AcademyLesson, 'conceptSummary' | 'victoryFieldExample' | 'sourceNote'>>,
  ) => {
    setLessons((prev) => prev.map((l) => (l.id === lessonId ? { ...l, ...updated } : l)));
    showToast('Saved local lesson draft!');
  };

  const handleUpdateVoice = (persona: CommentatorPersona, voiceId: string) => {
    commentatorRef.current?.setVoiceForPersona(persona, voiceId);
    setVoiceConfig((prev) => ({
      ...prev,
      personaVoices: { ...prev.personaVoices, [persona]: voiceId },
    }));
  };

  const handleUpdateStylePreset = (preset: VoiceStylePreset) => {
    commentatorRef.current?.setStylePreset(preset);
    setVoiceConfig((prev) => ({ ...prev, stylePreset: preset }));
  };

  const handlePreviewVoice = (text: string, persona: CommentatorPersona, voiceId?: string) => {
    void commentatorRef.current?.previewLine(text, persona, voiceId);
  };

  const pendingScenario = pickNextScenario(franchise);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <main className={`relative h-[100dvh] w-full overflow-hidden bg-[#0b111a] ${mobileView ? 'vf-mobile-view' : ''}`}>
      {/* Case A Demo Key Quota Banner (only appears if Maps quota/auth limit fires) */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* Quick mobile/simple view toggle */}
      <button
        type="button"
        onClick={() => setMobileView((v) => {
          const next = !v;
          if (next) { setDockCollapsed(true); setOwnerOpen(false); }
          return next;
        })}
        className="pointer-events-auto absolute right-3 top-16 z-30 rounded-full border border-white/15 bg-[#0b1526]/80 px-3 py-2 text-[11px] font-semibold text-white/85 shadow-lg backdrop-blur hover:bg-[#13223b] sm:top-20"
        aria-pressed={mobileView}
        title={mobileView ? 'Switch to full view' : 'Switch to mobile/simple view'}
      >
        {mobileView ? 'Full View' : 'Mobile View'}
      </button>

      {/* Broadcast play call */}
      {game.lastCall && !kidGame.active && (
        <div className="pointer-events-none absolute left-1/2 top-[8.5rem] z-20 w-[min(92vw,42rem)] -translate-x-1/2 sm:top-24">
          <div className="mx-auto rounded-xl border border-white/10 bg-[#0b1526]/72 px-4 py-2 text-center shadow-xl backdrop-blur">
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#d4a34b]">Play Call</div>
            <div className="mt-1 text-sm sm:text-base font-semibold text-white/95">{game.lastCall}</div>
            {game.pitchCount > 0 && (
              <div className="mt-1 font-mono text-[10px] text-slate-300/80">Pitches {game.pitchCount} · Crowd {game.crowdMood}</div>
            )}
          </div>
        </div>
      )}

      {/* Hit stat popup */}
      {kidGame.active && kidGame.phase === 'result' && (kidGame.lastDistanceFt > 0 || kidGame.lastExitVeloMph > 0) && (
        <div className="pointer-events-none absolute right-3 top-36 z-20 sm:right-6 sm:top-28">
          <div className="rounded-xl border border-amber-300/20 bg-[#0b1526]/82 px-3 py-2 shadow-xl backdrop-blur">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#d4a34b]">Ball Flight</div>
            <div className="mt-1 grid grid-cols-3 gap-3 font-mono tabular-nums">
              <div><div className="text-[9px] text-slate-400">EV</div><div className="text-sm font-bold text-white">{kidGame.lastExitVeloMph.toFixed(0)}<span className="text-[10px] text-slate-300"> mph</span></div></div>
              <div><div className="text-[9px] text-slate-400">DIST</div><div className="text-sm font-bold text-[#fbbf24]">{Math.round(kidGame.lastDistanceFt)}<span className="text-[10px] text-slate-300"> ft</span></div></div>
              <div><div className="text-[9px] text-slate-400">PTS</div><div className="text-sm font-bold text-emerald-300">{kidGame.lastPoints > 0 ? `+${kidGame.lastPoints}` : '0'}</div></div>
            </div>
          </div>
        </div>
      )}

      {/* Simple quick actions (fun-first) */}
      <div className="pointer-events-auto absolute left-1/2 top-[4.5rem] z-30 flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#0b1526]/82 px-2.5 py-2 shadow-lg backdrop-blur sm:top-4 sm:rounded-full">
        <div className="px-2 text-[11px] font-mono text-amber-200/90 tabular-nums">
          IND {game.homeScore} · VIS {game.awayScore} <span className="text-white/40">|</span> {game.isTop ? 'Top' : 'Bot'} {game.inning}
        </div>
        <button
          type="button"
          onClick={() => { setMobileView(true); setDockCollapsed(true); setOwnerOpen(false); engineRef.current?.startKidGame(kidGame.difficulty); }}
          className="rounded-full bg-[#b51e2e] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white hover:brightness-110"
        >
          Play Ball
        </button>
        <button
          type="button"
          onClick={() => { handleRunGameDay(); showToast('Simmed a game day. Check the crowd and cash.'); }}
          className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/16"
        >
          Sim Day
        </button>
        <button
          type="button"
          onClick={() => setAutoSim((v) => !v)}
          className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${autoSim ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/10 text-white'} hover:bg-white/16`}
          aria-pressed={autoSim}
        >
          {autoSim ? 'Auto On' : 'Watch'}
        </button>
        <button
          type="button"
          onClick={() => setHourOfDay((h) => (h > 18 || h < 6 ? 13.5 : 20.5))}
          className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/16"
        >
          {hourOfDay > 18 || hourOfDay < 6 ? 'Day' : 'Night'}
        </button>
      </div>

      {/* Seamless 60fps 2D Broadcast Ballpark fallback when WebGL is blocked or lost */}
      {webglError && (
        <div className="absolute inset-0 z-10 h-full w-full">
          <VictoryField2DBallpark
            game={game}
            hourOfDay={hourOfDay}
            weather={weather}
            fillPct={franchise.fillPct}
            trafficLevel={traffic.level}
            constructionActive={liveCrisis?.kind === 'construction'}
            parkingFillPct={Math.min(100, Math.round(franchise.fillPct * 0.92 + traffic.level * 18))}
            liveStands={franchise.liveStands ?? []}
            followStyle={followStyle}
            activePreset={activePreset}
            kidGame={kidGame}
            celebrationPulse={celebrationPulse}
            reducedMotion={reducedMotion}
            onRetry3D={() => window.location.reload()}
            onSelectStand={(stand) => {
              setOwnerOpen(false);
              setDrawerTab('concessions');
              showToast(`Inspecting ${stand.name} (${stand.inventoryPct}% stocked)`);
            }}
            onFieldAction={() => {
              setCelebrationPulse((p) => p + 1);
              showToast('Play Ball at Victory Field!');
            }}
            onHitResult={(kind) => {
              setCelebrationPulse((p) => p + 1);
              if (kind === 'homerun') {
                bumpChallenge('chal-first-hr', 1);
                showToast('HOME RUN! Crowd erupts at Victory Field!');
              } else {
                showToast('Base hit into the gap!');
              }
            }}
          />
        </div>
      )}

      {/* Minimal Top HUD */}
      <TopHud
        onOpenMenu={modes.openMenu}
        onOpenPlayers={() => setPlayersOpen(true)}
        playerName={activeSlot().name}
        playerColor={activeSlot().color}
        game={game}
        audioOn={audioOn}
        musicOn={musicOn}
        voiceOn={voiceOn}
        cartCount={cartCount}
        activeDrawer={drawerTab}
        isPlayingGame={kidGame.active}
        ownerOpen={ownerOpen}
        franchiseCash={franchise.cash}
        franchiseFillPct={franchise.fillPct}
        clockText={clockText}
        dayPeriodLabel={dayPeriodLabel}
        trafficLabel={traffic.label}
        trafficHeavy={traffic.level >= 0.6}
        rankLevel={progression.level}
        onToggleOwner={() => {
          setDrawerTab(null);
          setOwnerOpen((v) => !v);
        }}
        onOpenPlayHub={() => {
          setDrawerTab(null);
          setOwnerOpen(false);
          setPlayHubOpen(true);
        }}
        onTogglePlayGame={() => {
          if (kidGame.active) {
            engineRef.current?.exitKidGame();
          } else {
            setDrawerTab(null);
            setOwnerOpen(false);
            setAutoSim(false);
            if (!audioOn) {
              setAudioOn(true);
              engineRef.current?.setAudioEnabled(true);
            }
            engineRef.current?.startKidGame(kidGame.difficulty);
          }
        }}
        onOpenCareer={() => {
          setCareerResult(null);
          setCareerOpen(true);
        }}
        onToggleAudio={handleToggleAudio}
        onToggleMusic={() => {
          const next = !musicOn;
          if (next && !audioOn) {
            setAudioOn(true);
            engineRef.current?.setAudioEnabled(true);
          }
          setMusicOn(next);
          showToast(next ? 'Ballpark music ON' : 'Ballpark music OFF');
        }}
        onToggleVoice={() => {
          const next = !voiceOn;
          setVoiceOn(next);
          showToast(next ? 'Human AI announcer voice ON' : 'Announcer voice muted');
        }}
        onOpenMap={() => setMapOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
        onOpenHistory={() => {
          setDrawerTab(null);
          setOwnerOpen(false);
          setStudioTab('historical');
          setStudioOpen(true);
        }}
        onOpenStudio={() => {
          setDrawerTab(null);
          setOwnerOpen(false);
          setStudioTab('schedule');
          setStudioOpen(true);
        }}
        onOpenDrawer={(tab) => {
          setOwnerOpen(false);
          setDrawerTab(tab);
          if (tab === 'concessions') handleSelectPreset('concessions');
          if (tab === 'store') handleSelectPreset('teamstore');
        }}
      />

      {/* Unlock & Rank-Up Celebration Banner */}
      {unlockBanner && (
        <div
          className="pointer-events-auto fixed top-[max(4rem,calc(env(safe-area-inset-top)+3.5rem))] left-1/2 z-40 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rounded-xl border border-amber-400/50 bg-[#0b1526]/95 px-4 py-2.5 text-center shadow-2xl"
        >
          <div className="text-xs font-bold text-amber-300">{unlockBanner.title}</div>
          <div className="text-[11px] text-slate-300">{unlockBanner.subtitle}</div>
        </div>
      )}

      {/* Transient Non-Blocking Ballpark Notification */}
      {toast && !unlockBanner && (
        <div
          className="pointer-events-none fixed top-[max(3.5rem,calc(env(safe-area-inset-top)+3rem))] left-1/2 z-30 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rounded-lg border border-white/14 px-3 py-1.5 text-center text-xs font-medium text-white shadow-xl"
          style={{ backgroundColor: 'rgba(11, 17, 26, 0.88)' }}
        >
          {toast}
        </div>
      )}

      {/* Left-Side Live Business Analytics Panel */}
      {!introOpen && !ownerOpen && !drawerTab && !mapOpen && !guideOpen && !studioOpen && !activeScenario && !kidGame.active && (
        <LiveBusinessHud
          day={franchise.day}
          monthLabel={monthLabel}
          pulse={businessPulse}
          weatherLabel={WEATHER_META[weather].label}
          sessionLostCash={sessionLostCash}
          followStyle={followStyle}
          followPrefs={followPrefs}
          boardScore={boardReport.score}
          onChangeFollowStyle={(style) => {
            setFollowStyle(style);
            showToast(
              style === 'off'
                ? 'Free camera: manual control only!'
                : style === 'glance'
                  ? 'Glance camera: turns toward hits without moving position!'
                  : style === 'homeruns'
                    ? 'Camera now only follows Home Runs!'
                    : style === 'bottlenecks'
                      ? 'Camera now auto-following bottlenecks!'
                      : style === 'tour'
                        ? 'Director Cam: following hits & live bottlenecks!'
                        : 'Camera now following the game!',
            );
          }}
          onChangeFollowPrefs={handleUpdateFollowPrefs}
          onCycleNextIssue={handleCycleNextIssue}
          onInspectIssue={handleInspectIssue}
          onOpenOffice={() => {
            setDrawerTab(null);
            setOwnerOpen(true);
          }}
          onOpenStudio={(t) => {
            setDrawerTab(null);
            setOwnerOpen(false);
            setStudioTab(t);
            setStudioOpen(true);
          }}
        />
      )}

      {/* Timed Live Concourse, Traffic, Construction, Weather & No-Show Alert */}
      {!introOpen && !activeScenario && (
        <LiveOpsBanner
          crisis={liveCrisis}
          cash={franchise.cash}
          spareShifts={franchise.spareShifts ?? 0}
          reducedMotion={reducedMotion}
          onResolveQuick={() => handleResolveCrisis('quick')}
          onResolveFull={() => handleResolveCrisis('full')}
          onAssignShift={handleCrisisAssignShift}
          onJumpToStand={() => {
            if (liveCrisis?.kind === 'construction') {
              engineRef.current?.focusOnBottleneckTarget('construction');
            } else if (liveCrisis?.kind === 'traffic') {
              engineRef.current?.focusOnBottleneckTarget('traffic');
              setMapOpen(true);
            } else if (liveCrisis?.kind === 'weather') {
              engineRef.current?.focusOnBottleneckTarget('weather');
            } else {
              setOpsHeatmapVisible(true);
              engineRef.current?.focusOnBottleneckTarget(
                liveCrisis?.kind === 'merch_low' ? 'merch' : 'concessions',
                liveCrisis?.standName,
              );
            }
          }}
          onHearHint={() => {
            if (!liveCrisis) return;
            commentatorRef.current?.speak(
              liveCrisis.hint ?? liveCrisis.prompt,
              'hint',
              { priority: true, speakNow: true },
            );
          }}
          onDismiss={() => setLiveCrisis(null)}
        />
      )}

      {/* Owner's Suite Slide-Over Visual Analytics & Live Ops Command */}
      <OwnerHubDrawer
        open={ownerOpen}
        onClose={() => setOwnerOpen(false)}
        state={franchise}
        game={game}
        weather={weather}
        autoSim={autoSim}
        opsHeatmapVisible={opsHeatmapVisible}
        coachTipsOn={progression.coachTipsOn}
        unlockedIds={progression.unlockedIds}
        onToggleOpsHeatmap={() => setOpsHeatmapVisible((v) => !v)}
        onToggleAutoSim={() => setAutoSim((v) => !v)}
        onRunGameDay={handleRunGameDay}
        onChangeTicketPrice={(price) => {
          setFranchise((prev) => ({ ...prev, ticketPrice: price }));
          modes.notify('price');
        }}
        onChangeCompanyTier={handleSelectCompanyTier}
        onOpenWalkthrough={() => modes.startTutorial('tut-guide-business')}
        allowedTabs={modes.tier.ownerTabs}
        tierLabel={modes.tier.label}
        financePanel={
          modes.tier.proFinance ? (
            <ProFinancePanel
              state={modes.proFinance}
              cash={franchise.cash}
              onTakeLoan={(id) => {
                const added = modes.proTakeLoan(id, franchise.day);
                if (added > 0) {
                  setFranchise((p) => ({ ...p, cash: p.cash + added }));
                  showToast(`Loan funded: +${formatMoney(added)}`);
                }
              }}
              onStartProject={(id) => {
                const cost = modes.proStartProject(id);
                if (cost > 0) {
                  setFranchise((p) => ({ ...p, cash: Math.max(0, p.cash - cost) }));
                  showToast(`Capacity project started (-${formatMoney(cost)})`);
                }
              }}
            />
          ) : undefined
        }
        onHireOrUpgradeStaff={handleHireOrUpgradeStaff}
        onLaunchCampaign={handleLaunchCampaign}
        onBookEvent={handleBookEvent}
        onSignSponsor={handleSignSponsor}
        onAcceptInvestor={handleAcceptInvestor}
        onBuyUpgrade={handleBuyUpgrade}
        onReallocateShift={handleReallocateShift}
        onRestockStand={handleRestockStand}
        onTriggerMascotSurge={handleTriggerMascotSurge}
        onSaveAnalyticsView={handleSaveAnalyticsView}
        onJumpCamera={(preset) => handleSelectPreset(preset)}
        onResetFranchise={handleResetFranchise}
        onReplayIntro={() => {
          setOwnerOpen(false);
          setIntroOpen(true);
        }}
        hasPendingScenario={Boolean(pendingScenario)}
        onOpenScenario={() => {
          if (pendingScenario) {
            setOwnerOpen(false);
            setActiveScenario(pendingScenario);
          }
        }}
      />

      {/* Cinematic Animated Intro Splash with Intro Theme Audio */}
      <AnimatedIntroSplash
        open={splashOpen}
        hasSeenStory={franchise.introSeen}
        reducedMotion={reducedMotion}
        onEnableAudio={() => {
          setAudioOn(true);
          void engineRef.current?.setAudioEnabled(true);
        }}
        onPlay={() => {
          lastCrisisAtRef.current = Date.now();
          setSplashOpen(false);
          if (!franchiseRef.current.introSeen) {
            setIntroOpen(true);
          } else if (!reducedMotion && !kidGameRef.current.active) {
            window.setTimeout(() => engineRef.current?.playCutscene('opening_flyover'), 180);
          }
        }}
        onOpenStory={() => {
          lastCrisisAtRef.current = Date.now();
          setSplashOpen(false);
          setIntroOpen(true);
        }}
        onSkip={() => {
          lastCrisisAtRef.current = Date.now();
          setSplashOpen(false);
          if (!franchiseRef.current.introSeen) {
            handleSkipIntro();
          }
        }}
      />

      {/* Opening Storyline & Day-1 Mandate */}
      <StoryIntroOverlay
        open={!splashOpen && introOpen}
        isReplay={franchise.introSeen}
        onSelectMandate={handleSelectOpeningMandate}
        onSkip={handleSkipIntro}
      />

      {/* Interactive Branching Business Conversation Scenario */}
      <ScenarioModal
        scenario={!splashOpen && !introOpen ? activeScenario : null}
        cash={franchise.cash}
        onResolveChoice={handleResolveScenarioChoice}
        onDismiss={() => setActiveScenario(null)}
      />

      {/* Slide-Over Concessions & Team Store Drawer */}
      <VenueDrawer
        activeTab={drawerTab}
        onChangeTab={setDrawerTab}
        cart={cart}
        onAddToCart={handleAddToCart}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        onCheckout={handleCheckout}
        onJumpToVenue={(preset) => handleSelectPreset(preset)}
      />

      {/* Live Announcer Caption Strip & Replay Framing */}
      {!splashOpen && !introOpen && !ownerOpen && !drawerTab && !mapOpen && !guideOpen && !playHubOpen && !modes.menuOpen && !modes.tutorial && !modes.screen && !modes.mini.kind && (
        <BroadcastTicker
          caption={caption}
          replayActive={replayState.active}
          replayLabel={replayState.label}
          reducedMotion={reducedMotion}
          musicOn={musicOn}
          musicChannel={musicChannel}
          currentTrack={musicSnapshot.currentTrack}
          onToggleMusic={() => {
            const next = !musicOn;
            if (next && !audioOn) {
              setAudioOn(true);
              void engineRef.current?.setAudioEnabled(true);
            }
            setMusicOn(next);
            showToast(
              next
                ? musicChannel === 'radio'
                  ? 'WVF 1070 Indy Radio ON'
                  : 'Ballpark music ON'
                : 'Audio OFF',
            );
          }}
          onToggleChannel={handleToggleMusicChannel}
          onTriggerRadioBreak={handleTriggerRadioBreak}
          onNextTrack={handleNextMusicTrack}
          onStopReplay={() => engineRef.current?.stopInstantReplay()}
          onReplayLast={() => engineRef.current?.triggerInstantReplay()}
        />
      )}

      <CutsceneOverlay
        caption={modes.cutscene.caption}
        active={Boolean(modes.cutscene.id) && !replayState.active}
        onSkip={() => engineRef.current?.skipCutscene()}
        letterbox={modes.profile.settings.graphics !== 'low'}
      />

      {/* Cinema letterbox bars while the replay director is running */}
      {replayState.active && (
        <div className="pointer-events-none fixed inset-0 z-40" aria-hidden="true">
          <div className="absolute inset-x-0 top-0 h-[8vh] bg-black" />
          <div className="absolute inset-x-0 bottom-0 h-[8vh] bg-black" />
          <div className="absolute left-4 top-[calc(8vh+0.75rem)] flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-[#b51e2e]" />
            <span
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/85"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Replay
            </span>
          </div>
        </div>
      )}

      {/* Floating Historical Play-by-Play Controls Bar */}
      {historicalPlayback.active && historicalPlayback.game && !studioOpen && !mapOpen && !ownerOpen && !kidGame.active && (
        <div className="pointer-events-auto fixed bottom-24 left-1/2 z-30 flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl border border-[#d4a34b]/45 bg-[#0b1526]/92 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur sm:bottom-20">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#d4a34b]">
              <span>Real Game Replay</span>
              <span className="text-white/40">·</span>
              <span>
                Play {Math.min(historicalPlayback.playIndex + 1, historicalPlayback.game.plays.length)}/
                {historicalPlayback.game.plays.length}
              </span>
            </div>
            <div className="max-w-[260px] truncate text-xs font-semibold text-white">
              {historicalPlayback.game.title}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => engineRef.current?.prevHistoricalPlay()}
              disabled={historicalPlayback.playIndex <= 0}
              className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setHistoricalAutoPlay(!historicalPlayback.autoPlay)}
              className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20 cursor-pointer"
            >
              {historicalPlayback.autoPlay ? 'Pause' : 'Auto'}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.nextHistoricalPlay()}
              className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20 cursor-pointer"
            >
              Next
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioTab('historical');
                setStudioOpen(true);
              }}
              className="rounded-md bg-[#164030] px-2 py-1 text-[11px] font-semibold text-[#fef3c7] hover:bg-[#1d543f] cursor-pointer"
            >
              Log
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.stopHistoricalGame()}
              className="rounded-md bg-[#b51e2e] px-2 py-1 text-[11px] font-bold text-white hover:brightness-110 cursor-pointer"
            >
              Exit
            </button>
          </div>
        </div>
      )}

      {/* Interactive Google Maps Neighborhood Panel */}
      <NeighborhoodMapPanel
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        traffic={traffic}
        weather={weather}
        clockText={clockText}
        onFocusLandmark={handleFocusLandmark}
      />

      {/* Challenges, Best Scores, Guide, Accessibility, Review & Scenario JSON Export/Import */}
      <ReviewAndGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        franchise={franchise}
        challenges={challenges}
        scoreHistory={scoreHistory}
        replayUsed={replayUsed}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={() => setReducedMotion((v) => !v)}
        onExportScenario={handleExportScenario}
        onImportScenario={handleImportScenario}
      />

      {/* Franchise Studio: Season Schedule, Replay Games, Indy AI Hub, Entertainer Deals, Trail, Board, Academy & Voice */}
      <FranchiseStudioModal
        open={studioOpen}
        initialTab={studioTab}
        onClose={() => setStudioOpen(false)}
        franchise={franchise}
        schedule={SEASON_SCHEDULE_2026}
        entertainers={entertainers}
        decisionTrail={decisionTrail}
        boardReport={boardReport}
        lessons={lessons}
        completedLessonIds={completedLessonIds}
        onCompleteLesson={handleCompleteLesson}
        onSaveLessonDraft={handleSaveLessonDraft}
        onNegotiateEntertainer={handleNegotiateEntertainer}
        voiceStatus={voiceStatus}
        voiceConfig={voiceConfig}
        onUpdateVoice={handleUpdateVoice}
        onUpdateStylePreset={handleUpdateStylePreset}
        onPreviewVoice={handlePreviewVoice}
        historicalPlayback={historicalPlayback}
        onStartHistoricalGame={(g: HistoricalGame, idx = 0, auto = true) => {
          setDrawerTab(null);
          setOwnerOpen(false);
          setAutoSim(false);
          if (!audioOn) {
            setAudioOn(true);
            void engineRef.current?.setAudioEnabled(true);
          }
          setHourOfDay(g.timeOfDayHour);
          engineRef.current?.startHistoricalGame(g, idx, auto);
          showToast(`Replaying: ${g.title}`);
        }}
        onPlayHistoricalIndex={(idx) => engineRef.current?.playHistoricalIndex(idx)}
        onNextHistoricalPlay={() => engineRef.current?.nextHistoricalPlay()}
        onPrevHistoricalPlay={() => engineRef.current?.prevHistoricalPlay()}
        onToggleHistoricalAuto={(auto) => engineRef.current?.setHistoricalAutoPlay(auto)}
        onStopHistoricalGame={() => engineRef.current?.stopHistoricalGame()}
        onFocusLandmark={handleFocusLandmark}
        onOpenDrawer={(tab) => {
          setOwnerOpen(false);
          setDrawerTab(tab);
          if (tab === 'concessions') handleSelectPreset('concessions');
          if (tab === 'store') handleSelectPreset('teamstore');
        }}
      />

      {careerOpen && (
        <CareerHub
          save={careerSave}
          result={careerResult}
          onClose={() => {
            setCareerOpen(false);
            setCareerResult(null);
          }}
          onDismissResult={() => setCareerResult(null)}
          onRename={(name) => updateCareer((s) => ({ ...s, name }))}
          onSpendPerk={(id: PerkId) =>
            updateCareer((s) =>
              s.points > 0 && s.perks[id] < PERK_MAX ? { ...s, points: s.points - 1, perks: { ...s.perks, [id]: s.perks[id] + 1 } } : s,
            )
          }
          onPlay={(level) => {
            setCareerOpen(false);
            setCareerResult(null);
            setDrawerTab(null);
            setOwnerOpen(false);
            setAutoSim(false);
            if (!audioOn) {
              setAudioOn(true);
              engineRef.current?.setAudioEnabled(true);
            }
            careerLevelRef.current = level;
            updateCareer((s) => ({ ...s, seenIntro: { ...s.seenIntro, [level.id]: true } }));
            engineRef.current?.setPlayerName(careerSave.name);
            engineRef.current?.startCareerLevel(level, careerSave.perks);
          }}
        />
      )}

      {/* Play Hub & Progression Command Center */}
      <PlayHubModal
        open={playHubOpen}
        onClose={() => setPlayHubOpen(false)}
        progression={progression}
        franchise={franchise}
        activeDifficulty={kidGame.difficulty}
        musicSnapshot={musicSnapshot}
        onStartGameMode={handleStartGameMode}
        onOpenCareer={() => {
          setCareerResult(null);
          setCareerOpen(true);
        }}
        onOpenOwnerHub={() => setOwnerOpen(true)}
        onOpenGuides={() => {
          setPlayHubOpen(false);
          modes.startTutorial('tut-guide-baseball');
        }}
        onSelectCompanyTier={handleSelectCompanyTier}
        onUpgradeExecSkill={handleUpgradeExecSkill}
        onPlayCutscene={(id) => {
          if (!audioOn) {
            setAudioOn(true);
            engineRef.current?.setAudioEnabled(true);
          }
          engineRef.current?.playCutscene(id);
        }}
        onLaunchFireworks={handleLaunchFireworks}
        onSelectTrack={handleSelectMusicTrack}
        onToggleMusic={() => setMusicOn((m) => !m)}
        onToggleAutoMatchMusic={() => {
          musicDirectorRef.current?.setAutoMatch(!musicSnapshot.autoMatch);
        }}
        onSelectMusicChannel={handleSelectMusicChannel}
        onTriggerRadioBreak={handleTriggerRadioBreak}
        onRefreshRadioNews={() => void refreshLiveIndyRadio(false)}
        radioLiveCount={radioHeadlines.length}
        radioSyncing={radioSyncing}
        onPlayOrgan={() => {
          if (!audioOn) {
            setAudioOn(true);
            engineRef.current?.setAudioEnabled(true);
          }
          engineRef.current?.playOrganCharge();
        }}
      />

      {/* Interactive Coach Walkthrough, Tips & Unlock Toasts */}
      <CoachOverlay
        tutorial={modes.tutorial}
        step={modes.tutStep}
        onNext={modes.nextStep}
        onBack={modes.prevStep}
        onClose={modes.finishTutorial}
        tip={modes.tip}
        onDismissTip={modes.dismissTip}
      />
      <UnlockToasts items={modes.toasts} onDismiss={modes.dismissToast} />

      {/* Main Menu & Profile Screens (Progress, Playbook, Settings) */}
      <MainMenu
        open={modes.menuOpen && !splashOpen}
        profile={modes.profile}
        canResume={kidGame.active || Boolean(modes.mini.kind) || ownerOpen}
        onResume={() => modes.closeMenu()}
        onPlay={(id) => {
          setDrawerTab(null);
          setOwnerOpen(false);
          setAutoSim(false);
          if (!audioOn) {
            setAudioOn(true);
            engineRef.current?.setAudioEnabled(true);
          }
          modes.playMode(id, {
            kid: (m) => {
              careerLevelRef.current = null;
              engineRef.current?.setPerks(careerSave.perks);
              engineRef.current?.setPlayerName(careerSave.name);
              engineRef.current?.startKidGame(kidGame.difficulty, m);
            },
            career: () => {
              modes.closeMenu();
              setCareerResult(null);
              setCareerOpen(true);
            },
          });
        }}
        onRunClub={(t) => {
          modes.runClub(t);
          setDrawerTab(null);
          setOwnerOpen(true);
        }}
        onOpenScreen={(s) => modes.setScreen(s)}
        onOpenPlayers={() => setPlayersOpen(true)}
        slotColor={activeSlot().color}
        difficulty={kidGame.difficulty}
        onDifficulty={(d) => engineRef.current?.setKidDifficulty(d)}
      />

      <ProfileScreens
        screen={modes.screen}
        profile={modes.profile}
        lowPower={engineRef.current?.getGraphicsInfo().lowPower ?? false}
        onClose={() => modes.setScreen(null)}
        onChangeScreen={(s) => modes.setScreen(s)}
        onUpdateSettings={(patch) => modes.updateSettings(patch)}
        onRename={(name) => modes.rename(name)}
        onStartTutorial={(id) => modes.startTutorial(id)}
        onUpgradeExecSkill={handleUpgradeExecSkill}
        onPlayCutscene={(id) => {
          modes.setScreen(null);
          if (!audioOn) {
            setAudioOn(true);
            engineRef.current?.setAudioEnabled(true);
          }
          engineRef.current?.playCutscene(id);
        }}
        onLaunchFireworks={handleLaunchFireworks}
        onPlayOrgan={() => {
          if (!audioOn) {
            setAudioOn(true);
            engineRef.current?.setAudioEnabled(true);
          }
          engineRef.current?.playOrganCharge();
        }}
      />

      {/* Skill Mini-Games HUD */}
      <MiniGameHud
        state={modes.mini}
        best={modes.mini.kind ? modes.profile.records[modes.mini.kind]?.best : undefined}
        lowerIsBetter={modes.mini.kind === 'baserun'}
        reducedMotion={reducedMotion}
        onFieldTarget={(nx, nz) => engineRef.current?.miniFieldTarget(nx, nz)}
        onDive={() => engineRef.current?.miniDive()}
        onThrow={(type, meter) => engineRef.current?.miniThrow(type, meter)}
        onRunTap={() => engineRef.current?.miniRunTap()}
        onRunTurn={() => engineRef.current?.miniRunTurn()}
        onRestart={() => {
          if (modes.mini.kind) engineRef.current?.startMiniGame(modes.mini.kind);
        }}
        onExit={() => engineRef.current?.stopMiniGame()}
        onMenu={() => modes.openMenu()}
      />

      {/* Playable Batting HUD */}
      {kidGame.active ? (
        <KidsGameHud
          state={kidGame}
          unlockedIds={progression.unlockedIds}
          coachTip={
            progression.coachTipsOn
              ? kidGame.mode === 'targets'
                ? 'Coach Tip: Aim LF, CF, or RF to match the lit gold target ring and stack 250x multipliers.'
                : kidGame.mode === 'clutch'
                  ? 'Coach Tip: Down in the 9th with 2 on — stay patient for a strike in the center and drive it over the wall.'
                  : kidGame.mode === 'duel'
                    ? 'Coach Tip: Change speeds up and down the zone and land the command bar cleanly in the green middle.'
                    : 'Coach Tip: Wait for the pitch dot to reach the amber center of the timing bar before swinging.'
              : undefined
          }
          onPitch={() => engineRef.current?.pitchNextKidBall()}
          onSwing={() => engineRef.current?.swingKidBat()}
          onRestart={() => {
            engineRef.current?.setPlayerName(careerSave.name);
            if (kidGame.career && careerLevelRef.current) {
              engineRef.current?.startCareerLevel(careerLevelRef.current, careerSave.perks);
            } else {
              engineRef.current?.startKidGame(kidGame.difficulty, kidGame.mode === 'career' ? 'match' : kidGame.mode);
            }
          }}
          onAim={(x, y) => engineRef.current?.setKidAimPoint(x, y)}
          onThrowDuel={(t, x, y, m) => engineRef.current?.throwDuelPitch(t, x, y, m)}
          onOpenCareer={() => {
            setCareerResult(null);
            setCareerOpen(true);
          }}
          onTogglePause={() => engineRef.current?.setKidPaused(!Boolean(kidGame.paused))}
          onReplay={() => engineRef.current?.triggerInstantReplay()}
          onChangeDifficulty={(d) => engineRef.current?.setKidDifficulty(d)}
          onChangeMode={(m) => {
            careerLevelRef.current = null;
            engineRef.current?.setPerks(careerSave.perks);
            engineRef.current?.setPlayerName(careerSave.name);
            engineRef.current?.setKidMode(m);
          }}
          onChangeAim={(a) => engineRef.current?.setKidAim(a)}
          onExit={() => engineRef.current?.exitKidGame()}
        />
      ) : !modes.mini.kind && !modes.menuOpen ? (
        <BottomDock
          collapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((c) => !c)}
          activePreset={activePreset}
          onSelectPreset={handleSelectPreset}
          hourOfDay={hourOfDay}
          onChangeHour={handleChangeHour}
          weather={weather}
          onChangeWeather={handleChangeWeather}
          game={game}
          playSpeed={playSpeed}
          onChangePlaySpeed={handleChangeSpeed}
          onTriggerHomeRun={() => {
            engineRef.current?.triggerAction('homerun');
            showToast('High pitch coming — watch for the swing!');
          }}
          onTriggerSingle={() => {
            engineRef.current?.triggerAction('single');
          }}
          onTriggerWave={() => {
            engineRef.current?.triggerWave();
            showToast('The Wave is sweeping around Victory Field!');
          }}
          onCelebrateRowdie={() => {
            engineRef.current?.celebrateWithRowdie();
            handleSelectPreset('rowdie');
            showToast('Rowdie fires the T-Shirt Cannon!');
          }}
          onPlayOrgan={() => {
            if (!audioOn) {
              setAudioOn(true);
              engineRef.current?.setAudioEnabled(true);
            }
            engineRef.current?.playOrganCharge();
          }}
          showDimensions={showDimensions}
          onToggleDimensions={() => {
            const next = !showDimensions;
            setShowDimensions(next);
            engineRef.current?.setShowDimensions(next);
            showToast(next ? 'Field lines shown' : 'Field lines hidden');
          }}
          autoRotate={autoRotate}
          onToggleAutoRotate={() => {
            const next = !autoRotate;
            setAutoRotate(next);
            engineRef.current?.setAutoRotate(next);
          }}
          quality={quality}
          onToggleQuality={() => {
            const next = quality === 'sharp' ? 'fast' : 'sharp';
            setQuality(next);
            engineRef.current?.setQuality(next);
            showToast(next === 'sharp' ? 'Sharp quality enabled' : 'Fast quality enabled');
          }}
          followStyle={followStyle}
          followPrefs={followPrefs}
          onChangeFollowStyle={(style) => {
            setFollowStyle(style);
            showToast(`Follow camera: ${style.toUpperCase()}`);
          }}
          onChangeFollowPrefs={handleUpdateFollowPrefs}
          onTriggerReplay={() => engineRef.current?.triggerInstantReplay()}
          musicOn={musicOn}
          onToggleMusic={() => {
            const next = !musicOn;
            if (next && !audioOn) {
              setAudioOn(true);
              engineRef.current?.setAudioEnabled(true);
            }
            setMusicOn(next);
          }}
          voiceOn={voiceOn}
          onToggleVoice={() => setVoiceOn((v) => !v)}
          reducedMotion={reducedMotion}
          onToggleReducedMotion={() => setReducedMotion((v) => !v)}
          quickDay={!ownerOpen ? franchise.day : undefined}
          onQuickDay={!ownerOpen ? handleRunGameDay : undefined}
          unlockedIds={progression.unlockedIds}
          onPlayCutscene={(id) => {
            if (!audioOn) {
              setAudioOn(true);
              engineRef.current?.setAudioEnabled(true);
            }
            engineRef.current?.playCutscene(id);
          }}
          onLaunchFireworks={handleLaunchFireworks}
          currentTrackLabel={musicSnapshot.currentTrack.shortLabel}
          onNextTrack={handleNextMusicTrack}
          musicChannel={musicChannel}
          onToggleMusicChannel={handleToggleMusicChannel}
          onTriggerRadioBreak={handleTriggerRadioBreak}
        />
      ) : null}
      <ProfilePicker open={playersOpen} onClose={() => setPlayersOpen(false)} onReload={() => window.location.reload()} onRenamedActive={(name) => modes.rename(name)} />
      <StorageNotice />
    </main>
  );
}

