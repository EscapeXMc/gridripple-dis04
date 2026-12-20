// Greater metro: the NYC-scale ring around the schematic district.
// Static geometry is merged per material (streets, crossings, kerbs, foliage)
// so a thousand real-world details cost a dozen draw calls.

import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  GROUND, AVE_X, AVE_W, AVE_LEN, STZ_Z, STZ_W, ROAD_X, ROAD_Z, ROAD_W, WALK_W,
  PARK, SKYLINE_Z, WATER, blockSight, C,
} from "./world.js";
import {
  asphaltTexture, sidewalkTexture, crosswalkTexture, tiled,
} from "./textures.js";
import Lot, { chooseLot } from "./MetroBlocks.jsx";
import Wires from "./Wires.jsx";

const HW = WALK_W / 2;
const EDGE = GROUND.w / 2 - 2;

/* ---------- merge helpers ---------- */

function mergedBoxes(items) {
  const geos = items
    .filter(({ s }) => s[0] > 0 && s[1] > 0 && s[2] > 0)
    .map(({ p, s }) => {
    const g = new THREE.BoxGeometry(s[0], s[1], s[2]);
    g.translate(p[0], p[1], p[2]);
    return g;
  });
  const m = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return m;
}

function mergedPlanes(items) {
  const geos = items
    .filter(({ w, d }) => w > 0 && d > 0)
    .map(({ x, z, w, d }) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, 0.072, z);
    return g;
  });
  const m = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return m;
}

function scaleUV(g, rx, ry) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
  uv.needsUpdate = true;
}

