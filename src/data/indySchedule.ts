export interface DecisionTrailEntry {
  id: string;
  day: number;
  category: 'scenario' | 'crisis' | 'entertainer' | 'pricing' | 'sponsor' | 'investor' | 'schedule' | 'academy';
  title: string;
  chosenLabel: string;
  happened: string;
  alternativeLabel: string;
  wouldHaveHappened: string;
  businessLesson: string;
  cashDelta: number;
  buzzDelta: number;
  boardDelta: number;
  ts: string;
}

export interface SeasonScheduleItem {
  day: number;
  dateLabel: string;
  weekday: string;
  opponent: string;
  homeTheme: string;
  schoolDay: boolean;
  competingEvent?: {
    name: string;
    venue: string;
    severity: 'low' | 'medium' | 'high';
    attendanceImpactPct: number;
    trafficSpike: boolean;
    dateRef: string;
    suggestion: string;
  };
  needsEntertainer: boolean;
  source: '2026 Indy Reference Calendar';
}

export interface EntertainerAct {
  id: string;
  name: string;
  genre: string;
  popularity: number; // 1..100
  askingFee: number;
  floorFee: number;
  seatsPull: number;
  buzzBoost: number;
  concessionLiftPct: number;
  schoolNightFriendly: boolean;
  pitch: string;
  hiredForDay?: number;
  agreedFee?: number;
}

export interface AcademyLesson {
  id: string;
  order: number;
  title: string;
  topic: string;
  minutes: number;
  objective: string;
  conceptSummary: string;
  victoryFieldExample: string;
  quizQuestion: string;
  options: { id: string; label: string; correct: boolean; explanation: string }[];
  sourceNote: string;
}

export const INITIAL_ENTERTAINERS: EntertainerAct[] = [
  {
    id: 'ent-brass',
    name: 'Indy Brass Collective',
    genre: 'Local Street Brass',
    popularity: 56,
    askingFee: 7500,
    floorFee: 5600,
    seatsPull: 900,
    buzzBoost: 7,
    concessionLiftPct: 8,
    schoolNightFriendly: true,
    pitch: 'High-energy horn parade through the concourse that keeps waiting lines happy.',
  },
  {
    id: 'ent-country',
    name: 'Hoosier Heartland Trio',
    genre: 'Modern Country',
    popularity: 72,
    askingFee: 16500,
    floorFee: 12800,
    seatsPull: 2150,
    buzzBoost: 12,
    concessionLiftPct: 14,
    schoolNightFriendly: true,
    pitch: 'Strong weekend pull across central Indiana with high beverage & merch lift.',
  },
  {
    id: 'ent-drone',
    name: 'Circle City Drone Show',
    genre: 'Aerial Night Spectacle',
    popularity: 88,
    askingFee: 29000,
    floorFee: 23500,
    seatsPull: 3400,
    buzzBoost: 19,
    concessionLiftPct: 16,
    schoolNightFriendly: false,
    pitch: '300 synchronized drones above downtown skyline â€" viral press coverage guaranteed.',
  },
  {
    id: 'ent-youth',
    name: 'Rowdie & Indy Youth Dance',
    genre: 'Family Halftime Crew',
    popularity: 64,
    askingFee: 5200,
    floorFee: 3900,
    seatsPull: 1250,
    buzzBoost: 9,
    concessionLiftPct: 11,
    schoolNightFriendly: true,
    pitch: 'Best counter-programming for school nights when families bring grandparents.',
  },
  {
    id: 'ent-rock',
    name: 'Naptown Throwback Band',
    genre: 'Classic Rock Tribute',
    popularity: 81,
    askingFee: 22000,
    floorFee: 17500,
    seatsPull: 2700,
    buzzBoost: 15,
    concessionLiftPct: 18,
    schoolNightFriendly: false,
    pitch: 'Packs the outfield berm and lifts draft & burger sales post-game.',
  },
];

