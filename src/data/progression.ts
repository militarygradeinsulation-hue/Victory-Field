import type { CompanyDifficulty, ExecSkillId } from '../types/franchise';

export const PROGRESSION_STORAGE_KEY = 'vf-progression-v1';

export interface CompanyTierSpec {
  id: CompanyDifficulty;
  label: string;
  tagline: string;
  startingCash: number;
  priceSensitivity: number;
  crisisIntervalMs: number;
  crowdDemandMult: number;
  payrollMult: number;
  lossBleedMult: number;
  xpMultiplier: number;
  summaryPoints: string[];
}

export const COMPANY_TIER_CONFIG: Record<CompanyDifficulty, CompanyTierSpec> = {
  rookie: {
    id: 'rookie',
    label: 'Rookie',
    tagline: 'Learn the ropes with deep reserves and gentle fan pricing',
    startingCash: 165000,
    priceSensitivity: 0.022,
    crisisIntervalMs: 36000,
    crowdDemandMult: 1.12,
    payrollMult: 0.86,
    lossBleedMult: 0.78,
    xpMultiplier: 1.0,
    summaryPoints: [
      '$165K starting treasury and 14% lighter payroll',
      'Forgiving ticket pricing curve and steady crowd demand',
      'Calmer live concourse pace (36s between pop-up alerts)',
    ],
  },
  minor_league: {
    id: 'minor_league',
    label: 'Minor League',
    tagline: 'Authentic Triple-A Victory Field front-office simulation',
    startingCash: 115000,
    priceSensitivity: 0.032,
    crisisIntervalMs: 24000,
    crowdDemandMult: 1.0,
    payrollMult: 1.0,
    lossBleedMult: 1.0,
    xpMultiplier: 1.15,
    summaryPoints: [
      '$115K standard club treasury and balanced margins',
      'Realistic fan elasticity around your reputation ceiling',
      'Standard 24s live game-day operations tempo (+15% XP)',
    ],
  },
  pro: {
    id: 'pro',
    label: 'Pro Executive',
    tagline: 'Tight capital, sharp price sensitivity, high-tempo crisis ops',
    startingCash: 82000,
    priceSensitivity: 0.046,
    crisisIntervalMs: 17000,
    crowdDemandMult: 0.92,
    payrollMult: 1.14,
    lossBleedMult: 1.15,
    xpMultiplier: 1.35,
    summaryPoints: [
      '$82K lean treasury and 14% heavier staff payroll',
      'Strict price sensitivity punishes overpricing seats quickly',
      'Rapid 17s concourse rushes and road challenges (+35% XP)',
    ],
  },
};

export interface ExecSkillSpec {
  id: ExecSkillId;
  label: string;
  maxLevel: number;
  desc: string;
}

export const EXEC_SKILLS: ExecSkillSpec[] = [
  {
    id: 'pricingSavvy',
    label: 'Pricing Savvy',
    maxLevel: 5,
    desc: '+$1.50 ticket price tolerance and softer sticker-shock penalty per rank',
  },
  {
    id: 'opsEfficiency',
    label: 'Ops Efficiency',
    maxLevel: 5,
    desc: '-4% payroll, +$0.70 spend/fan, and faster stand restock throughput per rank',
  },
  {
    id: 'crowdMagnetism',
    label: 'Crowd Magnetism',
    maxLevel: 5,
    desc: '+5% base ticket demand and higher buzz retention between homestands',
  },
  {
    id: 'dealMaker',
    label: 'Deal Maker',
    maxLevel: 5,
    desc: '+8% sponsor game-day payouts and stronger reputation momentum per rank',
  },
];

export interface ProgressionState {
  xp: number;
  level: number;
  skillPoints: number;
  gamesPlayed: number;
  homeRunsHit: number;
  targetsHit: number;
  clutchWins: number;
  daysSimulated: number;
  crisesResolved: number;
  selloutsEarned: number;
  guidesCompleted: string[];
  execSkills: Record<ExecSkillId, number>;
  unlockedIds: string[];
  coachTipsOn: boolean;
}

