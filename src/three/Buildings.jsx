// All 14 grid nodes as procedural 3D structures — no external models.
// Every building sits on its schematic pad, carries a live status beacon,
// and critical facilities expose an openable roof for the cutaway view.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { NODES } from "../data/mockGrid.js";
import { C, PAD, worldPos, STATUS_COLOR } from "./world.js";
import { roofTexture, tiled } from "./textures.js";
import Interior from "./Interiors.jsx";

// Shared rooftop concrete bitmap (procedural, generated once)
const ROOF = roofTexture();

const CRITICAL = new Set(["HM-01", "HM-02", "SH-01", "SH-02", "CS-01"]);

/* ---------- primitive helpers ---------- */

function Bx({ p, s, c = C.steel, rough = 0.85, metal = 0.1, ...m }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={rough} metalness={metal} {...m} />
    </mesh>
  );
}

function Cy({ p, r, h, c = C.steel, seg = 14, rot, rough = 0.7, metal = 0.35, ...m }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, h, seg]} />
      <meshStandardMaterial color={c} roughness={rough} metalness={metal} {...m} />
    </mesh>
  );
}

function Fence({ w, d, h = 0.85 }) {
  const post = (x, z) => (
    <mesh key={`${x}:${z}`} position={[x, h / 2 + 0.1, z]} castShadow>
      <boxGeometry args={[0.06, h, 0.06]} />
      <meshStandardMaterial color={C.steel2} roughness={0.6} metalness={0.5} />
    </mesh>
  );
  const rail = (p, s) => (
    <mesh position={p}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={C.steel2} transparent opacity={0.22} roughness={0.4} metalness={0.6} />
    </mesh>
  );
  const hw = w / 2;
  const hd = d / 2;
  return (
    <group>
      {rail([0, h / 2 + 0.1, -hd], [w, h, 0.03])}
      {rail([0, h / 2 + 0.1, hd], [w, h, 0.03])}
      {rail([-hw, h / 2 + 0.1, 0], [0.03, h, d])}
      {rail([hw, h / 2 + 0.1, 0], [0.03, h, d])}
      {[-hw, 0, hw].map((x) => [post(x, -hd), post(x, hd)])}
      {[-hd, 0, hd].map((z) => [post(-hw, z), post(hw, z)])}
    </group>
  );
}

function Transformer({ p, scale = 1 }) {
  return (
    <group position={p} scale={scale}>
      <Bx p={[0, 0.5, 0]} s={[1.5, 0.9, 1.1]} c="#2f3742" />
      {[0, 1, 2, 3, 4].map((i) => (
        <Bx key={i} p={[-0.78, 0.5, -0.4 + i * 0.2]} s={[0.08, 0.8, 0.12]} c={C.steel2} />
      ))}
      {[-0.4, 0, 0.4].map((x) => (
        <Cy key={x} p={[x, 1.1, 0]} r={0.09} h={0.35} c="#3d4650" />
      ))}
    </group>
  );
}

function InsulatorTower({ p, h = 3.2 }) {
  return (
    <group position={p}>
      {[[-0.5, -0.35], [0.5, -0.35], [-0.5, 0.35], [0.5, 0.35]].map(([x, z], i) => (
        <mesh key={i} position={[x * 0.6, h / 2, z * 0.6]} rotation={[z > 0 ? -0.12 : 0.12, 0, x > 0 ? -0.1 : 0.1]} castShadow>
          <boxGeometry args={[0.09, h, 0.09]} />
          <meshStandardMaterial color={C.steel2} roughness={0.6} metalness={0.55} />
        </mesh>
      ))}
      <Bx p={[0, h - 0.15, 0]} s={[1.6, 0.1, 0.12]} c={C.steel2} metal={0.55} rough={0.6} />
      {[-0.55, 0, 0.55].map((x) => (
        <Cy key={x} p={[x, h - 0.4, 0]} r={0.07} h={0.32} c="#4a5460" seg={8} />
      ))}
    </group>
  );
}

/* ---------- openable roof for cutaway buildings ---------- */

