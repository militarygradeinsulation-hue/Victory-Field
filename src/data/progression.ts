import type { CompanyDifficulty, ExecSkillId, OwnerTab } from '../types/franchise';

/**
 * One progression system for every way to play, saved per local player (profileStore keeps each
 * player's vf-* keys apart). It holds:
 *  - account XP and ranks (front-office career, skill points for Exec skills)
 *  - six skill tracks (batting, pitching, fielding, operations, finance, marketing)
 *  - one unlock catalog (modes, mini-games, tiers, cameras, environment, music, cosmetics, upgrades)
 *  - mini-game records, coach progress and game settings
 */
export const PROGRESSION_STORAGE_KEY = 'vf-progression-v1';

export type SkillId = 'batting' | 'pitching' | 'fielding' | 'operations' | 'finance' | 'marketing';
export type GraphicsLevel = 'auto' | 'low' | 'high' | 'ultra';
export type MiniGameId = 'derby' | 'practice' | 'fielding' | 'pitchtarget' | 'baserun';
export type RecordId = MiniGameId | 'match' | 'duel' | 'targets' | 'clutch';
/** Club tiers are the company tiers: one tier system. */
export type ClubTier = CompanyDifficulty;

export const SKILLS: { id: SkillId; label: string; desc: string; color: string }[] = [
  { id: 'batting', label: 'Batting', desc: 'Timing, aim and reading pitches', color: '#ef4444' },
  { id: 'pitching', label: 'Pitching', desc: 'Command, sequencing and changing speeds', color: '#3b82f6' },
  { id: 'fielding', label: 'Fielding', desc: 'Reads, routes and catches', color: '#22c55e' },
  { id: 'operations', label: 'Operations', desc: 'Queues, staffing and stands', color: '#f59e0b' },
  { id: 'finance', label: 'Finance', desc: 'Margins, cash flow and budgets', color: '#a855f7' },
  { id: 'marketing', label: 'Marketing', desc: 'Promotions, buzz and pricing', color: '#ec4899' },
];

/** XP needed to reach the next skill level grows slowly: 100, 150, 200 ... */
export function xpForLevel(level: number) {
  return 100 + (level - 1) * 50;
}

export function skillLevel(xp: number) {
  let lvl = 1;
  let left = Math.max(0, xp || 0);
  while (left >= xpForLevel(lvl) && lvl < 50) {
    left -= xpForLevel(lvl);
    lvl += 1;
  }
  return { level: lvl, into: left, need: xpForLevel(lvl) };
}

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
  /** Owner's Office tabs this tier shows; Rookie hides most levers. */
  ownerTabs: OwnerTab[];
  /** A bottleneck fixes itself after this many seconds (0 = never; you must answer it). */
  autoResolveSec: number;
  /** Multiplies the seconds you get to answer a bottleneck. */
  crisisWindowMult: number;
  weatherEvents: boolean;
  trafficEvents: boolean;
  /** Loans, capacity projects, season budget and the game-day P&L. */
  proFinance: boolean;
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
      'Stand problems fix themselves if you miss them',
    ],
    ownerTabs: ['overview', 'ops', 'marketing'],
    autoResolveSec: 14,
    crisisWindowMult: 1.6,
    weatherEvents: false,
    trafficEvents: false,
    proFinance: false,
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
      'Weather and rush-hour traffic events fight back',
    ],
    ownerTabs: ['overview', 'ops', 'staff', 'marketing', 'deals'],
    autoResolveSec: 0,
    crisisWindowMult: 1,
    weatherEvents: true,
    trafficEvents: true,
    proFinance: false,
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
      'Loans, capacity projects, a season budget and a game-day P&L',
    ],
    ownerTabs: ['overview', 'ops', 'staff', 'marketing', 'deals', 'finance'],
    autoResolveSec: 0,
    crisisWindowMult: 0.8,
    weatherEvents: true,
    trafficEvents: true,
    proFinance: true,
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

/** Same table, by the name the club screens use. */
export const CLUB_TIERS = COMPANY_TIER_CONFIG;

export interface MiniGameRecord {
  best: number;
  plays: number;
  last: number;
}

