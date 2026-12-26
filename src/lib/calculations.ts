import { NC_PROPANE_AVG_PRICE, PIEDMONT_THERM_RATE } from "./ncRates";
import type {
  ChartPoint,
  CylinderConfig,
  CylinderSummary,
  CylinderSwap,
  HundredLbConfig,
  HundredLbRefill,
  HundredLbSummary,
  DailyWeather,
  MeterReading,
  MildWeatherAlert,
  NaturalGasConfig,
  NaturalGasSummary,
  PropaneConfig,
  PropaneEntry,
  PropaneSummary,
} from "./types";

/** Standard 40-lb propane cylinder holds ~9.4 gallons at 80% safe fill. */
export const CYLINDER_40LB_GALLONS = 9.4;

/**
 * A 100-lb DOT propane cylinder holds 100 lb of propane.
 * Propane weighs about 4.24 lb per gallon, so 100 / 4.24 ≈ 23.6 gallons
 * of usable propane when filled to the 80% safe-fill level.
 */
export const CYLINDER_100LB_GALLONS = 23.6;

export const DEFAULT_100LB_REFILL_PRICE = 85;

/** Propane tanks are safely filled to 80% of water capacity to allow liquid expansion. */
export const PROPANE_MAX_FILL_PERCENT = 80;

/** Recommended reorder threshold so the tank never runs dry or needs a leak test. */
export const PROPANE_REORDER_PERCENT = 20;

export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function daysBetween(startIso: string, endIso: string): number {
  const a = parseIsoDate(startIso);
  const b = parseIsoDate(endIso);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function addDaysIso(iso: string, days: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + Math.round(days));
  return todayIso(dt);
}

export function formatShortDate(iso: string): string {
  const dt = parseIsoDate(iso);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function prevMonthKey(iso: string): string {
  const dt = parseIsoDate(iso);
  dt.setDate(1);
  dt.setMonth(dt.getMonth() - 1);
  return todayIso(dt).slice(0, 7);
}

/** Usable propane gallons at 80% max fill for a tank of given water capacity. */
export function tankUsableGallons(waterCapacity: number): number {
  return Math.round(waterCapacity * (PROPANE_MAX_FILL_PERCENT / 100) * 10) / 10;
}

/** Convert a tank % dial reading to gallons currently inside the tank. */
export function percentToGallons(waterCapacity: number, percent: number): number {
  const clamped = Math.max(0, Math.min(100, percent));
  return Math.round(waterCapacity * (clamped / 100) * 10) / 10;
}

/** Average outdoor mean temperature (°F) across a date interval (inclusive of end, exclusive of start if >1 day). */
export function averageTempForRange(
  weatherDays: Record<string, DailyWeather>,
  startIso: string,
  endIso: string,
): number | null {
  const span = daysBetween(startIso, endIso);
  const temps: number[] = [];
  const startOffset = span > 1 ? 1 : 0;
  for (let i = startOffset; i <= Math.max(0, span); i++) {
    const key = addDaysIso(startIso, i);
    const day = weatherDays[key];
    if (day && Number.isFinite(day.meanF)) {
      temps.push(day.meanF);
    }
  }
  if (temps.length === 0) return null;
  const sum = temps.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / temps.length) * 10) / 10;
}

/**
 * Flags a mild-weather usage spike when the latest interval's daily burn rate jumps >40%
 * above the prior baseline while outdoor temperatures stayed mild (not a cold snap).
 */
