import { STATUS } from "../data/mockGrid.js";

const STATUS_ORDER = ["OFFLINE", "BACKUP", "DEGRADED", "OPERATIONAL"];

const LINKS = [
  { color: "#30363d", dash: undefined, label: "Supply" },
  { color: "#d29922", dash: "4 4", label: "On reserve" },
  { color: "#f85149", dash: "6 5", label: "Failure wave" },
];

export default function Legend() {
  return (
    <div className="flex h-8 shrink-0 items-center justify-between border-t border-line bg-ground px-4">
      <div className="flex items-center gap-3.5">
        <span className="text-[11px] leading-4 text-ink3">Status</span>
        {STATUS_ORDER.map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-sm"
              style={{ background: STATUS[k].color }}
              aria-hidden="true"
            />
            <span className="text-[11px] leading-4 text-ink2">{STATUS[k].label}</span>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-3.5">
        <span className="text-[11px] leading-4 text-ink3">Links</span>
        {LINKS.map((l) => (
          <span key={l.label} className="flex items-center gap-1.5">
            <svg width="20" height="6" aria-hidden="true" className="shrink-0">
              <line
                x1="0"
                y1="3"
                x2="20"
                y2="3"
                stroke={l.color}
                strokeWidth="1.5"
                strokeDasharray={l.dash}
              />
            </svg>
            <span className="text-[11px] leading-4 text-ink2">{l.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