export interface GameSettings {
  cutscenes: boolean;
  graphics: GraphicsLevel;
  musicVolume: number; // 0..1
  musicTrack: string; // 'auto' or a track id
  camera: string; // broadcast camera id
  cosmetic: string; // uniform set id
}

export interface ProgressionState {
  version: 2;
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
  /** The one coach switch: tutorials, lessons and in-game tips. */
  coachTipsOn: boolean;
  skillXp: Record<SkillId, number>;
  records: Record<RecordId, MiniGameRecord>;
  lessonsSeen: string[];
  tutorialsDone: string[];
  settings: GameSettings;
}

/** What the menus show: the progression state plus the player's name and current club tier. */
export interface PlayerProfile extends Omit<ProgressionState, 'settings'> {
  name: string;
  clubTier: ClubTier;
  clubDays: number;
  settings: GameSettings & { coach: boolean };
}

export type UnlockKind = 'mode' | 'minigame' | 'tier' | 'difficulty' | 'camera' | 'visual' | 'environment' | 'music' | 'cosmetic' | 'upgrade' | 'deal';

export interface UnlockDefinition {
  id: string;
  kind: UnlockKind;
  title: string;
  /** what it gives you */
  desc: string;
  /** plain-English requirement shown while locked */
  unlockDesc: string;
  /** open from the first game: no toast */
  starter: boolean;
  check: (p: ProgressionState) => boolean;
  // aliases used by the menu and progress screens
  label: string;
  req: string;
  test: (p: ProgressionState) => boolean;
}

export const skillLv = (p: ProgressionState, s: SkillId) => skillLevel(p.skillXp?.[s] ?? 0).level;
export const totalSkillLevel = (p: ProgressionState) => SKILLS.reduce((a, s) => a + skillLv(p, s.id), 0);

function u(id: string, kind: UnlockKind, title: string, desc: string, unlockDesc: string, check: (p: ProgressionState) => boolean): UnlockDefinition {
  const starter = unlockDesc === 'Open from the start';
  return { id, kind, title, desc, unlockDesc, starter, check, label: title, req: unlockDesc, test: check };
}
const always = () => true;

