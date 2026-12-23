import type {
  ChallengeItem,
  FranchiseState,
  LiveOpsCrisis,
  LiveOpsCrisisKind,
  ScoreHistoryEntry,
  TrafficCondition,
} from '../types/franchise';
import type { WeatherMode } from '../types/stadium';

export const WEATHER_META: Record<
  WeatherMode,
  {
    label: string;
    visibility: string;
    roadFriction: number; // 0.35 (icy) .. 1.0 (dry)
    frictionLabel: string;
    attendanceMod: number;
    beverageMod: string;
  }
> = {
  clear: {
    label: 'Clear Skies',
    visibility: '10 mi',
    roadFriction: 1.0,
    frictionLabel: 'Dry asphalt (100%)',
    attendanceMod: 1.0,
    beverageMod: 'Steady',
  },
  partly: {
    label: 'Breezy',
    visibility: '9 mi',
    roadFriction: 0.96,
    frictionLabel: 'Dry w/ gusts (96%)',
    attendanceMod: 0.98,
    beverageMod: 'Steady',
  },
  overcast: {
    label: 'Overcast',
    visibility: '7 mi',
    roadFriction: 0.9,
    frictionLabel: 'Cool pavement (90%)',
    attendanceMod: 0.94,
    beverageMod: 'Warm snacks up',
  },
  fog: {
    label: 'Dense Fog',
    visibility: '0.8 mi',
    roadFriction: 0.72,
    frictionLabel: 'Damp / low vis (72%)',
    attendanceMod: 0.86,
    beverageMod: 'Coffee & hot food up',
  },
  rain: {
    label: 'Light Rain',
    visibility: '3 mi',
    roadFriction: 0.58,
    frictionLabel: 'Wet / slick (58%)',
    attendanceMod: 0.8,
    beverageMod: 'Ponchos & cocoa up',
  },
  storm: {
    label: 'Thunderstorm',
    visibility: '1.2 mi',
    roadFriction: 0.42,
    frictionLabel: 'Standing water (42%)',
    attendanceMod: 0.68,
    beverageMod: 'Under-roof rush',
  },
  snow: {
    label: 'Snow Squall',
    visibility: '1.5 mi',
    roadFriction: 0.36,
    frictionLabel: 'Icy / slushy (36%)',
    attendanceMod: 0.74,
    beverageMod: 'Hot chocolate surge',
  },
};

export type GameSeason = 'Spring' | 'Summer' | 'Fall' | 'Winter';

export function getSeasonForDay(day: number): GameSeason {
  const cycle = ((Math.max(1, day) - 1) % 40) + 1;
  if (cycle <= 10) return 'Spring';
  if (cycle <= 24) return 'Summer';
  if (cycle <= 34) return 'Fall';
  return 'Winter';
}

export function getMonthLabelForDay(day: number): string {
  const season = getSeasonForDay(day);
  if (season === 'Spring') return 'April Â| Spring';
  if (season === 'Summer') return 'July Â| Summer';
  if (season === 'Fall') return 'Sept Â| Fall';
  return 'Nov Â| Late Season';
}

/**
 * Picks a realistic, gradual seasonal weather shift so conditions never jump
 * erratically (e.g., no random snow during mid-July summer).
 */
export function pickSeasonalWeather(season: GameSeason, current: WeatherMode): WeatherMode {
  const weights: Record<GameSeason, [WeatherMode, number][]> = {
    Spring: [
      ['clear', 32],
      ['partly', 28],
      ['overcast', 22],
      ['rain', 14],
      ['fog', 4],
    ],
    Summer: [
      ['clear', 44],
      ['partly', 32],
      ['overcast', 12],
      ['rain', 7],
      ['storm', 5],
    ],
    Fall: [
      ['clear', 28],
      ['partly', 26],
      ['overcast', 24],
      ['fog', 14],
      ['rain', 8],
    ],
    Winter: [
      ['overcast', 30],
      ['fog', 20],
      ['snow', 28],
      ['partly', 14],
      ['clear', 8],
    ],
  };

  // Natural gradual stepping: avoid jumping straight from clear -> storm/snow
  let pool = weights[season].filter(([w]) => w !== current);
  if (current === 'clear' || current === 'partly') {
    pool = pool.filter(([w]) => w !== 'storm' && w !== 'snow');
  } else if (current === 'storm') {
    return Math.random() < 0.7 ? 'rain' : 'overcast';
  } else if (current === 'snow') {
    return Math.random() < 0.65 ? 'overcast' : 'fog';
  }

  const total = pool.reduce((s, [, wt]) => s + wt, 0);
  let r = Math.random() * total;
  for (const [mode, wt] of pool) {
    r -= wt;
    if (r <= 0) return mode;
  }
  return pool[0]?.[0] ?? 'partly';
}

