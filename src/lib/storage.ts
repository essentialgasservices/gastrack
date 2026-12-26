import type { DailyWeather, GasTrackState, WeatherCache } from "./types";
import { addDaysIso, todayIso } from "./calculations";
import {
  LEGACY_NG_BASE,
  LEGACY_NG_RATE,
  LEGACY_PROPANE_PRICE,
  NC_PROPANE_AVG_PRICE,
  PIEDMONT_MONTHLY_BASE,
  PIEDMONT_THERM_RATE,
} from "./ncRates";
import { NC_ZIP_PRESETS, saveWeatherCache } from "./weather";

export const STATE_STORAGE_KEY = "gastrack:state:v1";


function migratePropanePrice(value: unknown, base: GasTrackState): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return base.propaneConfig.defaultPricePerGallon;
  if (n === LEGACY_PROPANE_PRICE) return NC_PROPANE_AVG_PRICE;
  return n;
}

function migrateNgRate(
  ng: GasTrackState["ngConfig"] | undefined,
  base: GasTrackState,
): number {
  const n = Number(ng?.ratePerUnit);
  if (!Number.isFinite(n) || n <= 0) return base.ngConfig.ratePerUnit;
  if (n === LEGACY_NG_RATE && Number(ng?.baseCharge) === LEGACY_NG_BASE) {
    // Old placeholder. If they log in CCF, convert the therm benchmark to $/CCF.
    if (ng?.unit === "CCF") {
      const factor = Number(ng.thermFactor) > 0 ? Number(ng.thermFactor) : 1.037;
      return Math.round(PIEDMONT_THERM_RATE * factor * 100) / 100;
    }
    return PIEDMONT_THERM_RATE;
  }
  return n;
}

function migrateNgBase(
  ng: GasTrackState["ngConfig"] | undefined,
  base: GasTrackState,
): number {
  const n = Number(ng?.baseCharge);
  if (!Number.isFinite(n) || n < 0) return base.ngConfig.baseCharge;
  if (n === LEGACY_NG_BASE && Number(ng?.ratePerUnit) === LEGACY_NG_RATE) {
    return PIEDMONT_MONTHLY_BASE;
  }
  return n;
}

export function createDefaultState(): GasTrackState {
  return {
    version: 1,
    mode: "propane",
    homeName: "",
    zip: "28425",
    propaneConfig: {
      tankCapacity: 500,
      defaultPricePerGallon: NC_PROPANE_AVG_PRICE,
      leaseBilling: "own",
      leaseAmount: 0,
    },
    cylinderConfig: {
      swapPrice: 76.95,
    },
    hundredLbConfig: {
      refillPrice: 85,
    },
    ngConfig: {
      unit: "Therms",
      thermFactor: 1.037,
      ratePerUnit: PIEDMONT_THERM_RATE,
      baseCharge: PIEDMONT_MONTHLY_BASE,
    },
    propaneEntries: [],
    cylinderSwaps: [],
    hundredLbRefills: [],
    meterReadings: [],
    sampleLoaded: false,
  };
}

export function loadState(): GasTrackState {
  const base = createDefaultState();
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GasTrackState>;
    return stripSampleEntries(normalizeState(parsed));
  } catch {
    return base;
  }
}

function isSampleId(id: unknown): boolean {
  return typeof id === "string" && id.startsWith("sample-");
}

/** Drop demo rows left over from the old Load Sample History button, keeping anything the homeowner entered. */
export function stripSampleEntries(state: GasTrackState): GasTrackState {
  const homeName =
    state.sampleLoaded && state.homeName === "Sample Home — Burgaw, NC" ? "" : state.homeName;
  return {
    ...state,
    homeName,
    propaneEntries: state.propaneEntries.filter((e) => !isSampleId(e.id)),
    cylinderSwaps: state.cylinderSwaps.filter((s) => !isSampleId(s.id)),
    hundredLbRefills: state.hundredLbRefills.filter((r) => !isSampleId(r.id)),
    meterReadings: state.meterReadings.filter((r) => !isSampleId(r.id)),
    sampleLoaded: false,
  };
}

