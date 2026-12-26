import { CheckCircle2, Info, ShieldCheck, X } from "lucide-react";

interface MeterGuideProps {
  onClose?: () => void;
  embedded?: boolean;
}

/** Custom EGS vector diagram of the Honeywell AC-250NXS / Elster smart gas meter faceplate. */
function HoneywellSmartMeterSvg() {
  return (
    <svg
      viewBox="0 0 360 220"
      className="h-auto w-full max-w-[360px]"
      role="img"
      aria-label="Diagram of Honeywell AC-250NXS smart gas meter showing LCD screen and wake buttons"
    >
      {/* Gray metal meter body */}
      <rect x="22" y="28" width="230" height="176" rx="18" fill="#5e6875" stroke="#39424e" strokeWidth="3" />
      {/* Top pipe bosses */}
      <rect x="52" y="10" width="40" height="20" rx="4" fill="#778290" stroke="#39424e" strokeWidth="2.5" />
      <rect x="176" y="10" width="40" height="20" rx="4" fill="#778290" stroke="#39424e" strokeWidth="2.5" />
      {/* Red Honeywell top badge */}
      <rect x="104" y="34" width="76" height="18" rx="4" fill="#b3261e" />
      <text x="142" y="47" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">
        Honeywell
      </text>

      {/* White smart index module */}
      <rect x="96" y="58" width="220" height="132" rx="14" fill="#f8f4ec" stroke="#0a1f44" strokeWidth="3" />
      <text x="114" y="79" fontSize="11" fontWeight="800" fill="#0a1f44">
        AC-250NXS Smart Index
      </text>

      {/* LCD Screen */}
      <rect x="192" y="88" width="108" height="44" rx="6" fill="#d7e1d4" stroke="#0a1f44" strokeWidth="2.5" />
      <text x="246" y="114" textAnchor="middle" fontFamily="monospace" fontSize="19" fontWeight="800" fill="#0a1f44">
        04265
      </text>
      <text x="246" y="126" textAnchor="middle" fontFamily="monospace" fontSize="9" fontWeight="700" fill="#25643d">
        CCF · MAIN SCREEN
      </text>

      {/* Left arrow & round Select buttons */}
      <circle cx="222" cy="156" r="14" fill="#e9e0d0" stroke="#0a1f44" strokeWidth="2" />
      <polygon points="225,150 215,156 225,162" fill="#0a1f44" />
      <circle cx="270" cy="156" r="14" fill="#e8820c" stroke="#0a1f44" strokeWidth="2" />
      <circle cx="270" cy="156" r="5" fill="#0a1f44" />

      {/* Callout badge pointing to buttons */}
      <rect x="108" y="138" width="90" height="36" rx="8" fill="#0a1f44" />
      <text x="153" y="154" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffb347">
        TAP EITHER
      </text>
      <text x="153" y="167" textAnchor="middle" fontSize="10" fontWeight="700" fill="#f8f4ec">
        BUTTON TO WAKE
      </text>
      <line x1="198" y1="156" x2="207" y2="156" stroke="#e8820c" strokeWidth="3" />
    </svg>
  );
}

/** Custom EGS vector diagram of a classic 4-dial residential gas meter reading 4-2-6-5, read right to left. */
function ClassicFourDialSvg() {
  const dials = [
    { label: "1000s", val: 4, cw: false, angle: -120, order: 4 },
    { label: "100s", val: 2, cw: true, angle: 78, order: 3 },
    { label: "10s", val: 6, cw: false, angle: 145, order: 2 },
    { label: "1s", val: 5, cw: true, angle: 185, order: 1 },
  ];

  return (
    <svg
      viewBox="0 0 360 168"
      className="h-auto w-full max-w-[360px]"
      role="img"
      aria-label="Diagram of a classic 4-dial gas meter reading 4265, read from right to left starting at the rightmost dial"
    >
      <rect x="4" y="6" width="352" height="156" rx="14" fill="#f8f4ec" stroke="#0a1f44" strokeWidth="2.5" />
      {dials.map((d, i) => {
        const cx = 52 + i * 85;
        const cy = 58;
        const rad = ((d.angle - 90) * Math.PI) / 180;
        const x2 = cx + Math.cos(rad) * 22;
        const y2 = cy + Math.sin(rad) * 22;
        return (
          <g key={d.label}>
            <circle cx={cx} cy={cy} r="31" fill="#ffffff" stroke="#0a1f44" strokeWidth="2.5" />
            <text x={cx} y={cy - 20} textAnchor="middle" fontSize="9" fontWeight="700" fill="#555e6d">
              0
            </text>
            <text x={cx} y={cy + 27} textAnchor="middle" fontSize="9" fontWeight="700" fill="#555e6d">
              5
            </text>
            <text x={cx - 23} y={cy + 3} textAnchor="middle" fontSize="9" fontWeight="700" fill="#555e6d">
              {d.cw ? "7" : "3"}
            </text>
            <text x={cx + 23} y={cy + 3} textAnchor="middle" fontSize="9" fontWeight="700" fill="#555e6d">
              {d.cw ? "3" : "7"}
            </text>
            <line
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke="#e8820c"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx={cx} cy={cy} r="3.5" fill="#0a1f44" />
            <rect x={cx - 18} y={96} width="36" height="22" rx="6" fill="#0a1f44" />
            <text x={cx} y={111} textAnchor="middle" fontSize="13" fontWeight="800" fill="#f8f4ec">
              {d.val}
            </text>
            <text x={cx} y={136} textAnchor="middle" fontSize="11" fontWeight="800" fill="#9a5008">
              {d.order === 1 ? "1st" : d.order === 2 ? "2nd" : d.order === 3 ? "3rd" : "4th"}
            </text>
          </g>
        );
      })}
      <text x="180" y="154" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0a1f44">
        Start at the right (1st), then read toward the left · reading 4265
      </text>
    </svg>
  );
}

