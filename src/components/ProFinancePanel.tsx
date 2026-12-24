import { CAPACITY_PROJECTS, LOAN_OFFERS, type ProFinanceState } from '../data/clubTiers';

const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString()}`;

interface Props {
  state: ProFinanceState;
  cash: number;
  onTakeLoan: (id: string) => void;
  onStartProject: (id: string) => void;
}

/** Pro tier front office: season budget, game-day P&L, loans and capacity projects. */
export function ProFinancePanel({ state, cash, onTakeLoan, onStartProject }: Props) {
  const pct = Math.max(0, Math.min(1, state.seasonNet / state.seasonBudget));
  const debt = state.loans.reduce((a, l) => a + l.balance, 0);
  const perGame = state.loans.reduce((a, l) => a + l.paymentPerGame, 0);
  const onPace = state.seasonDays > 0 ? (state.seasonNet / state.seasonDays) * 40 : 0;
  return (
    <div className="flex flex-col gap-3 text-white">
      <section className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-bold">Season budget</h3>
          <span className="text-xs text-slate-400">Game {state.seasonDays} of 40</span>
        </div>
        <div className="mt-1 text-xs text-slate-300">
          Target {money(state.seasonBudget)} profit · Season so far {money(state.seasonNet)} · On pace for {money(onPace)}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded bg-white/10" role="progressbar" aria-label="Season budget progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
          <div className={`h-full rounded ${onPace >= state.seasonBudget ? 'bg-emerald-500' : 'bg-amber-400'}`} style={{ width: `${pct * 100}%` }} />
        </div>
      </section>

      <section className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
        <h3 className="text-sm font-bold">Game-day P&amp;L</h3>
        {state.ledger.length === 0 ? (
          <p className="mt-1 text-xs text-slate-400">Run a game day to see revenue, payroll, interest and net.</p>
        ) : (
          <div className="mt-1 overflow-x-auto">
            <table className="w-full text-right text-[11px] tabular-nums">
              <thead className="text-slate-400">
                <tr>
                  <th className="text-left font-medium">Day</th>
                  <th className="font-medium">Revenue</th>
                  <th className="font-medium">Payroll</th>
                  <th className="font-medium">Interest</th>
                  <th className="font-medium">Principal</th>
                  <th className="font-medium">Ops loss</th>
                  <th className="font-medium">Net</th>
                </tr>
              </thead>
              <tbody>
                {state.ledger.slice(0, 8).map((r) => (
                  <tr key={r.day + '-' + r.net} className="border-t border-white/5">
                    <td className="text-left">{r.day}</td>
                    <td>{money(r.revenue)}</td>
                    <td>{money(-r.payroll)}</td>
                    <td>{money(-r.interest)}</td>
                    <td>{money(-r.principal)}</td>
                    <td>{money(-r.ops)}</td>
                    <td className={r.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{money(r.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-bold">Loans</h3>
          <span className="text-xs text-slate-400">Debt {money(debt)} · {money(perGame)}/game</span>
        </div>
        <div className="mt-2 grid gap-1.5">
          {LOAN_OFFERS.map((o) => (
            <button key={o.id} onClick={() => onTakeLoan(o.id)} className="flex min-h-[44px] items-center justify-between rounded-lg bg-white/6 px-3 py-2 text-left text-xs ring-1 ring-white/10 hover:bg-white/12 cursor-pointer">
              <span>
                <span className="font-semibold">{o.label}</span> · {money(o.principal)}
              </span>
              <span className="text-slate-300">
                {(o.ratePerGame * 100).toFixed(2)}%/game · {o.games} games
              </span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">Borrow only for things that earn more per game than the payment.</p>
      </section>

      <section className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
        <h3 className="text-sm font-bold">Capacity projects</h3>
        {state.building && <p className="mt-1 text-xs text-amber-300">Building: {CAPACITY_PROJECTS.find((c) => c.id === state.building!.id)?.label} · {state.building.daysLeft} game days left</p>}
        <div className="mt-2 grid gap-1.5">
          {CAPACITY_PROJECTS.map((c) => {
            const built = state.built.includes(c.id);
            const busy = !!state.building;
            const broke = cash < c.cost;
            return (
              <button key={c.id} disabled={built || busy || broke} onClick={() => onStartProject(c.id)} className="flex min-h-[44px] items-center justify-between rounded-lg bg-white/6 px-3 py-2 text-left text-xs ring-1 ring-white/10 hover:bg-white/12 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed">
                <span>
                  <span className="font-semibold">{c.label}</span> · +{c.seats} seats
                </span>
                <span className="text-slate-300">{built ? 'Open' : `${money(c.cost)} · ${c.daysToBuild} days`}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
