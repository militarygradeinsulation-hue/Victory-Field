import type {
  CompanyDifficulty,
  ExecSkillId,
  FranchiseState,
  GameDaySummary,
  LiveOpsCrisis,
  StandStatus,
} from '../types/franchise';
import { COMPANY_TIER_CONFIG } from './progression';

export const FRANCHISE_STORAGE_KEY = 'victory-field-franchise-v1';
export const STADIUM_CAPACITY = 14230;

export function createInitialFranchiseState(
  companyTier: CompanyDifficulty = 'minor_league',
  execSkills?: Record<ExecSkillId, number>,
): FranchiseState {
  const tierSpec = COMPANY_TIER_CONFIG[companyTier];
  return {
    day: 1,
    season: 1,
    cash: tierSpec.startingCash,
    capacity: STADIUM_CAPACITY,
    companyTier,
    execSkills: execSkills ?? { pricingSavvy: 0, opsEfficiency: 0, crowdMagnetism: 0, dealMaker: 0 },
    ticketsSold: 4120,
    fillPct: Math.round((4120 / STADIUM_CAPACITY) * 100),
    ticketPrice: 18,
    buzz: 38,
    reputation: 42,
    equitySoldPct: 0,
    wins: 0,
    losses: 0,
    sellouts: 0,
    totalRevenue: 0,
    pendingEventId: null,
    history: [
      {
        day: 0,
        ticketsSold: 4120,
        fillPct: 29,
        ticketRev: 74160,
        concessionRev: 26780,
        sponsorRev: 8000,
        payroll: 18500,
        net: 90440,
        won: true,
        scoreLine: 'IND 4–3 TOL',
        source: 'seed',
      },
    ],
    news: ['Opening Homestand — hire marketing staff and book events to pack Victory Field.'],
    staff: [
      {
        id: 'mkt-vp',
        name: 'Elena Brooks',
        role: 'VP of Marketing',
        dept: 'marketing',
        level: 1,
        maxLevel: 5,
        hireCost: 0,
        upgradeCost: 22000,
        salaryPerGame: 6500,
        perkLabel: '+12% ticket demand / lvl',
        hired: true,
      },
      {
        id: 'mkt-social',
        name: 'Marcus Reed',
        role: 'Social Media Lead',
        dept: 'marketing',
        level: 0,
        maxLevel: 5,
        hireCost: 18000,
        upgradeCost: 16000,
        salaryPerGame: 3800,
        perkLabel: '+6 Buzz & +7% demand / lvl',
        hired: false,
      },
      {
        id: 'mkt-street',
        name: 'Tessa Morales',
        role: 'Street Promo Team',
        dept: 'marketing',
        level: 0,
        maxLevel: 4,
        hireCost: 14000,
        upgradeCost: 14000,
        salaryPerGame: 3000,
        perkLabel: '+600 walk-up fans / lvl',
        hired: false,
      },
      {
        id: 'sales-group',
        name: 'Grant Keller',
        role: 'Group & Suite Sales',
        dept: 'sales',
        level: 0,
        maxLevel: 5,
        hireCost: 25000,
        upgradeCost: 24000,
        salaryPerGame: 5200,
        perkLabel: '+900 corporate seats / lvl',
        hired: false,
      },
      {
        id: 'ops-conc',
        name: 'Priya Patel',
        role: 'Concessions Director',
        dept: 'operations',
        level: 0,
        maxLevel: 5,
        hireCost: 20000,
        upgradeCost: 20000,
        salaryPerGame: 4200,
        perkLabel: '+$2.20 spend/fan / lvl',
        hired: false,
      },
      {
        id: 'evt-dj',
        name: 'Devon Hayes',
        role: 'In-Game DJ & Host',
        dept: 'events',
        level: 0,
        maxLevel: 4,
        hireCost: 16000,
        upgradeCost: 15000,
        salaryPerGame: 3200,
        perkLabel: '+8 Buzz retention / lvl',
        hired: false,
      },
      {
        id: 'bb-coach',
        name: 'Coach Hank Alvarez',
        role: 'Head Manager',
        dept: 'baseball',
        level: 1,
        maxLevel: 5,
        hireCost: 0,
        upgradeCost: 30000,
        salaryPerGame: 8200,
        perkLabel: '+8% win odds & +Rep / lvl',
        hired: true,
      },
    ],
    campaigns: [
      {
        id: 'camp-social',
        name: 'Circle City Reels Blitz',
        channel: 'Social',
        cost: 12000,
        durationDays: 3,
        remainingDays: 0,
        buzzBoost: 12,
        demandMult: 0.14,
        desc: 'Viral stadium views & Hoot clips targeting Indy families.',
      },
      {
        id: 'camp-billboard',
        name: 'I-65 & I-70 Billboards',
        channel: 'Outdoor',
        cost: 22000,
        durationDays: 4,
        remainingDays: 0,
        buzzBoost: 10,
        demandMult: 0.22,
        desc: 'High-visibility commuter boards downtown and near the airport.',
      },
      {
        id: 'camp-schools',
        name: 'Little League & School Pass',
        channel: 'Community',
        cost: 15000,
        durationDays: 3,
        remainingDays: 0,
        buzzBoost: 14,
        demandMult: 0.18,
        desc: 'Youth ticket vouchers that pack the outfield lawn and lower bowl.',
      },
      {
        id: 'camp-tv',
        name: 'Local TV & Radio Spot',
        channel: 'Broadcast',
        cost: 34000,
        durationDays: 5,
        remainingDays: 0,
        buzzBoost: 18,
        demandMult: 0.3,
        desc: 'Evening highlight ads across central Indiana.',
      },
    ],
    events: [
      {
        id: 'evt-fireworks',
        name: 'Friday Fireworks Night',
        cost: 18000,
        buzzBoost: 20,
        attendanceBoost: 2600,
        concessionMult: 0.25,
        repBoost: 4,
        desc: 'Postgame sky show above the Indy skyline.',
        effect: 'fireworks',
      },
      {
        id: 'evt-bobble',
        name: 'Hoot Bobblehead',
        cost: 15000,
        buzzBoost: 16,
        attendanceBoost: 2100,
        concessionMult: 0.15,
        repBoost: 3,
        desc: 'First 5,000 fans get a limited Hoot figurine.',
        effect: 'rowdie',
      },
      {
        id: 'evt-thirsty',
        name: 'Thirsty Thursday',
        cost: 9000,
        buzzBoost: 14,
        attendanceBoost: 1750,
        concessionMult: 0.42,
        repBoost: 1,
        desc: 'Drink specials pack The Landing Taproom & raise spend.',
        effect: 'wave',
      },
      {
        id: 'evt-1902',
        name: 'Throwback Night',
        cost: 12000,
        buzzBoost: 15,
        attendanceBoost: 1600,
        concessionMult: 0.18,
        repBoost: 5,
        desc: 'Blackletter uniforms honoring Indy’s home team.',
        effect: 'wave',
      },
      {
        id: 'evt-concert',
        name: 'Postgame Lawn Concert',
        cost: 28000,
        buzzBoost: 26,
        attendanceBoost: 3400,
        concessionMult: 0.35,
        repBoost: 6,
        desc: 'Live band stage in center field after the final out.',
        effect: 'concert',
      },
    ],
    sponsors: [
      {
        id: 'sp-coffee',
        name: 'Circle Roast Coffee',
        tier: 'Local',
        signingBonus: 12000,
        payoutPerGame: 6500,
        minFillPct: 0,
        minRep: 35,
        active: true,
        perk: 'Outfield kiosk partner',
      },
      {
        id: 'sp-sunking',
        name: 'Canal Street Brewing Co.',
        tier: 'Local',
        signingBonus: 25000,
        payoutPerGame: 11000,
        minFillPct: 38,
        minRep: 46,
        active: false,
        perk: 'Landing deck signage',
      },
      {
        id: 'sp-transit',
        name: 'Circle City Transit',
        tier: 'Regional',
        signingBonus: 40000,
        payoutPerGame: 16500,
        minFillPct: 55,
        minRep: 56,
        active: false,
        perk: 'Free game-day bus shuttles',
      },
      {
        id: 'sp-ifb',
        name: 'Heartland Growers Co-op',
        tier: 'Regional',
        signingBonus: 55000,
        payoutPerGame: 22000,
        minFillPct: 68,
        minRep: 64,
        active: false,
        perk: 'Scoreboard naming strip',
      },
      {
        id: 'sp-gainbridge',
        name: 'Midwest Financial Group',
        tier: 'Flagship',
        signingBonus: 95000,
        payoutPerGame: 34000,
        minFillPct: 82,
        minRep: 74,
        active: false,
        perk: 'Founding jersey patch deal',
      },
    ],
    investors: [
      {
        id: 'inv-angels',
        name: 'Hannah Cho',
        firm: 'Crossroads Angels',
        investment: 95000,
        equityPct: 10,
        minRep: 40,
        minFillPct: 30,
        accepted: false,
        perk: 'Fast seed capital for early hiring',
      },
      {
        id: 'inv-circle',
        name: 'David Mercer',
        firm: 'Circle City Capital',
        investment: 180000,
        equityPct: 12,
        minRep: 55,
        minFillPct: 52,
        accepted: false,
        perk: 'Funds major promos & park upgrades',
      },
      {
        id: 'inv-hoosier',
        name: 'Claire Bennett',
        firm: 'Hoosier Sports Ventures',
        investment: 320000,
        equityPct: 15,
        minRep: 70,
        minFillPct: 72,
        accepted: false,
        perk: 'Expansion backing for sellout era',
      },
    ],
    upgrades: [
      {
        id: 'up-led',
        name: 'LED Ribbon Boards',
        cost: 48000,
        purchased: false,
        perk: '+6 Rep, +8 base Buzz, +$2 price ceiling',
        repBoost: 6,
        concessionBoost: 0.4,
        priceTolerance: 2,
        buzzBaseBoost: 8,
      },
      {
        id: 'up-brew',
        name: 'Express Concession Kiosks',
        cost: 62000,
        purchased: false,
        perk: '+$3.10 spend/fan, +3 Rep',
        repBoost: 3,
        concessionBoost: 3.1,
        priceTolerance: 1,
        buzzBaseBoost: 4,
      },
      {
        id: 'up-kids',
        name: 'Hoot Kids Play Plaza',
        cost: 84000,
        purchased: false,
        perk: '+8 Rep, +10 base Buzz (family draw)',
        repBoost: 8,
        concessionBoost: 1.5,
        priceTolerance: 2,
        buzzBaseBoost: 10,
      },
      {
        id: 'up-suites',
        name: 'Skyline Club Suites',
        cost: 135000,
        purchased: false,
        perk: '+10 Rep, +$5 price ceiling, +$2.50/fan',
        repBoost: 10,
        concessionBoost: 2.5,
        priceTolerance: 5,
        buzzBaseBoost: 6,
      },
      {
        id: 'up-stage',
        name: 'Victory Lawn Amphitheater',
        cost: 165000,
        purchased: false,
        perk: '+12 Rep, +14 base Buzz, +$4/fan',
        repBoost: 12,
        concessionBoost: 4,
        priceTolerance: 4,
        buzzBaseBoost: 14,
      },
    ],
    unlockedMilestones: [],
    introSeen: false,
    completedScenarioIds: [],
    activeModifiers: [],
    storyDecisionsCount: 0,
    liveStands: [
      { id: 'stand-burger', name: 'Indy Burger Kitchen', kind: 'food', inventoryPct: 86, queueMin: 3.2, staffAssigned: 2, salesToday: 1240, preset: 'concessions' },
      { id: 'stand-dogs', name: 'Hot Corner Dogs', kind: 'food', inventoryPct: 91, queueMin: 2.5, staffAssigned: 2, salesToday: 980, preset: 'concessions' },
      { id: 'stand-sunking', name: 'The Landing Taproom', kind: 'food', inventoryPct: 78, queueMin: 4.1, staffAssigned: 1, salesToday: 1420, preset: 'concessions' },
      { id: 'stand-knothole', name: 'The Knot Hole', kind: 'food', inventoryPct: 88, queueMin: 2.2, staffAssigned: 1, salesToday: 720, preset: 'lawn' },
      { id: 'store-hotcorner', name: 'Hot Corner Gift Shop', kind: 'merch', inventoryPct: 82, queueMin: 3.4, staffAssigned: 1, salesToday: 1650, preset: 'teamstore' },
      { id: 'store-authentic', name: 'Authentic OT Team Store', kind: 'merch', inventoryPct: 79, queueMin: 2.9, staffAssigned: 1, salesToday: 1380, preset: 'teamstore' },
    ],
    spareShifts: 2,
    mascotEnergy: 78,
    opsBudgetPerGame: 6500,
    savedViews: [
      { id: 'view-all', name: 'All Games', outcomeFilter: 'all', periodLimit: 10 },
      { id: 'view-wins', name: 'Wins Only', outcomeFilter: 'wins', periodLimit: 10 },
      { id: 'view-sellouts', name: 'Sellouts', outcomeFilter: 'sellouts', periodLimit: 40 },
    ],
  };
}