function Roof({ open, y, children }) {
  const g = useRef();
  const o = useRef(0);
  useFrame((_, dt) => {
    if (!g.current) return;
    const target = open ? 1 : 0;
    o.current += (target - o.current) * Math.min(1, dt * 5);
    g.current.position.y = y + o.current * 3.2;
    if (o.current > 0.01 || target === 1) {
      const lift = o.current > 0.05;
      g.current.traverse((c) => {
        if (c.isMesh && c.material) {
          const op = 1 - o.current;
          if (c.material.opacity !== op) {
            c.material.opacity = op;
            c.material.needsUpdate = true; // push opacity to the shader uniform
          }
          if (!c.material.transparent) {
            c.material.transparent = true;
            c.material.needsUpdate = true;
          }
          // a floating lid must not shadow the open floor plan
          c.castShadow = !lift;
        }
      });
    }
  });
  return (
    <group ref={g} position={[0, y, 0]}>
      {children}
    </group>
  );
}

/* ---------- per-node structures ---------- */

function Substation({ big }) {
  return (
    <group>
      <Fence w={8.2} d={3.0} />
      <Transformer p={[-2.2, 0.1, 0]} scale={big ? 1.15 : 1} />
      <Transformer p={[0.4, 0.1, 0.5]} scale={big ? 1 : 0.85} />
      <InsulatorTower p={[-3.6, 0.1, -0.6]} h={big ? 3.4 : 2.9} />
      {big && <InsulatorTower p={[3.4, 0.1, -0.6]} h={3.1} />}
      <Bx p={[2.6, 0.45, 0.7]} s={[1.6, 0.7, 1.0]} c="#79818b" />
    </group>
  );
}

function FeederPole() {
  return (
    <group>
      <Fence w={5.4} d={2.8} h={0.7} />
      <Cy p={[-1.6, 1.6, 0]} r={0.11} h={3.2} c="#3a3128" seg={8} rough={1} metal={0} />
      <Bx p={[-1.6, 3.0, 0]} s={[2.2, 0.1, 0.12]} c="#3a3128" rough={1} metal={0} />
      <Cy p={[-2.3, 2.7, 0]} r={0.16} h={0.5} c={C.steel2} />
      <Cy p={[-0.9, 2.7, 0]} r={0.16} h={0.5} c={C.steel2} />
      <Transformer p={[1.4, 0.1, 0.2]} scale={0.8} />
      <Bx p={[3.2, 0.3, 0.4]} s={[1.2, 0.5, 0.9]} c="#79818b" />
    </group>
  );
}

function TreatmentPlant() {
  return (
    <group>
      {/* two open settling basins with still water */}
      {[-2.4, 1.4].map((x) => (
        <group key={x} position={[x, 0.1, 0]}>
          <Bx p={[0, 0.35, 0]} s={[3.2, 0.7, 2.4]} c={C.concrete} />
          <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.9, 2.1]} />
            <meshStandardMaterial color="#1c3040" roughness={0.25} metalness={0.5} />
          </mesh>
        </group>
      ))}
      <Bx p={[3.6, 0.7, 0.3]} s={[1.6, 1.3, 1.6]} c="#79818b" />
      <Cy p={[3.6, 1.6, 0.3]} r={0.35} h={0.5} c={C.steel2} />
      {/* surface pipes between basins */}
      <Cy p={[-0.5, 0.95, 1.0]} r={0.09} h={3.6} c="#39424d" rot={[0, 0, Math.PI / 2]} />
    </group>
  );
}

function PumpStation() {
  return (
    <group>
      <Cy p={[-2.2, 1.0, 0]} r={1.15} h={2.0} c="#333c46" seg={20} />
      <Cy p={[-2.2, 2.06, 0]} r={1.2} h={0.12} c={C.steel2} seg={20} />
      <Bx p={[1.2, 0.75, 0]} s={[2.8, 1.4, 2.2]} c="#79818b" />
      <Bx p={[1.2, 1.5, 0]} s={[3.0, 0.12, 2.4]} c={C.concrete} />
      {/* exposed surface pipes */}
      <Cy p={[0, 0.5, 1.35]} r={0.12} h={5.2} c="#39424d" rot={[0, 0, Math.PI / 2]} />
      <Cy p={[-1.0, 0.5, 1.35]} r={0.16} h={0.5} c={C.steel2} rot={[Math.PI / 2, 0, 0]} />
    </group>
  );
}

