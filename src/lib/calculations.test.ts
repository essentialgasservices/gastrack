import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CYLINDER_40LB_GALLONS,
  CYLINDER_100LB_GALLONS,
  analyzeCylinder,
  analyzeHundredLb,
  analyzeNaturalGas,
  analyzePropane,
  checkMildWeatherSpike,
  isLowerThanPriorReading,
  percentToGallons,
  tankUsableGallons,
} from "./calculations.ts";
import {
  buildSampleData,
  createDefaultState,
  exportStateJson,
  importStateJson,
  loadState,
  normalizeState,
  saveState,
} from "./storage.ts";
import {
  NC_PROPANE_AVG_PRICE,
  PIEDMONT_MONTHLY_BASE,
  PIEDMONT_THERM_RATE,
} from "./ncRates.ts";
import { propaneLeaseCosts } from "./calculations.ts";
import type { ChartPoint, DailyWeather } from "./types.ts";

function makeWeather(entries: Array<[string, number]>): Record<string, DailyWeather> {
  const out: Record<string, DailyWeather> = {};
  for (const [date, meanF] of entries) {
    out[date] = { date, meanF, minF: meanF - 8, maxF: meanF + 8 };
  }
  return out;
}

describe("Propane Tank (Bobtail) calculations", () => {
  it("handles 80% max-fill rule and percent-to-gallons math", () => {
    assert.equal(tankUsableGallons(500), 400);
    assert.equal(tankUsableGallons(250), 200);
    assert.equal(tankUsableGallons(120), 96);
    assert.equal(percentToGallons(500, 80), 400);
    assert.equal(percentToGallons(500, 20), 100);
    assert.equal(percentToGallons(500, 50), 250);
  });

  it("computes burn rate, cost/day, and days-until-20% from gauge checks & deliveries", () => {
    const entries = [
      { id: "1", date: "2026-11-01", kind: "delivery" as const, percent: 80, gallons: 250, pricePerGallon: 3.2 },
      { id: "2", date: "2026-11-11", kind: "gauge" as const, percent: 70 }, // 50 gal in 10d = 5 gal/day
      { id: "3", date: "2026-11-21", kind: "gauge" as const, percent: 60 }, // 50 gal in 10d = 5 gal/day
    ];
    const summary = analyzePropane(
      { tankCapacity: 500, defaultPricePerGallon: 3.25 },
      entries,
      {},
      "2026-11-21",
    );
    assert.equal(summary.usableCapacity, 400);
    assert.equal(summary.currentPercent, 60);
    assert.equal(summary.currentGallons, 300);
    assert.equal(summary.avgPricePerGallon, 3.2);
    assert.equal(summary.galPerDay, 5);
    assert.equal(summary.galPerWeek, 35);
    assert.equal(summary.costPerDay, 16);
    // 60% -> 20% = 200 gal / 5 gal/day = 40 days
    assert.equal(summary.daysTo20, 40);
    assert.equal(summary.targetFillDate, "2026-12-31");
  });

  it("calculates burn correctly across a delivery entry", () => {
    const entries = [
      { id: "1", date: "2026-12-01", kind: "gauge" as const, percent: 50 }, // 250 gal
      // Used 100 gal down to 150 gal (30%), then delivered 250 gal up to 400 gal (80%)
      { id: "2", date: "2026-12-11", kind: "delivery" as const, percent: 80, gallons: 250, pricePerGallon: 3.0 },
    ];
    const summary = analyzePropane(
      { tankCapacity: 500, defaultPricePerGallon: 3.25 },
      entries,
      {},
      "2026-12-11",
    );
    assert.equal(summary.totalGallonsUsed, 100);
    assert.equal(summary.galPerDay, 10);
    assert.equal(summary.thisMonthSpend, 750);
  });
});