export function checkMildWeatherSpike(
  points: ChartPoint[],
  unitLabel: string,
): MildWeatherAlert | null {
  const valid = points.filter((p) => p.dailyRate > 0 && p.avgTempF !== null);
  if (valid.length < 2) return null;

  const recent = valid[valid.length - 1]!;
  const prior = valid.slice(0, -1);
  const baselineRate = prior.reduce((s, p) => s + p.dailyRate, 0) / prior.length;
  const baselineTemp = prior.reduce((s, p) => s + (p.avgTempF ?? 0), 0) / prior.length;

  if (baselineRate <= 0 || recent.avgTempF === null) return null;

  const ratio = recent.dailyRate / baselineRate;
  const isSpike = ratio >= 1.4; // >40% jump
  const isMildWeather = recent.avgTempF >= baselineTemp - 3 || recent.avgTempF >= 55;

  if (isSpike && isMildWeather) {
    return {
      percentIncrease: Math.round((ratio - 1) * 100),
      recentDailyRate: Math.round(recent.dailyRate * 100) / 100,
      baselineDailyRate: Math.round(baselineRate * 100) / 100,
      recentAvgTempF: Math.round(recent.avgTempF),
      baselineAvgTempF: Math.round(baselineTemp),
      unitLabel,
    };
  }
  return null;
}


export function propaneLeaseCosts(config: PropaneConfig): {
  leaseCostPerDay: number;
  leaseCostPerMonth: number;
} {
  const amount = Number(config.leaseAmount);
  if (!Number.isFinite(amount) || amount <= 0 || config.leaseBilling === "own" || !config.leaseBilling) {
    return { leaseCostPerDay: 0, leaseCostPerMonth: 0 };
  }
  if (config.leaseBilling === "monthly") {
    return {
      leaseCostPerDay: Math.round(((amount * 12) / 365) * 100) / 100,
      leaseCostPerMonth: Math.round(amount * 100) / 100,
    };
  }
  return {
    leaseCostPerDay: Math.round((amount / 365) * 100) / 100,
    leaseCostPerMonth: Math.round((amount / 12) * 100) / 100,
  };
}

