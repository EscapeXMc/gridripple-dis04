import { STATUS } from "../data/mockGrid.js";
import { fmtClock, fmtRes, fmtNum } from "../format.js";

const pad2 = (n) => String(n).padStart(2, "0");
const STATUS_ORDER = ["OFFLINE", "BACKUP", "DEGRADED", "OPERATIONAL"];

export default function InspectorRail({ result, hours, scenario }) {
  const { waves, repair, impact, states } = result;

  const nextExpiry = repair
    .filter((r) => r.status === "BACKUP")
    .sort((a, b) => a.remaining - b.remaining)[0];

  return (
    <aside
      className="flex w-[328px] shrink-0 flex-col overflow-y-auto border-l border-line bg-panel"
      aria-label="Inspector"
    >
      {/* ---- Cascade timeline ---- */}
      <section className="px-4 py-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[13px] font-medium leading-4 text-ink">Cascade timeline</h2>
          <span className="font-mono text-[11px] leading-4 tabular-nums text-ink3">
            {waves.length} {waves.length === 1 ? "wave" : "waves"}
          </span>
        </div>

        {waves.length === 0 ? (
          <div className="mt-3 rounded-sm border border-dashed border-line px-3 py-3 text-[11.5px] leading-4 text-ink3">
            {scenario ? "Fault seeded, no downstream propagation" : "No active cascade"}
          </div>
        ) : (
          <div className="mt-2.5">
            {waves.map((w, i) => (
              <div key={w.wave} className="flex gap-2.5">
                <div className="flex w-9 shrink-0 flex-col items-center">
                  <span
                    className={`rounded-sm border px-1 py-px font-mono text-[11px] leading-4 tabular-nums ${
                      w.live ? "border-line2 bg-ground text-ink2" : "border-line bg-ground text-ink3"
                    }`}
                  >
                    W{pad2(w.wave)}
                  </span>
                  {i < waves.length - 1 && <span className="w-px flex-1 bg-line" aria-hidden="true" />}
                </div>
                <div className={`min-w-0 flex-1 pb-2 ${w.live ? "" : "opacity-45"}`}>
                  <div className="flex h-[18px] items-baseline justify-between">
                    <span className="text-[11.5px] leading-4 text-ink2">
                      {w.ids.length} {w.ids.length === 1 ? "node" : "nodes"}
                    </span>
                    <span className="font-mono text-[11.5px] leading-4 tabular-nums text-ink">
                      {fmtClock(w.firstEvent)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {w.ids.map((id) => (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 rounded-sm border border-line bg-ground px-1.5 font-mono text-[11px] leading-[18px] tabular-nums text-ink2"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-sm"
                          style={{ background: STATUS[states[id].status].color }}
                          aria-hidden="true"
                        />
                        {id}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ---- Impact summary ---- */}
      <section className="border-t border-line px-4 py-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[13px] font-medium leading-4 text-ink">Impact summary</h2>
          <span className="font-mono text-[11px] leading-4 tabular-nums text-ink3">
            {pad2(impact.affected)} / {pad2(impact.total)} nodes
          </span>
        </div>

        <div className="mt-2.5">
          <div className="text-[12px] leading-4 text-ink2">Population served, offline</div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="font-mono text-[21px] leading-6 tabular-nums text-ink">
              {fmtNum(impact.populationOffline)}
            </span>
            <span className="text-[11px] leading-4 text-ink3">persons</span>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-4 divide-x divide-line overflow-hidden rounded-sm border border-line bg-ground">
          {STATUS_ORDER.map((k) => (
            <div key={k} className="px-1 py-1.5">
              <div
                className="font-mono text-[17px] leading-5 tabular-nums"
                style={{ color: STATUS[k].color }}
              >
                {pad2(impact.counts[k])}
              </div>
              <div className="text-[11.5px] leading-4 text-ink2">{STATUS[k].label}</div>
            </div>
          ))}
        </div>

        <dl className="mt-2.5">
          <div className="flex items-baseline justify-between border-t border-line py-1.5">
            <dt className="text-[12px] leading-4 text-ink2">Critical sites offline</dt>
            <dd className="font-mono text-[13px] leading-4 tabular-nums text-ink">
              {pad2(impact.criticalOffline)} / {pad2(impact.criticalTotal)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-line py-1.5">
            <dt className="text-[12px] leading-4 text-ink2">Next reserve expiry</dt>
            <dd className="font-mono text-[13px] leading-4 tabular-nums text-ink">
              {nextExpiry ? (
                <>
                  {nextExpiry.id}
                  <span className="text-ink3"> · </span>
                  {fmtRes(nextExpiry.remaining, true)}
                </>
              ) : (
                <span className="text-ink3">—</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* ---- First to repair ---- */}
      <section className="border-t border-line px-4 py-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[13px] font-medium leading-4 text-ink">First to repair</h2>
          <span className="font-mono text-[11px] leading-4 tabular-nums text-ink3">
            {repair.length} {repair.length === 1 ? "pending" : "pending"}
          </span>
        </div>

        {repair.length === 0 ? (
          <div className="mt-2.5 rounded-sm border border-dashed border-line px-3 py-3 text-[11.5px] leading-4 text-ink3">
            All {impact.total} nodes operational at {fmtClock(hours)}
          </div>
        ) : (
          <ol className="mt-1.5">
            {repair.slice(0, 4).map((r, i) => (
              <li key={r.id} className="flex items-center gap-2 border-t border-line py-1 first:border-t-0">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-sm"
                  style={{ background: STATUS[r.status].color }}
                  aria-hidden="true"
                />
                <span className="w-4 shrink-0 font-mono text-[11px] leading-4 tabular-nums text-ink3">
                  {pad2(i + 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] leading-4 text-ink">{r.name}</span>
                  <span className="block truncate font-mono text-[11px] leading-4 tabular-nums text-ink2">
                    {r.id} · {r.downstream} downstream
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[13px] leading-4 tabular-nums text-ink">
                  {r.score}
                </span>
              </li>
            ))}
            {repair.length > 4 && (
              <li className="border-t border-line py-1 text-[11px] leading-4 text-ink3">
                +{repair.length - 4} more pending
              </li>
            )}
          </ol>
        )}
      </section>
    </aside>
  );
}