describe("40-lb Cylinder Exchange calculations", () => {
  it("computes effective $/gal, avg days/tank, monthly pace, and 4+/mo upgrade nudge", () => {
    assert.equal(CYLINDER_40LB_GALLONS, 9.4);
    const swaps = [
      { id: "c1", date: "2026-12-01", count: 1, pricePerTank: 76.95 },
      { id: "c2", date: "2026-12-08", count: 1, pricePerTank: 76.95 },
      { id: "c3", date: "2026-12-15", count: 1, pricePerTank: 76.95 },
      { id: "c4", date: "2026-12-22", count: 1, pricePerTank: 76.95 },
    ];
    const summary = analyzeCylinder({ swapPrice: 76.95 }, swaps, {}, "2026-12-22");
    assert.equal(summary.avgDaysPerTank, 7);
    assert.equal(summary.tanksThisMonth, 4);
    assert.equal(summary.tanksPerWeek, 1);
    assert.equal(summary.monthlyPace, 4.3);
    assert.equal(summary.effectivePricePerGallon, 8.19);
    assert.equal(summary.estimatedNextSwapDate, "2026-12-29");
    assert.equal(summary.showUpgradeNudge, true);
  });

  it("does not trigger upgrade nudge for light seasonal use", () => {
    const swaps = [
      { id: "c1", date: "2026-11-01", count: 1, pricePerTank: 76.95 },
      { id: "c2", date: "2026-12-01", count: 1, pricePerTank: 76.95 },
    ];
    const summary = analyzeCylinder({ swapPrice: 76.95 }, swaps, {}, "2026-12-10");
    assert.equal(summary.avgDaysPerTank, 30);
    assert.equal(summary.monthlyPace, 1);
    assert.equal(summary.showUpgradeNudge, false);
  });
});

describe("Natural Gas Meter calculations", () => {
  it("computes CCF delta, therm conversion, projected 30-day bill, and lower-reading guard", () => {
    const readings = [
      { id: "n1", date: "2026-12-01", reading: 1000 },
      { id: "n2", date: "2026-12-11", reading: 1040 }, // +40 CCF in 10d = 4 CCF/day
      { id: "n3", date: "2026-12-21", reading: 1080 }, // +40 CCF in 10d = 4 CCF/day
    ];
    const summary = analyzeNaturalGas(
      { unit: "CCF", thermFactor: 1.037, ratePerUnit: 1.45, baseCharge: 12 },
      readings,
      {},
      "2026-12-21",
    );
    assert.equal(summary.usageSinceLast, 40);
    assert.equal(summary.thermsSinceLast, 41.5);
    assert.equal(summary.unitsPerDay, 4);
    assert.equal(summary.thisMonthUnits, 80);
    // 80 * 1.45 = 116, + $12 base = $128
    assert.equal(summary.estimatedBillSoFar, 128);
    // 4 * 30 * 1.45 + 12 = 174 + 12 = 186
    assert.equal(summary.projected30DayBill, 186);

    const checkLow = isLowerThanPriorReading(readings, "2026-12-25", 1075);
    assert.equal(checkLow.isLower, true);
    assert.equal(checkLow.priorReading, 1080);

    const checkOk = isLowerThanPriorReading(readings, "2026-12-25", 1095);
    assert.equal(checkOk.isLower, false);
  });
});

describe("Mild-weather usage-spike safety alert", () => {
  it("flags >40% jump when weather stayed mild", () => {
    const points: ChartPoint[] = [
      { id: "1", date: "2026-11-15", label: "Nov 15", value: 20, dailyRate: 2.0, cost: 64, avgTempF: 58, detail: "" },
      { id: "2", date: "2026-11-25", label: "Nov 25", value: 20, dailyRate: 2.0, cost: 64, avgTempF: 56, detail: "" },
      { id: "3", date: "2026-12-05", label: "Dec 5", value: 36, dailyRate: 3.6, cost: 115, avgTempF: 60, detail: "" },
    ];
    const alert = checkMildWeatherSpike(points, "gal/day");
    assert.ok(alert);
    assert.equal(alert.percentIncrease, 80);
    assert.equal(alert.recentAvgTempF, 60);
  });

  it("does NOT flag a jump caused by a genuine cold snap", () => {
    const points: ChartPoint[] = [
      { id: "1", date: "2026-11-15", label: "Nov 15", value: 20, dailyRate: 2.0, cost: 64, avgTempF: 62, detail: "" },
      { id: "2", date: "2026-11-25", label: "Nov 25", value: 45, dailyRate: 4.5, cost: 144, avgTempF: 36, detail: "" },
    ];
    const alert = checkMildWeatherSpike(points, "gal/day");
    assert.equal(alert, null);
  });

  it("integrates weather dates into propane summary", () => {
    const weather = makeWeather([
      ["2026-12-02", 62],
      ["2026-12-03", 62],
      ["2026-12-12", 64],
      ["2026-12-13", 64],
    ]);
    const entries = [
      { id: "1", date: "2026-12-01", kind: "gauge" as const, percent: 80 },
      { id: "2", date: "2026-12-10", kind: "gauge" as const, percent: 76 }, // 20 gal / 9d = 2.22 gal/day
      { id: "3", date: "2026-12-19", kind: "gauge" as const, percent: 66 }, // 50 gal / 9d = 5.56 gal/day
    ];
    const summary = analyzePropane(
      { tankCapacity: 500, defaultPricePerGallon: 3.2 },
      entries,
      weather,
      "2026-12-19",
    );
    assert.ok(summary.mildWeatherAlert);
    assert.ok(summary.mildWeatherAlert.percentIncrease >= 100);
  });
});

