
/** Tier definitions live in progression.ts (one tier system); this file holds the Pro books. */
export { CLUB_TIERS } from './progression';

// ---------- Pro finance: loans, capacity, season budget ----------

export interface Loan {
  id: string;
  principal: number;
  balance: number;
  ratePerGame: number; // e.g. 0.004 = 0.4% per game day
  paymentPerGame: number;
  takenDay: number;
}

export interface CapacityProject {
  id: string;
  label: string;
  seats: number;
  cost: number;
  daysToBuild: number;
}

export interface ProFinanceState {
  loans: Loan[];
  seasonBudget: number; // target net profit for the season
  seasonNet: number;
  seasonDays: number;
  building: { id: string; daysLeft: number } | null;
  built: string[];
  ledger: { day: number; revenue: number; payroll: number; interest: number; principal: number; ops: number; net: number }[];
}

export const CAPACITY_PROJECTS: CapacityProject[] = [
  { id: 'cap-lawn', label: 'Extend the outfield lawn', seats: 600, cost: 85000, daysToBuild: 4 },
  { id: 'cap-party', label: 'Party deck over left field', seats: 400, cost: 120000, daysToBuild: 6 },
  { id: 'cap-bleach', label: 'Right field bleachers', seats: 900, cost: 210000, daysToBuild: 9 },
];

export const LOAN_OFFERS = [
  { id: 'loan-s', label: 'Line of credit', principal: 50000, ratePerGame: 0.003, games: 20 },
  { id: 'loan-m', label: 'Ballpark improvement loan', principal: 150000, ratePerGame: 0.004, games: 30 },
  { id: 'loan-l', label: 'Expansion bond', principal: 400000, ratePerGame: 0.0055, games: 40 },
];

export function createProFinance(): ProFinanceState {
  return { loans: [], seasonBudget: 350000, seasonNet: 0, seasonDays: 0, building: null, built: [], ledger: [] };
}

const PF_KEY = 'vf-pro-finance-v1';
export function loadProFinance(): ProFinanceState {
  try {
    const raw = localStorage.getItem(PF_KEY);
    if (raw) return { ...createProFinance(), ...(JSON.parse(raw) as ProFinanceState) };
  } catch {
    // ignore
  }
  return createProFinance();
}
export function saveProFinance(s: ProFinanceState) {
  try {
    localStorage.setItem(PF_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function takeLoan(s: ProFinanceState, offerId: string, day: number): { state: ProFinanceState; cash: number } {
  const o = LOAN_OFFERS.find((l) => l.id === offerId);
  if (!o) return { state: s, cash: 0 };
  // amortized payment so the loan is paid off over o.games game days
  const r = o.ratePerGame;
  const pay = Math.round((o.principal * r) / (1 - Math.pow(1 + r, -o.games)));
  const loan: Loan = { id: `${o.id}-${Date.now()}`, principal: o.principal, balance: o.principal, ratePerGame: r, paymentPerGame: pay, takenDay: day };
  return { state: { ...s, loans: [...s.loans, loan] }, cash: o.principal };
}

export function startCapacityProject(s: ProFinanceState, id: string): { state: ProFinanceState; cost: number } {
  const p = CAPACITY_PROJECTS.find((c) => c.id === id);
  if (!p || s.building || s.built.includes(id)) return { state: s, cost: 0 };
  return { state: { ...s, building: { id, daysLeft: p.daysToBuild } }, cost: p.cost };
}

/** Run one game day through the Pro books. Returns the extra cash change and seats added. */
export function closeProDay(
  s: ProFinanceState,
  day: number,
  revenue: number,
  payroll: number,
  opsLoss: number,
): { state: ProFinanceState; cashDelta: number; seatsAdded: number; note?: string } {
  let interest = 0;
  let principal = 0;
  const loans = s.loans
    .map((l) => {
      const i = Math.round(l.balance * l.ratePerGame);
      const pay = Math.min(l.balance + i, l.paymentPerGame);
      interest += i;
      principal += pay - i;
      return { ...l, balance: Math.max(0, l.balance + i - pay) };
    })
    .filter((l) => l.balance > 1);
  let building = s.building;
  let built = s.built;
  let seatsAdded = 0;
  let note: string | undefined;
  if (building) {
    building = { ...building, daysLeft: building.daysLeft - 1 };
    if (building.daysLeft <= 0) {
      const p = CAPACITY_PROJECTS.find((c) => c.id === building!.id);
      seatsAdded = p?.seats ?? 0;
      built = [...built, building.id];
      note = `${p?.label ?? 'Project'} opened: +${seatsAdded} seats.`;
      building = null;
    }
  }
  const net = revenue - payroll - interest - principal - opsLoss;
  const seasonDays = s.seasonDays + 1;
  const wrap = seasonDays > 40;
  return {
    state: {
      ...s,
      loans,
      building,
      built,
      seasonDays: wrap ? 1 : seasonDays,
      seasonNet: wrap ? net : s.seasonNet + net,
      ledger: [{ day, revenue, payroll, interest, principal, ops: opsLoss, net }, ...s.ledger].slice(0, 30),
    },
    cashDelta: -(interest + principal),
    seatsAdded,
    note,
  };
}
