// GridRipple 3D city: Canvas, lighting, camera rig and HUD overlay.
// All geometry is procedural (no GLTF/texture downloads); the scene reads the
// same propagate() states as the 2D console, so toggling views stays in sync.

import { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import Ground from "./Ground.jsx";
import FirstPerson from "./FirstPerson.jsx";
import Metro from "./Metro.jsx";
import Traffic from "./Traffic.jsx";
import Buildings from "./Buildings.jsx";
import Network from "./Network.jsx";
import { NODES, nodeById } from "../data/mockGrid.js";
import { PRESETS, focusPreset, worldPos, C, SKY, HAZE, NIGHT_SKY, NIGHT_FOG, STATUS_COLOR } from "./world.js";
import CameraCtl from "./CameraCtl.jsx";
import SkyBodies from "./SkyBodies.jsx";
import Rain from "./Rain.jsx";
import Forest, { OuterGround } from "./Forest.jsx";
import CityGuide from "./CityGuide.jsx";
import { useUserWeather } from "./useWeather.js";

const tmpP = new THREE.Vector3();
const tmpT = new THREE.Vector3();

/* Procedural image-based lighting: a gradient sky baked to a PMREM env map
   (no .hdr download) so glass, metal and water pick up real sky reflections. */
function SkyEnv() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const cv = document.createElement("canvas");
    cv.width = 16;
    cv.height = 128;
    const ctx = cv.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "#bcd8f2"); // zenith
    g.addColorStop(0.42, "#dcebf7"); // upper sky
    g.addColorStop(0.5, "#f5f7f4"); // horizon band
    g.addColorStop(0.56, "#b9c2b6"); // haze over ground
    g.addColorStop(1, "#9aa68f"); // turf bounce
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 128);
    const tex = new THREE.CanvasTexture(cv);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(gl);
    const rt = pmrem.fromEquirectangular(tex);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.7;
    tex.dispose();
    pmrem.dispose();
    return () => {
      scene.environment = null;
      rt.dispose();
    };
  }, [gl, scene]);
  return null;
}

/* Smoothly flies the camera to a goal; any user input cancels the flight. */
function Rig({ goalRef, reduced, targetRef }) {
  const camera = useThree((s) => s.camera);
  useFrame((_, dt) => {
    const g = goalRef.current;
    if (!g) return;
    const k = reduced ? 1 : 1 - Math.exp(-4.5 * Math.min(dt, 0.1));
    camera.position.lerp(tmpP.set(g.pos[0], g.pos[1], g.pos[2]), k);
    targetRef.current.position.lerp(tmpT.set(g.target[0], g.target[1], g.target[2]), k);
    if (camera.position.distanceTo(tmpP) < 0.08) goalRef.current = null;
  });
  return null;
}


/* Day/night fast transition: setting the phase target animates the blend
   from the current phase to the target over ~3.5s (never instant). */
function usePhaseTransition() {
  const [blend, setBlend] = useState(0); // blend = nightness: 0 = day, 1 = night
  const target = useRef("day");
  const t = useRef(0);
  const startBlend = useRef(0);
  const blendRef = useRef(0);
  const DURATION = 3.5; // seconds
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      t.current = Math.min(DURATION, t.current + dt);
      const k = t.current / DURATION;
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const targetBlend = target.current === "night" ? 1 : 0;
      const b = startBlend.current + (targetBlend - startBlend.current) * e;
      blendRef.current = b;
      setBlend(b);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const setPhase = useCallback((p) => {
    if (target.current !== p) {
      target.current = p;
      t.current = 0;
      startBlend.current = blendRef.current;
    }
  }, []);
  return { blend, setPhase };
}