describe("Storage, JSON export/import, and sample data", () => {
  it("persists to localStorage and round-trips JSON export/import cleanly", () => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };

    const { state: sample } = buildSampleData("propane", "2026-12-26");
    assert.equal(sample.sampleLoaded, true);
    assert.ok(sample.propaneEntries.length >= 4);
    assert.ok(sample.cylinderSwaps.length >= 4);
    assert.ok(sample.meterReadings.length >= 4);

    const real = {
      ...createDefaultState(),
      homeName: "Burgaw home",
      propaneEntries: [
        { id: "p-real", date: "2026-12-20", kind: "gauge" as const, percent: 55 },
      ],
    };
    saveState(real);
    const loaded = loadState();
    assert.equal(loaded.homeName, "Burgaw home");
    assert.equal(loaded.propaneEntries.length, 1);

    const exported = exportStateJson(loaded);
    const reimported = importStateJson(exported);
    assert.ok(reimported);
    assert.equal(reimported.zip, "28425");
    assert.equal(reimported.propaneEntries.length, 1);

    // Invalid JSON rejected gracefully
    assert.equal(importStateJson("not json"), null);
    assert.equal(importStateJson("{}"), null);

    // Clear back to default
    const fresh = createDefaultState();
    saveState(fresh);
    assert.equal(loadState().propaneEntries.length, 0);
  });
});

describe("100-lb Cylinder refill calculations", () => {
  it("uses 23.6 gal per 100-lb cylinder and computes effective $/gal", () => {
    assert.equal(CYLINDER_100LB_GALLONS, 23.6);
    const refills = [
      { id: "h1", date: "2026-12-01", count: 1, totalPaid: 85 },
      { id: "h2", date: "2026-12-11", count: 1, totalPaid: 85 },
    ];
    const summary = analyzeHundredLb({ refillPrice: 85 }, refills, {}, "2026-12-11");
    // 170 / 47.2 gal = 3.601... -> 3.60
    assert.equal(summary.effectivePricePerGallon, 3.6);
    assert.equal(summary.totalGallons, 47.2);
    assert.equal(summary.avgDaysPerCylinder, 10);
    assert.equal(summary.estimatedNextRefillDate, "2026-12-21");
  });

  it("uses actual gallons when the homeowner knows them", () => {
    const refills = [
      { id: "h1", date: "2026-11-01", count: 1, totalPaid: 80, gallons: 20 },
      { id: "h2", date: "2026-11-21", count: 1, totalPaid: 80, gallons: 20 },
    ];
    const summary = analyzeHundredLb({ refillPrice: 85 }, refills, {}, "2026-11-21");
    assert.equal(summary.totalGallons, 40);
    assert.equal(summary.effectivePricePerGallon, 4);
  });

  it("triggers the permanent-tank nudge at 3+ cylinders a month and not for light use", () => {
    const heavy = [
      { id: "h1", date: "2026-12-01", count: 1, totalPaid: 85 },
      { id: "h2", date: "2026-12-11", count: 1, totalPaid: 85 },
      { id: "h3", date: "2026-12-21", count: 1, totalPaid: 85 },
    ];
    const heavySummary = analyzeHundredLb({ refillPrice: 85 }, heavy, {}, "2026-12-21");
    assert.equal(heavySummary.cylindersThisMonth, 3);
    assert.equal(heavySummary.showUpgradeNudge, true);

    const light = [
      { id: "h1", date: "2026-10-01", count: 1, totalPaid: 85 },
      { id: "h2", date: "2026-12-01", count: 1, totalPaid: 85 },
    ];
    const lightSummary = analyzeHundredLb({ refillPrice: 85 }, light, {}, "2026-12-05");
    assert.equal(lightSummary.avgDaysPerCylinder, 61);
    assert.equal(lightSummary.showUpgradeNudge, false);
  });

  it("flags a mild-weather spike in 100-lb refill pace", () => {
    const weather: Record<string, { date: string; meanF: number; minF: number; maxF: number }> = {};
    for (let day = 1; day <= 28; day++) {
      const iso = `2026-11-${String(day).padStart(2, "0")}`;
      weather[iso] = { date: iso, meanF: 60, minF: 52, maxF: 68 };
    }
    const refills = [
      { id: "h1", date: "2026-11-01", count: 1, totalPaid: 85 },
      { id: "h2", date: "2026-11-15", count: 1, totalPaid: 85 }, // 14 days
      { id: "h3", date: "2026-11-21", count: 1, totalPaid: 85 }, // 6 days, much faster, still mild
    ];
    const summary = analyzeHundredLb({ refillPrice: 85 }, refills, weather, "2026-11-21");
    assert.ok(summary.mildWeatherAlert);
  });
});