export function analyzePropane(
  config: PropaneConfig,
  entries: PropaneEntry[],
  weatherDays: Record<string, DailyWeather> = {},
  todayStr: string = todayIso(),
): PropaneSummary {
  const capacity = Math.max(20, config.tankCapacity || 500);
  const usableCapacity = tankUsableGallons(capacity);
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  const deliveries = sorted.filter(
    (e) => e.kind === "delivery" && (e.pricePerGallon ?? 0) > 0,
  );
  const avgPricePerGallon =
    deliveries.length > 0
      ? Math.round(
          (deliveries.reduce((s, d) => s + (d.pricePerGallon ?? 0), 0) /
            deliveries.length) *
            100,
        ) / 100
      : config.defaultPricePerGallon || NC_PROPANE_AVG_PRICE;

  const latest = sorted[sorted.length - 1] ?? null;
  const currentPercent = latest ? latest.percent : null;
  const currentGallons = latest ? percentToGallons(capacity, latest.percent) : null;

  const currMonth = monthKey(todayStr);
  const prevMonth = prevMonthKey(todayStr);

  const chartPoints: ChartPoint[] = [];
  let totalGallonsUsed = 0;
  let totalSpanDays = 0;
  let thisMonthGallons = 0;
  let lastMonthGallons = 0;
  let thisMonthSpend = 0;
  let lastMonthSpend = 0;
  let totalSpend = 0;

  // Delivery spend tracked by delivery month
  for (const e of sorted) {
    if (e.kind === "delivery" && (e.gallons ?? 0) > 0) {
      const price = e.pricePerGallon ?? avgPricePerGallon;
      const spend = (e.gallons ?? 0) * price;
      totalSpend += spend;
      const mk = monthKey(e.date);
      if (mk === currMonth) thisMonthSpend += spend;
      else if (mk === prevMonth) lastMonthSpend += spend;
    }
  }

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    const days = Math.max(1, daysBetween(prev.date, curr.date));
    const prevGal = percentToGallons(capacity, prev.percent);
    const currGal = percentToGallons(capacity, curr.percent);

    let galUsed = 0;
    if (curr.kind === "delivery" && (curr.gallons ?? 0) > 0) {
      const galBeforeFill = currGal - (curr.gallons ?? 0);
      galUsed = Math.max(0, prevGal - galBeforeFill);
    } else {
      galUsed = Math.max(0, prevGal - currGal);
    }

    const dailyRate = galUsed / days;
    const price = curr.pricePerGallon ?? avgPricePerGallon;
    const intervalCost = galUsed * price;
    const avgTempF = averageTempForRange(weatherDays, prev.date, curr.date);

    totalGallonsUsed += galUsed;
    totalSpanDays += days;

    const mk = monthKey(curr.date);
    if (mk === currMonth) {
      thisMonthGallons += galUsed;
      if (deliveries.length === 0) thisMonthSpend += intervalCost;
    } else if (mk === prevMonth) {
      lastMonthGallons += galUsed;
      if (deliveries.length === 0) lastMonthSpend += intervalCost;
    }

    chartPoints.push({
      id: curr.id,
      date: curr.date,
      label: formatShortDate(curr.date),
      value: Math.round(galUsed * 10) / 10,
      dailyRate: Math.round(dailyRate * 100) / 100,
      cost: Math.round(intervalCost * 100) / 100,
      avgTempF,
      detail:
        curr.kind === "delivery"
          ? `Delivery +${curr.gallons ?? 0} gal -> ${curr.percent}% (${Math.round(galUsed)} gal used in ${days}d)`
          : `Gauge ${prev.percent}% -> ${curr.percent}% (${Math.round(galUsed)} gal in ${days}d)`,
    });
  }

  // Prefer recent burn rate (last 2 intervals) for days-to-20% estimate, fallback to overall
  const recentIntervals = chartPoints.slice(-2).filter((p) => p.dailyRate > 0);
  const galPerDay =
    recentIntervals.length > 0
      ? Math.round(
          (recentIntervals.reduce((s, p) => s + p.dailyRate, 0) /
            recentIntervals.length) *
            100,
        ) / 100
      : totalSpanDays > 0 && totalGallonsUsed > 0
        ? Math.round((totalGallonsUsed / totalSpanDays) * 100) / 100
        : null;

  const galPerWeek = galPerDay !== null ? Math.round(galPerDay * 7 * 10) / 10 : null;
  const fuelCostPerDay =
    galPerDay !== null ? Math.round(galPerDay * avgPricePerGallon * 100) / 100 : null;
  const { leaseCostPerDay, leaseCostPerMonth } = propaneLeaseCosts(config);
  const costPerDay =
    fuelCostPerDay !== null
      ? Math.round((fuelCostPerDay + leaseCostPerDay) * 100) / 100
      : leaseCostPerDay > 0
        ? leaseCostPerDay
        : null;
  const effectivePricePerGallonWithLease =
    galPerDay !== null && galPerDay > 0
      ? Math.round((avgPricePerGallon + leaseCostPerDay / galPerDay) * 100) / 100
      : leaseCostPerMonth > 0 && thisMonthGallons > 0
        ? Math.round((avgPricePerGallon + leaseCostPerMonth / thisMonthGallons) * 100) / 100
        : null;

  let daysTo20: number | null = null;
  let targetFillDate: string | null = null;
  if (latest && currentPercent !== null && galPerDay !== null && galPerDay > 0) {
    if (currentPercent <= PROPANE_REORDER_PERCENT) {
      daysTo20 = 0;
      targetFillDate = todayStr;
    } else {
      const galAbove20 =
        percentToGallons(capacity, currentPercent) -
        percentToGallons(capacity, PROPANE_REORDER_PERCENT);
      const daysFromLatest = Math.floor(galAbove20 / galPerDay);
      const elapsedSinceLatest = Math.max(0, daysBetween(latest.date, todayStr));
      daysTo20 = Math.max(0, daysFromLatest - elapsedSinceLatest);
      targetFillDate = addDaysIso(todayStr, daysTo20);
    }
  }

  if (deliveries.length === 0) {
    totalSpend = totalGallonsUsed * avgPricePerGallon;
  }

  return {
    usableCapacity,
    currentPercent,
    currentGallons,
    avgPricePerGallon,
    galPerDay,
    galPerWeek,
    costPerDay,
    fuelCostPerDay,
    leaseCostPerDay,
    leaseCostPerMonth,
    effectivePricePerGallonWithLease,
    daysTo20,
    targetFillDate,
    thisMonthGallons: Math.round(thisMonthGallons * 10) / 10,
    lastMonthGallons: Math.round(lastMonthGallons * 10) / 10,
    thisMonthSpend: Math.round((thisMonthSpend + leaseCostPerMonth) * 100) / 100,
    lastMonthSpend: Math.round((lastMonthSpend + (leaseCostPerMonth > 0 && lastMonthGallons > 0 ? leaseCostPerMonth : 0)) * 100) / 100,
    totalGallonsUsed: Math.round(totalGallonsUsed * 10) / 10,
    totalSpend: Math.round(totalSpend * 100) / 100,
    chartPoints,
    mildWeatherAlert: checkMildWeatherSpike(chartPoints, "gal/day"),
  };
}

