import { lazy, Suspense, useMemo, useState } from "react";
import { NODES, SCENARIOS, DEFAULT_SCENARIO, DEFAULT_HOURS } from "./data/mockGrid.js";
import { propagate, routeEdges, EDGE_LIST } from "./engine/propagate.js";
import TopBar from "./components/TopBar.jsx";
import GridMap from "./components/GridMap.jsx";
import Legend from "./components/Legend.jsx";
import InspectorRail from "./components/InspectorRail.jsx";

// Three.js city is code-split so the 2D console stays the fast first paint.
const CityScene = lazy(() => import("./three/CityScene.jsx"));

export default function App() {
  const [scenarioId, setScenarioId] = useState(DEFAULT_SCENARIO);
  const [hours, setHours] = useState(DEFAULT_HOURS);
  const [focusId, setFocusId] = useState(null);
  const [view, setView] = useState("3d");

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? null;
  const seeds = scenario ? scenario.seeds : [];

  const result = useMemo(() => propagate({ nodes: NODES, seeds, hours }), [scenarioId, hours]);
  const edges = useMemo(() => routeEdges(NODES, EDGE_LIST), []);

  const applyScenario = (id) => {
    // set-only: clicking a preset always seeds it (no toggle-off), so the
    // cascade, waves and repair queue update deterministically on every click
    setScenarioId(id);
  };

  const reset = () => {
    setScenarioId(null);
    setHours(0);
    setFocusId(null);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-ground font-sans text-ink">
      <TopBar
        scenarioId={scenarioId}
        hours={hours}
        onScenario={applyScenario}
        onHours={setHours}
        onReset={reset}
        canReset={scenarioId !== null || hours !== 0}
        view={view}
        onView={setView}
      />
      <div className="flex min-h-0 flex-1">
        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            {view === "2d" ? (
              <>
                <DotGrid />
                <SeedTag scenario={scenario} />
                <div className="relative h-full w-full">
                  <GridMap states={result.states} edges={edges} focusId={focusId} onFocus={setFocusId} />
                </div>
              </>
            ) : (
              <Suspense fallback={<SceneFallback />}>
                <CityScene states={result.states} hours={hours} scenario={scenario} />
              </Suspense>
            )}
            <CornerTicks />
          </div>
          {view === "2d" && <Legend />}
        </main>
        <InspectorRail result={result} hours={hours} scenario={scenario} />
      </div>
    </div>
  );
}

/* Lazy-load placeholder while the Three.js bundle streams in */
function SceneFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="rounded-sm border border-line bg-panel px-4 py-3 font-mono text-[12px] leading-4 tabular-nums text-ink2">
        INITIALIZING 3D SCENE…
      </div>
    </div>
  );
}

/* Blueprint dot grid: 1px dots on a 24px pitch, drawn as an SVG pattern so it
   stays crisp behind the full-bleed schematic (no CSS gradients). */function DotGrid() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="blueprint-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="12" cy="12" r="1" fill="#21262d" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#blueprint-dots)" />
    </svg>
  );
}

/* container-lines: measured corner marks on the schematic panel */
function CornerTicks() {
  const base = "pointer-events-none absolute h-1.5 w-1.5 border-line2";
  return (
    <>
      <span className={`${base} left-2 top-2 border-l border-t`} />
      <span className={`${base} right-2 top-2 border-r border-t`} />
      <span className={`${base} bottom-2 left-2 border-b border-l`} />
      <span className={`${base} bottom-2 right-2 border-b border-r`} />
    </>
  );
}

function SeedTag({ scenario }) {
  return (
    <div className="pointer-events-none absolute left-4 top-3 z-10 flex items-center gap-2 font-mono text-[11px] tabular-nums text-ink2">
      <span
        className={`inline-block h-1.5 w-1.5 rounded-sm ${scenario ? "bg-off" : "bg-line2"}`}
        aria-hidden="true"
      />
      {scenario ? (
        <>
          <span className="text-ink3">SEED</span>
          <span className="text-ink">{scenario.seeds.join(" · ")}</span>
          <span className="text-ink3">/</span>
          <span>{scenario.label}</span>
        </>
      ) : (
        <>
          <span className="text-ink3">NO SEED</span>
          <span>Nominal grid</span>
        </>
      )}
    </div>
  );
}