function ReservoirTower() {
  return (
    <group>
      {[[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.7, z]} rotation={[z > 0 ? -0.06 : 0.06, 0, x > 0 ? -0.06 : 0.06]} castShadow>
          <boxGeometry args={[0.16, 3.4, 0.16]} />
          <meshStandardMaterial color={C.steel2} roughness={0.6} metalness={0.5} />
        </mesh>
      ))}
      <Cy p={[0, 4.0, 0]} r={1.5} h={1.7} c="#333c46" seg={22} />
      <Cy p={[0, 4.9, 0]} r={1.55} h={0.14} c={C.steel2} seg={22} />
      <Cy p={[1.5, 2.2, 0]} r={0.05} h={4.4} c={C.steel2} seg={6} />
      {[1.4, 2.2, 3.0, 3.8].map((y) => (
        <Bx key={y} p={[1.5, y, 0]} s={[0.4, 0.05, 0.05]} c={C.steel2} />
      ))}
      <Cy p={[-1.4, 0.6, 1.1]} r={0.11} h={2.6} c="#39424d" rot={[0, 0, Math.PI / 2]} />
    </group>
  );
}

function ServerHub() {
  return (
    <group>
      <Bx p={[0, 1.1, 0]} s={[5.6, 2.2, 2.8]} c="#878e97" />
      <Bx p={[0, 2.28, 0]} s={[5.9, 0.16, 3.1]} c="#ffffff" map={ROOF} />
      {[-1.8, 0, 1.8].map((x) => (
        <group key={x} position={[x, 2.6, 0]}>
          <Bx p={[0, 0.25, 0]} s={[1.1, 0.5, 0.9]} c={C.steel2} />
          <Cy p={[0, 0.55, 0]} r={0.32} h={0.1} c="#4a5460" seg={12} rot={[0, 0, 0]} />
        </group>
      ))}
      <Bx p={[0, 0.7, 1.42]} s={[1.4, 1.3, 0.06]} c="#1b212a" />
      {[-2.2, -1.4].map((x) => (
        <Bx key={x} p={[x, 1.4, 1.42]} s={[0.5, 0.4, 0.05]} c="#14181e" emissive={C.op} emissiveIntensity={0.35} />
      ))}
    </group>
  );
}

function CellTower({ status }) {
  const beacon = useRef();
  useFrame(({ clock }) => {
    if (!beacon.current) return;
    const on = Math.sin(clock.elapsedTime * 2.6) > 0.55;
    beacon.current.emissiveIntensity = on ? 3 : 0.15;
  });
  const legs = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];
  return (
    <group>
      {legs.map(([x, z], i) => (
        <mesh key={i} position={[x * 0.75, 2.4, z * 0.75]} rotation={[z * 0.1, 0, -x * 0.1]} castShadow>
          <boxGeometry args={[0.1, 4.8, 0.1]} />
          <meshStandardMaterial color={C.steel2} roughness={0.55} metalness={0.6} />
        </mesh>
      ))}
      {[0.9, 2.0, 3.1, 4.2].map((y) => (
        <group key={y}>
          <Bx p={[0, y, -0.42]} s={[1.0, 0.06, 0.06]} c={C.steel2} metal={0.6} rough={0.55} />
          <Bx p={[0, y, 0.42]} s={[1.0, 0.06, 0.06]} c={C.steel2} metal={0.6} rough={0.55} />
          <Bx p={[-0.42, y, 0]} s={[0.06, 0.06, 1.0]} c={C.steel2} metal={0.6} rough={0.55} />
          <Bx p={[0.42, y, 0]} s={[0.06, 0.06, 1.0]} c={C.steel2} metal={0.6} rough={0.55} />
        </group>
      ))}
      <Bx p={[0, 4.9, 0]} s={[0.7, 0.5, 0.7]} c="#39424d" />
      <mesh position={[0, 5.35, 0]}>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshStandardMaterial ref={beacon} color={C.off} emissive={C.off} emissiveIntensity={1} />
      </mesh>
      {/* sector antennas */}
      {[0, 2.1, 4.2].map((r) => (
        <Bx key={r} p={[Math.sin(r) * 0.5, 4.6, Math.cos(r) * 0.5]} s={[0.14, 1.1, 0.5]} c="#4a5460" rot={[0, r, 0]} />
      ))}
      <Bx p={[2.2, 0.5, 0.6]} s={[1.4, 1.0, 1.2]} c="#79818b" />
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.4, 2.4]} />
        <meshStandardMaterial color={STATUS_COLOR[status]} transparent opacity={0.16} />
      </mesh>
    </group>
  );
}