export const UNLOCK_CATALOG: UnlockDefinition[] = [
  // Play Ball modes and skill games
  u('mg-practice', 'minigame', 'Batting Practice', 'Unscored swings with coaching on every pitch.', 'Open from the start', always),
  u('mg-derby', 'minigame', 'Home Run Derby', '2 minutes on the clock. Every homer scores its distance in feet.', 'Open from the start', always),
  u('mode_targets', 'mode', 'Target Blitz', 'Land hits inside the glowing outfield ring for multipliers.', 'Play 1 game or earn 100 XP', (p) => p.gamesPlayed >= 1 || p.xp >= 100),
  u('mg-fielding', 'minigame', 'Outfield Catch Challenge', 'Read fly balls off the bat and run them down.', 'Play 1 game of any kind', (p) => p.gamesPlayed >= 1),
  u('mg-pitchtarget', 'minigame', 'Pitching Targets', "Hit the catcher's target with every pitch in your arsenal.", 'Batting level 2 or play 2 games', (p) => skillLv(p, 'batting') >= 2 || p.gamesPlayed >= 2),
  u('mode_clutch', 'mode', '9th-Inning Clutch', 'Bottom of the 9th, down two, runners on. Walk it off.', 'Play 2 games, hit 2 HRs, or earn 240 XP', (p) => p.gamesPlayed >= 2 || p.homeRunsHit >= 2 || p.xp >= 240),
  u('mg-baserun', 'minigame', 'Base-Running Race', 'Sprint home to home. Cut each base clean.', 'Fielding level 2 or play 3 games', (p) => skillLv(p, 'fielding') >= 2 || p.gamesPlayed >= 3),
  u('diff_pro', 'difficulty', 'Pro on-field difficulty', 'Faster pitchers with full arsenals.', 'Play 3 games or earn 340 XP', (p) => p.gamesPlayed >= 3 || p.xp >= 340),
  // club tiers (Rookie and Minor League are open; Pro is earned)
  u('tier_pro', 'tier', 'Pro club', 'Full P&L, payroll, sponsors, capacity, loans and a season budget.', 'Simulate 4 game days, Finance level 3, or earn 300 XP', (p) => p.daysSimulated >= 4 || skillLv(p, 'finance') >= 3 || p.xp >= 300),
  u('deal_flagship', 'deal', 'Flagship naming sponsorships', 'The biggest sponsor deals open in the Deals tab.', 'Sell out 1 game or earn 420 XP', (p) => p.selloutsEarned >= 1 || p.xp >= 420),
  // cameras
  u('cam-centerfield', 'camera', 'Center field broadcast camera', "The classic TV view over the pitcher's shoulder.", 'Open from the start', always),
  u('cam_helicopter', 'camera', 'Blimp camera', 'A slow high orbit over downtown.', 'Play 1 game or earn 140 XP', (p) => p.gamesPlayed >= 1 || p.xp >= 140),
  u('cam-dugout', 'camera', 'Dugout rail camera', 'Low and close from the third base rail.', 'Fielding level 2', (p) => skillLv(p, 'fielding') >= 2),
  // environment and visuals
  u('env-night', 'environment', 'Night games', 'Lights on, sky dark, bloom up.', 'Play 2 games', (p) => p.gamesPlayed >= 2),
  u('fx_fireworks', 'visual', 'Skyline fireworks finale', 'A postgame fireworks show over the outfield.', 'Simulate 2 game days or earn 180 XP', (p) => p.daysSimulated >= 2 || p.xp >= 180),
  u('env-weather', 'environment', 'Weather control', 'Pick rain, fog, storms or snow for any game.', 'Total skill level 10', (p) => totalSkillLevel(p) >= 10),
  // music
  u('music-organ', 'music', 'Ballpark organ set', 'Original organ walk-ups and charge stingers.', 'Open from the start', always),
  u('music-night', 'music', 'Night Lights theme', 'An original slow synth theme for night games.', 'Play 2 games', (p) => p.gamesPlayed >= 2),
  u('music-office', 'music', 'Front Office groove', 'Calm original music for running the club.', 'Simulate 3 game days', (p) => p.daysSimulated >= 3),
  // cosmetics
  u('cos-throwback', 'cosmetic', 'Throwback uniforms', 'Cream wool-look uniforms with navy trim.', 'Batting level 3', (p) => skillLv(p, 'batting') >= 3),
  u('cos-alt', 'cosmetic', 'Navy alternate uniforms', 'Navy jerseys with red piping.', 'Pitching level 3', (p) => skillLv(p, 'pitching') >= 3),
  // stadium upgrades (unlock the option to buy them in the club)
  u('up-ribbon', 'upgrade', 'Ribbon boards (buyable)', 'Adds LED ribbon boards to the club shop.', 'Marketing level 2', (p) => skillLv(p, 'marketing') >= 2),
  u('up-suites', 'upgrade', 'Club suites (buyable)', 'Adds premium suites to the club shop.', 'Finance level 3', (p) => skillLv(p, 'finance') >= 3),
];
/** Same catalog, by the name the menu screens use. */
export const UNLOCKS = UNLOCK_CATALOG;

/** Old unlock ids from earlier builds point at their merged entry. */
const UNLOCK_ALIASES: Record<string, string> = { 'cam-blimp': 'cam_helicopter', 'tier-pro': 'tier_pro', 'tier-minor': '' };

export function isUnlockedId(p: Pick<ProgressionState, 'unlockedIds'> & Partial<ProgressionState>, rawId: string) {
  const id = UNLOCK_ALIASES[rawId] ?? rawId;
  if (!id) return true;
  const def = UNLOCK_CATALOG.find((x) => x.id === id);
  if (!def) return true;
  return p.unlockedIds.includes(id) || def.check(p as ProgressionState);
}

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

const emptyRecord = (): MiniGameRecord => ({ best: 0, plays: 0, last: 0 });