export default function CityScene({ states, hours, scenario }) {
  const [focusId, setFocusId] = useState(null);
  const goalRef = useRef({ pos: [...PRESETS.overview.pos], target: [...PRESETS.overview.target] });
  const reduced = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );

  // camera target (shared by Rig flights and the custom camera input)
  const targetRef = useRef(null);
  if (!targetRef.current) {
    const o = new THREE.Object3D();
    o.position.set(PRESETS.overview.target[0], PRESETS.overview.target[1], PRESETS.overview.target[2]);
    targetRef.current = o;
  }
  const camApiRef = useRef(null);
  const { blend, setPhase } = usePhaseTransition();
  const [guide, setGuide] = useState({ show: false, angle: 0 });
  const onGuide = useCallback(
    (g) => setGuide((prev) => (prev.show === g.show && prev.angle === g.angle ? prev : g)),
    []
  );
  const rain = useUserWeather();
  const skyC = useMemo(() => new THREE.Color(SKY).lerp(new THREE.Color(NIGHT_SKY), blend), [blend]);
  const hazeC = useMemo(() => new THREE.Color(HAZE).lerp(new THREE.Color(NIGHT_FOG), blend), [blend]);
  const hemiI = 1.55 * (1 - blend) + 0.3 * blend;
  const sunI = 3.0 * (1 - blend);

  const fly = useCallback((preset) => {
    goalRef.current = { pos: [...preset.pos], target: [...preset.target] };
  }, []);

  // any user camera input (drag, wheel, WASD, pointer lock) cancels a flight
  const cancelFlight = useCallback(() => {
    goalRef.current = null;
  }, []);

  const focus = useCallback(
    (id) => {
      setFocusId(id);
      const n = nodeById[id];
      fly(focusPreset(id, worldPos(n)));
    },
    [fly]
  );

  const clear = useCallback(() => {
    setFocusId(null);
    fly(PRESETS.overview);
  }, [fly]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") clear();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clear]);

  const focused = focusId ? nodeById[focusId] : null;
  const focusedState = focusId ? states[focusId] : null;

  return (
    <div className="absolute inset-0">
      <Canvas
        shadows="soft"
        dpr={[1, 2]}
        camera={{ position: PRESETS.overview.pos, fov: 42, near: 0.1, far: 460 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.4,
        }}
        onPointerMissed={clear}
      >
        {/* day/night blend: sky + haze interpolate over the fast transition */}
        <color attach="background" args={[skyC]} />
        <fog attach="fog" args={[hazeC, 90, 260]} />
        <SkyEnv />
        <SkyBodies blend={blend} />
        {rain ? <Rain /> : null}
        {/* hemisphere bounce: sky above, turf below */}
        <hemisphereLight args={["#dcecfb", "#6d7a63", hemiI]} />
        {/* afternoon sun: crisp shadows, slightly warm */}
        <directionalLight
          position={[26, 38, 14]}
          intensity={sunI}
          color="#fff4e2"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-72}
          shadow-camera-right={72}
          shadow-camera-top={72}
          shadow-camera-bottom={-72}
          shadow-camera-far={190}
          shadow-bias={-0.0005}
        />
        {/* cool sky fill from the opposite side so faces never go flat black */}
        <directionalLight position={[-20, 16, -22]} intensity={0.55} color="#cfe0f5" />
        {/* moon: only lit during the night half of the transition */}
        <directionalLight position={[-40, 60, -60]} intensity={0.9 * blend} color="#dfe8ff" />
        <OuterGround />
        <Ground states={states} />
        <Metro />
        <Traffic reduced={reduced} />
        <Forest />
        <Network states={states} reduced={reduced} dim={!!focusId} />
        <Buildings states={states} focusId={focusId} onFocus={focus} />
        <CityGuide enabled={!focusId} onGuide={onGuide} />
        <Rig goalRef={goalRef} reduced={reduced} targetRef={targetRef} />
        {/* custom camera input: drag orbit, scroll zoom, WASD move, zoom buttons */}
        <CameraCtl targetRef={targetRef} apiTarget={camApiRef} onUserInput={cancelFlight} />
      </Canvas>

      {/* Minecraft-style crosshair + swinging arm (pointer-events-none) */}
      <FirstPerson />

      <Hud
        states={states}
        hours={hours}
        scenario={scenario}
        focused={focused}
        focusedState={focusedState}
        onPreset={(key) => {
          if (key === "overview") clear();
          else focus(key);
        }}
        onReset={clear}
        onPhase={setPhase}
        camApiRef={camApiRef}
        guide={guide}
        onReturn={clear}
      />
    </div>
  );
}

/* ---------------- HUD ---------------- */

const PRESET_BUTTONS = [
  { key: "overview", label: "City overview" },
  { key: "HM-01", label: "Focus hospital" },
  { key: "SH-01", label: "Focus shelter" },
  { key: "CS-01", label: "Focus ops center" },
];