export interface LossIssueItem {
  id: string;
  label: string;
  category: 'Concessions' | 'Parking' | 'Traffic' | 'Entertainment' | 'Merch' | 'Weather';
  lossPerMin: number;
  detail: string;
  severity: 'warn' | 'crit';
}

export interface DailyBusinessPulse {
  goalRevenue: number;
  currentRevenue: number;
  gapToGoal: number;
  goalPct: number;
  ticketsRev: number;
  concessionsRev: number;
  parkingRev: number;
  entertainmentRev: number;
  parkingFillPct: number;
  activeLossPerMin: number;
  issues: LossIssueItem[];
  statusLabel: string;
}

export function computeDailyBusinessPulse(
  franchise: FranchiseState,
  traffic: TrafficCondition,
  weather: WeatherMode,
  activeCrisis: LiveOpsCrisis | null,
  sessionConcessionEarned: number,
  sessionLostCash: number,
): DailyBusinessPulse {
  const goalRevenue = Math.round(
    115000 + Math.min(franchise.day - 1, 25) * 4800 + (franchise.reputation - 45) * 900,
  );
  const wMeta = WEATHER_META[weather];
  const parkingFillPct = Math.min(100, Math.round(franchise.fillPct * 0.92 + traffic.level * 22));

  const ticketsRev = Math.round(franchise.ticketsSold * franchise.ticketPrice * wMeta.attendanceMod);
  const standsSales = (franchise.liveStands ?? []).reduce((s, st) => s + st.salesToday, 0);
  const concessionsRev = Math.round(standsSales + sessionConcessionEarned + franchise.ticketsSold * 4.1);
  const parkingRev = Math.round((franchise.ticketsSold / 2.9) * 14 * (traffic.level >= 0.8 ? 0.78 : 1));
  const entertainmentRev = Math.round(
    (franchise.buzz / 100) * 18500 + (franchise.pendingEventId ? 14000 : 0),
  );
  const currentRevenue = Math.max(
    0,
    ticketsRev + concessionsRev + parkingRev + entertainmentRev - Math.round(sessionLostCash),
  );
  const gapToGoal = Math.max(0, goalRevenue - currentRevenue);
  const goalPct = Math.min(100, Math.round((currentRevenue / Math.max(1, goalRevenue)) * 100));

  const issues: LossIssueItem[] = [];

  // Traffic & arrival losses
  if (traffic.level >= 0.56) {
    const loss = Math.round((traffic.level - 0.45) * 2100);
    issues.push({
      id: 'issue-traffic',
      label: traffic.label,
      category: 'Traffic',
      lossPerMin: loss,
      detail: `+${traffic.delayMin}m delay on ${traffic.corridor}`,
      severity: traffic.level >= 0.78 ? 'crit' : 'warn',
    });
  }

  // Parking congestion loss
  if (parkingFillPct >= 78) {
    const loss = Math.round((parkingFillPct - 70) * 58);
    issues.push({
      id: 'issue-parking',
      label: parkingFillPct >= 94 ? 'Parking Lot Full' : 'Parking Bottleneck',
      category: 'Parking',
      lossPerMin: loss,
      detail: `${parkingFillPct}% full  -  cars circling West St`,
      severity: parkingFillPct >= 92 ? 'crit' : 'warn',
    });
  }

  // Concession & Merch stand queues / shortages
  (franchise.liveStands ?? []).forEach((st) => {
    if (st.inventoryPct <= 35 || st.queueMin >= 7.0) {
      const loss = Math.round(
        (st.inventoryPct <= 35 ? (40 - st.inventoryPct) * 24 : 0) +
          (st.queueMin >= 7.0 ? (st.queueMin - 5.5) * 145 : 0),
      );
      if (loss > 0) {
        issues.push({
          id: `issue-${st.id}`,
          label: st.name,
          category: st.kind === 'merch' ? 'Merch' : 'Concessions',
          lossPerMin: loss,
          detail:
            st.inventoryPct <= 35
              ? `Low stock (${Math.round(st.inventoryPct)}%) Â| ${st.queueMin.toFixed(1)}m line`
              : `${st.queueMin.toFixed(1)}m queue  -  fans walking away`,
          severity: st.inventoryPct <= 20 || st.queueMin >= 9.0 ? 'crit' : 'warn',
        });
      }
    }
  });

  // Weather drag loss
  if (wMeta.attendanceMod < 0.9) {
    const loss = Math.round((1 - wMeta.attendanceMod) * 3200);
    issues.push({
      id: 'issue-weather',
      label: wMeta.label,
      category: 'Weather',
      lossPerMin: loss,
      detail: `Vis ${wMeta.visibility} Â| grip ${Math.round(wMeta.roadFriction * 100)}%`,
      severity: wMeta.attendanceMod <= 0.74 ? 'crit' : 'warn',
    });
  }

  // Entertainment / Mascot dip
  if ((franchise.mascotEnergy ?? 70) < 42 || franchise.buzz < 40) {
    issues.push({
      id: 'issue-ent',
      label: 'Flat Crowd Energy',
      category: 'Entertainment',
      lossPerMin: 380,
      detail: `Rowdie energy ${Math.round(franchise.mascotEnergy ?? 70)}% Â| Buzz ${franchise.buzz}%`,
      severity: 'warn',
    });
  }

  // Active crisis extra bleed
  if (activeCrisis) {
    const extra =
      activeCrisis.kind === 'construction'
        ? 950
        : activeCrisis.kind === 'traffic'
          ? 850
          : activeCrisis.kind === 'no_show'
            ? 740
            : 520;
    issues.push({
      id: `issue-crisis-${activeCrisis.id}`,
      label: activeCrisis.title,
      category:
        activeCrisis.kind === 'construction' || activeCrisis.kind === 'traffic'
          ? 'Traffic'
          : activeCrisis.kind === 'weather'
            ? 'Weather'
            : activeCrisis.kind === 'merch_low'
              ? 'Merch'
              : 'Concessions',
      lossPerMin: extra,
      detail: `Urgent Â| ${activeCrisis.secondsLeft}s remaining`,
      severity: 'crit',
    });
  }

  issues.sort((a, b) => b.lossPerMin - a.lossPerMin);
  const activeLossPerMin = issues.reduce((s, x) => s + x.lossPerMin, 0);
  const statusLabel =
    goalPct >= 100
      ? 'Daily goal crushed'
      : activeLossPerMin >= 1500
        ? 'Urgent bottlenecks'
        : goalPct >= 75
          ? 'On pace for goal'
          : 'Needs action to hit goal';

  return {
    goalRevenue,
    currentRevenue,
    gapToGoal,
    goalPct,
    ticketsRev,
    concessionsRev,
    parkingRev,
    entertainmentRev,
    parkingFillPct,
    activeLossPerMin,
    issues: issues.slice(0, 6),
    statusLabel,
  };
}