export function analyzeCylinder(
  config: CylinderConfig,
  swaps: CylinderSwap[],
  weatherDays: Record<string, DailyWeather> = {},
  todayStr: string = todayIso(),
): CylinderSummary {
  const sorted = [...swaps].sort((a, b) => a.date.localeCompare(b.date));
  const defaultPrice = config.swapPrice > 0 ? config.swapPrice : 76.95;

  const currMonth = monthKey(todayStr);
  const prevMonth = prevMonthKey(todayStr);

  let tanksThisMonth = 0;
  let tanksLastMonth = 0;
  let thisMonthSpend = 0;
  let lastMonthSpend = 0;
  let totalTanks = 0;
  let totalSpend = 0;

  for (const s of sorted) {
    const count = Math.max(1, s.count || 1);
    const spend = count * (s.pricePerTank > 0 ? s.pricePerTank : defaultPrice);
    totalTanks += count;
    totalSpend += spend;
    const mk = monthKey(s.date);
    if (mk === currMonth) {
      tanksThisMonth += count;
      thisMonthSpend += spend;
    } else if (mk === prevMonth) {
      tanksLastMonth += count;
      lastMonthSpend += spend;
    }
  }

  const avgSwapPrice = totalTanks > 0 ? totalSpend / totalTanks : defaultPrice;
  const effectivePricePerGallon =
    Math.round((avgSwapPrice / CYLINDER_40LB_GALLONS) * 100) / 100;

  const chartPoints: ChartPoint[] = [];
  let intervalDaysSum = 0;
  let intervalTanksSum = 0;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    const days = Math.max(1, daysBetween(prev.date, curr.date));
    const count = Math.max(1, curr.count || 1);
    const spend = count * (curr.pricePerTank > 0 ? curr.pricePerTank : defaultPrice);
    const tanksPerDay = count / days;
    const avgTempF = averageTempForRange(weatherDays, prev.date, curr.date);

    intervalDaysSum += days;
    intervalTanksSum += count;

    chartPoints.push({
      id: curr.id,
      date: curr.date,
      label: formatShortDate(curr.date),
      value: count,
      dailyRate: Math.round(tanksPerDay * 1000) / 1000,
      cost: Math.round(spend * 100) / 100,
      avgTempF,
      detail: `${count} cylinder${count > 1 ? "s" : ""} after ${days}d ($${spend.toFixed(2)})`,
    });
  }

  const avgDaysPerTank =
    intervalTanksSum > 0
      ? Math.round((intervalDaysSum / intervalTanksSum) * 10) / 10
      : null;

  const tanksPerWeek =
    avgDaysPerTank !== null && avgDaysPerTank > 0
      ? Math.round((7 / avgDaysPerTank) * 100) / 100
      : null;

  const monthlyPace =
    avgDaysPerTank !== null && avgDaysPerTank > 0
      ? Math.round((30 / avgDaysPerTank) * 10) / 10
      : null;

  const costPerDay =
    avgDaysPerTank !== null && avgDaysPerTank > 0
      ? Math.round((avgSwapPrice / avgDaysPerTank) * 100) / 100
      : null;

  let estimatedNextSwapDate: string | null = null;
  let daysUntilNextSwap: number | null = null;
  const latest = sorted[sorted.length - 1];
  if (latest && avgDaysPerTank !== null) {
    const nextDate = addDaysIso(latest.date, Math.round(avgDaysPerTank * (latest.count || 1)));
    estimatedNextSwapDate = nextDate;
    daysUntilNextSwap = daysBetween(todayStr, nextDate);
  }

  const showUpgradeNudge =
    tanksThisMonth >= 4 || (monthlyPace !== null && monthlyPace >= 4);

  return {
    gallonsPerCylinder: CYLINDER_40LB_GALLONS,
    avgDaysPerTank,
    estimatedNextSwapDate,
    daysUntilNextSwap,
    tanksThisMonth,
    tanksLastMonth,
    tanksPerWeek,
    monthlyPace,
    thisMonthSpend: Math.round(thisMonthSpend * 100) / 100,
    lastMonthSpend: Math.round(lastMonthSpend * 100) / 100,
    costPerDay,
    effectivePricePerGallon,
    totalTanks,
    totalSpend: Math.round(totalSpend * 100) / 100,
    showUpgradeNudge,
    chartPoints,
    mildWeatherAlert: checkMildWeatherSpike(chartPoints, "tanks/day"),
  };
}