describe("v1.0.0 storage backward compatibility", () => {
  it("loads v1.0.0 saved data that has no 100-lb fields", () => {
    const v1 = {
      version: 1,
      mode: "cylinder",
      homeName: "Old phone",
      zip: "28425",
      propaneConfig: { tankCapacity: 500, defaultPricePerGallon: 3.19 },
      cylinderConfig: { swapPrice: 76.95 },
      ngConfig: { unit: "CCF", thermFactor: 1.037, ratePerUnit: 1.45, baseCharge: 12 },
      propaneEntries: [],
      cylinderSwaps: [
        { id: "c1", date: "2026-12-01", count: 1, pricePerTank: 76.95 },
      ],
      meterReadings: [],
      sampleLoaded: false,
    };
    const normalized = normalizeState(v1 as any);
    assert.equal(normalized.mode, "cylinder");
    assert.equal(normalized.cylinderSwaps.length, 1);
    assert.equal(normalized.homeName, "Old phone");
    assert.deepEqual(normalized.hundredLbRefills, []);
    assert.equal(normalized.hundredLbConfig.refillPrice, 85);
  });

  it("round-trips 100-lb settings and refills through JSON export/import", () => {
    const { state: sample } = buildSampleData("cylinder_100", "2026-12-26");
    assert.equal(sample.mode, "cylinder_100");
    assert.ok(sample.hundredLbRefills.length >= 4);
    const imported = importStateJson(exportStateJson(sample));
    assert.ok(imported);
    assert.equal(imported.mode, "cylinder_100");
    assert.equal(imported.hundredLbRefills.length, sample.hundredLbRefills.length);
    assert.equal(imported.hundredLbConfig.refillPrice, 85);
  });
});

describe("Clean start and sample-data migration", () => {
  it("starts with zero entries in all 4 modes", () => {
    const fresh = createDefaultState();
    assert.equal(fresh.propaneEntries.length, 0);
    assert.equal(fresh.cylinderSwaps.length, 0);
    assert.equal(fresh.hundredLbRefills.length, 0);
    assert.equal(fresh.meterReadings.length, 0);
    assert.equal(fresh.sampleLoaded, false);
  });

  it("clears leftover sample rows on load but keeps real entries", () => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    const { state: sample } = buildSampleData("propane", "2026-12-26");
    sample.propaneEntries.push({
      id: "p-real-2",
      date: "2026-12-24",
      kind: "gauge",
      percent: 48,
    });
    sample.sampleLoaded = false;
    saveState(sample);
    const loaded = loadState();
    assert.equal(loaded.propaneEntries.length, 1);
    assert.equal(loaded.propaneEntries[0]?.id, "p-real-2");
    assert.equal(loaded.cylinderSwaps.length, 0);
    assert.equal(loaded.hundredLbRefills.length, 0);
    assert.equal(loaded.meterReadings.length, 0);
    assert.equal(loaded.sampleLoaded, false);
  });
});

