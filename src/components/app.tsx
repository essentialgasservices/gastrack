import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CloudSun,
  Cylinder,
  Download,
  Flame,
  Fuel,
  MapPin,
  Phone,
  Printer,
  RotateCcw,
  Share2,
  Sparkles,
  Upload,
} from "lucide-react";
import { APP_NAME, APP_TAGLINE, APP_VERSION, COMPANY, PRIVACY_NOTE } from "@/lib/brand";
import {
  addDaysIso,
  analyzeCylinder,
  analyzeHundredLb,
  analyzeNaturalGas,
  analyzePropane,
  todayIso,
} from "@/lib/calculations";
import {
  buildSampleData,
  createDefaultState,
  exportStateJson,
  importStateJson,
  loadState,
  saveState,
} from "@/lib/storage";
import type { FuelMode, GasTrackState, WeatherCache } from "@/lib/types";
import { NC_ZIP_PRESETS, fetchLocalWeather, loadWeatherCache } from "@/lib/weather";
import { CylinderPanel } from "./cylinder-panel";
import { HundredLbPanel } from "./hundred-lb-panel";
import { MeterGuide } from "./meter-guide";
import { NaturalGasPanel } from "./natural-gas-panel";
import { PrintSheet } from "./print-sheet";
import { PropanePanel } from "./propane-panel";

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function App() {
  const [state, setState] = useState<GasTrackState>(() => loadState());
  const [weather, setWeather] = useState<WeatherCache | null>(() =>
    loadWeatherCache(loadState().zip),
  );
  const [zipDraft, setZipDraft] = useState(state.zip);
  const [weatherBusy, setWeatherBusy] = useState(false);
  const [showMeterGuide, setShowMeterGuide] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [installEvent, setInstallEvent] = useState<any>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Determine earliest logged date to cover with local weather
  const earliestDate = useMemo(() => {
    const dates = [
      ...state.propaneEntries.map((e) => e.date),
      ...state.cylinderSwaps.map((s) => s.date),
      ...(state.hundredLbRefills ?? []).map((r) => r.date),
      ...state.meterReadings.map((r) => r.date),
    ].sort();
    return dates[0] ?? addDaysIso(todayIso(), -45);
  }, [state.propaneEntries, state.cylinderSwaps, state.hundredLbRefills, state.meterReadings]);

  // Fetch local weather quietly when online; zero errors when offline
  useEffect(() => {
    let cancelled = false;
    if (!/^\d{5}$/.test(state.zip)) return;
    const cached = loadWeatherCache(state.zip);
    if (cached) setWeather(cached);

    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    setWeatherBusy(true);
    fetchLocalWeather(state.zip, earliestDate, todayIso())
      .then((res) => {
        if (!cancelled && res) setWeather(res);
      })
      .finally(() => {
        if (!cancelled) setWeatherBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, [state.zip, earliestDate]);

  const weatherDays = useMemo(() => weather?.days ?? {}, [weather]);
  const cityLabel = weather?.cityLabel ?? NC_ZIP_PRESETS[state.zip]?.cityLabel ?? null;

  const propaneSummary = useMemo(
    () => analyzePropane(state.propaneConfig, state.propaneEntries, weatherDays),
    [state.propaneConfig, state.propaneEntries, weatherDays],
  );
  const cylinderSummary = useMemo(
    () => analyzeCylinder(state.cylinderConfig, state.cylinderSwaps, weatherDays),
    [state.cylinderConfig, state.cylinderSwaps, weatherDays],
  );
  const hundredLbSummary = useMemo(
    () => analyzeHundredLb(state.hundredLbConfig, state.hundredLbRefills, weatherDays),
    [state.hundredLbConfig, state.hundredLbRefills, weatherDays],
  );
  const ngSummary = useMemo(
    () => analyzeNaturalGas(state.ngConfig, state.meterReadings, weatherDays),
    [state.ngConfig, state.meterReadings, weatherDays],
  );

  const hasAnyEntries =
    state.propaneEntries.length > 0 ||
    state.cylinderSwaps.length > 0 ||
    state.hundredLbRefills.length > 0 ||
    state.meterReadings.length > 0;

  function flashToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  function handleLoadSample() {
    const { state: sample, weather: sampleWeather } = buildSampleData(state.mode);
    setState(sample);
    setZipDraft(sample.zip);
    setWeather(sampleWeather);
    setResetArmed(false);
    flashToast("Sample Burgaw, NC history loaded.");
  }

  function handleReset() {
    if (!resetArmed) {
      setResetArmed(true);
      setTimeout(() => setResetArmed(false), 4500);
      return;
    }
    const fresh = createDefaultState();
    fresh.mode = state.mode;
    setState(fresh);
    setZipDraft(fresh.zip);
    setResetArmed(false);
    flashToast("All GasTrack data cleared.");
  }

  function handleExportJson() {
    const text = exportStateJson(state);
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gastrack-backup-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashToast("Backup JSON downloaded.");
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const imported = importStateJson(String(reader.result ?? ""));
      if (!imported) {
        flashToast("Could not read that backup file.");
        return;
      }
      setState(imported);
      setZipDraft(imported.zip);
      flashToast("Backup restored!");
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  async function handleShare() {
    const shareData = {
      title: `${APP_NAME} — ${COMPANY.name}`,
      text: "Track propane tank fills, 40-lb cylinder swaps, 100-lb cylinder refills, or natural gas meter readings with local weather context.",
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        flashToast("Link copied to clipboard!");
      }
    } catch {
      // User cancelled share sheet
    }
  }

  const modeTabs: Array<{ id: FuelMode; label: string; shortLabel: string; icon: typeof Fuel }> = [
    { id: "propane", label: "Propane Tank", shortLabel: "Propane", icon: Fuel },
    { id: "cylinder", label: "40-lb Exchange", shortLabel: "40-lb Swap", icon: Cylinder },
    { id: "cylinder_100", label: "100-lb Cylinder", shortLabel: "100-lb", icon: Cylinder },
    { id: "natural_gas", label: "Natural Gas Meter", shortLabel: "Natural Gas", icon: Flame },
  ];

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Sticky EGS Navy Header */}
      <header className="sticky top-0 z-30 border-b border-orange/30 bg-navy text-cream shadow-md print:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="GasTrack icon"
              className="h-9 w-9 shrink-0 rounded-lg"
            />
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-xl font-extrabold tracking-tight">
                  Gas<span className="text-orange">Track</span>
                </span>
                <span className="hidden text-xs font-semibold text-cream/70 sm:inline">
                  by {COMPANY.name}
                </span>
              </div>
              <p className="truncate text-[11px] text-cream/70">
                Homeowner Usage &amp; Cost Log · v{APP_VERSION}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-cream hover:bg-white/20 sm:text-sm"
            >
              <Printer className="h-4 w-4 text-orange" />
              <span className="hidden sm:inline">Save PDF</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-cream hover:bg-white/20 sm:text-sm"
              aria-label="Share GasTrack"
            >
              <Share2 className="h-4 w-4 text-orange" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <a
              href={COMPANY.phoneTel}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-orange px-3 text-xs font-extrabold text-navy hover:bg-[#ff9c2a] sm:text-sm"
            >
              <Phone className="h-4 w-4" />
              <span>Call EGS</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl space-y-5 px-3 py-5 sm:px-5 print:hidden">
        {toast && (
          <div
            role="status"
            className="rounded-xl bg-navy px-4 py-2.5 text-center text-sm font-bold text-cream shadow"
          >
            {toast}
          </div>
        )}

        {/* PWA Install Prompt */}
        {installEvent && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange/40 bg-cream p-3.5 shadow-sm">
            <p className="text-sm font-semibold text-navy">
              Put <strong>GasTrack</strong> on your home screen for 1-tap offline logging.
            </p>
            <button
              type="button"
              onClick={async () => {
                installEvent.prompt();
                setInstallEvent(null);
              }}
              className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-cream hover:bg-navy-dark"
            >
              Install App
            </button>
          </div>
        )}

        {/* Mode Switcher + Meter Guide */}
        <section aria-label="Choose your gas setup" className="space-y-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {modeTabs.map((tab) => {
              const Icon = tab.icon;
              const active = state.mode === tab.id && !showMeterGuide;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setShowMeterGuide(false);
                    setState((prev) => ({ ...prev, mode: tab.id }));
                  }}
                  className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition sm:flex-row sm:gap-2 ${
                    active
                      ? "border-navy bg-navy text-cream shadow-sm"
                      : "border-border bg-cream text-navy hover:bg-sand"
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? "text-orange" : "text-orange-ink"}`} />
                  <span className="text-xs font-bold sm:text-sm">
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Home Name + ZIP Weather Bar + Meter Guide toggle */}
          <div className="egs-card flex flex-wrap items-center gap-3 p-3.5">
            <div className="min-w-[160px] flex-1">
              <label htmlFor="home-name" className="sr-only">
                Home or account name
              </label>
              <input
                id="home-name"
                type="text"
                placeholder="Home / Account Name (optional)"
                value={state.homeName}
                onChange={(e) => setState((p) => ({ ...p, homeName: e.target.value }))}
                className="min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base text-ink"
              />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = zipDraft.trim().slice(0, 5);
                if (/^\d{5}$/.test(clean)) {
                  setState((p) => ({ ...p, zip: clean }));
                }
              }}
              className="flex items-center gap-1.5"
            >
              <MapPin className="h-4 w-4 shrink-0 text-orange-ink" />
              <label htmlFor="zip-input" className="sr-only">
                ZIP code for local weather
              </label>
              <input
                id="zip-input"
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={zipDraft}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^\d]/g, "").slice(0, 5);
                  setZipDraft(val);
                  if (val.length === 5) {
                    setState((p) => ({ ...p, zip: val }));
                  }
                }}
                className="min-h-11 w-22 rounded-xl border border-border bg-white px-2.5 text-center font-mono text-base font-bold text-navy"
              />
              <span className="hidden items-center gap-1 text-xs font-semibold text-muted sm:inline-flex">
                <CloudSun className="h-3.5 w-3.5 text-orange-ink" />
                {weatherBusy
                  ? "Checking weather..."
                  : cityLabel
                    ? cityLabel
                    : "Local weather"}
              </span>
            </form>

            <button
              type="button"
              onClick={() => setShowMeterGuide((v) => !v)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition sm:text-sm ${
                showMeterGuide
                  ? "border-orange bg-orange text-navy"
                  : "border-border bg-paper text-navy hover:bg-sand"
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Meter Guide
            </button>
          </div>
        </section>

        {/* Empty-state welcome banner OR sample-loaded banner */}
        {!hasAnyEntries && !showMeterGuide && (
          <section className="rounded-2xl border border-orange/40 bg-cream p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-xl">
                <h1 className="font-display text-xl font-bold text-navy">
                  Track your gas usage &amp; costs — without waiting on a bill.
                </h1>
                <p className="mt-1 text-sm text-muted">{APP_TAGLINE}</p>
              </div>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-4 text-sm font-bold text-cream hover:bg-navy-dark"
              >
                <Sparkles className="h-4 w-4 text-orange" />
                Load Sample History
              </button>
            </div>
          </section>
        )}

        {state.sampleLoaded && !showMeterGuide && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-navy/20 bg-sand/70 px-4 py-2.5 text-sm">
            <span className="font-semibold text-navy">
              Viewing sample Burgaw, NC history across all 4 modes.
            </span>
            <button
              type="button"
              onClick={() => {
                const fresh = createDefaultState();
                fresh.mode = state.mode;
                setState(fresh);
                setZipDraft(fresh.zip);
                flashToast("Sample data cleared — ready for your real numbers.");
              }}
              className="min-h-11 rounded-xl border border-navy/30 bg-cream px-3.5 text-xs font-bold text-navy hover:bg-white"
            >
              Clear Sample Data
            </button>
          </div>
        )}

        {/* Active View */}
        {showMeterGuide ? (
          <MeterGuide onClose={() => setShowMeterGuide(false)} />
        ) : state.mode === "propane" ? (
          <PropanePanel
            config={state.propaneConfig}
            entries={state.propaneEntries}
            summary={propaneSummary}
            cityLabel={cityLabel}
            onConfigChange={(next) => setState((p) => ({ ...p, propaneConfig: next }))}
            onAddEntry={(entry) =>
              setState((p) => ({
                ...p,
                sampleLoaded: false,
                propaneEntries: [...p.propaneEntries, { ...entry, id: makeId("p") }],
              }))
            }
            onDeleteEntry={(id) =>
              setState((p) => ({
                ...p,
                propaneEntries: p.propaneEntries.filter((e) => e.id !== id),
              }))
            }
          />
        ) : state.mode === "cylinder" ? (
          <CylinderPanel
            config={state.cylinderConfig}
            swaps={state.cylinderSwaps}
            summary={cylinderSummary}
            cityLabel={cityLabel}
            onConfigChange={(next) => setState((p) => ({ ...p, cylinderConfig: next }))}
            onAddSwap={(swap) =>
              setState((p) => ({
                ...p,
                sampleLoaded: false,
                cylinderSwaps: [...p.cylinderSwaps, { ...swap, id: makeId("c") }],
              }))
            }
            onDeleteSwap={(id) =>
              setState((p) => ({
                ...p,
                cylinderSwaps: p.cylinderSwaps.filter((s) => s.id !== id),
              }))
            }
          />
        ) : state.mode === "cylinder_100" ? (
          <HundredLbPanel
            config={state.hundredLbConfig}
            refills={state.hundredLbRefills}
            summary={hundredLbSummary}
            cityLabel={cityLabel}
            onConfigChange={(next) => setState((p) => ({ ...p, hundredLbConfig: next }))}
            onAddRefill={(refill) =>
              setState((p) => ({
                ...p,
                sampleLoaded: false,
                hundredLbRefills: [...p.hundredLbRefills, { ...refill, id: makeId("h") }],
              }))
            }
            onDeleteRefill={(id) =>
              setState((p) => ({
                ...p,
                hundredLbRefills: p.hundredLbRefills.filter((r) => r.id !== id),
              }))
            }
          />
        ) : (
          <NaturalGasPanel
            config={state.ngConfig}
            readings={state.meterReadings}
            summary={ngSummary}
            cityLabel={cityLabel}
            onConfigChange={(next) => setState((p) => ({ ...p, ngConfig: next }))}
            onAddReading={(reading) =>
              setState((p) => ({
                ...p,
                sampleLoaded: false,
                meterReadings: [...p.meterReadings, { ...reading, id: makeId("n") }],
              }))
            }
            onDeleteReading={(id) =>
              setState((p) => ({
                ...p,
                meterReadings: p.meterReadings.filter((r) => r.id !== id),
              }))
            }
            onOpenMeterGuide={() => setShowMeterGuide(true)}
          />
        )}

        {/* Data Backup & 2-Tap Reset */}
        <section className="egs-card flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h2 className="text-sm font-bold text-navy">Phone Backup &amp; Reset</h2>
            <p className="text-xs text-muted">
              Saved privately on this device. Export a backup if you switch phones.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-paper px-3.5 text-xs font-bold text-navy hover:bg-sand"
            >
              <Download className="h-4 w-4 text-orange-ink" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-paper px-3.5 text-xs font-bold text-navy hover:bg-sand"
            >
              <Upload className="h-4 w-4 text-orange-ink" />
              Import JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleReset}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
                resetArmed
                  ? "bg-danger text-cream"
                  : "border border-danger/30 bg-danger-bg text-danger hover:bg-danger/15"
              }`}
            >
              <RotateCcw className="h-4 w-4" />
              {resetArmed ? "Clear it" : "Reset"}
            </button>
          </div>
        </section>

        {/* EGS Footer */}
        <footer className="rounded-2xl border border-border bg-cream/80 p-4 text-center text-xs text-muted">
          <p className="font-bold text-navy">
            {COMPANY.name} · {COMPANY.location} ·{" "}
            <a href={COMPANY.phoneTel} className="underline hover:text-orange-ink">
              {COMPANY.phoneDisplay}
            </a>{" "}
            ·{" "}
            <a
              href={COMPANY.website}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-orange-ink"
            >
              {COMPANY.websiteLabel}
            </a>
          </p>
          <p className="mx-auto mt-2 max-w-2xl leading-relaxed">{PRIVACY_NOTE}</p>
        </footer>
      </main>

      {/* Printable Save PDF Statement */}
      <PrintSheet
        state={state}
        propaneSummary={propaneSummary}
        cylinderSummary={cylinderSummary}
        hundredLbSummary={hundredLbSummary}
        ngSummary={ngSummary}
        weather={weather}
      />
    </div>
  );
}