export interface UnlockDefinition {
  id: string;
  title: string;
  kind: 'mode' | 'tier' | 'difficulty' | 'camera' | 'visual' | 'deal';
  unlockDesc: string;
  check: (p: ProgressionState) => boolean;
}

export const UNLOCK_CATALOG: UnlockDefinition[] = [
  {
    id: 'mode_targets',
    title: 'Target Blitz Mode',
    kind: 'mode',
    unlockDesc: 'Play 1 on-field round or earn 100 XP',
    check: (p) => p.gamesPlayed >= 1 || p.xp >= 100,
  },
  {
    id: 'cam_helicopter',
    title: 'Helicopter Flyover Cam',
    kind: 'camera',
    unlockDesc: 'Play 1 on-field round or earn 140 XP',
    check: (p) => p.gamesPlayed >= 1 || p.xp >= 140,
  },
  {
    id: 'fx_fireworks',
    title: 'Skyline Fireworks Finale',
    kind: 'visual',
    unlockDesc: 'Simulate 2 game days or earn 180 XP',
    check: (p) => p.daysSimulated >= 2 || p.xp >= 180,
  },
  {
    id: 'mode_clutch',
    title: '9th-Inning Clutch Mode',
    kind: 'mode',
    unlockDesc: 'Play 2 rounds, hit 2 HRs, or earn 240 XP',
    check: (p) => p.gamesPlayed >= 2 || p.homeRunsHit >= 2 || p.xp >= 240,
  },
  {
    id: 'tier_pro',
    title: 'Pro Executive Company Tier',
    kind: 'tier',
    unlockDesc: 'Simulate 4 game days or earn 300 XP',
    check: (p) => p.daysSimulated >= 4 || p.xp >= 300,
  },
  {
    id: 'diff_pro',
    title: 'Pro On-Field Difficulty',
    kind: 'difficulty',
    unlockDesc: 'Play 3 rounds or earn 340 XP',
    check: (p) => p.gamesPlayed >= 3 || p.xp >= 340,
  },
  {
    id: 'deal_flagship',
    title: 'Flagship Naming Sponsorships',
    kind: 'deal',
    unlockDesc: 'Sell out 1 game or earn 420 XP',
    check: (p) => p.selloutsEarned >= 1 || p.xp >= 420,
  },
];

export interface RankTier {
  level: number;
  minXp: number;
  title: string;
}

export const RANKS: RankTier[] = [
  { level: 1, minXp: 0, title: 'Sandlot Prospect' },
  { level: 2, minXp: 100, title: 'Single-A Skipper' },
  { level: 3, minXp: 240, title: 'Double-A Tactician' },
  { level: 4, minXp: 420, title: 'Triple-A Captain' },
  { level: 5, minXp: 680, title: 'Victory Field Executive' },
  { level: 6, minXp: 1020, title: 'Circle City Legend' },
];

export function getRankForXp(xp: number): {
  level: number;
  title: string;
  currentMin: number;
  nextMin: number;
  pct: number;
} {
  let active = RANKS[0];
  let next: RankTier | null = RANKS[1];
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) {
      active = RANKS[i];
      next = RANKS[i + 1] ?? null;
    }
  }
  if (!next) {
    return {
      level: active.level,
      title: active.title,
      currentMin: active.minXp,
      nextMin: active.minXp,
      pct: 100,
    };
  }
  const span = Math.max(1, next.minXp - active.minXp);
  const pct = Math.max(0, Math.min(100, Math.round(((xp - active.minXp) / span) * 100)));
  return {
    level: active.level,
    title: active.title,
    currentMin: active.minXp,
    nextMin: next.minXp,
    pct,
  };
}

export function createInitialProgression(): ProgressionState {
  return {
    xp: 0,
    level: 1,
    skillPoints: 1,
    gamesPlayed: 0,
    homeRunsHit: 0,
    targetsHit: 0,
    clutchWins: 0,
    daysSimulated: 0,
    crisesResolved: 0,
    selloutsEarned: 0,
    guidesCompleted: [],
    execSkills: {
      pricingSavvy: 0,
      opsEfficiency: 0,
      crowdMagnetism: 0,
      dealMaker: 0,
    },
    unlockedIds: [],
    coachTipsOn: true,
  };
}

