/**
 * North Carolina benchmark rates for GasTrack defaults.
 * Update this file when Piedmont's monthly NC rate sheet or the EIA weekly
 * NC residential propane price changes. Customers can still edit every rate.
 */

/** EIA weekly North Carolina residential propane average, week of Dec 21, 2026. */
export const NC_PROPANE_AVG_PRICE = 3.75;
export const NC_PROPANE_AVG_LABEL = "EIA NC residential avg · Dec 21, 2026";

/** Piedmont Natural Gas NC Rate 101 Residential winter rate, effective Dec 1, 2026 ($1.90442/therm). */
export const PIEDMONT_THERM_RATE = 1.9;
export const PIEDMONT_THERM_RATE_EXACT = 1.904;
export const PIEDMONT_MONTHLY_BASE = 10.0;
export const PIEDMONT_RATE_LABEL =
  "Piedmont NC residential · Dec 2026 ($1.904/therm + $10 base)";

export const RATES_UPDATED_LABEL = "Dec 2026";

/** Previous GasTrack placeholder defaults, migrated to the benchmarks above. */
export const LEGACY_PROPANE_PRICE = 3.19;
export const LEGACY_NG_RATE = 1.45;
export const LEGACY_NG_BASE = 12;