export function formatGameClock(hour: number): string {
  const norm = ((hour % 24) + 24) % 24;
  const h24 = Math.floor(norm);
  const mins = Math.floor((norm - h24) * 60);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${ampm}`;
}

export function getDayPeriodLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 6 && h < 10) return 'Morning Prep';
  if (h >= 10 && h < 13) return 'Gates Opening';
  if (h >= 13 && h < 15.5) return 'Afternoon Matinee';
  if (h >= 15.5 && h < 18.5) return 'Rush Hour Traffic';
  if (h >= 18.5 && h < 20.5) return 'First Pitch & Sunset';
  if (h >= 20.5 && h < 22.5) return 'Late Innings Â| Lights On';
  return 'Post-Game Cleanup';
}

export function computeBaseTraffic(hour: number, weather: WeatherMode): TrafficCondition {
  const h = ((hour % 24) + 24) % 24;
  const isAmRush = h >= 7.2 && h <= 9.2;
  const isPmRush = h >= 15.8 && h <= 18.6;
  const isFirstPitch = h >= 18.6 && h <= 19.6;

  let level = 0.25;
  let corridor = 'W. Maryland St & West St';
  let reason = 'Smooth downtown flow';

  if (isPmRush) {
    level = 0.68;
    corridor = 'I-70 / West St Ramp';
    reason = 'Evening commuter rush';
  } else if (isAmRush) {
    level = 0.56;
    corridor = 'Washington St Corridor';
    reason = 'Morning commuter wave';
  } else if (isFirstPitch) {
    level = 0.62;
    corridor = 'Victory Field Garage Gate';
    reason = 'Fan arrival surge';
  }

  const friction = WEATHER_META[weather].roadFriction;
  if (friction < 0.75) {
    level = Math.min(0.95, level + (1 - friction) * 0.42);
    reason = `${WEATHER_META[weather].label} slowing traffic`;
  }

  const delayMin = Math.round(level * 22);
  const label =
    level >= 0.82 ? 'Severe Gridlock' : level >= 0.6 ? 'Heavy Backup' : level >= 0.42 ? 'Moderate Slowdown' : 'Clear Roads';

  return { level, label, corridor, delayMin, reason };
}

export function generateRandomBottleneck(
  franchise: FranchiseState,
  hour: number,
  weather: WeatherMode,
  recentKinds: LiveOpsCrisisKind[] = [],
): LiveOpsCrisis {
  const id = `crisis-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const rushBias = (hour >= 15.5 && hour <= 19.5) || (hour >= 7 && hour <= 9.5);
  const stands = franchise.liveStands ?? [];
  const lowStand = [...stands].sort((a, b) => a.inventoryPct - b.inventoryPct)[0];
  const busyStand = [...stands].sort((a, b) => b.queueMin - a.queueMin)[0];
  const merchStand = stands.find((s) => s.kind === 'merch') ?? lowStand;
  const foodStand = stands.find((s) => s.kind === 'food') ?? busyStand ?? lowStand;

  const recentSet = new Set(recentKinds.slice(-3));
  const roadCooldownActive = recentKinds
    .slice(-5)
    .some((k) => k === 'traffic' || k === 'construction');

  interface Candidate {
    kind: LiveOpsCrisisKind;
    weight: number;
    build: () => LiveOpsCrisis;
  }

  const candidates: Candidate[] = [
    {
      kind: 'sponsor_bid',
      weight: 20,
      build: () => ({
        id,
        kind: 'sponsor_bid',
        title: 'Live Outfield Ribbon Ad Bid',
        prompt: 'A downtown Indy restaurant group wants tonight’s outfield LED slot & 7th-inning promo spot.',
        hint: 'Take the quick digital spot for instant cash, or bundle suite sampling for higher Buzz too.',
        quickLabel: 'LED Spot (+$6.5k)',
        quickCost: 0,
        cashRewardQuick: 6500,
        buzzDeltaQuick: 2,
        fullLabel: 'Bundle Promo (-$2k / +$11k)',
        fullCost: 2000,
        cashRewardFull: 11000,
        buzzDeltaFull: 5,
        secondsLeft: 28,
      }),
    },
    {
      kind: 'vip_suite',
      weight: 18,
      build: () => ({
        id,
        kind: 'vip_suite',
        title: 'Luxury Suite Last-Minute Inquiry',
        prompt: 'A visiting executive team asked to book an open Victory Field hospitality deck tonight.',
        hint: 'Clear a standard suite package now or splurge on catering for big profit and reputation.',
        quickLabel: 'Standard Suite (+$5.2k)',
        quickCost: 0,
        cashRewardQuick: 5200,
        buzzDeltaQuick: 2,
        fullLabel: 'Catered VIP (-$2.5k / +$9.8k)',
        fullCost: 2500,
        cashRewardFull: 9800,
        buzzDeltaFull: 5,
        secondsLeft: 28,
      }),
    },
    {
      kind: 'entertainment',
      weight: 18,
      build: () => ({
        id,
        kind: 'entertainment',
        title: '7th-Inning Fan Energy Cue',
        prompt: 'The lower bowl is ready for a spark—Rowdie wants to launch the T-shirt cannon & organ rally!',
        hint: 'Run the live fan cam + organ riff free for +3 Buzz, or fire the full T-shirt blitz for +6 Buzz.',
        quickLabel: 'Organ + Cam ($0)',
        quickCost: 0,
        buzzDeltaQuick: 3,
        fullLabel: 'T-Shirt Blitz ($2.6k)',
        fullCost: 2600,
        buzzDeltaFull: 6,
        secondsLeft: 26,
      }),
    },
    {
      kind: 'concession_rush',
      weight: 18,
      build: () => {
        const target = foodStand ?? { id: 'food-burger', name: 'Indy Burger Kitchen', kind: 'food' as const };
        return {
          id,
          kind: 'concession_rush',
          standId: target.id,
          standName: target.name,
          title: `Grill & Beverage Rush: ${target.name}`,
          prompt: `Between-innings surge pushed lines at ${target.name} past 8 minutes. Fans want fresh burgers & cold drinks!`,
          hint: 'Pre-batch baskets & tap lines now or bring in an express runner crew to cash in on peak demand.',
          quickLabel: 'Batch Prep ($1.8k)',
          quickCost: 1800,
          fullLabel: 'Runner Crew ($4.2k)',
          fullCost: 4200,
          secondsLeft: 26,
        };
      },
    },
    {
      kind: 'merch_low',
      weight: 16,
      build: () => {
        const target = merchStand ?? { id: 'merch-hotcorner', name: 'Hot Corner Gift Shop', kind: 'merch' as const };
        return {
          id,
          kind: 'merch_low',
          standId: target.id,
          standName: target.name,
          title: `Hot Item Running Low: ${target.name}`,
          prompt: 'Home caps, City Connect jerseys, and Rowdie plushies are flying off the outdoor racks.',
          hint: 'Pull reserve stock from storage before peak 6th-inning shopping hits.',
          quickLabel: 'Cart Restock ($2.1k)',
          quickCost: 2100,
          fullLabel: 'Full Merch Drop ($4.8k)',
          fullCost: 4800,
          secondsLeft: 26,
        };
      },
    },
    {
      kind: 'facilities',
      weight: 14,
      build: () => ({
        id,
        kind: 'facilities',
        title: 'Right-Field Gate Scanner Lag',
        prompt: 'Two ticket scanners at the Sun King gate slowed down right as walk-up fans arrived.',
        hint: 'Swap handheld tablets or open an express QR lane so gate lines stay crisp.',
        quickLabel: 'Reset Scanners ($1.2k)',
        quickCost: 1200,
        buzzDeltaQuick: 2,
        fullLabel: 'Express Gate Lane ($3.2k)',
        fullCost: 3200,
        buzzDeltaFull: 4,
        secondsLeft: 27,
      }),
    },
    {
      kind: 'no_show',
      weight: 14,
      build: () => {
        const picked = busyStand ?? lowStand ?? stands[0];
        return {
          id,
          kind: 'no_show',
          standId: picked?.id,
          standName: picked?.name ?? 'Main Concourse',
          title: 'Concourse Shift Coverage',
          prompt: `2 shift workers called out at ${picked?.name ?? 'Main Concourse'}. Wait times are creeping up.`,
          hint: 'Assign a free reserve shift or bring in an on-call relief crew.',
          quickLabel: 'Overtime Shift ($1.6k)',
          quickCost: 1600,
          fullLabel: 'On-Call Crew ($4.0k)',
          fullCost: 4000,
          secondsLeft: 26,
          shiftDelta: 1,
        };
      },
    },
    {
      kind: 'weather',
      weight: 12,
      build: () => {
        const nextW = pickSeasonalWeather(getSeasonForDay(franchise.day), weather);
        const meta = WEATHER_META[nextW];
        return {
          id,
          kind: 'weather',
          title: `Incoming ${meta.label}!`,
          prompt: `Visibility shifting to ${meta.visibility}. Fans are moving toward covered concourse stands.`,
          hint: 'Prep gates and warm concession stations early to keep attendance steady.',
          quickLabel: 'Prep Gates ($2.0k)',
          quickCost: 2000,
          fullLabel: 'Weather Blitz ($4.8k)',
          fullCost: 4800,
          secondsLeft: 28,
          weatherEffect: nextW,
          roadFrictionLabel: meta.frictionLabel,
        };
      },
    },
    {
      kind: 'traffic',
      weight: roadCooldownActive ? 0 : rushBias ? 7 : 4,
      build: () => ({
        id,
        kind: 'traffic',
        title: 'West St Signal Timing Backup',
        prompt: 'Evening bridge flow tightened along West St near Victory Field’s main garage approach.',
        hint: 'Sync downtown green waves or add a traffic officer at the Maryland St turn.',
        quickLabel: 'Signal Sync ($1.5k)',
        quickCost: 1500,
        fullLabel: 'Intersection Crew ($3.8k)',
        fullCost: 3800,
        secondsLeft: 28,
        trafficDelta: -0.32,
      }),
    },
    {
      kind: 'construction',
      weight: roadCooldownActive ? 0 : 4,
      build: () => ({
        id,
        kind: 'construction',
        title: 'Curb Lane Utility Work — W. Maryland',
        prompt: 'A utility crew cones off one lane near the east corner, slowing rideshare drop-offs.',
        hint: 'Post clear rideshare pickup signage or station an usher to keep curbs moving.',
        quickLabel: 'Curb Signage ($1.8k)',
        quickCost: 1800,
        fullLabel: 'Drop-Off Marshal ($4.2k)',
        fullCost: 4200,
        secondsLeft: 28,
        trafficDelta: -0.28,
      }),
    },
  ];

  const pool = candidates.filter((c) => c.weight > 0 && !recentSet.has(c.kind));
  const activePool = pool.length > 0 ? pool : candidates.filter((c) => c.weight > 0);
  const totalWeight = activePool.reduce((sum, c) => sum + c.weight, 0);
  let pick = Math.random() * totalWeight;
  for (const c of activePool) {
    pick -= c.weight;
    if (pick <= 0) return c.build();
  }
  return activePool[0].build();
}