export function createInitialProgression(): ProgressionState {
  return {
    version: 2,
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
    skillXp: { batting: 0, pitching: 0, fielding: 0, operations: 0, finance: 0, marketing: 0 },
    records: {
      derby: emptyRecord(),
      practice: emptyRecord(),
      fielding: emptyRecord(),
      pitchtarget: emptyRecord(),
      baserun: emptyRecord(),
      match: emptyRecord(),
      duel: emptyRecord(),
      targets: emptyRecord(),
      clutch: emptyRecord(),
    },
    lessonsSeen: [],
    tutorialsDone: [],
    settings: {
      cutscenes: true,
      graphics: 'auto',
      musicVolume: 0.55,
      musicTrack: 'auto',
      camera: 'broadcast',
      cosmetic: 'home',
    },
  };
}

export function computeUnlockedIds(p: ProgressionState): string[] {
  const existing = new Set(p.unlockedIds.map((id) => UNLOCK_ALIASES[id] ?? id).filter(Boolean));
  for (const item of UNLOCK_CATALOG) {
    if (item.check(p)) existing.add(item.id);
  }
  return Array.from(existing);
}

/** Walkthrough guides from older builds count as the matching tutorials. */
const GUIDE_TO_TUTORIAL: Record<string, string> = { baseball: 'tut-guide-baseball', company: 'tut-guide-business' };

/** Bring any older save up to the current shape, and seed skills from saves that already exist. */
export function migrateProgression(raw: unknown): ProgressionState {
  const base = createInitialProgression();
  const parsed = (raw && typeof raw === 'object' ? raw : {}) as Partial<ProgressionState> & { version?: number };
  const merged: ProgressionState = {
    ...base,
    ...parsed,
    version: 2,
    guidesCompleted: Array.isArray(parsed.guidesCompleted) ? parsed.guidesCompleted : [],
    execSkills: { ...base.execSkills, ...(parsed.execSkills ?? {}) },
    unlockedIds: Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds : [],
    coachTipsOn: parsed.coachTipsOn ?? true,
    skillXp: { ...base.skillXp, ...(parsed.skillXp ?? {}) },
    records: { ...base.records, ...(parsed.records ?? {}) } as ProgressionState['records'],
    lessonsSeen: Array.isArray(parsed.lessonsSeen) ? parsed.lessonsSeen : [],
    tutorialsDone: Array.isArray(parsed.tutorialsDone) ? parsed.tutorialsDone : [],
    settings: { ...base.settings, ...(parsed.settings ?? {}) },
  };
  for (const k of Object.keys(merged.records) as RecordId[]) merged.records[k] = { ...emptyRecord(), ...merged.records[k] };
  for (const g of merged.guidesCompleted) {
    const t = GUIDE_TO_TUTORIAL[g];
    if (t && !merged.tutorialsDone.includes(t)) merged.tutorialsDone.push(t);
  }
  if ((parsed.version ?? 1) < 2) seedSkillsFromLegacy(merged);
  merged.level = getRankForXp(merged.xp).level;
  merged.unlockedIds = computeUnlockedIds(merged);
  return merged;
}

/** First load of this version: turn existing career and club progress into skill XP. */
function seedSkillsFromLegacy(p: ProgressionState) {
  try {
    const career = localStorage.getItem('vf-career-v1');
    if (career) {
      const c = JSON.parse(career) as { xp?: number };
      const xp = Math.max(0, c.xp ?? 0);
      p.skillXp.batting += Math.round(xp * 0.7);
      p.skillXp.pitching += Math.round(xp * 0.3);
    }
    const best = Number(localStorage.getItem('vf-kids-best-score') || 0);
    if (best > p.records.match.best) p.records.match = { best, plays: Math.max(1, p.records.match.plays), last: best };
    p.skillXp.batting += p.homeRunsHit * 15 + p.gamesPlayed * 20;
    p.skillXp.operations += p.daysSimulated * 20 + p.crisesResolved * 10;
    p.skillXp.finance += p.daysSimulated * 15;
    p.skillXp.marketing += p.daysSimulated * 10 + p.selloutsEarned * 25;
  } catch {
    // storage blocked
  }
}

