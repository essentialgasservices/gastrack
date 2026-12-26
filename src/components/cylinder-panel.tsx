import { useState } from "react";
import { Cylinder, Lightbulb, Phone, Plus, Trash2 } from "lucide-react";
import { COMPANY } from "@/lib/brand";
import { CYLINDER_40LB_GALLONS, formatShortDate, todayIso } from "@/lib/calculations";
import type { CylinderConfig, CylinderSummary, CylinderSwap } from "@/lib/types";
import { MildWeatherBanner, UsageChart } from "./usage-chart";

interface CylinderPanelProps {
  config: CylinderConfig;
  swaps: CylinderSwap[];
  summary: CylinderSummary;
  cityLabel?: string | null;
  onConfigChange: (next: CylinderConfig) => void;
  onAddSwap: (swap: Omit<CylinderSwap, "id">) => void;
  onDeleteSwap: (id: string) => void;
}

export function CylinderPanel({
  config,
  swaps,
  summary,
  cityLabel,
  onConfigChange,
  onAddSwap,
  onDeleteSwap,
}: CylinderPanelProps) {
  const [date, setDate] = useState(todayIso());
  const [count, setCount] = useState(1);
  const [price, setPrice] = useState(String(config.swapPrice.toFixed(2)));
  const [note, setNote] = useState("");
  const [justLogged, setJustLogged] = useState(false);

  function handleQuickSwap() {
    const parsedPrice = Number(price) > 0 ? Number(price) : config.swapPrice;
    onAddSwap({
      date: todayIso(),
      count: 1,
      pricePerTank: parsedPrice,
      note: "At-home cylinder exchange",
    });
    setJustLogged(true);
    setTimeout(() => setJustLogged(false), 2200);
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return;
    onAddSwap({
      date: date || todayIso(),
      count: Math.max(1, Math.min(10, count)),
      pricePerTank: parsedPrice,
      note: note.trim() || undefined,
    });
    setNote("");
  }

  const sortedNewest = [...swaps].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-5">
      <MildWeatherBanner alert={summary.mildWeatherAlert} />

      {/* 1-Tap Hero Action Card */}
      <section className="rounded-2xl bg-navy p-5 text-cream shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-lg">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-orange/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#ffb347]">
              <Cylinder className="h-3.5 w-3.5" />
              40-lb Cylinder Exchange
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold">
              Just got a fresh tank? Log it in one tap.
            </h2>
            <p className="mt-1 text-sm text-cream/80">
              Uses your saved swap price (${config.swapPrice.toFixed(2)} · ~{CYLINDER_40LB_GALLONS}{" "}
              gal per 40-lb cylinder).
            </p>
          </div>
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <button
              type="button"
              onClick={handleQuickSwap}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orange px-5 py-3 text-base font-extrabold text-navy shadow-sm transition hover:bg-[#ff9c2a]"
            >
              <Plus className="h-5 w-5" />
              {justLogged ? "Tank Swap Logged!" : "Log Tank Swap"}
            </button>
            <a
              href={COMPANY.phoneTel}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-cream/30 bg-white/10 px-4 py-3 text-sm font-bold text-cream transition hover:bg-white/20"
            >
              <Phone className="h-4 w-4 text-orange" />
              Call {COMPANY.short} for a Swap
            </a>
          </div>
        </div>
      </section>

      {/* Friendly EGS Upgrade Nudge (4+ swaps/month) */}
      {summary.showUpgradeNudge && (
        <div
          role="note"
          className="rounded-2xl border border-orange/50 bg-warn-bg p-4 text-ink shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-orange/20 p-2 text-orange-ink">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-bold text-navy">
                Swapping 4+ cylinders a month?
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink">
                At ${summary.effectivePricePerGallon.toFixed(2)}/gal for 40-lb exchanges, a
                permanent propane tank (120–500 gal) could lower your per-gallon cost and save
                weekly swaps. Ask {COMPANY.name} to compare options — zero pressure.
              </p>
              <a
                href={COMPANY.phoneTel}
                className="mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-cream hover:bg-navy-dark"
              >
                <Phone className="h-4 w-4 text-orange" />
                Compare Tank Options — {COMPANY.phoneDisplay}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Avg Days / Tank
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.avgDaysPerTank !== null ? `${summary.avgDaysPerTank}d` : "—"}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.estimatedNextSwapDate
              ? `Next est: ${formatShortDate(summary.estimatedNextSwapDate)}`
              : "Log 2 swaps"}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Tanks This Month
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.tanksThisMonth}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.tanksPerWeek !== null
              ? `${summary.tanksPerWeek}/wk · Last mo: ${summary.tanksLastMonth}`
              : `Last mo: ${summary.tanksLastMonth}`}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Monthly Spend
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            ${summary.thisMonthSpend.toFixed(0)}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.costPerDay !== null
              ? `$${summary.costPerDay.toFixed(2)}/day · Last: $${summary.lastMonthSpend.toFixed(0)}`
              : `Last mo: $${summary.lastMonthSpend.toFixed(0)}`}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Effective $/Gal
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-orange-ink">
            ${summary.effectivePricePerGallon.toFixed(2)}
          </div>
          <div className="mt-0.5 text-xs text-muted">based on {CYLINDER_40LB_GALLONS} gal/tank</div>
        </div>
      </section>

      {/* Swap Price Setup & Custom Date Entry */}
      <section className="egs-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-navy">
            Log a Past Swap or Update Swap Price
          </h3>
          <div className="flex items-center gap-2 text-xs text-muted">
            <label htmlFor="default-swap-price" className="font-semibold">
              Default Swap Price ($):
            </label>
            <input
              id="default-swap-price"
              type="number"
              min={1}
              step="0.01"
              value={config.swapPrice}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v > 0) {
                  onConfigChange({ swapPrice: v });
                  setPrice(v.toFixed(2));
                }
              }}
              className="min-h-11 w-24 rounded-xl border border-border bg-white px-2.5 text-base font-bold text-navy"
            />
          </div>
        </div>

        <form onSubmit={handleCustomSubmit} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">Date</span>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              # of 40-lb Tanks
            </span>
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            >
              <option value={1}>1 cylinder</option>
              <option value={2}>2 cylinders</option>
              <option value={3}>3 cylinders</option>
              <option value={4}>4 cylinders</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              Price / Tank ($)
            </span>
            <input
              type="number"
              required
              min={1}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">Note</span>
            <input
              type="text"
              placeholder="e.g., Primary tank"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 font-bold text-cream hover:bg-navy-dark"
            >
              <Plus className="h-4 w-4 text-orange" />
              Add Swap
            </button>
          </div>
        </form>
      </section>

      {/* Usage & Weather Chart */}
      <UsageChart
        title="Cylinder Swaps & Outdoor Temp"
        unitLabel="40-lb cylinders"
        points={summary.chartPoints}
        cityLabel={cityLabel}
      />

      {/* Swap History */}
      {sortedNewest.length === 0 ? (
        <section className="egs-card p-4 sm:p-5" data-testid="cylinder-empty-history">
          <h2 className="font-display text-lg font-bold text-navy">Swap History</h2>
          <p className="mt-1 text-sm text-muted">No swaps yet — tap Log Tank Swap above after your next exchange to start your history.</p>
        </section>
      ) : (
        <section className="egs-card p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-navy">
            Swap History ({sortedNewest.length})
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {sortedNewest.map((swap) => (
              <li
                key={swap.id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-navy">{formatShortDate(swap.date)}</span>
                    <span className="rounded-full bg-orange/20 px-2.5 py-0.5 text-xs font-bold text-orange-ink">
                      {swap.count} × 40-lb
                    </span>
                    <span className="font-bold text-ink">
                      ${(swap.count * swap.pricePerTank).toFixed(2)}
                    </span>
                    <span className="text-xs text-muted">
                      (${swap.pricePerTank.toFixed(2)} each)
                    </span>
                  </div>
                  {swap.note && <p className="mt-0.5 text-xs text-muted">{swap.note}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSwap(swap.id)}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-danger-bg hover:text-danger"
                  aria-label={`Delete swap from ${swap.date}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