export const SEASON_SCHEDULE_2026: SeasonScheduleItem[] = [
  {
    day: 1,
    dateLabel: 'Apr 10',
    weekday: 'Fri',
    opponent: 'Toledo Mud Hens',
    homeTheme: 'Opening Weekend',
    schoolDay: false,
    competingEvent: {
      name: 'Pacers Late-Season Push',
      venue: 'Gainbridge Fieldhouse',
      severity: 'medium',
      attendanceImpactPct: -8,
      trafficSpike: true,
      dateRef: 'Apr regular season / playoff window',
      suggestion: 'Bundle post-game fireworks or run $14 lower-bowl rush deals.',
    },
    needsEntertainer: true,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 3,
    dateLabel: 'Apr 14',
    weekday: 'Tue',
    opponent: 'Louisville Bats',
    homeTheme: 'Bark in the Park',
    schoolDay: true,
    needsEntertainer: false,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 5,
    dateLabel: 'Apr 18',
    weekday: 'Sat',
    opponent: 'Columbus Clippers',
    homeTheme: 'Spring Family Day',
    schoolDay: false,
    competingEvent: {
      name: 'Pacers Playoff Game (Projected)',
      venue: 'Gainbridge Fieldhouse',
      severity: 'medium',
      attendanceImpactPct: -11,
      trafficSpike: true,
      dateRef: 'Aprâ€"Jun NBA Postseason window',
      suggestion: 'Shift first pitch focus to daytime kids run-the-bases promotions.',
    },
    needsEntertainer: true,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 8,
    dateLabel: 'May 12',
    weekday: 'Tue',
    opponent: 'Iowa Cubs',
    homeTheme: 'STEM Education Day',
    schoolDay: true,
    competingEvent: {
      name: 'Indiana Fever Home Opener Window',
      venue: 'Gainbridge Fieldhouse',
      severity: 'medium',
      attendanceImpactPct: -9,
      trafficSpike: true,
      dateRef: 'Mayâ€"Sep WNBA Season',
      suggestion: 'Target IPS school field-trip vouchers to offset evening competition.',
    },
    needsEntertainer: false,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 11,
    dateLabel: 'May 23',
    weekday: 'Sat',
    opponent: 'St. Paul Saints',
    homeTheme: 'Race Weekend Classic',
    schoolDay: false,
    competingEvent: {
      name: 'AES 500 Festival Parade & Indy 500',
      venue: 'Downtown Indy & IMS',
      severity: 'high',
      attendanceImpactPct: -18,
      trafficSpike: true,
      dateRef: 'Memorial Day Weekend (May)',
      suggestion: 'Heavy downtown road closures! Book express shuttles & race-fan evening concert.',
    },
    needsEntertainer: true,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 14,
    dateLabel: 'Jun 11',
    weekday: 'Thu',
    opponent: 'Omaha Storm Chasers',
    homeTheme: 'Thirsty Thursday',
    schoolDay: false,
    needsEntertainer: false,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 18,
    dateLabel: 'Jul 31',
    weekday: 'Fri',
    opponent: 'Nashville Sounds',
    homeTheme: 'Summer Lights Night',
    schoolDay: false,
    competingEvent: {
      name: 'Gen Con 2026',
      venue: 'Indiana Convention Center & Lucas Oil',
      severity: 'high',
      attendanceImpactPct: -16,
      trafficSpike: true,
      dateRef: 'Jul 30 â€" Aug 2, 2026',
      suggestion: '70k+ gamers are right across West St! Host a tabletop/cosplay night or move main concert to Aug 4.',
    },
    needsEntertainer: true,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 21,
    dateLabel: 'Aug 8',
    weekday: 'Sat',
    opponent: 'Memphis Redbirds',
    homeTheme: 'Midwest Heritage Night',
    schoolDay: true,
    competingEvent: {
      name: 'Indiana State Fair (Baseball Theme)',
      venue: 'Indiana State Fairgrounds',
      severity: 'high',
      attendanceImpactPct: -19,
      trafficSpike: true,
      dateRef: 'Aug 7 â€" Aug 23, 2026 (closed Mondays)',
      suggestion: 'IPS classes are back in session + State Fair pulls families. Best move: Monday doubleheader or discounted family 4-pack!',
    },
    needsEntertainer: true,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 25,
    dateLabel: 'Aug 20',
    weekday: 'Thu',
    opponent: 'Rochester Red Wings',
    homeTheme: 'Back-to-School Bash',
    schoolDay: true,
    competingEvent: {
      name: 'Capitol Ave Utility Detours + Fair Week',
      venue: 'Downtown Corridor',
      severity: 'medium',
      attendanceImpactPct: -10,
      trafficSpike: true,
      dateRef: 'Late Aug 2026 corridor work',
      suggestion: 'Give early-gate voucher perks so fans arrive ahead of 5:30 PM backups.',
    },
    needsEntertainer: false,
    source: '2026 Indy Reference Calendar',
  },
  {
    day: 29,
    dateLabel: 'Sep 13',
    weekday: 'Sun',
    opponent: 'Syracuse Mets',
    homeTheme: 'Fan Appreciation Finale',
    schoolDay: true,
    competingEvent: {
      name: 'Indianapolis Colts Regular Season',
      venue: 'Lucas Oil Stadium',
      severity: 'high',
      attendanceImpactPct: -22,
      trafficSpike: true,
      dateRef: 'Sepâ€"Jan NFL Sunday Window',
      suggestion: 'Avoid direct kickoff overlapâ€"move promo to twilight drone show or Saturday evening.',
    },
    needsEntertainer: true,
    source: '2026 Indy Reference Calendar',
  },
];

