// Outer-city building factory: procedural NYC massing with pre-war brick blocks,
// limestone walks-ups, concrete offices and glass towers with setbacks,
// parapets, water towers, HVAC and antennas. No external models.

import { C, metroHeight } from "./world.js";
import { facadeTexture, roofTexture } from "./textures.js";

/* deterministic per-lot randomness (stable across reloads) */
function rnd(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const TONES = {
  brick: ["#a2604c", "#966b52", "#8c5a4e", "#a8785c", "#b09070"],
  stone: ["#cec6b6", "#d9d2c4", "#c6bfae", "#d2c4ae"],
  concrete: ["#a9afb6", "#b8bcc0", "#a3a9b0", "#c0c4c8"],
  glass: ["#8fa7b8", "#7e93a6", "#93a9b5", "#a3b6c2"],
};

const STYLE = { brick: "brick", stone: "plain", concrete: "plain", glass: "glass" };

const SURFACE = {
  brick: { rough: 0.92, metal: 0.0 },
  stone: { rough: 0.8, metal: 0.02 },
  concrete: { rough: 0.85, metal: 0.03 },
  glass: { rough: 0.22, metal: 0.55 },
};

/* Choose a typology from the proposed height, then re-govern through
   metroHeight (apron / promenade / orbit-band rules live in world.js). */
export function chooseLot(seed, x, z, w, d, h0) {
  const h = metroHeight(x, z, h0);
  if (h <= 0) return null;
  const r = rnd(seed);
  let type;
  if (h <= 6) type = r < 0.55 ? "brick" : "concrete";
  else if (h <= 16) type = r < 0.5 ? "brick" : r < 0.8 ? "stone" : "concrete";
  else type = r < 0.45 ? "glass" : r < 0.75 ? "concrete" : "stone";
  const tone = TONES[type][Math.floor(rnd(seed + 7) * TONES[type].length)];
  return { x, z, w, d, h, type, tone, seed };
}

function Box({ p, s, c, map, rough, metal }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} map={map} roughness={rough} metalness={metal} />
    </mesh>
  );
}

export default function Lot({ lot }) {
  const { x, z, w, d, h, type, tone, seed } = lot;
  const style = STYLE[type];
  const surf = SURFACE[type];
  const base = 0.05; // sits on the block sidewalk slab
  const facade = facadeTexture(w, h, style);
  const roof = roofTexture();

  const r1 = rnd(seed + 1);
  const r2 = rnd(seed + 2);
  const r3 = rnd(seed + 3);

  // setback: tall towers step back once (NYC zoning silhouette)
  const stepped = h > 20;
  const lowerH = stepped ? h * 0.68 : h;
  const upperH = stepped ? h - lowerH : 0;
  const uw = stepped ? w * 0.66 : 0;
  const ud = stepped ? d * 0.66 : 0;

  const topY = base + h;
  const detail = [];

  // rooftop plant: water towers on pre-war blocks, HVAC on the big ones
  if (type !== "glass" && h < 20 && r1 < 0.45) {
    const wx = x + (r2 - 0.5) * (w - 1.8);
    const wz = z + (r3 - 0.5) * (d - 1.8);
    detail.push(
      <group key="wt" position={[wx, topY, wz]}>
        <Box p={[0, 0.18, 0]} s={[1.0, 0.36, 1.0]} c="#7d7466" rough={0.9} metal={0} />
        <mesh position={[0, 0.95, 0]} castShadow>
          <cylinderGeometry args={[0.6, 0.64, 1.2, 12]} />
          <meshStandardMaterial color="#7a6552" roughness={0.95} />
        </mesh>
        <mesh position={[0, 1.75, 0]} castShadow>
          <coneGeometry args={[0.7, 0.5, 12]} />
          <meshStandardMaterial color="#5b4c3f" roughness={0.95} />
        </mesh>
      </group>
    );
  } else if (h > 7) {
    detail.push(
      <Box
        key="hvac"
        p={[x + (r2 - 0.5) * (w - 2.2), topY + 0.3, z + (r3 - 0.5) * (d - 2)]}
        s={[1.5, 0.6, 1.1]}
        c={C.steel2}
        rough={0.6}
        metal={0.4}
      />
    );
    if (r1 < 0.5) {
      detail.push(
        <mesh
          key="vent"
          position={[x + (r3 - 0.5) * (w - 1.4), topY + 0.35, z + (r2 - 0.5) * (d - 1.4)]}
          castShadow
        >
          <cylinderGeometry args={[0.28, 0.28, 0.7, 10]} />
          <meshStandardMaterial color={C.steel2} roughness={0.6} metalness={0.4} />
        </mesh>
      );
    }
  }
  if (h > 30) {
    detail.push(
      <mesh key="mast" position={[x + (r2 - 0.5) * w * 0.5, topY + 1.4, z]} castShadow>
        <cylinderGeometry args={[0.05, 0.08, 2.8, 6]} />
        <meshStandardMaterial color="#5d656f" roughness={0.5} metalness={0.6} />
      </mesh>
    );
  }

  return (
    <group>
      {/* main massing */}
      <Box
        p={[x, base + lowerH / 2, z]}
        s={[w, lowerH, d]}
        c={tone}
        map={facade}
        rough={surf.rough}
        metal={surf.metal}
      />
      {stepped && (
        <Box
          p={[x, base + lowerH + upperH / 2, z]}
          s={[uw, upperH, ud]}
          c={tone}
          map={facadeTexture(uw, upperH, style)}
          rough={surf.rough}
          metal={surf.metal}
        />
      )}
      {/* parapet cap closes the window texture on top */}
      <Box
        p={[x, topY + 0.18, z]}
        s={[(stepped ? uw : w) + 0.18, 0.36, (stepped ? ud : d) + 0.18]}
        c="#ffffff"
        map={roof}
        rough={0.95}
        metal={0}
      />
      {detail}
    </group>
  );
}
