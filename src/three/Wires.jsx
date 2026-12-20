// NYC-style rooftop wiring: one antenna per lot + sparse sag between
// neighbouring rooftops (clean, Manhattan-boulevard scale, nothing piled up).

import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { C } from "./world.js";

const ANT_R = 0.022;
const ANT_H = 1.5;
const ANT_TIP_R = 0.09;

/* quadratic bezier tube between p0..p1 with peak sag below the tops */
function sagTube(p0, p1, sag) {
  const n = 24;
  const pts = [];
  const x0 = p0[0], y0 = p0[1], z0 = p0[2];
  const x1 = p1[0], y1 = p1[1], z1 = p1[2];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const mt = 1 - t;
    const x = mt * mt * x0 + 2 * mt * t * ((x0 + x1) / 2) + t * t * x1;
    const z = mt * mt * z0 + 2 * mt * t * ((z0 + z1) / 2) + t * t * z1;
    // control point mid-height minus sag; y stays near the roof line
    pts.push([x, y0 - sag * Math.sin(Math.PI * t) * 0.5, z]);
  }
  // safe curve: CatmullRom through the sampled bezier, tube geometry
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  return new THREE.TubeGeometry(curve, 16, 0.035, 4, false);
}

/* neighbour rule: same block band (z overlap) and |dx| small; cap per lot */
function connections(lots) {
  const out = [];
  const spans = lots.map((l) => [l.z, l.z + l.d]);
  for (let i = 0; i < lots.length; i++) {
    const used = new Set();
    let count = 0;
    for (let j = 0; j < lots.length && count < 1; j++) {
      if (j === i || used.has(j)) continue;
      const li = lots[i];
      if (Math.abs(li.x + li.w / 2 - (lots[j].x - lots[j].w / 2)) > 3.5) continue;
      if (lots[j].z > spans[i][1] + 1 || li.z < spans[j][0] - 1) continue;
      if (Math.abs(li.h - lots[j].h) > 5) continue;
      used.add(j);
      out.push([li, lots[j]]);
      count++;
    }
  }
  return out;
}

export default function Wires({ lots }) {
  // antenna geometry per lot
  const antGeo = useMemo(() => {
    const geos = [];
    for (const l of lots) {
      const g = new THREE.CylinderGeometry(ANT_R, ANT_R, ANT_H, 6);
      g.translate(0, ANT_H / 2, l.d / 2 - 0.4);
      geos.push(g);
      const tip = new THREE.SphereGeometry(ANT_TIP_R, 8, 6);
      tip.translate(0, ANT_H + 0.5, l.d / 2 - 0.4);
      geos.push(tip);
    }
    return mergeGeometries(geos, false);
  }, [lots]);

  // sagging wire geometry between neighbouring rooftop tops
  const wireGeo = useMemo(() => {
    const geos = [];
    for (const [a, b] of connections(lots)) {
      const g = sagTube(
        [a.x + a.w / 2, a.h, a.z + a.d / 2],
        [b.x + b.w / 2, b.h, b.z + b.d / 2],
        Math.min(a.h, b.h) * 0.04
      );
      geos.push(g);
    }
    return geos.length ? mergeGeometries(geos, false) : null;
  }, [lots]);

  return (
    <group>
      {antGeo ? (
        <mesh geometry={antGeo} frustumCulled={false}>
          <meshStandardMaterial color={C.steel} roughness={0.6} metalness={0.5} />
        </mesh>
      ) : null}
      {wireGeo ? (
        <mesh geometry={wireGeo} frustumCulled={false}>
          <meshStandardMaterial color={C.dark} roughness={0.9} metalness={0} />
        </mesh>
      ) : null}
    </group>
  );
}