export const INITIAL_ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: 'les-pricing',
    order: 1,
    title: 'Ticket Pricing & Demand Elasticity',
    topic: 'Revenue Strategy',
    minutes: 4,
    objective: 'Balance per-ticket price against seat fill and per-fan concession spending.',
    conceptSummary:
      'In live venues, an empty seat earns $0 in tickets, parking, and hot dogs. Lowering price slightly often grows total profit when extra fans buy food, merch, and parking.',
    victoryFieldExample:
      'Dropping price from $26 to $18 on a Tuesday school night can add 2,200 fans who each spend $14 on concessions and parking.',
    quizQuestion: 'When should you discount ticket prices instead of holding firm?',
    options: [
      {
        id: 'a',
        label: 'When demand is weak (school night / rain) and stands have spare capacity',
        correct: true,
        explanation:
          'Exactly right! Empty seats generate zero ancillary spend, so filling them grows concession, merch, and sponsor impressions.',
      },
      {
        id: 'b',
        label: 'Only after a sellout is already guaranteed',
        correct: false,
        explanation:
          'If a game is already selling out, discounting leaves revenue on the table without bringing new fans.',
      },
      {
        id: 'c',
        label: 'Neverâ€"higher prices always produce higher total profit',
        correct: false,
        explanation:
          'Higher prices hurt attendance past fansâ€™ willingness to pay, which cuts food, parking, and buzz.',
      },
    ],
    sourceNote: 'Local sandbox lesson Â| Sports venue economics basics',
  },
  {
    id: 'les-bottlenecks',
    order: 2,
    title: 'Concourse Throughput & Bottlenecks',
    topic: 'Operations',
    minutes: 5,
    objective: 'Spot where lines stall sales and assign reserve shifts where marginal loss is highest.',
    conceptSummary:
      'Every minute a fan spends stuck in traffic or a 10-minute hot dog line is money lost. Fixing your biggest constraint first raises revenue immediately.',
    victoryFieldExample:
      'Reallocating 1 reserve shift to Hot Corner Dogs during a 9-minute queue recovers more cash than upgrading an already-smooth stand.',
    quizQuestion: 'You have 1 free shift worker and two issues: Stand A (2 min wait, 80% stock) vs Stand B (10 min wait, 22% stock). What comes first?',
    options: [
      {
        id: 'a',
        label: 'Split shift time evenly to keep things fair',
        correct: false,
        explanation:
          'Splitting effort slows recovery on the stand actively losing walk-away customers.',
      },
      {
        id: 'b',
        label: 'Deploy to Stand B and restock immediately',
        correct: true,
        explanation:
          'Spot on! Theory of Constraints: relieve the tightest bottleneck first to stop active revenue bleed.',
      },
      {
        id: 'c',
        label: 'Raise hot dog prices at Stand B right now',
        correct: false,
        explanation:
          'Raising prices during a long shortage frustrates fans and damages long-term reputation.',
      },
    ],
    sourceNote: 'Local sandbox lesson Â| Theory of Constraints',
  },
  {
    id: 'les-events',
    order: 3,
    title: 'Competing Local Events & Counter-Programming',
    topic: 'Market Awareness',
    minutes: 5,
    objective: 'Use real city calendars (Gen Con, State Fair, Colts, school days) to turn conflicts into wins.',
    conceptSummary:
      'Fans choose how to spend their limited time and money against every other event downtown. Great operators either partner with massive crowds or shift dates/themes.',
    victoryFieldExample:
      'During Gen Con (Jul 30 â€" Aug 2, 2026) across West St, 70,000+ visitors walk past Victory Fieldâ€"a themed night captures bonus traffic instead of losing it.',
    quizQuestion: 'Gen Con brings 70,000+ visitors next door to Victory Field on your homestand weekend. What is the smartest business move?',
    options: [
      {
        id: 'a',
        label: 'Ignore it and run a normal generic Friday game',
        correct: false,
        explanation:
          'Generic messaging gets drowned out and you still suffer West St traffic delays.',
      },
      {
        id: 'b',
        label: 'Launch themed counter-programming + rideshare guidance or shift big concert date',
        correct: true,
        explanation:
          'Smart! Turning nearby foot traffic into your audienceâ€"and easing gate bottlenecksâ€"protects both attendance and satisfaction.',
      },
      {
        id: 'c',
        label: 'Triple parking fees with no warning',
        correct: false,
        explanation:
          'Surprise price spikes create backlash, negative reviews, and upset board stakeholders.',
      },
    ],
    sourceNote: 'Grounded in real 2026 Indy anchors (Gen Con, State Fair, Indy 500)',
  },
  {
    id: 'les-negotiation',
    order: 4,
    title: 'Talent Negotiation & Total ROI',
    topic: 'Deals & Booking',
    minutes: 4,
    objective: 'Lower cash guarantees using non-cash perks (suites, radio promos, rev share) while protecting ROI.',
    conceptSummary:
      'Never evaluate an entertainer on fee alone. Compare expected extra ticket + concession revenue minus feeâ€"and trade low-cost perks to win better terms.',
    victoryFieldExample:
      'Offering a VIP hospitality suite + local radio cross-promo often shaves 15â€"20% off a bandâ€™s upfront fee while keeping cash free for emergencies.',
    quizQuestion: 'An act asks $20k cash. Offering radio cross-promo + a suite lowers cash fee to $16.5k and pulls $32k in extra sales. Why is this strong?',
    options: [
      {
        id: 'a',
        label: 'It protects liquidity and nearly doubles ROI on cash spent',
        correct: true,
        explanation:
          'Yes! Trading unused inventory (suite/promo slots) preserves cash buffer and increases net return.',
      },
      {
        id: 'b',
        label: 'It guarantees zero chance of rain or traffic',
        correct: false,
        explanation:
          'Weather and traffic risks still exist, which is why keeping extra cash buffer matters.',
      },
    ],
    sourceNote: 'Local sandbox lesson Â| Negotiation fundamentals',
  },
  {
    id: 'les-board',
    order: 5,
    title: 'Investor Board Governance & Reporting',
    topic: 'Executive Finance',
    minutes: 4,
    objective: 'Balance growth (attendance/buzz), profitability (margin), and equity dilution for long-term trust.',
    conceptSummary:
      'Investors track repeatable unit economicsâ€"not one lucky sellout. Communicate clear goals, explain variance honestly, and preserve cash reserves.',
    victoryFieldExample:
      'Accepting too much dilutive capital early weakens owner upside, while steady 60%+ seat fill and sponsor payouts win enthusiastic board backing.',
    quizQuestion: 'Which KPI combination builds the highest investor board confidence?',
    options: [
      {
        id: 'a',
        label: 'High buzz alone even if every game loses cash',
        correct: false,
        explanation:
          'Unsustainable burn eventually forces emergency cuts or dilutive bailouts.',
      },
      {
        id: 'b',
        label: 'Rising seat fill, positive net margin, active sponsors, and fast crisis saves',
        correct: true,
        explanation:
          'Exactly! Balanced growth, profitability, and operational discipline keep investors smiling.',
      },
    ],
    sourceNote: 'Local sandbox lesson Â| Board KPI frameworks',
  },
];