describe("Propane tank lease fee", () => {
  const baseConfig = {
    tankCapacity: 500,
    defaultPricePerGallon: 3.75,
    leaseBilling: "own" as const,
    leaseAmount: 0,
  };
  const entries = [
    { id: "1", date: "2026-12-01", kind: "gauge" as const, percent: 80 },
    { id: "2", date: "2026-12-11", kind: "gauge" as const, percent: 70 }, // 50 gal / 10d = 5 gal/day
  ];

  it("adds nothing when the homeowner owns the tank", () => {
    const lease = propaneLeaseCosts(baseConfig);
    assert.equal(lease.leaseCostPerDay, 0);
    assert.equal(lease.leaseCostPerMonth, 0);
    const summary = analyzePropane(baseConfig, entries, {}, "2026-12-11");
    assert.equal(summary.fuelCostPerDay, Math.round(5 * 3.75 * 100) / 100);
    assert.equal(summary.costPerDay, summary.fuelCostPerDay);
    assert.equal(summary.leaseCostPerDay, 0);
  });

  it("spreads an annual lease across days and months", () => {
    const config = { ...baseConfig, leaseBilling: "annual" as const, leaseAmount: 120 };
    const lease = propaneLeaseCosts(config);
    assert.equal(lease.leaseCostPerMonth, 10);
    assert.equal(lease.leaseCostPerDay, Math.round((120 / 365) * 100) / 100);
    const summary = analyzePropane(config, entries, {}, "2026-12-11");
    assert.equal(summary.leaseCostPerDay, lease.leaseCostPerDay);
    assert.equal(
      summary.costPerDay,
      Math.round(((summary.fuelCostPerDay ?? 0) + lease.leaseCostPerDay) * 100) / 100,
    );
    assert.ok(summary.effectivePricePerGallonWithLease !== null);
    assert.ok(summary.effectivePricePerGallonWithLease > summary.avgPricePerGallon);
    assert.equal(summary.thisMonthSpend, Math.round((summary.thisMonthGallons * summary.avgPricePerGallon + 10) * 100) / 100);
  });

  it("spreads a monthly lease across days", () => {
    const config = { ...baseConfig, leaseBilling: "monthly" as const, leaseAmount: 15 };
    const lease = propaneLeaseCosts(config);
    assert.equal(lease.leaseCostPerMonth, 15);
    assert.equal(lease.leaseCostPerDay, Math.round(((15 * 12) / 365) * 100) / 100);
    const summary = analyzePropane(config, entries, {}, "2026-12-11");
    assert.equal(summary.costPerDay, Math.round(((summary.fuelCostPerDay ?? 0) + lease.leaseCostPerDay) * 100) / 100);
  });
});

describe("NC benchmark defaults and v1.1.1 compatibility", () => {
  it("uses the Dec 2026 NC propane and Piedmont benchmarks", () => {
    assert.equal(NC_PROPANE_AVG_PRICE, 3.75);
    assert.equal(PIEDMONT_THERM_RATE, 1.9);
    assert.equal(PIEDMONT_MONTHLY_BASE, 10);
    const fresh = createDefaultState();
    assert.equal(fresh.propaneConfig.defaultPricePerGallon, 3.75);
    assert.equal(fresh.propaneConfig.leaseBilling, "own");
    assert.equal(fresh.propaneConfig.leaseAmount, 0);
    assert.equal(fresh.ngConfig.ratePerUnit, 1.9);
    assert.equal(fresh.ngConfig.baseCharge, 10);
    assert.equal(fresh.ngConfig.unit, "Therms");
  });

  it("loads v1.1.1 data, migrates old placeholder rates, and keeps a custom rate", () => {
    const old = normalizeState({
      mode: "propane",
      propaneConfig: { tankCapacity: 500, defaultPricePerGallon: 3.19 },
      ngConfig: { unit: "CCF", thermFactor: 1.037, ratePerUnit: 1.45, baseCharge: 12 },
      propaneEntries: [{ id: "p-real", date: "2026-12-01", kind: "gauge", percent: 60 }],
    } as any);
    assert.equal(old.propaneConfig.defaultPricePerGallon, 3.75);
    assert.equal(old.propaneConfig.leaseBilling, "own");
    assert.equal(old.ngConfig.baseCharge, 10);
    assert.equal(old.ngConfig.unit, "CCF");
    assert.equal(old.ngConfig.ratePerUnit, Math.round(1.9 * 1.037 * 100) / 100);
    assert.equal(old.propaneEntries.length, 1);

    const custom = normalizeState({
      propaneConfig: {
        tankCapacity: 250,
        defaultPricePerGallon: 3.42,
        leaseBilling: "annual",
        leaseAmount: 120,
      },
      ngConfig: { unit: "Therms", thermFactor: 1.037, ratePerUnit: 2.1, baseCharge: 11 },
    } as any);
    assert.equal(custom.propaneConfig.defaultPricePerGallon, 3.42);
    assert.equal(custom.propaneConfig.leaseBilling, "annual");
    assert.equal(custom.propaneConfig.leaseAmount, 120);
    assert.equal(custom.ngConfig.ratePerUnit, 2.1);
    assert.equal(custom.ngConfig.baseCharge, 11);
  });
});
