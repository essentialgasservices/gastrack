import { APP_NAME, COMPANY, PRIVACY_NOTE } from "@/lib/brand";
import { formatShortDate } from "@/lib/calculations";
import type {
  CylinderSummary,
  GasTrackState,
  HundredLbSummary,
  NaturalGasSummary,
  PropaneSummary,
  WeatherCache,
} from "@/lib/types";

interface PrintSheetProps {
  state: GasTrackState;
  propaneSummary: PropaneSummary;
  cylinderSummary: CylinderSummary;
  hundredLbSummary: HundredLbSummary;
  ngSummary: NaturalGasSummary;
  weather: WeatherCache | null;
}

export function PrintSheet({
  state,
  propaneSummary,
  cylinderSummary,
  hundredLbSummary,
  ngSummary,
  weather,
}: PrintSheetProps) {
  const modeTitle =
    state.mode === "propane"
      ? "Propane Tank (Bobtail Delivery)"
      : state.mode === "cylinder"
        ? "40-lb Cylinder Exchange"
        : state.mode === "cylinder_100"
          ? "100-lb Cylinder Refills"
          : "Natural Gas Meter Log";

  return (
    <div className="hidden print:block text-black">
      <div className="flex items-start justify-between border-b-2 border-[#0a1f44] pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#9a5008]">
            {COMPANY.name} · {COMPANY.location}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0a1f44]">
            {APP_NAME} Usage &amp; Cost Statement
          </h1>
          <p className="text-sm text-gray-700">
            {state.homeName ? `${state.homeName} · ` : ""}
            {modeTitle}
          </p>
        </div>
        <div className="text-right text-xs text-gray-700">
          <p className="font-bold text-[#0a1f44]">{COMPANY.phoneDisplay}</p>
          <p>{COMPANY.websiteLabel}</p>
          <p>
            ZIP {state.zip}
            {weather?.cityLabel ? ` (${weather.cityLabel})` : ""}
          </p>
          <p>Printed {new Date().toLocaleDateString("en-US")}</p>
        </div>
      </div>

      {/* Mode KPIs */}
      {state.mode === "propane" && (
        <div className="mt-4">
          <p className="text-xs font-bold uppercase text-gray-600">
            Setup: {state.propaneConfig.tankCapacity}-gal tank ({propaneSummary.usableCapacity} gal
            usable at 80% max fill) · Avg ${propaneSummary.avgPricePerGallon.toFixed(2)}/gal
            {state.propaneConfig.leaseBilling !== "own" && (state.propaneConfig.leaseAmount ?? 0) > 0
              ? ` · Tank lease ${(state.propaneConfig.leaseAmount ?? 0).toFixed(2)}/${
                  state.propaneConfig.leaseBilling === "annual" ? "year" : "month"
                } (${propaneSummary.leaseCostPerMonth.toFixed(2)}/mo)`
              : " · Own tank (no lease fee)"}
            {propaneSummary.effectivePricePerGallonWithLease !== null
              ? ` · Effective ${propaneSummary.effectivePricePerGallonWithLease.toFixed(2)}/gal incl. lease`
              : ""}
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center">
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Current Tank</div>
              <div className="text-lg font-bold">
                {propaneSummary.currentPercent !== null ? `${propaneSummary.currentPercent}%` : "—"}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Est. Days to 20%</div>
              <div className="text-lg font-bold">
                {propaneSummary.daysTo20 !== null ? `${propaneSummary.daysTo20} days` : "—"}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Usage Rate</div>
              <div className="text-lg font-bold">
                {propaneSummary.galPerDay !== null ? `${propaneSummary.galPerDay} gal/d` : "—"}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Total Logged Spend</div>
              <div className="text-lg font-bold">${propaneSummary.totalSpend.toFixed(2)}</div>
            </div>
          </div>

          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-400 text-left">
                <th className="py-1.5">Date</th>
                <th className="py-1.5">Type</th>
                <th className="py-1.5">Tank %</th>
                <th className="py-1.5">Gallons</th>
                <th className="py-1.5">Price/Gal</th>
                <th className="py-1.5">Note</th>
              </tr>
            </thead>
            <tbody>
              {[...state.propaneEntries]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((e) => (
                  <tr key={e.id} className="border-b border-gray-200">
                    <td className="py-1.5">{formatShortDate(e.date)} ({e.date})</td>
                    <td className="py-1.5 capitalize">{e.kind}</td>
                    <td className="py-1.5">{e.percent}%</td>
                    <td className="py-1.5">{e.gallons ? `${e.gallons} gal` : "—"}</td>
                    <td className="py-1.5">
                      {e.pricePerGallon ? `$${e.pricePerGallon.toFixed(2)}` : "—"}
                    </td>
                    <td className="py-1.5">{e.note || ""}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {state.mode === "cylinder" && (
        <div className="mt-4">
          <p className="text-xs font-bold uppercase text-gray-600">
            Setup: 40-lb Cylinder Exchange (~9.4 gal/cylinder) · Default ${state.cylinderConfig.swapPrice.toFixed(2)}/swap
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center">
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Avg Days / Tank</div>
              <div className="text-lg font-bold">
                {cylinderSummary.avgDaysPerTank !== null ? `${cylinderSummary.avgDaysPerTank} d` : "—"}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Tanks This Month</div>
              <div className="text-lg font-bold">{cylinderSummary.tanksThisMonth}</div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Effective $/Gal</div>
              <div className="text-lg font-bold">${cylinderSummary.effectivePricePerGallon.toFixed(2)}</div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Total Spend</div>
              <div className="text-lg font-bold">${cylinderSummary.totalSpend.toFixed(2)}</div>
            </div>
          </div>

          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-400 text-left">
                <th className="py-1.5">Date</th>
                <th className="py-1.5">Tanks</th>
                <th className="py-1.5">Price/Tank</th>
                <th className="py-1.5">Total</th>
                <th className="py-1.5">Note</th>
              </tr>
            </thead>
            <tbody>
              {[...state.cylinderSwaps]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((s) => (
                  <tr key={s.id} className="border-b border-gray-200">
                    <td className="py-1.5">{s.date}</td>
                    <td className="py-1.5">{s.count}</td>
                    <td className="py-1.5">${s.pricePerTank.toFixed(2)}</td>
                    <td className="py-1.5">${(s.count * s.pricePerTank).toFixed(2)}</td>
                    <td className="py-1.5">{s.note || ""}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}


      {state.mode === "cylinder_100" && (
        <div className="mt-4">
          <p className="text-xs font-bold uppercase text-gray-600">
            Setup: 100-lb refillable cylinders (~23.6 gal usable per cylinder) · Default $
            {state.hundredLbConfig.refillPrice.toFixed(2)}/refill · EGS sells and installs 100-lb
            cylinders
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center">
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Avg Days / Cylinder</div>
              <div className="text-lg font-bold">
                {hundredLbSummary.avgDaysPerCylinder !== null
                  ? `${hundredLbSummary.avgDaysPerCylinder} d`
                  : "—"}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Cylinders This Month</div>
              <div className="text-lg font-bold">{hundredLbSummary.cylindersThisMonth}</div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Effective $/Gal</div>
              <div className="text-lg font-bold">
                ${hundredLbSummary.effectivePricePerGallon.toFixed(2)}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Total Spend</div>
              <div className="text-lg font-bold">${hundredLbSummary.totalSpend.toFixed(2)}</div>
            </div>
          </div>

          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-400 text-left">
                <th className="py-1.5">Date</th>
                <th className="py-1.5">Cylinders</th>
                <th className="py-1.5">Gallons</th>
                <th className="py-1.5">Total Paid</th>
                <th className="py-1.5">Note</th>
              </tr>
            </thead>
            <tbody>
              {[...state.hundredLbRefills]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((r) => (
                  <tr key={r.id} className="border-b border-gray-200">
                    <td className="py-1.5">{r.date}</td>
                    <td className="py-1.5">{r.count}</td>
                    <td className="py-1.5">
                      {r.gallons && r.gallons > 0
                        ? r.gallons
                        : Math.round(Math.max(1, r.count) * 23.6 * 10) / 10}{" "}
                      gal
                    </td>
                    <td className="py-1.5">${r.totalPaid.toFixed(2)}</td>
                    <td className="py-1.5">{r.note || ""}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {state.mode === "natural_gas" && (
        <div className="mt-4">
          <p className="text-xs font-bold uppercase text-gray-600">
            Setup: {state.ngConfig.unit} · ${state.ngConfig.ratePerUnit.toFixed(2)}/
            {state.ngConfig.unit} + ${state.ngConfig.baseCharge.toFixed(2)}/mo base charge
            {state.ngConfig.unit === "CCF" ? ` (${state.ngConfig.thermFactor} therms/CCF)` : ""}
          </p>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center">
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Latest Reading</div>
              <div className="text-lg font-bold">
                {ngSummary.latestReading !== null ? ngSummary.latestReading : "—"}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Since Last Check</div>
              <div className="text-lg font-bold">
                {ngSummary.usageSinceLast !== null
                  ? `${ngSummary.usageSinceLast} ${state.ngConfig.unit}`
                  : "—"}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Est. Bill So Far</div>
              <div className="text-lg font-bold">
                {ngSummary.estimatedBillSoFar !== null
                  ? `$${ngSummary.estimatedBillSoFar.toFixed(2)}`
                  : "—"}
              </div>
            </div>
            <div className="rounded border border-gray-300 p-2">
              <div className="text-xs text-gray-600">Projected 30-Day</div>
              <div className="text-lg font-bold">
                {ngSummary.projected30DayBill !== null
                  ? `$${ngSummary.projected30DayBill.toFixed(2)}`
                  : "—"}
              </div>
            </div>
          </div>

          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-400 text-left">
                <th className="py-1.5">Date</th>
                <th className="py-1.5">Meter Reading ({state.ngConfig.unit})</th>
                <th className="py-1.5">Note</th>
              </tr>
            </thead>
            <tbody>
              {[...state.meterReadings]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((r) => (
                  <tr key={r.id} className="border-b border-gray-200">
                    <td className="py-1.5">{r.date}</td>
                    <td className="py-1.5 font-mono font-bold">{r.reading}</td>
                    <td className="py-1.5">{r.note || ""}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-6 border-t border-gray-300 pt-2 text-[11px] text-gray-600">
        {PRIVACY_NOTE}
      </p>
    </div>
  );
}