export function loadProgression(): ProgressionState {
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    return migrateProgression(raw ? JSON.parse(raw) : null);
  } catch {
    return migrateProgression(null);
  }
}

export function saveProgression(state: ProgressionState) {
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors (the storage notice tells the player)
  }
}

type StatPatch = Partial<
  Pick<
    ProgressionState,
    'gamesPlayed' | 'homeRunsHit' | 'targetsHit' | 'clutchWins' | 'daysSimulated' | 'crisesResolved' | 'selloutsEarned'
  >
> & { completedGuideId?: string };

function applyStats(prev: ProgressionState, statPatch?: StatPatch): ProgressionState {
  const guides = statPatch?.completedGuideId
    ? Array.from(new Set([...prev.guidesCompleted, statPatch.completedGuideId]))
    : prev.guidesCompleted;
  return {
    ...prev,
    gamesPlayed: prev.gamesPlayed + (statPatch?.gamesPlayed ?? 0),
    homeRunsHit: prev.homeRunsHit + (statPatch?.homeRunsHit ?? 0),
    targetsHit: prev.targetsHit + (statPatch?.targetsHit ?? 0),
    clutchWins: prev.clutchWins + (statPatch?.clutchWins ?? 0),
    daysSimulated: prev.daysSimulated + (statPatch?.daysSimulated ?? 0),
    crisesResolved: prev.crisesResolved + (statPatch?.crisesResolved ?? 0),
    selloutsEarned: prev.selloutsEarned + (statPatch?.selloutsEarned ?? 0),
    guidesCompleted: guides,
  };
}

function finishAward(prev: ProgressionState, updated: ProgressionState) {
  const prevRank = getRankForXp(prev.xp);
  const nextRank = getRankForXp(updated.xp);
  updated.level = nextRank.level;
  const rankedUp = nextRank.level > prevRank.level;
  if (rankedUp) updated.skillPoints += nextRank.level - prevRank.level;
  const beforeSet = new Set(computeUnlockedIds(prev));
  updated.unlockedIds = computeUnlockedIds(updated);
  const newlyUnlocked = UNLOCK_CATALOG.filter((item) => !beforeSet.has(item.id) && updated.unlockedIds.includes(item.id) && !item.starter);
  return { next: updated, newlyUnlocked, rankedUp, newRankTitle: nextRank.title };
}

/** Account XP (ranks and Exec skill points) plus game stats. */
export function awardProgressionXp(prev: ProgressionState, xpDelta: number, statPatch?: StatPatch) {
  const updated = applyStats(prev, statPatch);
  updated.xp = Math.max(0, prev.xp + Math.round(xpDelta));
  return finishAward(prev, updated);
}

export interface XpAward {
  skill: SkillId;
  amount: number;
}

/** Skill-track XP, optionally with account XP and game stats. Returns level-ups and new unlocks. */
export function awardSkillXp(prev: ProgressionState, awards: XpAward[], opts: { accountXp?: number; stats?: StatPatch } = {}) {
  const updated = applyStats(prev, opts.stats);
  updated.xp = Math.max(0, prev.xp + Math.round(opts.accountXp ?? 0));
  const skillXp = { ...prev.skillXp };
  const levelUps: { skill: SkillId; level: number }[] = [];
  for (const a of awards) {
    const before = skillLevel(skillXp[a.skill]).level;
    skillXp[a.skill] = Math.max(0, skillXp[a.skill] + Math.round(a.amount));
    const after = skillLevel(skillXp[a.skill]).level;
    if (after > before) levelUps.push({ skill: a.skill, level: after });
  }
  updated.skillXp = skillXp;
  return { ...finishAward(prev, updated), levelUps };
}

export function recordScore(p: ProgressionState, id: RecordId, score: number, lowerIsBetter = false) {
  const r = p.records[id] ?? emptyRecord();
  const better = r.plays === 0 || (lowerIsBetter ? score < r.best : score > r.best);
  return {
    next: { ...p, records: { ...p.records, [id]: { best: better ? score : r.best, plays: r.plays + 1, last: score } } },
    newBest: better && r.plays > 0,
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