export function computeUnlockedIds(p: ProgressionState): string[] {
  const existing = new Set(p.unlockedIds);
  for (const item of UNLOCK_CATALOG) {
    if (item.check(p)) existing.add(item.id);
  }
  return Array.from(existing);
}

export function loadProgression(): ProgressionState {
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return createInitialProgression();
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    const base = createInitialProgression();
    const merged: ProgressionState = {
      ...base,
      ...parsed,
      guidesCompleted: Array.isArray(parsed.guidesCompleted) ? parsed.guidesCompleted : [],
      execSkills: {
        ...base.execSkills,
        ...(parsed.execSkills ?? {}),
      },
      unlockedIds: Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds : [],
      coachTipsOn: parsed.coachTipsOn ?? true,
    };
    merged.level = getRankForXp(merged.xp).level;
    merged.unlockedIds = computeUnlockedIds(merged);
    return merged;
  } catch {
    return createInitialProgression();
  }
}

export function saveProgression(state: ProgressionState) {
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function awardProgressionXp(
  prev: ProgressionState,
  xpDelta: number,
  statPatch?: Partial<
    Pick<
      ProgressionState,
      'gamesPlayed' | 'homeRunsHit' | 'targetsHit' | 'clutchWins' | 'daysSimulated' | 'crisesResolved' | 'selloutsEarned'
    >
  > & { completedGuideId?: string },
): {
  next: ProgressionState;
  newlyUnlocked: UnlockDefinition[];
  rankedUp: boolean;
  newRankTitle: string;
} {
  const prevRank = getRankForXp(prev.xp);
  const guides = statPatch?.completedGuideId
    ? Array.from(new Set([...prev.guidesCompleted, statPatch.completedGuideId]))
    : prev.guidesCompleted;

  const updated: ProgressionState = {
    ...prev,
    xp: Math.max(0, prev.xp + Math.round(xpDelta)),
    gamesPlayed: prev.gamesPlayed + (statPatch?.gamesPlayed ?? 0),
    homeRunsHit: prev.homeRunsHit + (statPatch?.homeRunsHit ?? 0),
    targetsHit: prev.targetsHit + (statPatch?.targetsHit ?? 0),
    clutchWins: prev.clutchWins + (statPatch?.clutchWins ?? 0),
    daysSimulated: prev.daysSimulated + (statPatch?.daysSimulated ?? 0),
    crisesResolved: prev.crisesResolved + (statPatch?.crisesResolved ?? 0),
    selloutsEarned: prev.selloutsEarned + (statPatch?.selloutsEarned ?? 0),
    guidesCompleted: guides,
  };

  const nextRank = getRankForXp(updated.xp);
  updated.level = nextRank.level;
  const rankedUp = nextRank.level > prevRank.level;
  if (rankedUp) {
    updated.skillPoints += nextRank.level - prevRank.level;
  }

  const beforeSet = new Set(prev.unlockedIds);
  updated.unlockedIds = computeUnlockedIds(updated);
  const newlyUnlocked = UNLOCK_CATALOG.filter((item) => !beforeSet.has(item.id) && updated.unlockedIds.includes(item.id));

  return {
    next: updated,
    newlyUnlocked,
    rankedUp,
    newRankTitle: nextRank.title,
  };
}

export function upgradeExecSkill(prev: ProgressionState, skillId: ExecSkillId): ProgressionState | null {
  const spec = EXEC_SKILLS.find((s) => s.id === skillId);
  if (!spec) return null;
  const currentLvl = prev.execSkills[skillId] ?? 0;
  if (prev.skillPoints <= 0 || currentLvl >= spec.maxLevel) return null;
  return {
    ...prev,
    skillPoints: prev.skillPoints - 1,
    execSkills: {
      ...prev.execSkills,
      [skillId]: currentLvl + 1,
    },
  };
}