export function refillGallons(refill: HundredLbRefill): number {
  const count = Math.max(1, refill.count || 1);
  if (refill.gallons !== undefined && Number.isFinite(refill.gallons) && refill.gallons > 0) {
    return refill.gallons;
  }
  return Math.round(count * CYLINDER_100LB_GALLONS * 10) / 10;
}

export function analyzeHundredLb(
  config: HundredLbConfig,
  refills: HundredLbRefill[],
  weatherDays: Record<string, DailyWeather> = {},
  todayStr: string = todayIso(),
): HundredLbSummary {
  const sorted = [...refills].sort((a, b) => a.date.localeCompare(b.date));
  const defaultPrice = config.refillPrice > 0 ? config.refillPrice : DEFAULT_100LB_REFILL_PRICE;

  const currMonth = monthKey(todayStr);
  const prevMonth = prevMonthKey(todayStr);

  let cylindersThisMonth = 0;
  let cylindersLastMonth = 0;
  let thisMonthSpend = 0;
  let lastMonthSpend = 0;
  let totalCylinders = 0;
  let totalGallons = 0;
  let totalSpend = 0;

  for (const r of sorted) {
    const count = Math.max(1, r.count || 1);
    const spend = r.totalPaid > 0 ? r.totalPaid : count * defaultPrice;
    const gallons = refillGallons(r);
    totalCylinders += count;
    totalGallons += gallons;
    totalSpend += spend;
    const mk = monthKey(r.date);
    if (mk === currMonth) {
      cylindersThisMonth += count;
      thisMonthSpend += spend;
    } else if (mk === prevMonth) {
      cylindersLastMonth += count;
      lastMonthSpend += spend;
    }
  }

  const effectivePricePerGallon =
    totalGallons > 0
      ? Math.round((totalSpend / totalGallons) * 100) / 100
      : Math.round((defaultPrice / CYLINDER_100LB_GALLONS) * 100) / 100;

  const chartPoints: ChartPoint[] = [];
  let intervalDaysSum = 0;
  let intervalCylSum = 0;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    const days = Math.max(1, daysBetween(prev.date, curr.date));
    // The cylinders refilled on this visit replaced what was used since the previous visit.
    const count = Math.max(1, curr.count || 1);
    const spend = curr.totalPaid > 0 ? curr.totalPaid : count * defaultPrice;
    const avgTempF = averageTempForRange(weatherDays, prev.date, curr.date);

    intervalDaysSum += days;
    intervalCylSum += count;

    chartPoints.push({
      id: curr.id,
      date: curr.date,
      label: formatShortDate(curr.date),
      value: count,
      dailyRate: Math.round((count / days) * 1000) / 1000,
      cost: Math.round(spend * 100) / 100,
      avgTempF,
      detail: `${count} × 100-lb refilled after ${days}d (${spend.toFixed(2)})`,
    });
  }

  const avgDaysPerCylinder =
    intervalCylSum > 0 ? Math.round((intervalDaysSum / intervalCylSum) * 10) / 10 : null;

  const cylindersPerWeek =
    avgDaysPerCylinder !== null && avgDaysPerCylinder > 0
      ? Math.round((7 / avgDaysPerCylinder) * 100) / 100
      : null;

  const monthlyPace =
    avgDaysPerCylinder !== null && avgDaysPerCylinder > 0
      ? Math.round((30 / avgDaysPerCylinder) * 10) / 10
      : null;

  const avgPricePerCylinder = totalCylinders > 0 ? totalSpend / totalCylinders : defaultPrice;
  const costPerDay =
    avgDaysPerCylinder !== null && avgDaysPerCylinder > 0
      ? Math.round((avgPricePerCylinder / avgDaysPerCylinder) * 100) / 100
      : null;

  let estimatedNextRefillDate: string | null = null;
  let daysUntilNextRefill: number | null = null;
  const latest = sorted[sorted.length - 1];
  if (latest && avgDaysPerCylinder !== null) {
    const nextDate = addDaysIso(
      latest.date,
      Math.round(avgDaysPerCylinder * Math.max(1, latest.count || 1)),
    );
    estimatedNextRefillDate = nextDate;
    daysUntilNextRefill = daysBetween(todayStr, nextDate);
  }

  const showUpgradeNudge =
    cylindersThisMonth >= 3 || (monthlyPace !== null && monthlyPace >= 3);

  return {
    gallonsPerCylinder: CYLINDER_100LB_GALLONS,
    avgDaysPerCylinder,
    estimatedNextRefillDate,
    daysUntilNextRefill,
    cylindersThisMonth,
    cylindersLastMonth,
    cylindersPerWeek,
    monthlyPace,
    thisMonthSpend: Math.round(thisMonthSpend * 100) / 100,
    lastMonthSpend: Math.round(lastMonthSpend * 100) / 100,
    costPerDay,
    effectivePricePerGallon,
    totalCylinders,
    totalGallons: Math.round(totalGallons * 10) / 10,
    totalSpend: Math.round(totalSpend * 100) / 100,
    showUpgradeNudge,
    chartPoints,
    mildWeatherAlert: checkMildWeatherSpike(chartPoints, "cylinders/day"),
  };
}