function Exchange() {
  return (
    <group>
      <Bx p={[0, 1.0, 0]} s={[5.2, 2.0, 2.7]} c="#878e97" />
      <Bx p={[0, 2.08, 0]} s={[5.5, 0.16, 3.0]} c="#ffffff" map={ROOF} />
      {/* roof dishes */}
      {[-1.6, 1.4].map((x, i) => (
        <group key={x} position={[x, 2.4, 0.3]} rotation={[0.7, i ? -0.5 : 0.4, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 3]} />
            <meshStandardMaterial color="#4a5460" roughness={0.5} metalness={0.5} side={2} />
          </mesh>
        </group>
      ))}
      {[2.3, 2.7].map((x) => (
        <Cy key={x} p={[x, 3.0, -0.6]} r={0.03} h={1.8} c={C.steel2} seg={6} />
      ))}
      {[-2.0, -1.2, -0.4, 0.4, 1.2, 2.0].map((x) => (
        <Bx key={x} p={[x, 1.2, 1.37]} s={[0.5, 0.5, 0.05]} c="#14181e" emissive={C.bk} emissiveIntensity={0.3} />
      ))}
    </group>
  );
}

function Hospital({ big, open }) {
  const w = big ? 5.4 : 4.2;
  const h = big ? 2.6 : 2.1;
  const base = 1.1;
  const upper = h - base;
  return (
    <group>
      {/* hollow perimeter walls — the cutaway interior lives inside */}
      <Bx p={[0, base / 2, -1.49]} s={[w, base, 0.12]} c="#b4bac2" />
      <Bx p={[0, base / 2, 0.79]} s={[w, base, 0.12]} c="#b4bac2" />
      <Bx p={[-w / 2 + 0.06, base / 2, -0.35]} s={[0.12, base, 2.4]} c="#b4bac2" />
      <Bx p={[w / 2 - 0.06, base / 2, -0.35]} s={[0.12, base, 2.4]} c="#b4bac2" />
      {/* wing walls (generator room) */}
      <Bx p={[-w / 2 + 0.06, base / 2, 1.4]} s={[0.12, base, 2.2]} c="#b4bac2" />
      <Bx p={[-w / 2 + 1.79, base / 2, 1.4]} s={[0.12, base, 2.2]} c="#b4bac2" />
      <Bx p={[-w / 2 + 0.9, base / 2, 2.44]} s={[1.9, base, 0.12]} c="#b4bac2" />
      {/* red cross on the base facade */}
      <group position={[w / 2 - 1.2, 0.7, 0.88]}>
        <Bx p={[0, 0, 0]} s={[0.9, 0.28, 0.05]} c={C.off} emissive={C.off} emissiveIntensity={1.6} />
        <Bx p={[0, 0, 0]} s={[0.28, 0.9, 0.05]} c={C.off} emissive={C.off} emissiveIntensity={1.6} />
      </group>
      {/* ambulance bay canopy + ambulance stay at ground level */}
      <Bx p={[w / 2 - 1.0, 1.55, 2.1]} s={[2.4, 0.12, 1.6]} c={C.concrete} />
      {[w / 2 - 2.1, w / 2 + 0.1].map((x) => (
        <Cy key={x} p={[x, 0.75, 2.8]} r={0.07} h={1.5} c={C.steel2} />
      ))}
      <group position={[w / 2 - 1.0, 0, 2.2]}>
        <Bx p={[0, 0.55, 0]} s={[1.7, 0.9, 0.9]} c="#c9d1d9" rough={0.6} metal={0.05} />
        <Bx p={[0.55, 1.1, 0]} s={[0.6, 0.5, 0.85]} c="#c9d1d9" rough={0.6} />
        <Bx p={[0, 0.7, 0.46]} s={[1.2, 0.3, 0.03]} c={C.off} emissive={C.off} emissiveIntensity={0.7} />
        {[[-0.55, 0.45], [0.55, 0.45]].map(([x, z]) => (
          <Cy key={`${x}${z}`} p={[x, 0.22, z]} r={0.2} h={0.14} c="#14181e" rot={[Math.PI / 2, 0, 0]} seg={10} />
        ))}
      </group>
      {/* upper volume + cap lift off as one lid */}
      <Roof open={open} y={base}>
        <Bx p={[0, upper / 2, -0.35]} s={[w, upper, 2.4]} c="#b4bac2" />
        <Bx p={[-w / 2 + 0.9, upper / 2, 1.4]} s={[1.9, upper, 2.2]} c="#b4bac2" />
        <Bx p={[0, upper + 0.08, -0.35]} s={[w + 0.2, 0.16, 2.6]} c="#ffffff" map={ROOF} />
        <Bx p={[-w / 2 + 0.9, upper + 0.08, 1.4]} s={[2.1, 0.16, 2.4]} c="#ffffff" map={ROOF} />
        <Cy p={[w / 2 - 1.8, upper + 0.3, -0.9]} r={0.35} h={0.5} c={C.steel2} />
        <Bx p={[w / 2 - 3.4, upper + 0.26, -0.4]} s={[1.0, 0.4, 0.8]} c={C.steel2} />
      </Roof>
    </group>
  );
}

