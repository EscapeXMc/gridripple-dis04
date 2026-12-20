// Ground plane, road grid, sidewalks, streetlamps, trees and the residential
// town. Houses derive their window light from the nearest grid node's live
// status, so the town goes dark when the cascade takes its power down.

import { useMemo } from "react";
import { NODES } from "../data/mockGrid.js";
import { C, GROUND, ROAD_X, ROAD_Z, ROAD_W, WALK_W, HOUSE_CELLS, worldPos, nearestNode, STATUS_COLOR, blockSight, AVE_LEN } from "./world.js";
import { asphaltTexture, sidewalkTexture, turfTexture, roofTexture, tiled } from "./textures.js";

const GROUND_W = GROUND.w;
const GROUND_D = GROUND.d;

export default function Ground({ states }) {
  const roads = useMemo(() => {
    const list = [];
    for (const x of ROAD_X) list.push({ axis: "z", at: x });
    for (const z of ROAD_Z) list.push({ axis: "x", at: z });
    return list;
  }, []);

  const lamps = useMemo(() => {
    const list = [];
    for (const x of ROAD_X) for (const z of ROAD_Z) list.push([x, z]);
    // one mid-block lamp per road segment
    for (const x of ROAD_X) for (let i = 0; i < ROAD_Z.length - 1; i++) list.push([x, (ROAD_Z[i] + ROAD_Z[i + 1]) / 2]);
    for (const z of ROAD_Z) for (let i = 0; i < ROAD_X.length - 1; i++) list.push([(ROAD_X[i] + ROAD_X[i + 1]) / 2, z]);
    return list;
  }, []);

  const trees = useMemo(() => {
    const list = [];
    for (const cx of [-14.1, -0.1, 13.9]) for (const cz of [-11, -4, 3, 10]) list.push([cx + 2.4, cz + 2.4]);
    list.push([-26.5, -17.5], [26, -17.5], [-26.5, 17], [26, 17], [0, -19], [0, 18.5]);
    // never let foliage sit on a focus preset's lens or sightline
    return list.filter(([x, z]) => !blockSight(x, z));
  }, []);

  const houses = useMemo(() => {
    const list = [];
    for (const [cx, cz] of HOUSE_CELLS) {
      list.push({ x: cx - 2.6, z: cz - 0.9, rot: 0, flat: false });
      list.push({ x: cx + 2.5, z: cz - 0.9, rot: 0, flat: true });
      list.push({ x: cx - 0.4, z: cz + 1.0, rot: Math.PI, flat: cz > 10 });
    }
    return list;
  }, []);

  // Window light per house follows its nearest node's live status
  const houseLight = useMemo(() => {
    return houses.map((h) => {
      const n = nearestNode(h.x, h.z, NODES);
      const st = states[n.id].status;
      if (st === "OPERATIONAL") return { color: C.warm, intensity: 1.1 };
      if (st === "BACKUP") return { color: C.bk, intensity: 0.5 };
      if (st === "DEGRADED") return { color: C.dg, intensity: 0.22 };
      return { color: "#000000", intensity: 0 };
    });
  }, [houses, states]);

  // Procedural surface maps: one bitmap each, cloned per mesh for repeat
  const surf = useMemo(() => {
    const turf = tiled(turfTexture(), GROUND_W / 5, GROUND_D / 5);
    const roadZ = tiled(asphaltTexture(), 1, AVE_LEN / 4);
    const roadX = tiled(asphaltTexture(), GROUND_W / 4, 1);
    const walkZ = tiled(sidewalkTexture(), 1, AVE_LEN / 2);
    const walkX = tiled(sidewalkTexture(), GROUND_W / 2, 1);
    return { turf, roadZ, roadX, walkZ, walkX };
  }, []);
  const { turf, roadZ, roadX, walkZ, walkX } = surf;

  return (
    <group>
      {/* daylight terrain: mown green-grey turf (flat, Manhattan-like) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[GROUND_W, GROUND_D]} />
        <meshStandardMaterial color="#ffffff" map={turf} roughness={1} />
      </mesh>

      {/* asphalt roads + raised sidewalks + lane divider */}
      {roads.map((r, i) => {
        // vertical roads stop at the harbour / park edge; horizontals run full width
        const len = r.axis === "z" ? AVE_LEN : GROUND_W;
        const size = r.axis === "z" ? [ROAD_W, 0.04, len] : [len, 0.04, ROAD_W];
        const walkA = r.axis === "z" ? [ROAD_W / 2 + WALK_W / 2, 0.07, len] : [len, 0.07, ROAD_W / 2 + WALK_W / 2];
        const offA = r.axis === "z" ? [ROAD_W / 2 + WALK_W, 0, 0] : [0, 0, ROAD_W / 2 + WALK_W];
        const pos = r.axis === "z" ? [r.at, 0.02, 0] : [0, 0.02, r.at];
        const div = r.axis === "z" ? [0.07, 0.045, len] : [len, 0.045, 0.07];
        return (
          <group key={i}>
            <mesh position={pos} receiveShadow>
              <boxGeometry args={size} />
              <meshStandardMaterial color="#ffffff" map={r.axis === "z" ? roadZ : roadX} roughness={0.95} />
            </mesh>
            <mesh position={pos} receiveShadow>
              <boxGeometry args={div} />
              <meshStandardMaterial color={C.line} roughness={1} />
            </mesh>
            {[1, -1].map((s) => (
              <mesh
                key={s}
                position={[pos[0] + (r.axis === "z" ? offA[0] * s : 0), 0.05, pos[2] + (r.axis === "x" ? offA[2] * s : 0)]}
                receiveShadow
              >
                <boxGeometry args={walkA} />
                <meshStandardMaterial color="#ffffff" map={r.axis === "z" ? walkZ : walkX} roughness={1} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* streetlamps */}
      {lamps.map(([x, z], i) => (
        <group key={i} position={[x + (i % 2 ? 1.75 : -1.75), 0, z]}>
          <mesh position={[0, 1.2, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.07, 2.4, 8]} />
            <meshStandardMaterial color={C.steel} roughness={0.7} metalness={0.4} />
          </mesh>
          <mesh position={[0, 2.42, 0]}>
            <boxGeometry args={[0.5, 0.08, 0.16]} />
            <meshStandardMaterial color={C.steel2} roughness={0.7} metalness={0.4} />
          </mesh>
          <mesh position={[0.18, 2.36, 0]}>
            <boxGeometry args={[0.22, 0.07, 0.14]} />
            {/* lamps are off in daylight: the housing just catches the sun */}
            <meshStandardMaterial color={C.dark} roughness={0.6} metalness={0.3} />
          </mesh>
        </group>
      ))}

      {/* trees */}
      {trees.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.1, 0.7, 6]} />
            <meshStandardMaterial color="#2a2620" roughness={1} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <icosahedronGeometry args={[0.6, 0]} />
            <meshStandardMaterial color="#4a7a4f" roughness={1} flatShading />
          </mesh>
        </group>
      ))}

      {/* residential houses: windows follow live power status */}
      {houses.map((h, i) => (
        <House key={i} {...h} light={houseLight[i]} />
      ))}
    </group>
  );
}

function House({ x, z, rot, flat, light }) {
  const w = flat ? 2.3 : 2.4;
  const h = flat ? 3.4 : 1.7;
  const d = flat ? 2.2 : 2.0;
  const winColor = light.intensity > 0 ? light.color : "#0d1117";
  const rows = flat ? 3 : 1;
  const roofTex = useMemo(() => tiled(roofTexture(), 1.6, 1.6), []);

  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <mesh position={[0, h / 2 + 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={flat ? "#b9bfc7" : "#c9c3b8"} roughness={0.95} />
      </mesh>
      {!flat && (
        <mesh position={[0, h + 0.5, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[1.9, 0.9, 4]} />
          <meshStandardMaterial color="#7d5f4e" roughness={1} />
        </mesh>
      )}
      {flat && (
        <mesh position={[0, h + 0.1, 0]} castShadow>
          <boxGeometry args={[w + 0.15, 0.16, d + 0.15]} />
          <meshStandardMaterial color="#ffffff" map={roofTex} roughness={1} />
        </mesh>
      )}
      {/* windows: front face grid */}
      {Array.from({ length: rows }).map((_, r) =>
        [-0.6, 0.6].map((wx) => (
          <mesh key={`${r}-${wx}`} position={[wx, 0.7 + r * 1.0, d / 2 + 0.012]}>
            <planeGeometry args={[0.5, 0.42]} />
            <meshStandardMaterial
              color={winColor}
              emissive={winColor}
              emissiveIntensity={light.intensity * 0.7}
              roughness={0.35}
              metalness={0.2}
            />
          </mesh>
        ))
      )}
      {/* door */}
      <mesh position={[0, 0.45, d / 2 + 0.012]}>
        <planeGeometry args={[0.5, 0.8]} />
        <meshStandardMaterial color="#5a4a3f" roughness={1} />
      </mesh>
      {/* assigned grid node tag keeps the outage story legible */}
      <mesh position={[0, 0.02, -d / 2 - 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.4, 0.1]} />
        <meshStandardMaterial color={light.intensity > 0.3 ? C.op : C.off} emissive={light.intensity > 0.3 ? C.op : C.off} emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

export { STATUS_COLOR };
