import type { PlayableGameMode } from './stadium';

export type OwnerTab = 'overview' | 'ops' | 'staff' | 'marketing' | 'deals' | 'finance';
export type CompanyDifficulty = 'rookie' | 'minor_league' | 'pro';
export type ExecSkillId = 'pricingSavvy' | 'opsEfficiency' | 'crowdMagnetism' | 'dealMaker';

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  dept: 'marketing' | 'sales' | 'operations' | 'baseball' | 'events';
  level: number;
  maxLevel: number;
  hireCost: number;
  upgradeCost: number;
  salaryPerGame: number;
  perkLabel: string;
  hired: boolean;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  channel: string;
  cost: number;
  durationDays: number;
  remainingDays: number;
  buzzBoost: number;
  demandMult: number; // additive % boost e.g. 0.12 = +12%
  desc: string;
}

export interface BallparkEvent {
  id: string;
  name: string;
  cost: number;
  buzzBoost: number;
  attendanceBoost: number; // flat extra seats potential
  concessionMult: number; // additive e.g. 0.25 = +25%
  repBoost: number;
  desc: string;
  effect: 'fireworks' | 'wave' | 'rowdie' | 'concert' | 'night';
}

export interface SponsorDeal {
  id: string;
  name: string;
  tier: 'Local' | 'Regional' | 'Flagship';
  signingBonus: number;
  payoutPerGame: number;
  minFillPct: number;
  minRep: number;
  active: boolean;
  perk: string;
}

export interface InvestorOffer {
  id: string;
  name: string;
  firm: string;
  investment: number;
  equityPct: number;
  minRep: number;
  minFillPct: number;
  accepted: boolean;
  perk: string;
}

export interface StadiumUpgrade {
  id: string;
  name: string;
  cost: number;
  purchased: boolean;
  perk: string;
  repBoost: number;
  concessionBoost: number; // additive $/fan
  priceTolerance: number; // adds to ideal ticket price
  buzzBaseBoost: number;
}

export interface StoryModifier {
  id: string;
  label: string;
  remainingDays: number;
  attendanceBonus: number;
  demandMultBonus: number;
  concessionBoost: number;
  winOddsBonus: number;
  priceToleranceBonus: number;
}

export interface StandStatus {
  id: string;
  name: string;
  kind: 'food' | 'merch';
  inventoryPct: number; // 0..100
  queueMin: number; // 1..15 minutes
  staffAssigned: number; // 0..4 shifts
  salesToday: number;
  preset: 'concessions' | 'teamstore' | 'lawn';
}

export type LiveOpsCrisisKind =
  | 'merch_low'
  | 'concession_rush'
  | 'sponsor_bid'
  | 'vip_suite'
  | 'entertainment'
  | 'facilities'
  | 'traffic'
  | 'construction'
  | 'no_show'
  | 'weather';

export interface LiveOpsCrisis {
  id: string;
  kind: LiveOpsCrisisKind;
  standId?: string;
  standName?: string;
  title: string;
  prompt: string;
  hint?: string;
  quickLabel: string;
  quickCost: number;
  fullLabel: string;
  fullCost: number;
  secondsLeft: number;
  trafficDelta?: number;
  shiftDelta?: number;
  cashRewardQuick?: number;
  cashRewardFull?: number;
  buzzDeltaQuick?: number;
  buzzDeltaFull?: number;
  weatherEffect?: 'clear' | 'partly' | 'overcast' | 'fog' | 'rain' | 'storm' | 'snow';
  roadFrictionLabel?: string;
}

export interface TrafficCondition {
  level: number; // 0.25 (clear) .. 1.0 (gridlock)
  label: string;
  corridor: string;
  delayMin: number;
  reason?: string;
}

export interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  completed: boolean;
  category: 'batting' | 'ops' | 'business' | 'weather';
}

export interface ScoreHistoryEntry {
  id: string;
  mode: PlayableGameMode;
  difficulty: 'easy' | 'allstar' | 'pro';
  score: number;
  homeRuns: number;
  hits: number;
  dateIso: string;
}

export interface ScenarioExportPayload {
  version: 1;
  exportedAt: string;
  gameClockHour: number;
  weather: string;
  traffic: TrafficCondition;
  activeCrisis: LiveOpsCrisis | null;
  franchise: FranchiseState;
  challenges: ChallengeItem[];
  scoreHistory: ScoreHistoryEntry[];
}

export interface SavedAnalyticsView {
  id: string;
  name: string;
  outcomeFilter: 'all' | 'wins' | 'sellouts';
  periodLimit: 5 | 10 | 40;
}

export interface ScenarioChoice {
  id: string;
  label: string;
  hint: string;
  minCash?: number;
  nextNodeId?: string;
  cashDelta?: number;
  buzzDelta?: number;
  repDelta?: number;
  ticketPriceOverride?: number;
  weatherOverride?: 'clear' | 'partly' | 'overcast' | 'rain';
  effect?: 'fireworks' | 'wave' | 'rowdie' | 'concert' | 'bat';
  modifier?: Omit<StoryModifier, 'id'> & { id?: string };
  outcomeLine: string;
}

export interface ScenarioNode {
  id: string;
  speaker: string;
  role: string;
  accentColor: string;
  text: string;
  choices: ScenarioChoice[];
}

export interface StoryScenario {
  id: string;
  title: string;
  chapterTag: string;
  minDay?: number;
  minRep?: number;
  minFillPct?: number;
  rootNodeId: string;
  nodes: Record<string, ScenarioNode>;
}

export interface GameDaySummary {
  day: number;
  ticketsSold: number;
  fillPct: number;
  ticketRev: number;
  concessionRev: number;
  sponsorRev: number;
  payroll: number;
  net: number;
  won: boolean;
  scoreLine: string;
  eventLabel?: string;
  source?: 'seed' | 'simulated';
}

export interface FranchiseState {
  day: number;
  season: number;
  cash: number;
  capacity: number;
  ticketsSold: number;
  fillPct: number; // 0..100
  ticketPrice: number; // $8..$55
  buzz: number; // 0..100 excitement
  reputation: number; // 0..100
  equitySoldPct: number;
  wins: number;
  losses: number;
  sellouts: number;
  totalRevenue: number;
  pendingEventId: string | null;
  history: GameDaySummary[];
  news: string[];
  staff: StaffMember[];
  campaigns: MarketingCampaign[];
  events: BallparkEvent[];
  sponsors: SponsorDeal[];
  investors: InvestorOffer[];
  upgrades: StadiumUpgrade[];
  unlockedMilestones: string[];
  introSeen: boolean;
  completedScenarioIds: string[];
  activeModifiers: StoryModifier[];
  storyDecisionsCount: number;
  // Live In-Game Concourse & Merch Operations
  liveStands: StandStatus[];
  spareShifts: number;
  mascotEnergy: number; // 0..100
  opsBudgetPerGame: number;
  savedViews: SavedAnalyticsView[];
  companyTier?: CompanyDifficulty;
  execSkills?: Record<ExecSkillId, number>;
}