function Shelter({ id, open }) {
  const w = id === "SH-01" ? 6.4 : 5.6;
  const base = 1.1;
  return (
    <group>
      {/* hollow perimeter walls (cutaway interior lives inside) */}
      <Bx p={[0, base / 2, -1.44]} s={[w, base, 0.12]} c="#9aa2ab" />
      <Bx p={[0, base / 2, 1.44]} s={[w, base, 0.12]} c="#9aa2ab" />
      <Bx p={[-w / 2 + 0.06, base / 2, 0]} s={[0.12, base, 3.0]} c="#9aa2ab" />
      <Bx p={[w / 2 - 0.06, base / 2, 0]} s={[0.12, base, 3.0]} c="#9aa2ab" />
      {/* entrance + loading door on the base facade */}
      <Bx p={[-w / 2 + 0.8, 0.65, 1.52]} s={[1.0, 1.1, 0.06]} c="#1b212a" />
      <Bx p={[w / 2 - 1.4, 0.8, 1.52]} s={[1.8, 1.5, 0.06]} c="#5a616b" />
      {/* lid: upper wall band, cap, roof vents */}
      <Roof open={open} y={base}>
        <Bx p={[0, (2.3 - base) / 2, 0]} s={[w, 2.3 - base, 3.0]} c="#9aa2ab" />
        <Bx p={[0, 2.3 - base + 0.1, 0]} s={[w + 0.25, 0.2, 3.25]} c="#ffffff" map={ROOF} />
        {[-w / 4, w / 4].map((x) => (
          <Cy key={x} p={[x, 2.3 - base + 0.3, 0]} r={0.22} h={0.5} c={C.steel2} seg={10} />
        ))}
      </Roof>
    </group>
  );
}

