export type FuelMode = "propane" | "cylinder" | "cylinder_100" | "natural_gas";

export type PropaneEntryKind = "gauge" | "delivery";

export interface PropaneEntry {
  id: string;
  date: string; // YYYY-MM-DD
  kind: PropaneEntryKind;
  percent: number; // 0..100 (gauge reading; for delivery, ending % after fill)
  gallons?: number; // gallons delivered (when kind === "delivery")
  pricePerGallon?: number; // $/gal (when kind === "delivery")
  note?: string;
}

export type LeaseBilling = "own" | "annual" | "monthly";

export interface PropaneConfig {
  tankCapacity: number; // water capacity in gallons: 120, 250, 500, 1000, or custom
  defaultPricePerGallon: number;
  leaseBilling?: LeaseBilling;
  leaseAmount?: number; // $ per year or $ per month, depending on leaseBilling
}

export interface CylinderSwap {
  id: string;
  date: string; // YYYY-MM-DD
  count: number; // number of 40-lb cylinders swapped (usually 1 or 2)
  pricePerTank: number; // $ per cylinder swap
  note?: string;
}

export interface CylinderConfig {
  swapPrice: number; // default $76.95
}

/** A refill of customer-owned 100-lb propane cylinders (not an exchange). */
export interface HundredLbRefill {
  id: string;
  date: string; // YYYY-MM-DD
  count: number; // number of 100-lb cylinders refilled
  totalPaid: number; // total $ paid for this refill visit
  gallons?: number; // actual gallons filled, if known; otherwise count × 23.6
  note?: string;
}

export interface HundredLbConfig {
  refillPrice: number; // default $ per 100-lb cylinder refill
}

export type NaturalGasUnit = "CCF" | "Therms";

export interface MeterReading {
  id: string;
  date: string; // YYYY-MM-DD
  reading: number; // cumulative meter index
  note?: string;
}

export interface NaturalGasConfig {
  unit: NaturalGasUnit;
  thermFactor: number; // default 1.037 therms per CCF
  ratePerUnit: number; // $/therm or $/CCF depending on unit
  baseCharge: number; // monthly customer charge ($)
}

export interface DailyWeather {
  date: string; // YYYY-MM-DD
  meanF: number;
  minF: number;
  maxF: number;
}

export interface WeatherCache {
  zip: string;
  cityLabel: string;
  lat: number;
  lon: number;
  updatedAt: string;
  days: Record<string, DailyWeather>;
}

export interface GasTrackState {
  version: 1;
  mode: FuelMode;
  homeName: string;
  zip: string;
  propaneConfig: PropaneConfig;
  cylinderConfig: CylinderConfig;
  hundredLbConfig: HundredLbConfig;
  ngConfig: NaturalGasConfig;
  propaneEntries: PropaneEntry[];
  cylinderSwaps: CylinderSwap[];
  hundredLbRefills: HundredLbRefill[];
  meterReadings: MeterReading[];
  sampleLoaded: boolean;
}

export interface ChartPoint {
  id: string;
  date: string;
  label: string;
  value: number; // gallons, tanks, or CCF/Therms for that period
  dailyRate: number; // units per day
  cost: number;
  avgTempF: number | null;
  detail: string;
}

export interface MildWeatherAlert {
  percentIncrease: number;
  recentDailyRate: number;
  baselineDailyRate: number;
  recentAvgTempF: number;
  baselineAvgTempF: number;
  unitLabel: string;
}

export interface PropaneSummary {
  usableCapacity: number; // 80% of tank water capacity
  currentPercent: number | null;
  currentGallons: number | null;
  avgPricePerGallon: number;
  galPerDay: number | null;
  galPerWeek: number | null;
  costPerDay: number | null; // fuel + lease, per day
  fuelCostPerDay: number | null;
  leaseCostPerDay: number;
  leaseCostPerMonth: number;
  effectivePricePerGallonWithLease: number | null;
  daysTo20: number | null;
  targetFillDate: string | null;
  thisMonthGallons: number;
  lastMonthGallons: number;
  thisMonthSpend: number;
  lastMonthSpend: number;
  totalGallonsUsed: number;
  totalSpend: number;
  chartPoints: ChartPoint[];
  mildWeatherAlert: MildWeatherAlert | null;
}

export interface CylinderSummary {
  gallonsPerCylinder: number;
  avgDaysPerTank: number | null;
  estimatedNextSwapDate: string | null;
  daysUntilNextSwap: number | null;
  tanksThisMonth: number;
  tanksLastMonth: number;
  tanksPerWeek: number | null;
  monthlyPace: number | null;
  thisMonthSpend: number;
  lastMonthSpend: number;
  costPerDay: number | null;
  effectivePricePerGallon: number;
  totalTanks: number;
  totalSpend: number;
  showUpgradeNudge: boolean;
  chartPoints: ChartPoint[];
  mildWeatherAlert: MildWeatherAlert | null;
}

export interface HundredLbSummary {
  gallonsPerCylinder: number;
  avgDaysPerCylinder: number | null;
  estimatedNextRefillDate: string | null;
  daysUntilNextRefill: number | null;
  cylindersThisMonth: number;
  cylindersLastMonth: number;
  cylindersPerWeek: number | null;
  monthlyPace: number | null;
  thisMonthSpend: number;
  lastMonthSpend: number;
  costPerDay: number | null;
  effectivePricePerGallon: number;
  totalCylinders: number;
  totalGallons: number;
  totalSpend: number;
  showUpgradeNudge: boolean;
  chartPoints: ChartPoint[];
  mildWeatherAlert: MildWeatherAlert | null;
}

export interface NaturalGasSummary {
  latestReading: number | null;
  latestDate: string | null;
  usageSinceLast: number | null; // in configured unit (CCF or Therms)
  thermsSinceLast: number | null;
  daysSinceLastInterval: number | null;
  unitsPerDay: number | null;
  thermsPerDay: number | null;
  costPerDay: number | null;
  thisMonthUnits: number;
  lastMonthUnits: number;
  thisMonthCost: number;
  lastMonthCost: number;
  estimatedBillSoFar: number | null;
  projected30DayBill: number | null;
  totalUnitsUsed: number;
  totalEstimatedCost: number;
  chartPoints: ChartPoint[];
  mildWeatherAlert: MildWeatherAlert | null;
}