export const INITIAL_CHALLENGES: ChallengeItem[] = [
  {
    id: 'chal-first-hr',
    title: 'Launch a Victory Field HR',
    description: 'Crush a home run in batting mode (HR Derby or 3-Inning Game).',
    target: 1,
    progress: 0,
    completed: false,
    category: 'batting',
  },
  {
    id: 'chal-resolve-3',
    title: 'Crisis Commander',
    description: 'Resolve 3 live ballpark promos, weather shifts, or concourse rushes.',
    target: 3,
    progress: 0,
    completed: false,
    category: 'ops',
  },
  {
    id: 'chal-fill-65',
    title: 'Pack the Lower Bowl',
    description: 'Reach 65% seat capacity through promos, pricing, or gameplay buzz.',
    target: 65,
    progress: 29,
    completed: false,
    category: 'business',
  },
  {
    id: 'chal-replay',
    title: 'Broadcast Director',
    description: 'Trigger an Instant Replay and test a smooth camera follow view.',
    target: 1,
    progress: 0,
    completed: false,
    category: 'batting',
  },
  {
    id: 'chal-weather-ops',
    title: 'All-Weather Club',
    description: 'Handle an incoming fog, rain, storm, or snow event live.',
    target: 1,
    progress: 0,
    completed: false,
    category: 'weather',
  },
];