export function loadFranchiseState(): FranchiseState {
  try {
    const raw = localStorage.getItem(FRANCHISE_STORAGE_KEY);
    if (!raw) return createInitialFranchiseState();
    const parsed = JSON.parse(raw) as Partial<FranchiseState>;
    if (!parsed || typeof parsed.cash !== 'number' || !Array.isArray(parsed.staff)) {
      return createInitialFranchiseState();
    }
    const base = createInitialFranchiseState();
    return {
      ...base,
      ...parsed,
      introSeen: parsed.introSeen ?? false,
      completedScenarioIds: Array.isArray(parsed.completedScenarioIds) ? parsed.completedScenarioIds : [],
      activeModifiers: Array.isArray(parsed.activeModifiers) ? parsed.activeModifiers : [],
      storyDecisionsCount: parsed.storyDecisionsCount ?? 0,
      spareShifts: parsed.spareShifts ?? base.spareShifts,
      mascotEnergy: parsed.mascotEnergy ?? base.mascotEnergy,
      opsBudgetPerGame: parsed.opsBudgetPerGame ?? base.opsBudgetPerGame,
      savedViews: Array.isArray(parsed.savedViews) && parsed.savedViews.length > 0 ? parsed.savedViews : base.savedViews,
      companyTier: parsed.companyTier ?? 'minor_league',
      execSkills: { ...base.execSkills!, ...(parsed.execSkills ?? {}) },
      // older saves carried real brand names; names always come from the current fictional set
      sponsors: Array.isArray(parsed.sponsors) ? parsed.sponsors.map((sp) => ({ ...sp, name: base.sponsors.find((b) => b.id === sp.id)?.name ?? sp.name })) : base.sponsors,
      liveStands: (Array.isArray(parsed.liveStands) && parsed.liveStands.length >= 6 ? parsed.liveStands : base.liveStands).map((st) => ({ ...st, name: base.liveStands.find((b) => b.id === st.id)?.name ?? st.name })),
      events: Array.isArray(parsed.events) ? parsed.events.map((ev) => ({ ...ev, name: base.events.find((b) => b.id === ev.id)?.name ?? ev.name, desc: base.events.find((b) => b.id === ev.id)?.desc ?? ev.desc })) : base.events,
    };
  } catch {
    return createInitialFranchiseState();
  }
}

