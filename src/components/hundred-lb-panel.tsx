import { useState } from "react";
import { Cylinder, Lightbulb, Phone, Plus, Trash2 } from "lucide-react";
import { COMPANY } from "@/lib/brand";
import {
  CYLINDER_100LB_GALLONS,
  formatShortDate,
  refillGallons,
  todayIso,
} from "@/lib/calculations";
import type { HundredLbConfig, HundredLbRefill, HundredLbSummary } from "@/lib/types";
import { MildWeatherBanner, UsageChart } from "./usage-chart";

interface HundredLbPanelProps {
  config: HundredLbConfig;
  refills: HundredLbRefill[];
  summary: HundredLbSummary;
  cityLabel?: string | null;
  onConfigChange: (next: HundredLbConfig) => void;
  onAddRefill: (refill: Omit<HundredLbRefill, "id">) => void;
  onDeleteRefill: (id: string) => void;
}

export function HundredLbPanel({
  config,
  refills,
  summary,
  cityLabel,
  onConfigChange,
  onAddRefill,
  onDeleteRefill,
}: HundredLbPanelProps) {
  const [date, setDate] = useState(todayIso());
  const [count, setCount] = useState(1);
  const [totalPaid, setTotalPaid] = useState(config.refillPrice.toFixed(2));
  const [gallons, setGallons] = useState("");
  const [note, setNote] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedCount = Math.max(1, Math.min(10, count || 1));
    const parsedPaid = Number(totalPaid);
    if (!Number.isFinite(parsedPaid) || parsedPaid <= 0) return;
    const parsedGal = gallons.trim() === "" ? undefined : Number(gallons);
    onAddRefill({
      date: date || todayIso(),
      count: parsedCount,
      totalPaid: parsedPaid,
      gallons:
        parsedGal !== undefined && Number.isFinite(parsedGal) && parsedGal > 0
          ? parsedGal
          : undefined,
      note: note.trim() || undefined,
    });
    setNote("");
    setGallons("");
  }

  const sortedNewest = [...refills].sort((a, b) => b.date.localeCompare(a.date));
  const estimatedGallons = Math.round(Math.max(1, count) * CYLINDER_100LB_GALLONS * 10) / 10;

  return (
    <div className="space-y-5" data-testid="hundred-lb-panel">
      <MildWeatherBanner alert={summary.mildWeatherAlert} />

      <section className="rounded-2xl bg-navy p-5 text-cream shadow-md">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-orange/20 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#ffb347]">
          <Cylinder className="h-3.5 w-3.5" />
          100-lb Cylinder Refills
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold">
          Track each 100-lb refill, how long it lasts, and what it costs.
        </h2>
        <p className="mt-1 text-sm text-cream/80">
          A standard 100-lb DOT cylinder holds about <strong>{CYLINDER_100LB_GALLONS} gallons</strong>{" "}
          of usable propane (100 lb ÷ 4.24 lb/gal, filled to the 80% safe level).
        </p>
      </section>

      <div className="rounded-2xl border border-orange/40 bg-cream p-4 shadow-sm" data-testid="hundred-lb-sales-card">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-orange/15 p-2 text-orange-ink">
            <Cylinder className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-bold text-navy">
              Need a new 100-lb cylinder or hookup? EGS sells and installs 100-lb cylinders
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink">
              These are refillable cylinders you own and take in to be refilled. EGS sells and
              installs 100-lb cylinders and the hookup for your home.
            </p>
            <a
              href={COMPANY.phoneTel}
              className="mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-cream hover:bg-navy-dark"
            >
              <Phone className="h-4 w-4 text-orange" />
              Call {COMPANY.short} — {COMPANY.phoneDisplay}
            </a>
          </div>
        </div>
      </div>

      {summary.showUpgradeNudge && (
        <div role="note" className="rounded-2xl border border-orange/50 bg-warn-bg p-4 text-ink shadow-sm">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-orange/20 p-2 text-orange-ink">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-bold text-navy">
                Hauling 3+ hundred-pound cylinders a month?
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink">
                Ask EGS about a permanent bobtail propane tank so you never have to haul heavy
                cylinders.
              </p>
              <a
                href={COMPANY.phoneTel}
                className="mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-cream hover:bg-navy-dark"
              >
                <Phone className="h-4 w-4 text-orange" />
                Ask About a Permanent Tank — {COMPANY.phoneDisplay}
              </a>
            </div>
          </div>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Avg Days / Cylinder
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.avgDaysPerCylinder !== null ? `${summary.avgDaysPerCylinder}d` : "—"}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.estimatedNextRefillDate
              ? `Next est: ${formatShortDate(summary.estimatedNextRefillDate)}`
              : "Log 2 refills"}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Cylinders This Month
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.cylindersThisMonth}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.monthlyPace !== null
              ? `Pace ~${summary.monthlyPace}/mo · Last mo: ${summary.cylindersLastMonth}`
              : `Last mo: ${summary.cylindersLastMonth}`}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">Monthly Spend</div>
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
          <div className="text-xs font-bold uppercase tracking-wide text-muted">Effective $/Gal</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-orange-ink">
            ${summary.effectivePricePerGallon.toFixed(2)}
          </div>
          <div className="mt-0.5 text-xs text-muted">based on {CYLINDER_100LB_GALLONS} gal/cylinder</div>
        </div>
      </section>

      <section className="egs-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-navy">Log Cylinder Refill</h3>
          <div className="flex items-center gap-2 text-xs text-muted">
            <label htmlFor="default-refill-price" className="font-semibold">
              Default Refill Price ($):
            </label>
            <input
              id="default-refill-price"
              type="number"
              min={1}
              step="0.01"
              value={config.refillPrice}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v > 0) {
                  onConfigChange({ refillPrice: v });
                  setTotalPaid((Math.max(1, count) * v).toFixed(2));
                }
              }}
              className="min-h-11 w-24 rounded-xl border border-border bg-white px-2.5 text-base font-bold text-navy"
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
              # of 100-lb Cylinders
            </span>
            <select
              value={count}
              onChange={(e) => {
                const next = Number(e.target.value);
                setCount(next);
                setTotalPaid((next * config.refillPrice).toFixed(2));
              }}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            >
              <option value={1}>1 cylinder</option>
              <option value={2}>2 cylinders</option>
              <option value={3}>3 cylinders</option>
              <option value={4}>4 cylinders</option>
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">Total Paid ($)</span>
            <input
              type="number"
              required
              min={1}
              step="0.01"
              value={totalPaid}
              onChange={(e) => setTotalPaid(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              Gallons Filled (optional)
            </span>
            <input
              type="number"
              min={0.1}
              step="0.1"
              placeholder={`Defaults to ${estimatedGallons} gal`}
              value={gallons}
              onChange={(e) => setGallons(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">Note</span>
            <input
              type="text"
              placeholder="e.g., Refilled at local station"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange px-4 font-bold text-navy shadow-sm transition hover:bg-orange-dark hover:text-cream"
            >
              <Plus className="h-5 w-5" />
              Save Refill
            </button>
          </div>
        </form>
      </section>

      <UsageChart
        title="100-lb Refills & Outdoor Temp"
        unitLabel="100-lb cylinders"
        points={summary.chartPoints}
        cityLabel={cityLabel}
      />

      {sortedNewest.length === 0 ? (
        <section className="egs-card p-4 sm:p-5" data-testid="hundred-empty-history">
          <h2 className="font-display text-lg font-bold text-navy">Refill History</h2>
          <p className="mt-1 text-sm text-muted">No refills yet — log your first 100-lb cylinder refill above to see how long each cylinder lasts.</p>
        </section>
      ) : (
        <section className="egs-card p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-navy">
            Refill History ({sortedNewest.length})
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {sortedNewest.map((refill) => (
              <li key={refill.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-navy">{formatShortDate(refill.date)}</span>
                    <span className="rounded-full bg-orange/20 px-2.5 py-0.5 text-xs font-bold text-orange-ink">
                      {refill.count} × 100-lb
                    </span>
                    <span className="font-bold text-ink">${refill.totalPaid.toFixed(2)}</span>
                    <span className="text-xs text-muted">~{refillGallons(refill)} gal</span>
                  </div>
                  {refill.note && <p className="mt-0.5 text-xs text-muted">{refill.note}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteRefill(refill.id)}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-danger-bg hover:text-danger"
                  aria-label={`Delete refill from ${refill.date}`}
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
