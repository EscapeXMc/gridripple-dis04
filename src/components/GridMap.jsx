import { useMemo } from "react";
import { NODES, nodeById, STATUS } from "../data/mockGrid.js";
import { edgeState } from "../engine/propagate.js";
import { fmtRes } from "../format.js";

const W = 176;
const H = 72;

export default function GridMap({ states, edges, focusId, onFocus }) {
  // Hovering or focusing a node dims everything not directly connected to it.
  const related = useMemo(() => {
    if (!focusId) return null;
    const set = new Set([focusId]);
    for (const d of nodeById[focusId].deps) set.add(d);
    for (const n of NODES) if (n.deps.includes(focusId)) set.add(n.id);
    return set;
  }, [focusId]);

  return (
    <svg
      viewBox="0 0 1140 700"
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      role="group"
      aria-label="Infrastructure node schematic"
    >
      <defs>
        {[
          ["normal", "#30363d"],
          ["reserve", "#d29922"],
          ["failed", "#f85149"],
        ].map(([id, fill]) => (
          <marker
            key={id}
            id={`arw-${id}`}
            viewBox="0 0 8 8"
            refX="6.5"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0 0 L8 4 L0 8 Z" fill={fill} />
          </marker>
        ))}
      </defs>

      <g>
        {edges.map((e) => {
          const st = edgeState(e, states);
          const dim = related && !(related.has(e.from) || related.has(e.to));
          const color = st === "failed" ? "#f85149" : st === "reserve" ? "#d29922" : "#30363d";
          return (
            <path
              key={e.key}
              d={e.d}
              fill="none"
              stroke={color}
              strokeWidth={st === "failed" ? 1.5 : 1}
              strokeDasharray={st === "failed" ? "6 5" : st === "reserve" ? "4 4" : undefined}
              opacity={st === "reserve" ? 0.8 : 1}
              markerEnd={`url(#arw-${st})`}
              className={[
                "transition-opacity duration-150",
                st === "failed" ? "edge-failed" : "",
                dim ? "opacity-25" : "",
              ].join(" ")}
            />
          );
        })}
      </g>

      <g>
        {NODES.map((n) => {
          const s = states[n.id];
          const color = STATUS[s.status].color;
          const dim = related && !related.has(n.id);
          const active = focusId === n.id;
          return (
            <g
              key={n.id}
              transform={`translate(${n.x} ${n.y})`}
              tabIndex={0}
              role="img"
              aria-label={`${n.id}, ${n.name}. ${STATUS[s.status].label}. Reserve ${fmtRes(
                s.remaining,
                n.battery > 0
              )}.`}
              className={[
                "node cursor-default transition-opacity duration-150",
                dim ? "opacity-30" : "",
              ].join(" ")}
              onMouseEnter={() => onFocus(n.id)}
              onMouseLeave={() => onFocus(null)}
              onFocus={() => onFocus(n.id)}
              onBlur={() => onFocus(null)}
            >
              <rect
                className="block"
                width={W}
                height={H}
                rx={4}
                fill="#161b22"
                stroke={active ? "#8b949e" : "#21262d"}
              />
              <rect x={1.5} y={1.5} width={3} height={H - 3} rx={1.5} fill={color} />

              <text x={14} y={19} fontSize={12} fill="#e6edf3" className="font-mono tabular-nums">
                {n.id}
              </text>
              <g>
                <rect x={W - 46} y={7.5} width={34} height={15} rx={2} fill="#0d1117" stroke="#21262d" />
                <text
                  x={W - 29}
                  y={18.8}
                  fontSize={11}
                  fill="#8b949e"
                  textAnchor="middle"
                  className="font-mono"
                >
                  {n.type}
                </text>
              </g>

              <text x={14} y={38} fontSize={13} fill="#e6edf3">
                {n.name}
              </text>

              <circle cx={17} cy={49.5} r={3} fill={color} />
              <text x={25} y={53} fontSize={11.5} fill={color} className="font-mono">
                {s.status}
              </text>
              <text x={W - 12} y={53} fontSize={11.5} fill="#8b949e" textAnchor="end" className="font-mono tabular-nums">
                {fmtRes(s.remaining, n.battery > 0)}
              </text>

              <rect x={14} y={60} width={W - 26} height={4} rx={2} fill="#21262d" />
              {s.pct !== null && s.pct > 0 && (
                <rect
                  x={14}
                  y={60}
                  width={(W - 26) * s.pct}
                  height={4}
                  rx={2}
                  fill={color}
                />
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