export function saveFranchiseState(state: FranchiseState) {
  try {
    localStorage.setItem(FRANCHISE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function formatMoney(n: number): string {
  const abs = Math.abs(Math.round(n));
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}$${Math.round(abs / 1000)}K`;
  return `${sign}$${abs.toLocaleString()}`;
}

export function estimateProjectedDemand(state: FranchiseState, weather: string): {
  seats: number;
  fillPct: number;
  idealPrice: number;
  payroll: number;
  sponsorTotal: number;
  spendPerFan: number;
} {
  const mktVp = state.staff.find((s) => s.id === 'mkt-vp')?.level ?? 0;
  const mktSocial = state.staff.find((s) => s.id === 'mkt-social')?.level ?? 0;
  const mktStreet = state.staff.find((s) => s.id === 'mkt-street')?.level ?? 0;
  const salesGroup = state.staff.find((s) => s.id === 'sales-group')?.level ?? 0;
  const opsConc = state.staff.find((s) => s.id === 'ops-conc')?.level ?? 0;

  const upPriceTol = state.upgrades.filter((u) => u.purchased).reduce((s, u) => s + u.priceTolerance, 0);
  const upConc = state.upgrades.filter((u) => u.purchased).reduce((s, u) => s + u.concessionBoost, 0);
  const activeCampMult = state.campaigns
    .filter((c) => c.remainingDays > 0)
    .reduce((s, c) => s + c.demandMult, 0);
  const evt = state.events.find((e) => e.id === state.pendingEventId);

  const modAtt = (state.activeModifiers ?? []).reduce((s, m) => s + m.attendanceBonus, 0);
  const modMult = (state.activeModifiers ?? []).reduce((s, m) => s + m.demandMultBonus, 0);
  const modConc = (state.activeModifiers ?? []).reduce((s, m) => s + m.concessionBoost, 0);
  const modPriceTol = (state.activeModifiers ?? []).reduce((s, m) => s + m.priceToleranceBonus, 0);

  const tierSpec = COMPANY_TIER_CONFIG[state.companyTier ?? 'minor_league'];
  const skills = state.execSkills ?? { pricingSavvy: 0, opsEfficiency: 0, crowdMagnetism: 0, dealMaker: 0 };

  const idealPrice =
    18 + Math.round(state.reputation * 0.16) + upPriceTol + modPriceTol + Math.round(skills.pricingSavvy * 1.5);
  const priceDiff = state.ticketPrice - idealPrice;
  const effectiveSensitivity = Math.max(0.015, tierSpec.priceSensitivity - skills.pricingSavvy * 0.002);
  const priceFactor = Math.max(0.32, Math.min(1.36, 1 - priceDiff * effectiveSensitivity));

  const weatherFactor =
    weather === 'storm' ? 0.68 : weather === 'rain' ? 0.8 : weather === 'snow' ? 0.72 : weather === 'overcast' ? 0.94 : 1.03;

  const baseSeats = 2600 + state.reputation * 42 + state.buzz * 46;
  const staffFlat = mktStreet * 600 + salesGroup * 900 + modAtt;
  const mult = (1 + mktVp * 0.12 + mktSocial * 0.07 + activeCampMult + modMult + skills.crowdMagnetism * 0.05) * tierSpec.crowdDemandMult;
  const eventFlat = evt ? evt.attendanceBoost : 0;

  const rawSeats = (baseSeats * mult + staffFlat + eventFlat) * priceFactor * weatherFactor;
  const seats = Math.max(950, Math.min(state.capacity, Math.round(rawSeats)));
  const fillPct = Math.round((seats / state.capacity) * 100);

  const rawPayroll = state.staff
    .filter((s) => s.hired && s.level > 0)
    .reduce((sum, s) => sum + s.salaryPerGame * s.level, 0);
  const payroll = Math.round(rawPayroll * tierSpec.payrollMult * Math.max(0.75, 1 - skills.opsEfficiency * 0.04));

  const rawSponsorTotal = state.sponsors.filter((sp) => sp.active).reduce((sum, sp) => sum + sp.payoutPerGame, 0);
  const sponsorTotal = Math.round(rawSponsorTotal * (1 + skills.dealMaker * 0.08));

  const spendPerFan = Math.max(
    3,
    (6.4 + opsConc * 2.2 + upConc + modConc + skills.opsEfficiency * 0.7) * (1 + (evt ? evt.concessionMult : 0)),
  );

  return { seats, fillPct, idealPrice, payroll, sponsorTotal, spendPerFan };
}

export function simulateGameDay(prev: FranchiseState, weather: string): {
  next: FranchiseState;
  summary: GameDaySummary;
  triggeredEventEffect: string | null;
  isNewSellout: boolean;
} {
  const proj = estimateProjectedDemand(prev, weather);
  const jitter = 0.95 + Math.random() * 0.11;
  const ticketsSold = Math.max(950, Math.min(prev.capacity, Math.round(proj.seats * jitter)));
  const fillPct = Math.round((ticketsSold / prev.capacity) * 100);
  const isNewSellout = fillPct >= 98;

  const coachLvl = prev.staff.find((s) => s.id === 'bb-coach')?.level ?? 1;
  const socialLvl = prev.staff.find((s) => s.id === 'mkt-social')?.level ?? 0;
  const djLvl = prev.staff.find((s) => s.id === 'evt-dj')?.level ?? 0;
  const modWin = (prev.activeModifiers ?? []).reduce((s, m) => s + m.winOddsBonus, 0);
  const winOdds = Math.max(0.2, Math.min(0.88, 0.44 + coachLvl * 0.08 + fillPct * 0.0012 + modWin));
  const won = Math.random() < winOdds;

  const homeRuns = won ? 4 + Math.floor(Math.random() * 5) : 1 + Math.floor(Math.random() * 3);
  const awayRuns = won ? Math.max(0, homeRuns - 1 - Math.floor(Math.random() * 3)) : homeRuns + 1 + Math.floor(Math.random() * 3);
  const scoreLine = `IND ${homeRuns}–${awayRuns} TOL`;

  const evt = prev.events.find((e) => e.id === prev.pendingEventId);
  const ticketRev = Math.round(ticketsSold * prev.ticketPrice);
  const concessionRev = Math.round(ticketsSold * proj.spendPerFan);
  const sponsorRev = proj.sponsorTotal;
  const payroll = proj.payroll;
  const net = ticketRev + concessionRev + sponsorRev - payroll;

  const tierSpec = COMPANY_TIER_CONFIG[prev.companyTier ?? 'minor_league'];
  const skills = prev.execSkills ?? { pricingSavvy: 0, opsEfficiency: 0, crowdMagnetism: 0, dealMaker: 0 };

  // Owner keeps (100 - equitySoldPct)% of profit when investors hold equity (losses scaled by tier loss bleed)
  const netToCash = net > 0 ? Math.round(net * (1 - prev.equitySoldPct * 0.004)) : Math.round(net * tierSpec.lossBleedMult);

  const baseBuzzFloor = 22 + prev.upgrades.filter((u) => u.purchased).reduce((s, u) => s + u.buzzBaseBoost, 0);
  const buzzDecay = Math.max(2, 9 - djLvl * 1.6 - skills.crowdMagnetism * 0.5);
  const campBuzz = prev.campaigns.filter((c) => c.remainingDays > 0).reduce((s, c) => s + Math.round(c.buzzBoost * 0.4), 0);
  const newBuzz = Math.max(
    baseBuzzFloor,
    Math.min(100, Math.round(prev.buzz - buzzDecay + socialLvl * 3 + campBuzz + (won ? 7 : -2) + (isNewSellout ? 10 : 0) + (evt ? Math.round(evt.buzzBoost * 0.5) : 0))),
  );
  const repBonus = skills.dealMaker * 0.35;
  const newRep = Math.max(
    15,
    Math.min(100, Math.round(prev.reputation + (won ? 1.6 + repBonus : -0.6) + (isNewSellout ? 3 : 0) + (fillPct >= 75 ? 1 : 0) + (evt ? evt.repBoost * 0.5 : 0))),
  );

  const summary: GameDaySummary = {
    day: prev.day,
    ticketsSold,
    fillPct,
    ticketRev,
    concessionRev,
    sponsorRev,
    payroll,
    net: netToCash,
    won,
    scoreLine,
    eventLabel: evt?.name,
    source: 'simulated',
  };

  const nextCampaigns = prev.campaigns.map((c) => ({
    ...c,
    remainingDays: Math.max(0, c.remainingDays - 1),
  }));

  const nextDay = prev.day + 1;
  const nextSeason = nextDay > 40 ? prev.season + 1 : prev.season;
  const wrappedDay = nextDay > 40 ? 1 : nextDay;

  const headline = isNewSellout
    ? `SELLOUT! ${ticketsSold.toLocaleString()} packed Victory Field (${scoreLine})!`
    : evt
      ? `${evt.name} drew ${ticketsSold.toLocaleString()} fans (${scoreLine}). Net ${formatMoney(netToCash)}.`
      : `Day ${prev.day}: ${ticketsSold.toLocaleString()} fans (${fillPct}% full) · ${won ? 'W' : 'L'} ${scoreLine} · Net ${formatMoney(netToCash)}.`;

  const milestones = new Set(prev.unlockedMilestones);
  if (ticketsSold >= 7500) milestones.add('Half-House Hero');
  if (isNewSellout) milestones.add('Packed Victory Field');
  if (prev.cash + netToCash >= 250000) milestones.add('$250K Treasury');
  if (prev.sponsors.filter((s) => s.active).length >= 3) milestones.add('Sponsor Magnet');
  if (newBuzz >= 90) milestones.add('Electric Ballpark');

  const nextModifiers = (prev.activeModifiers ?? [])
    .map((m) => ({ ...m, remainingDays: m.remainingDays - 1 }))
    .filter((m) => m.remainingDays > 0);

  // Softly refresh concourse stands between games while preserving staffing assignments
  const nextStands: StandStatus[] = (prev.liveStands ?? []).map((st) => ({
    ...st,
    inventoryPct: Math.min(95, Math.max(48, Math.round(st.inventoryPct * 0.45 + 52))),
    queueMin: Number(Math.max(1.8, Math.min(7.5, 4.5 - st.staffAssigned * 0.9 + fillPct * 0.02)).toFixed(1)),
    salesToday: Math.round(concessionRev / Math.max(1, prev.liveStands.length)),
  }));

  const next: FranchiseState = {
    ...prev,
    day: wrappedDay,
    season: nextSeason,
    cash: prev.cash + netToCash,
    ticketsSold,
    fillPct,
    buzz: newBuzz,
    reputation: newRep,
    wins: prev.wins + (won ? 1 : 0),
    losses: prev.losses + (won ? 0 : 1),
    sellouts: prev.sellouts + (isNewSellout ? 1 : 0),
    totalRevenue: prev.totalRevenue + ticketRev + concessionRev + sponsorRev,
    pendingEventId: null,
    history: [summary, ...prev.history].slice(0, 20),
    news: [headline, ...prev.news].slice(0, 6),
    campaigns: nextCampaigns,
    activeModifiers: nextModifiers,
    liveStands: nextStands,
    mascotEnergy: Math.min(100, Math.max(30, prev.mascotEnergy + (won ? 12 : -5))),
    unlockedMilestones: Array.from(milestones),
  };

  return {
    next,
    summary,
    triggeredEventEffect: isNewSellout ? 'fireworks' : (evt?.effect ?? null),
    isNewSellout,
  };
}

export interface ForecastPoint {
  price: number;
  seats: number;
  projectedNet: number;
}

export function computePriceForecastCurve(state: FranchiseState, weather: string): ForecastPoint[] {
  const prices = [10, 14, 18, 22, 26, 30, 35, 40, 46, 52];
  return prices.map((price) => {
    const est = estimateProjectedDemand({ ...state, ticketPrice: price }, weather);
    const rev = est.seats * price + est.seats * est.spendPerFan + est.sponsorTotal - est.payroll;
    return { price, seats: est.seats, projectedNet: Math.round(rev) };
  });
}

export interface OperationalException {
  id: string;
  severity: 'critical' | 'warn';
  title: string;
  reason: string;
  actionTab: 'overview' | 'ops' | 'staff' | 'marketing' | 'deals';
  actionLabel: string;
}

export function computeOperationalExceptions(state: FranchiseState, weather: string): OperationalException[] {
  const out: OperationalException[] = [];
  const proj = estimateProjectedDemand(state, weather);

  (state.liveStands ?? []).forEach((st) => {
    if (st.inventoryPct <= 30) {
      out.push({
        id: `low-${st.id}`,
        severity: 'critical',
        title: `${st.name} stock at ${st.inventoryPct}%`,
        reason: 'Low inventory caps impulse sales & drains fan buzz',
        actionTab: 'ops',
        actionLabel: 'Restock',
      });
    } else if (st.queueMin >= 7.5) {
      out.push({
        id: `queue-${st.id}`,
        severity: 'warn',
        title: `${st.name} queue ${st.queueMin.toFixed(1)}m`,
        reason: 'Long lines frustrate fans between innings',
        actionTab: 'ops',
        actionLabel: 'Shift Staff',
      });
    }
  });

  if (state.ticketPrice > proj.idealPrice + 6) {
    out.push({
      id: 'price-high',
      severity: 'warn',
      title: `Ticket price $${state.ticketPrice} above $${proj.idealPrice} ceiling`,
      reason: 'Sticker shock is suppressing projected seat fill',
      actionTab: 'overview',
      actionLabel: 'Reprice',
    });
  }

  if ((weather === 'rain' || weather === 'storm') && !state.pendingEventId) {
    out.push({
      id: 'weather-risk',
      severity: 'warn',
      title: `${weather === 'storm' ? 'Storm' : 'Rain'} forecast lowering walk-ups`,
      reason: 'Book an indoor concourse promo to retain crowd',
      actionTab: 'marketing',
      actionLabel: 'Book Promo',
    });
  }

  const readySponsor = state.sponsors.find(
    (sp) => !sp.active && state.fillPct >= sp.minFillPct && state.reputation >= sp.minRep,
  );
  if (readySponsor) {
    out.push({
      id: `sp-${readySponsor.id}`,
      severity: 'warn',
      title: `${readySponsor.name} ready to sign`,
      reason: `Unlocks +${formatMoney(readySponsor.signingBonus)} cash bonus immediately`,
      actionTab: 'deals',
      actionLabel: 'Sign Deal',
    });
  }

  return out.slice(0, 5);
}

export function tickLiveStands(
  state: FranchiseState,
  weather: string,
): {
  stands: StandStatus[];
  cashEarned: number;
  buzzDelta: number;
  mascotDelta: number;
  maybeCrisis: LiveOpsCrisis | null;
} {
  const fillFactor = Math.max(0.28, state.fillPct / 100);
  const opsLvl = state.staff.find((s) => s.id === 'ops-conc')?.level ?? 0;
  const opsSkill = state.execSkills?.opsEfficiency ?? 0;
  const tierDrainMult = state.companyTier === 'rookie' ? 0.8 : state.companyTier === 'pro' ? 1.18 : 1.0;
  const speedBonus = 1 + opsLvl * 0.12 + opsSkill * 0.08;
  let cashEarned = 0;
  let queuePenalty = 0;

  const stands = (state.liveStands ?? []).map((st) => {
    const weatherHotBoost =
      (weather === 'rain' || weather === 'snow') && st.kind === 'food' ? 1.25 : 1.0;
    const drain = (1.6 + fillFactor * 4.4) * weatherHotBoost * tierDrainMult * (st.kind === 'merch' ? 1.08 : 1.0);
    const nextInv = Math.max(4, Math.round(st.inventoryPct - drain));

    const demandLoad = (3.5 + fillFactor * 7.8) * (st.kind === 'food' ? 1.05 : 0.95);
    const throughput = Math.max(0.7, st.staffAssigned * 2.4 * speedBonus);
    const targetQ = Math.max(1.2, Math.min(14.5, demandLoad / throughput * 2.1));
    const nextQ = Number((st.queueMin * 0.45 + targetQ * 0.55).toFixed(1));

    const stockFactor = nextInv > 20 ? 1 : 0.25;
    const qFactor = nextQ < 7 ? 1 : 0.55;
    const tickRev = Math.round((320 + fillFactor * 740) * stockFactor * qFactor);
    cashEarned += tickRev;
    if (nextQ >= 8 || nextInv <= 18) queuePenalty += 1;

    return {
      ...st,
      inventoryPct: nextInv,
      queueMin: nextQ,
      salesToday: st.salesToday + tickRev,
    };
  });

  const buzzDelta = queuePenalty === 0 ? 1 : queuePenalty >= 2 ? -2 : -1;
  const mascotDelta = queuePenalty === 0 ? 2 : -4;

  // Trigger an urgent interactive mini-crisis if any stand runs critical!
  let maybeCrisis: LiveOpsCrisis | null = null;
  const lowStand = stands.find((s) => s.inventoryPct <= 24);
  const longStand = stands.find((s) => s.queueMin >= 8.5);

  if (lowStand) {
    maybeCrisis = {
      id: `crisis-${lowStand.id}-${Date.now()}`,
      kind: lowStand.kind === 'merch' ? 'merch_low' : 'concession_rush',
      standId: lowStand.id,
      standName: lowStand.name,
      title:
        lowStand.kind === 'merch'
          ? `${lowStand.name} Running Dry (${lowStand.inventoryPct}%)`
          : `${lowStand.name} Stock Critical (${lowStand.inventoryPct}%)`,
      prompt:
        lowStand.kind === 'merch'
          ? 'Fans are lining up for Indy jerseys & Hoot caps before they sell out!'
          : 'Hot dogs & cold drinks are nearly gone mid-inning — rush a restock cart now?',
      quickLabel: 'Rush Cart ($2.2K)',
      quickCost: 2200,
      fullLabel: 'Full Truck ($4.8K)',
      fullCost: 4800,
      secondsLeft: 18,
    };
  } else if (longStand) {
    maybeCrisis = {
      id: `crisis-q-${longStand.id}-${Date.now()}`,
      kind: 'concession_rush',
      standId: longStand.id,
      standName: longStand.name,
      title: `Line Bottleneck at ${longStand.name} (${longStand.queueMin.toFixed(1)}m)`,
      prompt: 'Fans are missing pitches waiting in line. Assign express relief or open mobile runners?',
      quickLabel: 'Express Runner ($1.5K)',
      quickCost: 1500,
      fullLabel: 'Full Crew Blitz ($3.6K)',
      fullCost: 3600,
      secondsLeft: 18,
    };
  }

  return { stands, cashEarned, buzzDelta, mascotDelta, maybeCrisis };
}

export function exportFranchiseCsv(rows: GameDaySummary[]): string {
  const header = 'Day,Source,Tickets,FillPct,TicketRev,FoodMerchRev,SponsorRev,Payroll,NetProfit,Score\n';
  const body = rows
    .map(
      (r) =>
        `${r.day},${r.source ?? 'seed'},${r.ticketsSold},${r.fillPct}%,${r.ticketRev},${r.concessionRev},${r.sponsorRev},${r.payroll},${r.net},"${r.scoreLine}"`,
    )
    .join('\n');
  return header + body;
}
