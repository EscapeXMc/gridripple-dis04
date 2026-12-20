<div align="center">

# GridRipple — DIS04 Cascading Infrastructure Outage Mapper

![Tech stack](https://img.shields.io/badge/tech-React_19_%C2%B7_Vite_7_%C2%B7_Tailwind_4_%C2%B7_Three.js-21262d?style=flat-square&labelColor=0d1117&color=8b949e)
![HackDay 2.0](https://img.shields.io/badge/HackDay-2.0-blue?style=flat-square&labelColor=0d1117&color=1f6feb)
![Problem ID](https://img.shields.io/badge/Problem%20ID-DIS04-red?style=flat-square&labelColor=0d1117&color=f85149)
![Status](https://img.shields.io/badge/status-MVP%20shipped-brightgreen?style=flat-square&labelColor=0d1117&color=2ea043)

**One line:** A control-room dashboard that maps how a single infrastructure fault cascades through a city grid — and ranks what to fix first.

**▶ [Live Demo](https://gridripple-dis04.vercel.app)** · **📑 [7-Slide Deck](LINK_TO_DECK)** *(placeholder)*

</div>

---

## Problem / Solution

**Problem** — When a substation fails or a water main breaks, outages don't stay put: they ripple through dependent nodes (pumps, fiber rings, shelters, hospitals) over hours, while backup batteries tick down. Operators see alarms, not consequences.

**Solution** — GridRipple (DIS04) runs a deterministic propagation engine over a 14-node dependency graph and renders the cascade two ways: a 2D SCADA schematic for analysis and a procedural 3D city for situational awareness — with an elapsed-hours slider that shows *when* each reserve dies, an impact summary, and a ranked repair queue.

<details>
<summary><b>🎬 Scenario Walkthroughs</b> (click to expand)</summary>

### ⚡ Substation A fault
- Seeds **PW-01 OFFLINE at T+00.0h**. 4 waves cascade outward; by T+06.0h **9 of 14 nodes** are affected.
- Watch `BACKUP` nodes (e.g. PW-03) drain: **BACKUP → OFFLINE** between T+00h and T+06h.
- **First to repair:** `PW-01 · 12 downstream` (score 65) — fixing the source collapses the whole cascade.

### 🌪 Storm + fiber cut
- Two simultaneous seeds: **TL-01 + PW-03**. Fiber cuts don't respect the power graph, so the wave shape differs (3 waves, different affected set).
- Best demo of *mixed* failure modes: ring nodes degrade while substations sit on reserve.

### 💧 Water main break
- Seeds **WT-02** — a smaller, slower cascade (3 waves). Great for showing the engine doesn't exaggerate: impact scales with criticality and dependency depth.

### 🔄 Reset all
- Clears seed, elapsed hours and focus in one click: back to **14/14 OPERATIONAL, 0 waves, empty repair queue**.

</details>

<details>
<summary><b>🕹 2D vs 3D Controls &amp; Reserve Timer Logic</b> (click to expand)</summary>

### 2D console
- **Hover a node** → highlights it plus its upstream/downstream relations, dims the rest.
- **Scenario buttons** (top bar) seed/reset the cascade instantly; state is deterministic per (scenario, hours).

### 3D city
- **Click the scene** → mouse captured (Minecraft-style freelook); move mouse to look. **W/A/S/D** fly, **Space** up, **Shift** down, **scroll / Zoom buttons** zoom. **Click again or Esc** releases the mouse.
- **Drag** to orbit, **preset buttons**: City overview · Focus hospital · Focus shelter · Focus ops center · Reset camera.
- **DAY | NIGHT** fast-forwards the sky in ~3.5 s (never an instant switch).
- Click a critical facility to open its **interior cutaway**; **Esc** or a click on empty ground closes it.
- Look away from the city → a **“City Center • Return”** pill appears at bottom-centre; one click flies you home.

### Reserve timer logic (0–24 h slider)
- A node keeps its inputs until it loses too many; then it runs on **backup battery** for its rated hours.
- `OPERATIONAL → DEGRADED` (lost an input, still running) → `BACKUP` (on reserve) → `OFFLINE` (battery exhausted).
- The inspector rail updates live at every half-hour step: wave timeline, status counts, next reserve expiry, and repair priority.

</details>

<details>
<summary><b>🛠 Local Setup</b> (click to expand)</summary>

```bash
npm install        # install dependencies
npm run dev        # dev server on http://localhost:5173
npm run build      # production build to dist/ (verified: 0 errors)
npm run preview    # serve the production build
```

Requires Node 20+ (developed on Node 24).

</details>

## Architecture & Data

| Piece | What it is |
|---|---|
| **14 nodes** | PW-01…03 (substations), WT-01…03 (water), TL-01…03 (fiber), HM-01/02 (hospitals), SH-01/02 (shelters), CS-01 (ops center) — each with deps, minInputs, battery hours, criticality, population. |
| **Propagation engine** (`src/engine/propagate.js`) | Pure, deterministic function: topological order → per-node event/backup/offline times → **dependency waves** (W01, W02, …) → live states at hour *T*. |
| **Impact summary** | Affected/total nodes, population offline, status counts, critical sites offline, next reserve expiry. |
| **Repair queue** | Ranked by score (downstream reach × criticality): what to fix first to stop the most cascade. |
| **3D city** (`src/three/`) | Fully procedural — no model/texture downloads. Instanced metro blocks, looping forest perimeter, day/night lighting, rain keyed to your real weather, interior cutaways. |
| **State model** | One `scenarioId + hours + focus` in React; 2D and 3D both read the same `propagate()` result, so view toggles never reset state. |

## Known Limitations / Post-HackDay Roadmap

- **Known:** weather uses browser geolocation + Open-Meteo (permission can be denied → rain stays off); headless/software-GL rendering is slow (real GPUs are fine); the 7-slide deck link is a placeholder until uploaded.
- **Roadmap:** real map tiles for city placement, alerting/acknowledgement workflow, multi-fault stochastic mode, shareable scenario URLs, operator undo timeline.

---

<div align="center">
<sub>GridRipple · DIS04 · HackDay 2.0 · Built with React, Vite, Tailwind CSS & Three.js — all geometry procedural, zero heavy downloads.</sub>
</div>
