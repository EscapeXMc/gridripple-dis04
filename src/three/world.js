// GridRipple 3D world: maps the schematic viewBox (1140x700) onto a city grid.
// One source of truth for coordinates so the 2D map and 3D city agree.

export const S = 0.05; // schematic unit -> world unit

// Node center in world space (x right, z toward viewer / "south" on the map)
export const NODE_SCALE = 2.2; // core nodes: footprint + height scale

export function worldPos(n) {
  return [(n.x + 88 - 570) * S * NODE_SCALE, 0, (n.y + 36 - 350) * S * NODE_SCALE];
}

// Node footprints (schematic 176x72 -> 8.8 x 3.4 world, trimmed to clear sidewalks)
export const PAD = { w: 8.8 * NODE_SCALE, d: 3.4 * NODE_SCALE };

// Road centre lines: midpoints between node columns / rows
export const ROAD_X = [-14.1 * NODE_SCALE, -0.1 * NODE_SCALE, 13.9 * NODE_SCALE];
export const ROAD_Z = [-11 * NODE_SCALE, -4 * NODE_SCALE, 3 * NODE_SCALE, 10 * NODE_SCALE];
export const ROAD_W = 2.6;
export const WALK_W = 0.35;

// Empty city blocks (column x row) get houses so the town reads as lived-in
export const HOUSE_CELLS = [
  [-7.1 * NODE_SCALE, -14.5 * NODE_SCALE], [6.9 * NODE_SCALE, -14.5 * NODE_SCALE],   // r0 c2, c3
  [6.9 * NODE_SCALE, -7.5 * NODE_SCALE], [20.9 * NODE_SCALE, -7.5 * NODE_SCALE],     // r1 c3, c4
  [-21.1 * NODE_SCALE, -0.5 * NODE_SCALE], [20.9 * NODE_SCALE, -0.5 * NODE_SCALE],   // r2 c1, c4
];

// Daytime palette: pale sky, green-grey turf, dark asphalt, light concrete.
export const C = {
  ground: "#5f6a5e",
  road: "#33383e",
  walk: "#a3a9b1",
  line: "#e2e5e9",
  pad: "#8b929b",
  steel: "#5d656f",
  steel2: "#868e98",
  concrete: "#6a717b",
  dark: "#3f464f",
  op: "#2ea043",
  bk: "#d29922",
  dg: "#db6d28",
  off: "#f85149",
  ink: "#e6edf3",
  ink2: "#8b949e",
  warm: "#e8c98a",
};

export const SKY = "#cfe3f2";
export const HAZE = "#c9dcec";
// night palette (day/night fast transition under 4s)
export const NIGHT_SKY = "#0b1220";
export const NIGHT_FOG = "#101826";

export const STATUS_COLOR = {
  OPERATIONAL: C.op,
  BACKUP: C.bk,
  DEGRADED: C.dg,
  OFFLINE: C.off,
};

// Camera presets (position, look-target): cutaways sit at ~70° so the open
// floor plan reads from above; overview pulls back to frame the greater city
// (positions scaled with the node scale)
export const PRESETS = {
  overview: { pos: [0, 58 * NODE_SCALE, 92 * NODE_SCALE], target: [0, 0, -2 * NODE_SCALE] },
  "HM-01": { pos: [-5.4 * NODE_SCALE, 11.2 * NODE_SCALE, 16.9 * NODE_SCALE], target: [-7.1 * NODE_SCALE, 0.6 * NODE_SCALE, 13.5 * NODE_SCALE] },
  "SH-01": { pos: [-19.0 * NODE_SCALE, 10.9 * NODE_SCALE, 10.7 * NODE_SCALE], target: [-21.1 * NODE_SCALE, 0.6 * NODE_SCALE, 6.5 * NODE_SCALE] },
  "CS-01": { pos: [-19.0 * NODE_SCALE, 10.9 * NODE_SCALE, 17.7 * NODE_SCALE], target: [-21.1 * NODE_SCALE, 0.6 * NODE_SCALE, 13.5 * NODE_SCALE] },
};

export function focusPreset(id, pos) {
  if (PRESETS[id]) return PRESETS[id];
  // generic node: high three-quarter view, never low enough to meet a canopy
  return { pos: [pos[0] + 7, 9, pos[2] + 9], target: [pos[0], 0.8, pos[2]] };
}

/* Foliage keep-out: no tree may sit on a focus preset's lens, inside its orbit
   ring, or across its sightline: so cutaways never get a canopy in the face. */
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function blockSight(x, z) {
  // north promenade: keep the overview camera's axis down to the district clear
  if (Math.abs(x) < 8 && z > 24) return true;
  for (const id of ["HM-01", "SH-01", "CS-01"]) {
    const p = PRESETS[id];
    const cx = p.pos[0];
    const cz = p.pos[2];
    const tx = p.target[0];
    const tz = p.target[2];
    if (Math.hypot(x - cx, z - cz) < 5.5 * NODE_SCALE) return true; // at the lens
    if (Math.hypot(x - tx, z - tz) < 5.0 * NODE_SCALE) return true; // at the target, any orbit azimuth
    if (segDist(x, z, cx, cz, tx, tz) < 2.8 * NODE_SCALE) return true; // across the shot
  }
  return false;
}

/* ---------------- greater metro (NYC-scale ring around the district) ---------------- */

export const GROUND = { w: 260, d: 210 };

// avenues run north-south every 18 units, streets east-west every 14
export const AVE_X = [-106, -88, -70, -52, -34, 34, 52, 70, 88, 106];
export const AVE_W = 3.6;
export const AVE_LEN = 170.8; // spans z -85.4 .. 85.4 (stops at park / seawall)
export const STZ_Z = [-84, -70, -56, -42, -28, 28, 42, 56, 70, 84];
export const STZ_W = 2.8;

// no-build district margin + north sight corridor
export const APRON = { x0: -29, z0: -23, x1: 29, z1: 25 };
export const PARK = { z0: 85.4, z1: 97 }; // green strip behind the last street
export const SKYLINE_Z = { z0: 100, z1: 106 }; // tower row pushed back, low-rise horizon
export const WATER = { z0: -89, z1: -101 }; // harbour along the south edge

function apronDist(x, z) {
  if (x >= APRON.x0 && x <= APRON.x1 && z >= APRON.z0 && z <= APRON.z1) return -1;
  const dx = Math.max(APRON.x0 - x, 0, x - APRON.x1);
  const dz = Math.max(APRON.z0 - z, 0, z - APRON.z1);
  return Math.hypot(dx, dz);
}

/* Height governor for outer-city lots:
   - inside the district apron: nothing (the schematic owns that ground)
   - north promenade (|x| < 8, z > 24): nothing, keeps the overview axis open
   - first blocks past the apron: low-rise frontage (orbit clearance, <= 4.2)
   - flanking the promenade: capped at 13 so the skyline behind stays visible */
export function metroHeight(x, z, h) {
  const d = apronDist(x, z);
  if (d < 0) return 0;
  if (Math.abs(x) < 8 && z > 24) return 0;
  if (z > 24 && Math.abs(x) < 21) h = Math.min(h, 13);
  if (d < 8) h = Math.min(h, 4.2);
  return h;
}

export function inApron(x, z) {
  return apronDist(x, z) < 0;
}

// Nearest node for a point (assigns each house to a grid node for power status)
export function nearestNode(x, z, nodes) {
  let best = null;
  let bd = Infinity;
  for (const n of nodes) {
    const [nx, , nz] = worldPos(n);
    const d = (nx - x) ** 2 + (nz - z) ** 2;
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}