export function MeterGuide({ onClose, embedded = false }: MeterGuideProps) {
  return (
    <div className={embedded ? "space-y-5" : "egs-card p-5 sm:p-6 space-y-5"}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-ink">
            Homeowner Meter Guide
          </span>
          <h2 className="mt-2 font-display text-2xl font-bold text-navy">
            How to Read Your Gas Meter
          </h2>
          <p className="mt-1 text-sm text-muted">
            You don&apos;t have to wait for the utility company to send a report. Checking your own
            meter takes 10 seconds and never affects your billing.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-cream text-navy hover:bg-sand"
            aria-label="Close meter guide"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Honeywell Smart Meter */}
      <div className="rounded-2xl border border-border bg-paper/60 p-4 sm:p-5">
        <div className="grid gap-5 md:grid-cols-[1fr_340px] md:items-center">
          <div>
            <h3 className="font-display text-xl font-bold text-navy">
              1. Honeywell Smart Gas Meter (AC-250NXS / Elster)
            </h3>
            <p className="mt-1 text-sm text-muted">
              Common across Southeastern NC (Piedmont Natural Gas / Duke Energy). The screen stays
              blank to save battery until you wake it.
            </p>
            <ol className="mt-3 space-y-2.5 text-sm text-ink">
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-cream">
                  1
                </span>
                <span>
                  <strong>Press either button briefly</strong> (the left arrow{" "}
                  <code className="rounded bg-sand px-1.5 py-0.5 font-bold">◀</code> or the round{" "}
                  <code className="rounded bg-sand px-1.5 py-0.5 font-bold">●</code> button below
                  the LCD).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-cream">
                  2
                </span>
                <span>
                  <strong>Wait 3 seconds</strong> while the display runs a quick all-segments test.
                  The <strong>Current Meter Reading</strong> main screen appears automatically.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-cream">
                  3
                </span>
                <span>
                  <strong>Write down the big cumulative number</strong> (in <strong>CCF</strong> or
                  whole cubic-feet digits matching your gas bill). Ignore the small bottom status
                  icons (signal bars, valve icon).
                </span>
              </li>
            </ol>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-ok/30 bg-ok-bg p-3 text-sm text-ok">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                <strong>Safe to check anytime:</strong> You don&apos;t need to turn anything off —
                the LCD turns itself off after 60 seconds. Waking the screen{" "}
                <strong>cannot</strong> change your bill, reset your reading, or shut off your gas.
              </p>
            </div>
          </div>
          <div className="flex justify-center">
            <HoneywellSmartMeterSvg />
          </div>
        </div>
      </div>

      {/* Classic 4-Dial Meter */}
      <div className="rounded-2xl border border-border bg-paper/60 p-4 sm:p-5">
        <div className="grid gap-5 md:grid-cols-[1fr_340px] md:items-center">
          <div>
            <h3 className="font-display text-xl font-bold text-navy">
              2. Classic 4-Dial Gas Meter
            </h3>
            <p className="mt-1 text-sm text-muted">
              Found on older homes. Ignore any small test dials marked &ldquo;Half Foot&rdquo; or
              &ldquo;Two Feet&rdquo; — only read the row of 4 (or 5) numbered main dials.
            </p>
            <ul className="mt-3 space-y-2 text-sm text-ink">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
                <span>
                  <strong>Read from right to left</strong>, starting with the rightmost dial and
                  writing your digits from right to left. Neighboring dials spin in opposite
                  directions (clockwise, then counter-clockwise).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
                <span>
                  <strong>If a pointer looks close to a number, check the dial to its right.</strong>{" "}
                  The dial to the right has to pass 0 before the dial to its left has officially
                  reached the next number. If the right dial hasn&apos;t passed 0 yet, use the lower
                  number.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-ink" />
                <span>
                  Each whole number on a 4-dial residential meter equals <strong>1 CCF</strong> (100
                  cubic feet ≈ 1.037 therms).
                </span>
              </li>
            </ul>
          </div>
          <div className="flex justify-center">
            <ClassicFourDialSvg />
          </div>
        </div>
      </div>
    </div>
  );
}
