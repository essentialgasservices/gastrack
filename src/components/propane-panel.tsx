import { useState } from "react";
import { Fuel, Gauge, Info, Plus, Trash2, Truck } from "lucide-react";
import {
  PROPANE_MAX_FILL_PERCENT,
  PROPANE_REORDER_PERCENT,
  formatShortDate,
  todayIso,
} from "@/lib/calculations";
import { NC_PROPANE_AVG_LABEL } from "@/lib/ncRates";
import type { LeaseBilling, PropaneConfig, PropaneEntry, PropaneSummary } from "@/lib/types";
import { MildWeatherBanner, UsageChart } from "./usage-chart";

interface PropanePanelProps {
  config: PropaneConfig;
  entries: PropaneEntry[];
  summary: PropaneSummary;
  cityLabel?: string | null;
  onConfigChange: (next: PropaneConfig) => void;
  onAddEntry: (entry: Omit<PropaneEntry, "id">) => void;
  onDeleteEntry: (id: string) => void;
}

const TANK_PRESETS = [120, 250, 500, 1000];

export function PropanePanel({
  config,
  entries,
  summary,
  cityLabel,
  onConfigChange,
  onAddEntry,
  onDeleteEntry,
}: PropanePanelProps) {
  const [formKind, setFormKind] = useState<"gauge" | "delivery">("gauge");
  const [date, setDate] = useState(todayIso());
  const [percent, setPercent] = useState(
    summary.currentPercent !== null ? String(Math.max(5, summary.currentPercent - 5)) : "65",
  );
  const [gallons, setGallons] = useState("200");
  const [pricePerGallon, setPricePerGallon] = useState(
    String(summary.avgPricePerGallon || config.defaultPricePerGallon || 3.75),
  );
  const [note, setNote] = useState("");
  const [customCap, setCustomCap] = useState(
    TANK_PRESETS.includes(config.tankCapacity) ? "" : String(config.tankCapacity),
  );

  const pct = summary.currentPercent;
  const statusTone =
    pct === null
      ? "neutral"
      : pct <= PROPANE_REORDER_PERCENT
        ? "danger"
        : pct <= 30
          ? "warn"
          : "ok";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedPct = Math.max(0, Math.min(100, Number(percent)));
    if (!Number.isFinite(parsedPct)) return;

    if (formKind === "delivery") {
      const parsedGal = Number(gallons);
      const parsedPrice = Number(pricePerGallon);
      if (!Number.isFinite(parsedGal) || parsedGal <= 0) return;
      onAddEntry({
        date: date || todayIso(),
        kind: "delivery",
        percent: parsedPct,
        gallons: parsedGal,
        pricePerGallon: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : undefined,
        note: note.trim() || undefined,
      });
    } else {
      onAddEntry({
        date: date || todayIso(),
        kind: "gauge",
        percent: parsedPct,
        note: note.trim() || undefined,
      });
    }
    setNote("");
  }

  const sortedNewest = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-5">
      <MildWeatherBanner alert={summary.mildWeatherAlert} />

      {/* Tank Setup + 80% Rule Explainer */}
      <section className="egs-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Fuel className="h-5 w-5 text-orange-ink" />
            <h2 className="font-display text-lg font-bold text-navy">Your Propane Tank</h2>
          </div>
          <span className="text-xs font-semibold text-muted">
            Usable at 80% full: <strong className="text-navy">{summary.usableCapacity} gal</strong>{" "}
            (1% = {(config.tankCapacity / 100).toFixed(1)} gal)
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {TANK_PRESETS.map((size) => {
            const active = config.tankCapacity === size;
            return (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setCustomCap("");
                  onConfigChange({ ...config, tankCapacity: size });
                }}
                className={`min-h-11 rounded-xl border px-3.5 text-sm font-bold transition ${
                  active
                    ? "border-navy bg-navy text-cream"
                    : "border-border bg-paper text-navy hover:bg-sand"
                }`}
              >
                {size.toLocaleString()} gal
              </button>
            );
          })}
          <div className="flex items-center gap-1.5">
            <label htmlFor="custom-tank-cap" className="sr-only">
              Custom tank size in gallons
            </label>
            <input
              id="custom-tank-cap"
              type="number"
              min={20}
              max={5000}
              placeholder="Custom gal"
              value={customCap}
              onChange={(e) => {
                setCustomCap(e.target.value);
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val >= 20) {
                  onConfigChange({ ...config, tankCapacity: val });
                }
              }}
              className="min-h-11 w-32 rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </div>
        </div>

        <p className="mt-3 flex items-start gap-2 rounded-xl bg-paper/80 px-3 py-2 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-ink" />
          <span>
            <strong>Why 80% is &ldquo;Full&rdquo;:</strong> Propane tanks are filled to{" "}
            <strong>{PROPANE_MAX_FILL_PERCENT}% max</strong> so liquid propane has room to expand in
            warm weather. Plan your reorder around{" "}
            <strong>{PROPANE_REORDER_PERCENT}%</strong> so you never run dry.
          </span>
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              Default Price ($ / gal)
            </span>
            <input
              id="default-propane-price"
              type="number"
              min={0.1}
              step="0.01"
              value={config.defaultPricePerGallon}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v > 0) {
                  onConfigChange({ ...config, defaultPricePerGallon: v });
                  setPricePerGallon(v.toFixed(2));
                }
              }}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
            <span className="mt-1 block text-xs text-muted">{NC_PROPANE_AVG_LABEL}</span>
          </label>

          <div>
            <span className="text-xs font-bold uppercase tracking-wide text-muted">Tank Lease Fee</span>
            <div className="mt-1 grid grid-cols-3 gap-1.5">
              {(
                [
                  ["own", "Own tank"],
                  ["annual", "Annual"],
                  ["monthly", "Monthly"],
                ] as Array<[LeaseBilling, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    onConfigChange({
                      ...config,
                      leaseBilling: id,
                      leaseAmount: id === "own" ? 0 : config.leaseAmount,
                    })
                  }
                  className={`min-h-11 rounded-xl border px-2 text-xs font-bold transition sm:text-sm ${
                    config.leaseBilling === id
                      ? "border-navy bg-navy text-cream"
                      : "border-border bg-paper text-navy hover:bg-sand"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {config.leaseBilling !== "own" && (
              <label className="mt-2 block">
                <span className="sr-only">
                  Lease fee amount {config.leaseBilling === "annual" ? "per year" : "per month"}
                </span>
                <input
                  id="lease-fee-amount"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder={config.leaseBilling === "annual" ? "$ / year" : "$ / month"}
                  value={config.leaseAmount || ""}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    onConfigChange({
                      ...config,
                      leaseAmount: Number.isFinite(v) && v > 0 ? v : 0,
                    });
                  }}
                  className="min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
                />
              </label>
            )}
            <span className="mt-1 block text-xs text-muted">
              {config.leaseBilling === "own"
                ? "Own tank — no lease fee."
                : "Most rented tanks have a lease fee. Enter yours so it counts in your cost."}
            </span>
          </div>
        </div>

      </section>

      {/* Log Gauge Check / Log Delivery Form */}
      <section className="egs-card p-4 sm:p-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFormKind("gauge")}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold transition ${
              formKind === "gauge"
                ? "bg-navy text-cream"
                : "border border-border bg-paper text-navy hover:bg-sand"
            }`}
          >
            <Gauge className="h-4 w-4 text-orange" />
            Log Gauge Check
          </button>
          <button
            type="button"
            onClick={() => {
              setFormKind("delivery");
              setPercent("80");
            }}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold transition ${
              formKind === "delivery"
                ? "bg-navy text-cream"
                : "border border-border bg-paper text-navy hover:bg-sand"
            }`}
          >
            <Truck className="h-4 w-4 text-orange" />
            Log Bobtail Delivery
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              {formKind === "delivery" ? "Ending Tank %" : "Tank Gauge %"}
            </span>
            <input
              type="number"
              required
              min={0}
              max={100}
              step="1"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </label>

          {formKind === "delivery" && (
            <>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-muted">
                  Gallons Delivered
                </span>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.1"
                  value={gallons}
                  onChange={(e) => setGallons(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-muted">
                  Price ($ / gal)
                </span>
                <input
                  type="number"
                  required
                  min={0.1}
                  step="0.01"
                  value={pricePerGallon}
                  onChange={(e) => setPricePerGallon(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
                />
              </label>
            </>
          )}

          <label className={`block ${formKind === "delivery" ? "sm:col-span-2 lg:col-span-3" : "sm:col-span-2"}`}>
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              Optional Note
            </span>
            <input
              type="text"
              placeholder={
                formKind === "delivery"
                  ? "e.g., Winter fill, driver ticket #402"
                  : "e.g., Sunday check, cold week"
              }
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
              {formKind === "delivery" ? "Save Delivery" : "Save Gauge Check"}
            </button>
          </div>
        </form>
      </section>

      {/* Current Tank Level — shown after the logging form so the reading is entered first */}
      <section className="egs-card p-4 sm:p-5" data-testid="current-tank-level">
        {/* Visual Tank Gauge */}
        <div className="rounded-2xl border border-border bg-white p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wide text-muted">
                Current Tank Level
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-3xl font-extrabold text-navy">
                  {pct !== null ? `${pct}%` : "—"}
                </span>
                {summary.currentGallons !== null && (
                  <span className="text-sm font-semibold text-muted">
                    (~{Math.round(summary.currentGallons)} gal in tank)
                  </span>
                )}
              </div>
            </div>
            {pct !== null && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  statusTone === "danger"
                    ? "bg-danger-bg text-danger"
                    : statusTone === "warn"
                      ? "bg-warn-bg text-warn"
                      : "bg-ok-bg text-ok"
                }`}
              >
                {statusTone === "danger"
                  ? "At or below 20% — Call for fill"
                  : statusTone === "warn"
                    ? "Getting low — Plan a fill soon"
                    : "Healthy level"}
              </span>
            )}
          </div>

          <div className="relative mt-3 h-7 w-full overflow-hidden rounded-full bg-sand">
            {/* Fill bar */}
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                statusTone === "danger"
                  ? "bg-danger"
                  : statusTone === "warn"
                    ? "bg-orange"
                    : "bg-navy"
              }`}
              style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }}
            />
            {/* 20% marker */}
            <div
              className="absolute inset-y-0 w-0.5 bg-danger"
              style={{ left: "20%" }}
              title="20% Reorder Mark"
            />
            {/* 80% marker */}
            <div
              className="absolute inset-y-0 w-0.5 bg-ok"
              style={{ left: "80%" }}
              title="80% Full Mark"
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] font-semibold text-muted">
            <span>0% Empty</span>
            <span className="text-danger">20% Call for Fill</span>
            <span className="text-ok">80% Full</span>
            <span>100%</span>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Est. Days to 20%
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.daysTo20 !== null ? `${summary.daysTo20}d` : "—"}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.targetFillDate
              ? `Target: ${formatShortDate(summary.targetFillDate)}`
              : "Log 2 checks"}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">Cost / Day</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.costPerDay !== null ? `$${summary.costPerDay.toFixed(2)}` : "—"}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.leaseCostPerDay > 0
              ? `Fuel ${(summary.fuelCostPerDay ?? 0).toFixed(2)} + Lease ${summary.leaseCostPerDay.toFixed(2)}/day`
              : summary.galPerDay !== null
                ? `${summary.galPerDay} gal/d · ${summary.galPerWeek} gal/wk`
                : "Avg burn rate"}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">This Month</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            ${summary.thisMonthSpend.toFixed(0)}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.leaseCostPerMonth > 0
              ? `Includes ${summary.leaseCostPerMonth.toFixed(2)} lease · `
              : ""}
            Last mo: ${summary.lastMonthSpend.toFixed(0)} · {summary.thisMonthGallons} gal
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">Avg Price Paid</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-orange-ink">
            ${summary.avgPricePerGallon.toFixed(2)}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.effectivePricePerGallonWithLease !== null
              ? `${summary.effectivePricePerGallonWithLease.toFixed(2)}/gal incl. lease`
              : "per gallon"}
          </div>
        </div>
      </section>


      {/* Usage & Weather Chart */}
      <UsageChart
        title="Propane Usage & Outdoor Temp"
        unitLabel="Gallons used"
        points={summary.chartPoints}
        cityLabel={cityLabel}
      />

      {/* History Log */}
      {sortedNewest.length === 0 ? (
        <section className="egs-card p-4 sm:p-5" data-testid="propane-empty-history">
          <h2 className="font-display text-lg font-bold text-navy">Propane History</h2>
          <p className="mt-1 text-sm text-muted">
            No readings yet — log your first gauge check or delivery above to see your tank level and usage history.
          </p>
        </section>
      ) : (

        <section className="egs-card p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-navy">
            Propane History ({sortedNewest.length})
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {sortedNewest.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-navy">{formatShortDate(entry.date)}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        entry.kind === "delivery"
                          ? "bg-orange/20 text-orange-ink"
                          : "bg-sand text-navy"
                      }`}
                    >
                      {entry.kind === "delivery" ? "Delivery" : "Gauge Check"}
                    </span>
                    <span className="font-bold text-ink">{entry.percent}%</span>
                    {entry.kind === "delivery" && entry.gallons && (
                      <span className="text-muted">
                        +{entry.gallons} gal
                        {entry.pricePerGallon ? ` @ $${entry.pricePerGallon.toFixed(2)}` : ""}
                      </span>
                    )}
                  </div>
                  {entry.note && <p className="mt-0.5 text-xs text-muted">{entry.note}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(entry.id)}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-danger-bg hover:text-danger"
                  aria-label={`Delete entry from ${entry.date}`}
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