export interface BoardMember {
  id: string;
  name: string;
  title: string;
  focus: string;
}

export const BOARD_MEMBERS: BoardMember[] = [
  {
    id: 'bm-chair',
    name: 'Eleanor Vance',
    title: 'Board Chair',
    focus: 'Attendance growth & sustainable profit margin',
  },
  {
    id: 'bm-fin',
    name: 'Derrick Cole',
    title: 'Finance Director',
    focus: 'Cash reserve discipline & sponsor stability',
  },
  {
    id: 'bm-brand',
    name: 'Sofia Ramirez',
    title: 'Community & Brand Lead',
    focus: 'Fan buzz, reputation & handling city bottlenecks',
  },
];

export function computeBoardConfidence(
  fillPct: number,
  buzz: number,
  reputation: number,
  cash: number,
  activeSponsors: number,
  equitySoldPct: number,
  avgLossPerMin: number,
): {
  score: number;
  label: string;
  memberMoods: { id: string; score: number; note: string }[];
} {
  const attendancePts = Math.min(100, fillPct * 1.25);
  const cashPts = Math.min(100, (cash / 140000) * 85);
  const sponsorPts = Math.min(100, 35 + activeSponsors * 22);
  const brandPts = Math.round(buzz * 0.55 + reputation * 0.45);
  const dilutionPenalty = Math.max(0, (equitySoldPct - 15) * 0.45);
  const lossPenalty = Math.min(18, avgLossPerMin / 180);

  const chairScore = Math.max(15, Math.min(100, Math.round(attendancePts * 0.65 + brandPts * 0.35 - lossPenalty)));
  const finScore = Math.max(15, Math.min(100, Math.round(cashPts * 0.5 + sponsorPts * 0.5 - dilutionPenalty)));
  const brandScore = Math.max(15, Math.min(100, Math.round(brandPts - lossPenalty * 0.8)));
  const score = Math.round((chairScore + finScore + brandScore) / 3);

  const label =
    score >= 82
      ? 'Thrilled â€" Ready to Expand'
      : score >= 65
        ? 'Supportive â€" Stay on Pace'
        : score >= 48
          ? 'Cautious â€" Show Margin Gains'
          : 'Pressuring â€" Fix Bottlenecks Now';

  return {
    score,
    label,
    memberMoods: [
      {
        id: 'bm-chair',
        score: chairScore,
        note: fillPct >= 65 ? 'Crowd momentum looks strong.' : 'Wants higher seat fill past 65%.',
      },
      {
        id: 'bm-fin',
        score: finScore,
        note:
          activeSponsors >= 2 && cash >= 80000
            ? 'Balance sheet feels healthy.'
            : 'Wants more sponsor income & tighter cash reserve.',
      },
      {
        id: 'bm-brand',
        score: brandScore,
        note: avgLossPerMin >= 1200 ? 'Unhappy with active stand/traffic delays.' : 'Loves the ballpark energy & fan goodwill.',
      },
    ],
  };
}