function rnd(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/* ---------- street grid ---------- */

function roadItems() {
  const asph = [];
  const walk = [];
  const line = [];
  const push = (axis, at, w, len, drop) => {
    const half = w / 2;
    const y = 0.02 + drop;
    if (axis === "z") {
      asph.push({ p: [at, y, 0], s: [w, 0.04, len] });
      line.push({ p: [at, y + 0.025, 0], s: [0.07, 0.045, len] });
      for (const s of [1, -1])
        walk.push({ p: [at + s * (half + HW + HW), 0.05, 0], s: [half + HW, 0.07, len] });
    } else {
      asph.push({ p: [0, y, at], s: [len, 0.04, w] });
      line.push({ p: [0, y + 0.025, at], s: [len, 0.045, 0.07] });
      for (const s of [1, -1])
        walk.push({ p: [0, 0.05, at + s * (half + HW + HW)], s: [len, 0.07, half + HW] });
    }
  };
  for (const x of AVE_X) push("z", x, AVE_W, AVE_LEN, -0.002);
  for (const z of STZ_Z) push("x", z, STZ_W, GROUND.w, 0);
  return { asph: mergedBoxes(asph), walk: mergedBoxes(walk), line: mergedBoxes(line) };
}

function crosswalks() {
  const items = [];
  for (const x of [...ROAD_X, ...AVE_X])
    for (const z of [...ROAD_Z, ...STZ_Z]) items.push({ x, z, w: 1.9, d: 1.9 });
  return mergedPlanes(items);
}

/* ---------- blocks: kerb slabs + lots ---------- */

function xBands() {
  const out = [];
  for (let i = 0; i < AVE_X.length - 1; i++) {
    const a = AVE_X[i];
    const b = AVE_X[i + 1];
    if (a < 0 && b > 0) continue; // central district band
    out.push([a + AVE_W / 2, b - AVE_W / 2, "city"]);
  }
  out.push([-EDGE, -106 - AVE_W / 2, "skyline"]);
  out.push([106 + AVE_W / 2, EDGE, "skyline"]);
  return out;
}

function zBands() {
  const out = [];
  for (let i = 0; i < STZ_Z.length - 1; i++) {
    const a = STZ_Z[i];
    const b = STZ_Z[i + 1];
    if (a < 0 && b > 0) continue;
    out.push([a + STZ_W / 2, b - STZ_W / 2]);
  }
  return out;
}

// central band lots dodge the three core road corridors and the promenade
const CENTRAL_X = [[-32.2, -16.1], [-12.1, -8], [8, 11.9], [15.9, 32.2]];

function heightFor(x, z, seed, skyline) {
  if (skyline) return 26 + rnd(seed + 5) * 30;
  const dist = Math.hypot(x, z);
  const r = rnd(seed + 5);
  if (dist < 48) return 6 + r * 14; // centre lots: bigger frontage (NYC-style)
  if (dist < 76) return 9 + r * 22;
  return 14 + r * 26;
}

function buildBlocks() {
  const slabs = [];
  const lots = [];
  let seed = 1000;
  const addLots = (x0, x1, z0, z1, skyline) => {
    // kerb slab for the block
    slabs.push({ p: [(x0 + x1) / 2, 0.03, (z0 + z1) / 2], s: [x1 - x0, 0.06, z1 - z0], uv: [(x1 - x0) / 2.5, (z1 - z0) / 2.5] });
    // split into lots along x (wide blocks get two buildings)
    const parts = x1 - x0 > 9 ? [[x0, (x0 + x1) / 2 - 0.4], [(x0 + x1) / 2 + 0.4, x1]] : [[x0, x1]];
    for (const [lx0, lx1] of parts) {
      const w = lx1 - lx0 - 1.1;
      const d = z1 - z0 - 1.1;
      if (w < 3 || d < 3) continue;
      const cx = (lx0 + lx1) / 2;
      const cz = (z0 + z1) / 2;
      const h0 = heightFor(cx, cz, seed, skyline);
      const lot = chooseLot(seed, cx, cz, w, d, h0);
      if (lot) lots.push(lot);
      seed += 13;
    }
  };

  for (const [x0, x1, kind] of xBands()) {
    for (const [z0, z1] of zBands()) addLots(x0, x1, z0, z1, kind === "skyline");
  }
  for (const [x0, x1] of CENTRAL_X) {
    for (const [z0, z1] of zBands()) addLots(x0, x1, z0, z1, false);
  }

  // north skyline row along the park edge
  for (let x = -EDGE + 6; x < EDGE; x += 15) {
    if (Math.abs(x) < 9) continue;
    const w = 8.5;
    const d = SKYLINE_Z.z1 - SKYLINE_Z.z0 - 1.4;
    const h0 = 12 + rnd(seed + 5) * 14;
    const lot = chooseLot(seed, x, (SKYLINE_Z.z0 + SKYLINE_Z.z1) / 2, w, d, h0);
    if (lot) lots.push(lot);
    seed += 13;
  }
  return { slabs, lots };
}

/* ---------- foliage + lamps (merged) ---------- */

function foliage() {
  const trunks = [];
  const cans = [];
  const poles = [];
  const heads = [];
  const put = (x, z, scale = 1) => {
    if (blockSight(x, z)) return;
    const r = rnd(x * 3.1 + z * 7.7);
    const s = scale * (0.85 + r * 0.5);
    trunks.push({ p: [x, 0.35 * s, z], s: [0.14 * s, 0.7 * s, 0.14 * s] });
    cans.push({ p: [x, (0.75 + 0.55 * s) * s, z], s: [1.25 * s, 1.15 * s, 1.25 * s], rot: r * 3 });
    poles.push({ p: [x, 1.2, z], s: [0.1, 2.4, 0.1] });
    heads.push({ p: [x + 0.2, 2.42, z], s: [0.5, 0.09, 0.17] });
  };
  const lamp = (x, z) => {
    if (blockSight(x, z)) return;
    poles.push({ p: [x, 1.2, z], s: [0.1, 2.4, 0.1] });
    heads.push({ p: [x + 0.2, 2.42, z], s: [0.5, 0.09, 0.17] });
  };

  // street trees + lamps on both sides of every metro street
  for (const z of STZ_Z) {
    const off = STZ_W / 2 + WALK_W + 1.2;
    for (let x = -EDGE + 6; x < EDGE; x += 14) {
      if (AVE_X.some((a) => Math.abs(x - a) < 4.5)) continue;
      put(x, z + off * (rnd(x + z) > 0.5 ? 1 : -1));
      if (rnd(x * 2 + z) > 0.45) lamp(x + 6.5, z - off * (rnd(x - z) > 0.5 ? 1 : -1));
    }
  }
  // park strip: a loose grid of canopy behind the last street
  for (let x = -EDGE + 4; x < EDGE; x += 9) {
    for (let z = PARK.z0 + 2.5; z < PARK.z1 - 1; z += 6.5) {
      if (rnd(x * 5 + z * 3) > 0.35) put(x + (rnd(z * 7) - 0.5) * 3, z, 1.25);
    }
  }
  return {
    trunks: mergedBoxes(trunks),
    cans: mergedBoxes(cans),
    poles: mergedBoxes(poles),
    heads: mergedBoxes(heads),
  };
}

/* ---------- waterfront ---------- */

function waterfront() {
  const wall = mergedBoxes([
    { p: [0, 0.45, WATER.z0 - 0.7], s: [GROUND.w, 0.9, 1.4] },
    { p: [0, 0.9, WATER.z0 - 1.35], s: [GROUND.w, 0.1, 0.16] },
  ]);
  const far = mergedBoxes([{ p: [0, 0.7, -103], s: [GROUND.w, 1.4, 4] }]);
  return { wall, far };
}

/* ---------- assembly ---------- */

export default function Metro() {
  const roads = useMemo(roadItems, []);
  const crossings = useMemo(crosswalks, []);
  const blocks = useMemo(buildBlocks, []);
  const green = useMemo(foliage, []);
  const shore = useMemo(waterfront, []);

  const slabGeo = useMemo(() => {
    const geos = blocks.slabs.map(({ p, s, uv }) => {
      const g = new THREE.BoxGeometry(s[0], s[1], s[2]);
      scaleUV(g, uv[0], uv[1]);
      g.translate(p[0], p[1], p[2]);
      return g;
    });
    const m = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    return m;
  }, [blocks]);

  const asphalt = useMemo(() => tiled(asphaltTexture(), 1, 1), []);
  const walkTex = useMemo(() => tiled(sidewalkTexture(), 1, 1), []);

  return (
    <group>
      {/* streets */}
      <mesh geometry={roads.asph} receiveShadow>
        <meshStandardMaterial color="#ffffff" map={asphalt} roughness={0.95} />
      </mesh>
      <mesh geometry={roads.walk} receiveShadow>
        <meshStandardMaterial color="#ffffff" map={walkTex} roughness={1} />
      </mesh>
      <mesh geometry={roads.line} receiveShadow>
        <meshStandardMaterial color={C.line} roughness={1} />
      </mesh>
      <mesh geometry={crossings} receiveShadow>
        <meshStandardMaterial color="#ffffff" map={crosswalkTexture()} roughness={0.95} />
      </mesh>

      {/* block kerbs */}
      <mesh geometry={slabGeo} receiveShadow>
        <meshStandardMaterial color="#ffffff" map={walkTex} roughness={1} />
      </mesh>

      {/* buildings */}
      {blocks.lots.map((lot) => (
        <Lot key={lot.seed} lot={lot} />
      ))}

      {/* NYC rooftop antennas + sagging wires between neighbouring rooftops */}
      <Wires lots={blocks.lots} />

      {/* foliage + lamps */}
      <mesh geometry={green.trunks} castShadow receiveShadow>
        <meshStandardMaterial color="#6b5a45" roughness={1} />
      </mesh>
      <mesh geometry={green.cans} castShadow receiveShadow>
        <meshStandardMaterial color="#4f7d52" roughness={1} flatShading />
      </mesh>
      <mesh geometry={green.poles} castShadow>
        <meshStandardMaterial color={C.steel} roughness={0.7} metalness={0.4} />
      </mesh>
      <mesh geometry={green.heads}>
        <meshStandardMaterial color={C.dark} roughness={0.6} metalness={0.3} />
      </mesh>

      {/* harbour */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, (WATER.z0 + WATER.z1) / 2]}>
        <planeGeometry args={[GROUND.w, Math.abs(WATER.z1 - WATER.z0)]} />
        <meshStandardMaterial color="#3f6f8f" roughness={0.12} metalness={0.45} />
      </mesh>
      <mesh geometry={shore.wall} castShadow receiveShadow>
        <meshStandardMaterial color="#ffffff" map={walkTex} roughness={1} />
      </mesh>
      <mesh geometry={shore.far} receiveShadow>
        <meshStandardMaterial color="#8d949c" roughness={0.95} />
      </mesh>
    </group>
  );
}