function Hud({ states, hours, scenario, focused, focusedState, onPreset, onReset, onPhase, camApiRef, guide, onReturn }) {
  const counts = useMemo(() => {
    const c = { OPERATIONAL: 0, BACKUP: 0, DEGRADED: 0, OFFLINE: 0 };
    for (const k of Object.keys(states)) c[states[k].status]++;
    return c;
  }, [states]);

  return (
    <>
      {/* camera presets: right edge capped so the cluster wraps before it can
          slide under the SEED readout at 1366px (was clipping Zoom out) */}
      <div className="pointer-events-auto absolute left-3 right-60 top-3 flex flex-wrap gap-1.5">
        {PRESET_BUTTONS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => onPreset(p.key)}
            className="h-7 rounded-sm border border-line bg-ground/90 px-2.5 font-mono text-[11px] leading-none text-ink2 transition-colors duration-150 hover:border-line2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2"
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onReset}
          className="h-7 rounded-sm border border-line bg-ground/90 px-2.5 font-mono text-[11px] leading-none text-ink2 transition-colors duration-150 hover:border-line2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2"
        >
          Reset camera
        </button>
        <button
          type="button"
          onClick={() => onPhase("day")}
          className="h-7 rounded-sm border border-line bg-ground/90 px-2.5 font-mono text-[11px] leading-none text-ink2 transition-colors duration-150 hover:border-line2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2"
        >
          DAY
        </button>
        <button
          type="button"
          onClick={() => onPhase("night")}
          className="h-7 rounded-sm border border-line bg-ground/90 px-2.5 font-mono text-[11px] leading-none text-ink2 transition-colors duration-150 hover:border-line2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2"
        >
          NIGHT
        </button>
        <button
          type="button"
          onClick={() => camApiRef.current?.zoomIn()}
          className="h-7 rounded-sm border border-line bg-ground/90 px-2.5 font-mono text-[11px] leading-none text-ink2 transition-colors duration-150 hover:border-line2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2"
        >
          Zoom in
        </button>
        <button
          type="button"
          onClick={() => camApiRef.current?.zoomOut()}
          className="h-7 rounded-sm border border-line bg-ground/90 px-2.5 font-mono text-[11px] leading-none text-ink2 transition-colors duration-150 hover:border-line2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2"
        >
          Zoom out
        </button>
      </div>

      {/* live readout */}
      <div className="pointer-events-none absolute right-3 top-3 rounded-sm border border-line bg-ground/90 px-3 py-2">
        <div className="flex items-center gap-2 font-mono text-[11px] leading-4 tabular-nums text-ink2">
          <span className={`inline-block h-1.5 w-1.5 rounded-sm ${scenario ? "bg-off" : "bg-line2"}`} aria-hidden="true" />
          <span>SEED</span>
          <span className="text-ink">{scenario ? scenario.seeds.join(" · ") : "—"}</span>
          <span className="text-ink3">/</span>
          <span>T+{hours.toFixed(1).padStart(4, "0")}h</span>
        </div>
        <div className="mt-1.5 flex gap-3 font-mono text-[11px] leading-4 tabular-nums">
          {Object.entries(counts).map(([k, v]) => (
            <span key={k} style={{ color: STATUS_COLOR[k] }}>
              {String(v).padStart(2, "0")}
              <span className="ml-1 text-ink3">{k.slice(0, 3)}</span>
            </span>
          ))}
        </div>
      </div>

      {/* back-to-city direction guide: only meaningfully visible when the
          city is out of frame; kept at bottom-centre so it clears the focus
          readout (left) and the legend (right) */}
      <button
        type="button"
        onClick={onReturn}
        tabIndex={guide.show ? 0 : -1}
        aria-hidden={!guide.show}
        aria-label="Return camera to City overview"
        className={`pointer-events-auto absolute bottom-20 left-1/2 flex h-7 -translate-x-1/2 items-center gap-2 rounded-sm border border-line bg-ground/90 px-2.5 font-mono text-[11px] leading-none text-ink2 transition-opacity duration-200 hover:border-line2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink2 ${
          guide.show ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          aria-hidden="true"
          style={{ transform: `rotate(${guide.angle}deg)`, transition: "transform 200ms ease-out" }}
        >
          <path
            d="M1.8 6h7.4M6.6 3.2 9.6 6l-3 2.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        City Center • Return
      </button>

      {/* focus readout */}
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-sm border border-line bg-ground/90 px-3 py-2">        {focused ? (
          <div className="font-mono text-[11px] leading-4">
            <div className="flex items-center gap-2">
              <span className="text-ink">{focused.id}</span>
              <span className="text-ink2">{focused.name}</span>
              <span style={{ color: STATUS_COLOR[focusedState.status] }}>{focusedState.status}</span>
            </div>
            <div className="mt-1 text-ink3">
              {["HM-01", "HM-02", "SH-01", "SH-02", "CS-01"].includes(focused.id)
                ? "Interior cutaway open: Esc or empty ground to close"
                : "Support facility: no interior. Esc to reset."}
            </div>
          </div>
        ) : (
          <div className="font-mono text-[11px] leading-4 text-ink3">
            Click any structure to zoom · click a critical facility for its interior cutaway
          </div>
        )}
      </div>

      {/* status legend */}
      <div className="pointer-events-none absolute bottom-3 right-3 flex gap-3 rounded-sm border border-line bg-ground/90 px-3 py-2 font-mono text-[11px] leading-4">
        {Object.entries(STATUS_COLOR).map(([k, v]) => (
          <span key={k} className="flex items-center gap-1.5 text-ink2">
            <span className="inline-block h-1.5 w-1.5 rounded-sm" style={{ background: v }} aria-hidden="true" />
            {k}
          </span>
        ))}
      </div>
    </>
  );
}

export { C };