export function computeReviewSummary(
  franchise: FranchiseState,
  challenges: ChallengeItem[],
  scoreHistory: ScoreHistoryEntry[],
  replayUsed: boolean,
) {
  const completed: string[] = [];
  const missing: string[] = [];

  if (franchise.introSeen) completed.push('Completed opening storyline & Day-1 mandate');
  else missing.push('Watch opening storyline to unlock your Day-1 mandate');

  if ((franchise.history?.length ?? 0) >= 2) completed.push(`Simulated ${franchise.day - 1} game day(s)`);
  else missing.push('Simulate a game day to see ticket sales & profit history');

  const doneChal = challenges.filter((c) => c.completed).length;
  if (doneChal > 0) completed.push(`Finished ${doneChal}/${challenges.length} optional challenges`);
  if (doneChal < challenges.length) missing.push(`${challenges.length - doneChal} challenge(s) still open`);

  if (scoreHistory.length > 0) completed.push(`Logged ${scoreHistory.length} local batting score(s)`);
  else missing.push('Play an HR Derby or 3-Inning round to record a best score');

  if (replayUsed) completed.push('Used Instant Replay broadcast review');
  else missing.push('Try Instant Replay (R) after a hit or demo home run');

  if (franchise.sponsors.some((s) => s.active)) completed.push('Signed at least one ballpark sponsor');
  else missing.push("Sign a local sponsor in the Owner's Office Deals tab");

  let nextAction = 'Simulate Game Day from the bottom bar to earn revenue and draw bigger crowds.';
  if (franchise.fillPct < 45) {
    nextAction = 'Open Office > Marketing or lower ticket price to fill the lower bowl past 45%.';
  } else if (scoreHistory.length === 0) {
    nextAction = 'Tap Bat (B) to try Practice mode or launch a Home Run Derby for extra fan buzz.';
  } else if (!franchise.sponsors.some((s) => s.active)) {
    nextAction = 'Open Office > Deals to sign your first sponsor and lock in steady per-game income.';
  } else if (doneChal < challenges.length) {
    const next = challenges.find((c) => !c.completed);
    if (next) nextAction = `Next Challenge: ${next.title} - ${next.description}`;
  }

  return { completed, missing, nextAction };
}