export function normalizeState(parsed: Partial<GasTrackState>): GasTrackState {
  const base = createDefaultState();
  const mode =
    parsed.mode === "propane" ||
    parsed.mode === "cylinder" ||
    parsed.mode === "cylinder_100" ||
    parsed.mode === "natural_gas"
      ? parsed.mode
      : base.mode;
  return {
    version: 1,
    mode,
    homeName: typeof parsed.homeName === "string" ? parsed.homeName : "",
    zip:
      typeof parsed.zip === "string" && /^\d{5}$/.test(parsed.zip.trim())
        ? parsed.zip.trim()
        : base.zip,
    propaneConfig: {
      tankCapacity:
        Number(parsed.propaneConfig?.tankCapacity) > 0
          ? Number(parsed.propaneConfig?.tankCapacity)
          : base.propaneConfig.tankCapacity,
      defaultPricePerGallon: migratePropanePrice(parsed.propaneConfig?.defaultPricePerGallon, base),
      leaseBilling:
        parsed.propaneConfig?.leaseBilling === "annual" ||
        parsed.propaneConfig?.leaseBilling === "monthly"
          ? parsed.propaneConfig.leaseBilling
          : "own",
      leaseAmount:
        Number(parsed.propaneConfig?.leaseAmount) > 0
          ? Number(parsed.propaneConfig?.leaseAmount)
          : 0,
    },
    cylinderConfig: {
      swapPrice:
        Number(parsed.cylinderConfig?.swapPrice) > 0
          ? Number(parsed.cylinderConfig?.swapPrice)
          : base.cylinderConfig.swapPrice,
    },
    hundredLbConfig: {
      refillPrice:
        Number(parsed.hundredLbConfig?.refillPrice) > 0
          ? Number(parsed.hundredLbConfig?.refillPrice)
          : base.hundredLbConfig.refillPrice,
    },
    ngConfig: {
      unit:
        parsed.ngConfig?.unit === "Therms"
          ? "Therms"
          : parsed.ngConfig?.unit === "CCF"
            ? "CCF"
            : base.ngConfig.unit,
      thermFactor:
        Number(parsed.ngConfig?.thermFactor) > 0
          ? Number(parsed.ngConfig?.thermFactor)
          : base.ngConfig.thermFactor,
      ratePerUnit: migrateNgRate(parsed.ngConfig, base),
      baseCharge: migrateNgBase(parsed.ngConfig, base),
    },
    propaneEntries: Array.isArray(parsed.propaneEntries)
      ? parsed.propaneEntries.filter(
          (e) => e && typeof e.date === "string" && Number.isFinite(Number(e.percent)),
        )
      : [],
    cylinderSwaps: Array.isArray(parsed.cylinderSwaps)
      ? parsed.cylinderSwaps.filter(
          (s) => s && typeof s.date === "string" && Number.isFinite(Number(s.pricePerTank)),
        )
      : [],
    hundredLbRefills: Array.isArray(parsed.hundredLbRefills)
      ? parsed.hundredLbRefills.filter(
          (r) => r && typeof r.date === "string" && Number.isFinite(Number(r.totalPaid)),
        )
      : [],
    meterReadings: Array.isArray(parsed.meterReadings)
      ? parsed.meterReadings.filter(
          (r) => r && typeof r.date === "string" && Number.isFinite(Number(r.reading)),
        )
      : [],
    sampleLoaded: Boolean(parsed.sampleLoaded),
  };
}