function OpsCenter({ open }) {
  const base = 1.1;
  return (
    <group>
      {/* hollow perimeter walls (cutaway interior inside) + bermed shoulders */}
      <Bx p={[0, base / 2, -1.54]} s={[6.2, base, 0.12]} c="#7c848e" />
      <Bx p={[0, base / 2, 1.54]} s={[6.2, base, 0.12]} c="#7c848e" />
      <Bx p={[-3.04, base / 2, 0]} s={[0.12, base, 3.2]} c="#7c848e" />
      <Bx p={[3.04, base / 2, 0]} s={[0.12, base, 3.2]} c="#7c848e" />
      {[-3.3, 3.3].map((x) => (
        <Bx key={x} p={[x, 0.4, 0]} s={[1.2, 0.8, 3.4]} c="#6e6a52" />
      ))}
      {/* blast door on the base facade */}
      <Bx p={[0, 0.6, 1.63]} s={[1.3, 1.2, 0.1]} c="#39424d" metal={0.6} rough={0.5} />
      {/* lid: upper band, cap, roof dishes + mast */}
      <Roof open={open} y={base}>
        <Bx p={[0, (2.0 - base) / 2, 0]} s={[6.2, 2.0 - base, 3.2]} c="#7c848e" />
        <Bx p={[0, 2.0 - base + 0.1, 0]} s={[6.7, 0.2, 3.7]} c="#ffffff" map={ROOF} />
        <group position={[1.7, 2.0 - base + 0.5, -0.5]} rotation={[0.6, 0.3, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3]} />
            <meshStandardMaterial color="#4a5460" roughness={0.5} metalness={0.5} side={2} />
          </mesh>
        </group>
        <group position={[-1.2, 2.0 - base + 0.5, -0.6]} rotation={[0.75, -0.4, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 3]} />
            <meshStandardMaterial color="#4a5460" roughness={0.5} metalness={0.5} side={2} />
          </mesh>
        </group>
        <Cy p={[-2.6, 2.0 - base + 1.3, 0.9]} r={0.05} h={2.6} c={C.steel2} seg={6} />
        <mesh position={[-2.6, 2.0 - base + 2.65, 0.9]}>
          <sphereGeometry args={[0.09, 8, 6]} />
          <meshStandardMaterial color={C.bk} emissive={C.bk} emissiveIntensity={1.4} />
        </mesh>
      </Roof>
    </group>
  );
}

/* ---------- assembly ---------- */

function NodeBuilding({ n, status, open, onFocus }) {
  const pos = worldPos(n);
  const critical = CRITICAL.has(n.id);
  const color = STATUS_COLOR[status];

  const structure = () => {
    switch (n.id) {
      case "PW-01":
      case "PW-02":
        return <Substation big={n.id === "PW-01"} />;
      case "PW-03":
        return <FeederPole />;
      case "WT-01":
        return <TreatmentPlant />;
      case "WT-02":
        return <PumpStation />;
      case "WT-03":
        return <ReservoirTower />;
      case "TL-01":
        return <ServerHub />;
      case "TL-02":
        return <CellTower status={status} />;
      case "TL-03":
        return <Exchange />;
      case "HM-01":
      case "HM-02":
        return <Hospital big={n.id === "HM-01"} open={open} />;
      case "SH-01":
      case "SH-02":
        return <Shelter id={n.id} open={open} />;
      case "CS-01":
        return <OpsCenter open={open} />;
      default:
        return null;
    }
  };

  return (
    <group
      position={pos}
      onClick={(e) => {
        e.stopPropagation();
        onFocus(n.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    >
      {/* schematic pad */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[PAD.w, 0.12, PAD.d]} />
        <meshStandardMaterial color={C.pad} roughness={1} />
      </mesh>
      {/* live status beacon pole */}
      <group position={[-PAD.w / 2 + 0.35, 0, PAD.d / 2 - 0.3]}>
        <Cy p={[0, 0.55, 0]} r={0.035} h={1.1} c={C.steel2} seg={6} />
        <mesh position={[0, 1.18, 0]}>
          <sphereGeometry args={[0.11, 10, 8]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} />
        </mesh>
      </group>
      {structure()}
      {critical && <Interior id={n.id} status={status} open={open} />}
    </group>
  );
}

export default function Buildings({ states, focusId, onFocus }) {
  return (
    <group>
      {NODES.map((n) => (
        <NodeBuilding
          key={n.id}
          n={n}
          status={states[n.id].status}
          open={focusId === n.id}
          onFocus={onFocus}
        />
      ))}
    </group>
  );
}