/** Check if a proposed new meter reading is lower than the most recent prior reading on or before its date. */
export function isLowerThanPriorReading(
  readings: MeterReading[],
  date: string,
  newReading: number,
): { isLower: boolean; priorReading: number | null; priorDate: string | null } {
  const prior = [...readings]
    .filter((r) => r.date <= date)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!prior) return { isLower: false, priorReading: null, priorDate: null };
  return {
    isLower: newReading < prior.reading,
    priorReading: prior.reading,
    priorDate: prior.date,
  };
}

export function analyzeNaturalGas(
  config: NaturalGasConfig,
  readings: MeterReading[],
  weatherDays: Record<string, DailyWeather> = {},
  todayStr: string = todayIso(),
): NaturalGasSummary {
  const sorted = [...readings].sort((a, b) => a.date.localeCompare(b.date));
  const thermFactor = config.thermFactor > 0 ? config.thermFactor : 1.037;
  const rate = config.ratePerUnit > 0 ? config.ratePerUnit : PIEDMONT_THERM_RATE;
  const baseCharge = Math.max(0, config.baseCharge || 0);

  const currMonth = monthKey(todayStr);
  const prevMonth = prevMonthKey(todayStr);

  const latest = sorted[sorted.length - 1] ?? null;

  const chartPoints: ChartPoint[] = [];
  let totalUnitsUsed = 0;
  let totalSpanDays = 0;
  let thisMonthUnits = 0;
  let lastMonthUnits = 0;
  let usageSinceLast: number | null = null;
  let thermsSinceLast: number | null = null;
  let daysSinceLastInterval: number | null = null;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    const days = Math.max(1, daysBetween(prev.date, curr.date));
    const delta = Math.max(0, curr.reading - prev.reading);
    const therms = config.unit === "CCF" ? delta * thermFactor : delta;
    const cost = delta * rate;
    const dailyRate = delta / days;
    const avgTempF = averageTempForRange(weatherDays, prev.date, curr.date);

    totalUnitsUsed += delta;
    totalSpanDays += days;

    const mk = monthKey(curr.date);
    if (mk === currMonth) thisMonthUnits += delta;
    else if (mk === prevMonth) lastMonthUnits += delta;

    if (i === sorted.length - 1) {
      usageSinceLast = Math.round(delta * 10) / 10;
      thermsSinceLast = Math.round(therms * 10) / 10;
      daysSinceLastInterval = days;
    }

    chartPoints.push({
      id: curr.id,
      date: curr.date,
      label: formatShortDate(curr.date),
      value: Math.round(delta * 10) / 10,
      dailyRate: Math.round(dailyRate * 100) / 100,
      cost: Math.round(cost * 100) / 100,
      avgTempF,
      detail: `${prev.reading} -> ${curr.reading} (+${Math.round(delta * 10) / 10} ${config.unit} in ${days}d)`,
    });
  }

  const recentPoints = chartPoints.slice(-2).filter((p) => p.dailyRate > 0);
  const unitsPerDay =
    recentPoints.length > 0
      ? Math.round(
          (recentPoints.reduce((s, p) => s + p.dailyRate, 0) / recentPoints.length) *
            100,
        ) / 100
      : totalSpanDays > 0 && totalUnitsUsed > 0
        ? Math.round((totalUnitsUsed / totalSpanDays) * 100) / 100
        : null;

  const thermsPerDay =
    unitsPerDay !== null
      ? Math.round(
          (config.unit === "CCF" ? unitsPerDay * thermFactor : unitsPerDay) * 100,
        ) / 100
      : null;

  const costPerDay =
    unitsPerDay !== null ? Math.round(unitsPerDay * rate * 100) / 100 : null;

  const thisMonthCost = Math.round(thisMonthUnits * rate * 100) / 100;
  const lastMonthCost = Math.round(lastMonthUnits * rate * 100) / 100;

  const estimatedBillSoFar =
    thisMonthUnits > 0 ? Math.round((thisMonthCost + baseCharge) * 100) / 100 : null;

  const projected30DayBill =
    unitsPerDay !== null
      ? Math.round((unitsPerDay * 30 * rate + baseCharge) * 100) / 100
      : null;

  return {
    latestReading: latest ? latest.reading : null,
    latestDate: latest ? latest.date : null,
    usageSinceLast,
    thermsSinceLast,
    daysSinceLastInterval,
    unitsPerDay,
    thermsPerDay,
    costPerDay,
    thisMonthUnits: Math.round(thisMonthUnits * 10) / 10,
    lastMonthUnits: Math.round(lastMonthUnits * 10) / 10,
    thisMonthCost,
    lastMonthCost,
    estimatedBillSoFar,
    projected30DayBill,
    totalUnitsUsed: Math.round(totalUnitsUsed * 10) / 10,
    totalEstimatedCost: Math.round(totalUnitsUsed * rate * 100) / 100,
    chartPoints,
    mildWeatherAlert: checkMildWeatherSpike(chartPoints, `${config.unit}/day`),
  };
}