export function saveState(state: GasTrackState): void {
  try {
    localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportStateJson(state: GasTrackState): string {
  return JSON.stringify(
    {
      app: "GasTrack",
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2,
  );
}

export function importStateJson(jsonText: string): GasTrackState | null {
  try {
    const parsed = JSON.parse(jsonText);
    const payload = parsed?.data && typeof parsed.data === "object" ? parsed.data : parsed;
    if (!payload || typeof payload !== "object") return null;
    if (
      !Array.isArray(payload.propaneEntries) &&
      !Array.isArray(payload.cylinderSwaps) &&
      !Array.isArray(payload.meterReadings) &&
      !Array.isArray(payload.hundredLbRefills)
    ) {
      return null;
    }
    return normalizeState(payload as Partial<GasTrackState>);
  } catch {
    return null;
  }
}

/**
 * Builds a realistic Burgaw, NC sample history relative to today across all 4 modes
 * plus matching sample weather so Chris & homeowners can immediately test charts,
 * cost cards, weather overlays, and the 40-lb upgrade nudge even offline.
 */
export function buildSampleData(
  currentMode: GasTrackState["mode"],
  todayStr: string = todayIso(),
): { state: GasTrackState; weather: WeatherCache } {
  const d = (offset: number) => addDaysIso(todayStr, offset);

  const state: GasTrackState = {
    version: 1,
    mode: currentMode,
    homeName: "Sample Home — Burgaw, NC",
    zip: "28425",
    propaneConfig: {
      tankCapacity: 500,
      defaultPricePerGallon: NC_PROPANE_AVG_PRICE,
      leaseBilling: "own",
      leaseAmount: 0,
    },
    cylinderConfig: {
      swapPrice: 76.95,
    },
    hundredLbConfig: {
      refillPrice: 85,
    },
    ngConfig: {
      unit: "Therms",
      thermFactor: 1.037,
      ratePerUnit: PIEDMONT_THERM_RATE,
      baseCharge: PIEDMONT_MONTHLY_BASE,
    },
    propaneEntries: [
      { id: "sample-p1", date: d(-48), kind: "delivery", percent: 80, gallons: 245, pricePerGallon: 3.15, note: "Fall bobtail fill" },
      { id: "sample-p2", date: d(-35), kind: "gauge", percent: 68, note: "Mild November week" },
      { id: "sample-p3", date: d(-21), kind: "gauge", percent: 51, note: "First cold snap" },
      { id: "sample-p4", date: d(-9), kind: "gauge", percent: 34, note: "Chilly nights, furnace running" },
      { id: "sample-p5", date: d(-1), kind: "gauge", percent: 26, note: "Getting close to 20% reorder" },
    ],
    cylinderSwaps: [
      { id: "sample-c1", date: d(-35), count: 1, pricePerTank: 76.95, note: "At-home swap" },
      { id: "sample-c2", date: d(-27), count: 1, pricePerTank: 76.95, note: "Primary cylinder" },
      { id: "sample-c3", date: d(-19), count: 1, pricePerTank: 76.95, note: "Cold week swap" },
      { id: "sample-c4", date: d(-12), count: 1, pricePerTank: 76.95, note: "Fireplace + logs running" },
      { id: "sample-c5", date: d(-5), count: 1, pricePerTank: 76.95, note: "Weekly swap" },
    ],
    hundredLbRefills: [
      { id: "sample-h1", date: d(-46), count: 1, totalPaid: 85, gallons: 23.6, note: "Refilled at local station" },
      { id: "sample-h2", date: d(-35), count: 1, totalPaid: 85, note: "Grill + water heater" },
      { id: "sample-h3", date: d(-24), count: 1, totalPaid: 88, gallons: 22.8, note: "Colder stretch" },
      { id: "sample-h4", date: d(-14), count: 1, totalPaid: 85, note: "Hauled in for refill" },
      { id: "sample-h5", date: d(-4), count: 1, totalPaid: 85, note: "Space heater running" },
    ],
    meterReadings: [
      { id: "sample-n1", date: d(-42), reading: 4120, note: "Starting Honeywell LCD reading" },
      { id: "sample-n2", date: d(-30), reading: 4148, note: "Mild weather check" },
      { id: "sample-n3", date: d(-18), reading: 4192, note: "Colder nights" },
      { id: "sample-n4", date: d(-8), reading: 4236, note: "Mid-month check" },
      { id: "sample-n5", date: d(-1), reading: 4265, note: "Weekly check before bill" },
    ],
    sampleLoaded: true,
  };

  // Sample Burgaw, NC daily temps matching the narrative (mild early, colder recently)
  const days: Record<string, DailyWeather> = {};
  for (let offset = -55; offset <= 0; offset++) {
    const iso = d(offset);
    let meanF = 58;
    if (offset >= -35 && offset < -21) meanF = 50;
    else if (offset >= -21 && offset < -9) meanF = 43;
    else if (offset >= -9) meanF = 46;
    days[iso] = {
      date: iso,
      meanF,
      minF: meanF - 9,
      maxF: meanF + 10,
    };
  }

  const preset = NC_ZIP_PRESETS["28425"]!;
  const weather: WeatherCache = {
    zip: preset.zip,
    cityLabel: preset.cityLabel,
    lat: preset.lat,
    lon: preset.lon,
    updatedAt: new Date().toISOString(),
    days,
  };
  saveWeatherCache(weather);
  return { state, weather };
}
