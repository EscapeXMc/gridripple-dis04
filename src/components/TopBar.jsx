import { SCENARIOS } from "../data/mockGrid.js";
import { fmtClock } from "../format.js";

export default function TopBar({ scenarioId, hours, onScenario, onHours, onReset, canReset, view, onView }) {
  return (
    <header className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-ground px-4">
      {/* leading cluster: brand, scenarios, view toggle — wraps on narrow widths */}
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex shrink-0 items-center gap-2.5">
          <Mark />
          <h1 className="text-[14px] font-semibold leading-none tracking-tight text-ink">GridRipple</h1>
          <span className="rounded-sm border border-line px-1.5 py-px font-mono text-[11px] leading-4 text-ink2">
            DIS04
          </span>
          <span className="hidden text-[11.5px] leading-4 text-ink2 xl:inline">
            Cascading infrastructure outage mapper
          </span>
        </div>

        <span className="h-5 w-px shrink-0 bg-line" aria-hidden="true" />

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {SCENARIOS.map((s) => {
            const active = s.id === scenarioId;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onScenario(s.id)}
                aria-pressed={active}
                className={`h-8 rounded-sm border px-3 text-[13px] leading-none transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2 ${
                  active
                    ? "border-line2 bg-line text-ink"
                    : "border-line bg-transparent text-ink2 hover:border-line2 hover:text-ink"
                }`}
              >
                {s.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onReset}
            disabled={!canReset}
            className="h-8 rounded-sm border border-line px-3 text-[13px] leading-none text-ink2 transition-colors duration-150 hover:border-line2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2 disabled:cursor-default disabled:text-ink3 disabled:opacity-60 disabled:hover:border-line disabled:hover:text-ink3"
          >
            Reset all
          </button>

          <div
            className="ml-1 flex h-8 shrink-0 items-center overflow-hidden rounded-sm border border-line"
            role="group"
            aria-label="View mode"
          >
            {["2d", "3d"].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onView(v)}
                aria-pressed={view === v}
                className={`h-full px-2.5 text-[13px] leading-none transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2 ${
                  view === v ? "bg-line text-ink" : "text-ink2 hover:text-ink"
                } ${v === "3d" ? "border-l border-line" : ""}`}
              >
                {v.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* trailing cluster: elapsed clock — pushed right, wraps to its own row when tight */}
      <div className="ml-auto flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="h-5 w-px shrink-0 bg-line" aria-hidden="true" />
        <label htmlFor="elapsed" className="text-[11px] leading-4 text-ink2">
          Elapsed
        </label>
        <input
          id="elapsed"
          className="hours"
          type="range"
          min="0"
          max="24"
          step="0.5"
          value={hours}
          onChange={(e) => onHours(Number(e.target.value))}
          aria-valuetext={fmtClock(hours)}
        />
        <span className="w-[68px] text-right font-mono text-[13px] leading-none tabular-nums text-ink">
          {fmtClock(hours)}
        </span>
      </div>
    </header>
  );
}

/* Ripple mark: a source point with two propagating wavefronts */
function Mark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <rect x="1.5" y="6" width="4" height="4" rx="0.5" fill="#e6edf3" />
      <path d="M8 4.2 A4.6 4.6 0 0 1 8 11.8" fill="none" stroke="#8b949e" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M11.6 2 A7.6 7.6 0 0 1 11.6 14" fill="none" stroke="#7d8590" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
