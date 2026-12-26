import { AlertTriangle, CloudSun, Phone } from "lucide-react";
import { COMPANY } from "@/lib/brand";
import type { ChartPoint, MildWeatherAlert } from "@/lib/types";

interface UsageChartProps {
  title: string;
  unitLabel: string;
  points: ChartPoint[];
  cityLabel?: string | null;
}

export function UsageChart({ title, unitLabel, points, cityLabel }: UsageChartProps) {
  if (points.length === 0) {
    return (
      <div className="egs-card p-5 text-center">
        <p className="text-base font-semibold text-navy">Usage &amp; Weather Chart</p>
        <p className="mt-1 text-sm text-muted">
          Log at least 2 entries to see your period-by-period usage bars and outdoor temperature context.
        </p>
      </div>
    );
  }

  const visible = points.slice(-8);
  const maxVal = Math.max(...visible.map((p) => p.value), 1);
  const hasWeather = visible.some((p) => p.avgTempF !== null);
  const latestWithTemp = [...visible].reverse().find((p) => p.avgTempF !== null);

  const width = 640;
  const height = 210;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 34;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / visible.length;
  const barW = Math.min(46, slotW * 0.56);

  return (
    <section className="egs-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-navy">{title}</h2>
          <p className="text-sm text-muted">
            {unitLabel} per logged period
            {hasWeather && cityLabel ? ` · with ${cityLabel} avg outdoor temp` : ""}
          </p>
        </div>
        {latestWithTemp && latestWithTemp.avgTempF !== null && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1 text-xs font-semibold text-navy">
            <CloudSun className="h-3.5 w-3.5 text-orange-ink" />
            {latestWithTemp.avgTempF <= 45
              ? `Cold stretch (avg ${Math.round(latestWithTemp.avgTempF)}°F) — higher burn is normal`
              : `Recent avg ${Math.round(latestWithTemp.avgTempF)}°F`}
          </span>
        )}
      </div>

      <div className="mt-3 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[300px]"
          role="img"
          aria-label={`${title} bar chart`}
        >
          {/* Baseline */}
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={width - padRight}
            y2={padTop + plotH}
            stroke="#d8cfbf"
            strokeWidth="1.5"
          />
          {visible.map((pt, idx) => {
            const cx = padLeft + slotW * idx + slotW / 2;
            const barH = Math.max(8, (pt.value / maxVal) * plotH);
            const x = cx - barW / 2;
            const y = padTop + plotH - barH;
            const isLatest = idx === visible.length - 1;

            return (
              <g key={pt.id}>
                {/* Weather temp pill above bar */}
                {pt.avgTempF !== null && (
                  <text
                    x={cx}
                    y={Math.max(15, y - 18)}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="700"
                    fill={pt.avgTempF <= 45 ? "#0a1f44" : "#9a5008"}
                  >
                    {Math.round(pt.avgTempF)}°F
                  </text>
                )}
                {/* Usage value */}
                <text
                  x={cx}
                  y={Math.max(28, y - 5)}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill="#16202f"
                >
                  {pt.value}
                </text>
                {/* Bar */}
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx="7"
                  fill={isLatest ? "#e8820c" : "#0a1f44"}
                  fillOpacity={isLatest ? 1 : 0.82}
                />
                {/* Date label */}
                <text
                  x={cx}
                  y={padTop + plotH + 18}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="600"
                  fill="#555e6d"
                >
                  {pt.label}
                </text>
                {/* Cost label */}
                <text
                  x={cx}
                  y={padTop + plotH + 34}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#9a5008"
                >
                  ${Math.round(pt.cost)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

export function MildWeatherBanner({ alert }: { alert: MildWeatherAlert | null }) {
  if (!alert) return null;
  return (
    <div
      role="alert"
      className="rounded-2xl border-2 border-orange/60 bg-warn-bg p-4 text-ink shadow-sm"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-xl bg-orange/15 p-2 text-orange-ink">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold text-navy">
            Unusual jump in gas usage during mild weather (+{alert.percentIncrease}%)
          </p>
          <p className="mt-1 text-sm leading-relaxed text-ink">
            Your latest daily pace ({alert.recentDailyRate} {alert.unitLabel} at avg{" "}
            {alert.recentAvgTempF}°F) jumped above your earlier baseline (
            {alert.baselineDailyRate} {alert.unitLabel} at avg {alert.baselineAvgTempF}°F)
            even though outdoor weather stayed mild. If you didn&apos;t add a new appliance,
            pool heater, or extra guests, a small leak or sticking regulator could be the cause.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={COMPANY.phoneTel}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-cream transition hover:bg-navy-dark"
            >
              <Phone className="h-4 w-4 text-orange" />
              Call {COMPANY.short} to Check It — {COMPANY.phoneDisplay}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
