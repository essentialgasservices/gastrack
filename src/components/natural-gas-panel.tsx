import { useState } from "react";
import { AlertCircle, BookOpen, Flame, Plus, Trash2 } from "lucide-react";
import {
  formatShortDate,
  isLowerThanPriorReading,
  todayIso,
} from "@/lib/calculations";
import { PIEDMONT_RATE_LABEL } from "@/lib/ncRates";
import type {
  MeterReading,
  NaturalGasConfig,
  NaturalGasSummary,
  NaturalGasUnit,
} from "@/lib/types";
import { MildWeatherBanner, UsageChart } from "./usage-chart";

interface NaturalGasPanelProps {
  config: NaturalGasConfig;
  readings: MeterReading[];
  summary: NaturalGasSummary;
  cityLabel?: string | null;
  onConfigChange: (next: NaturalGasConfig) => void;
  onAddReading: (reading: Omit<MeterReading, "id">) => void;
  onDeleteReading: (id: string) => void;
  onOpenMeterGuide: () => void;
}

export function NaturalGasPanel({
  config,
  readings,
  summary,
  cityLabel,
  onConfigChange,
  onAddReading,
  onDeleteReading,
  onOpenMeterGuide,
}: NaturalGasPanelProps) {
  const [date, setDate] = useState(todayIso());
  const [readingVal, setReadingVal] = useState(
    summary.latestReading !== null ? String(summary.latestReading + 20) : "",
  );
  const [note, setNote] = useState("");

  const numericVal = Number(readingVal);
  const lowerCheck =
    readingVal.trim() !== "" && Number.isFinite(numericVal)
      ? isLowerThanPriorReading(readings, date || todayIso(), numericVal)
      : { isLower: false, priorReading: null, priorDate: null };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(readingVal);
    if (!Number.isFinite(val) || val < 0) return;
    onAddReading({
      date: date || todayIso(),
      reading: val,
      note: note.trim() || undefined,
    });
    setReadingVal(String(val + 15));
    setNote("");
  }

  const sortedAsc = [...readings].sort((a, b) => a.date.localeCompare(b.date));
  const deltaById = new Map<string, number>();
  for (let i = 1; i < sortedAsc.length; i++) {
    const prev = sortedAsc[i - 1]!;
    const curr = sortedAsc[i]!;
    deltaById.set(curr.id, Math.max(0, curr.reading - prev.reading));
  }
  const sortedNewest = [...sortedAsc].reverse();

  return (
    <div className="space-y-5">
      <MildWeatherBanner alert={summary.mildWeatherAlert} />

      {/* Utility Rate Setup + Meter Guide Callout */}
      <section className="egs-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-ink" />
            <h2 className="font-display text-lg font-bold text-navy">
              Natural Gas Meter Setup
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenMeterGuide}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-navy/25 bg-navy/5 px-3.5 text-sm font-bold text-navy hover:bg-navy/10"
          >
            <BookOpen className="h-4 w-4 text-orange-ink" />
            How to Read Honeywell &amp; Dial Meters
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              Billing Unit
            </span>
            <div className="mt-1 grid grid-cols-2 gap-1.5">
              {(["CCF", "Therms"] as NaturalGasUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onConfigChange({ ...config, unit: u })}
                  className={`min-h-11 rounded-xl border text-sm font-bold transition ${
                    config.unit === u
                      ? "border-navy bg-navy text-cream"
                      : "border-border bg-paper text-navy hover:bg-sand"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              Rate ($ / {config.unit})
            </span>
            <input
              type="number"
              min={0.1}
              step="0.01"
              value={config.ratePerUnit}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v > 0) onConfigChange({ ...config, ratePerUnit: v });
              }}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
            <span className="mt-1 block text-xs text-muted">{PIEDMONT_RATE_LABEL}</span>
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              Monthly Base Charge ($)
            </span>
            <input
              type="number"
              min={0}
              step="0.5"
              value={config.baseCharge}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 0) onConfigChange({ ...config, baseCharge: v });
              }}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
            />
          </label>

          {config.unit === "CCF" && (
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-muted">
                Therms / CCF Factor
              </span>
              <input
                type="number"
                min={0.8}
                max={1.3}
                step="0.001"
                value={config.thermFactor}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > 0) onConfigChange({ ...config, thermFactor: v });
                }}
                className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
              />
            </label>
          )}
        </div>

        <p className="mt-3 rounded-xl bg-paper/80 px-3 py-2 text-sm leading-relaxed text-ink" data-testid="therm-explainer">
          <strong>What&apos;s a therm?</strong> 1 therm = 100,000 BTU of heat — about 1 CCF (100 cubic
          feet) on your gas meter. Piedmont NC&apos;s Dec 2026 residential rate is ~$1.90/therm plus a
          $10/mo base charge (before tax).
        </p>

      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Since Last Reading
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.usageSinceLast !== null
              ? `${summary.usageSinceLast} ${config.unit}`
              : "—"}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.thermsSinceLast !== null && config.unit === "CCF"
              ? `≈ ${summary.thermsSinceLast} therms in ${summary.daysSinceLastInterval}d`
              : summary.unitsPerDay !== null
                ? `${summary.unitsPerDay} ${config.unit}/day`
                : "Log 2 readings"}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Est. Bill So Far
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.estimatedBillSoFar !== null
              ? `$${summary.estimatedBillSoFar.toFixed(0)}`
              : "—"}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            includes ${config.baseCharge.toFixed(0)} base fee
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            Projected 30-Day
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-orange-ink">
            {summary.projected30DayBill !== null
              ? `$${summary.projected30DayBill.toFixed(0)}`
              : "—"}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            {summary.costPerDay !== null
              ? `$${summary.costPerDay.toFixed(2)}/day pace`
              : "Before bill arrives"}
          </div>
        </div>

        <div className="egs-card p-3.5">
          <div className="text-xs font-bold uppercase tracking-wide text-muted">
            This vs. Last Month
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-navy">
            {summary.thisMonthUnits} {config.unit}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            Last mo: {summary.lastMonthUnits} {config.unit} (${summary.lastMonthCost.toFixed(0)})
          </div>
        </div>
      </section>

      {/* Log Meter Reading Form */}
      <section className="egs-card p-4 sm:p-5">
        <h3 className="font-display text-lg font-bold text-navy">Log Meter Reading</h3>
        <p className="mt-0.5 text-sm text-muted">
          Type the cumulative number from your Honeywell smart meter LCD or 4-dial faceplate.
        </p>

        <form onSubmit={handleSubmit} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              Meter Reading ({config.unit})
            </span>
            <input
              type="number"
              required
              min={0}
              step="1"
              placeholder="e.g., 4265"
              value={readingVal}
              onChange={(e) => setReadingVal(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 font-mono text-base font-bold text-ink"
            />
          </label>

          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              Optional Note
            </span>
            <input
              type="text"
              placeholder="e.g., Weekly Honeywell check"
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
              Save Reading
            </button>
          </div>
        </form>

        {lowerCheck.isLower && lowerCheck.priorReading !== null && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Heads up:</strong> {readingVal} is lower than your prior reading (
              <strong>{lowerCheck.priorReading}</strong> on {lowerCheck.priorDate}). Double-check
              the digits unless your utility recently swapped out your meter.
            </span>
          </div>
        )}
      </section>

      {/* Usage & Weather Chart */}
      <UsageChart
        title="Natural Gas Usage & Outdoor Temp"
        unitLabel={config.unit}
        points={summary.chartPoints}
        cityLabel={cityLabel}
      />

      {/* Reading History */}
      {sortedNewest.length === 0 ? (
        <section className="egs-card p-4 sm:p-5" data-testid="ng-empty-history">
          <h2 className="font-display text-lg font-bold text-navy">Meter Reading Log</h2>
          <p className="mt-1 text-sm text-muted">No readings yet — log your first meter reading above to see your usage and estimated bill.</p>
        </section>
      ) : (
        <section className="egs-card p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-navy">
            Meter Reading Log ({sortedNewest.length})
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {sortedNewest.map((r) => {
              const delta = deltaById.get(r.id);
              return (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-navy">{formatShortDate(r.date)}</span>
                      <span className="rounded-lg bg-navy px-2.5 py-0.5 font-mono text-xs font-bold text-cream">
                        {r.reading}
                      </span>
                      {delta !== undefined && (
                        <span className="rounded-full bg-orange/20 px-2.5 py-0.5 text-xs font-bold text-orange-ink">
                          +{delta} {config.unit}
                        </span>
                      )}
                    </div>
                    {r.note && <p className="mt-0.5 text-xs text-muted">{r.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteReading(r.id)}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-danger-bg hover:text-danger"
                    aria-label={`Delete reading from ${r.date}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
