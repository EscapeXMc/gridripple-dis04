// Live 3D dependency network — raised TubeGeometry links between all 14 nodes,
// colour-coded by the source node's live status, with travelling pulse spheres.
// Failed links (source OFFLINE) pulse in reverse red along the failure wave.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { NODES } from "../data/mockGrid.js";
import { EDGE_LIST } from "../engine/propagate.js";
import { worldPos, C } from "./world.js";

const STATUS_COLOR = {
  OPERATIONAL: C.op,
  BACKUP: C.bk,
  DEGRADED: C.dg,
  OFFLINE: C.off,
};

const tmp = new THREE.Vector3();

function Link({ a, b, status, phase, reduced, dim }) {
  const failed = status === "OFFLINE";
  const color = failed ? C.off : STATUS_COLOR[status];

  const curve = useMemo(() => {
    const pa = new THREE.Vector3(a[0], 1.0, a[2]);
    const pb = new THREE.Vector3(b[0], 1.0, b[2]);
    const mid = pa.clone().add(pb).multiplyScalar(0.5);
    mid.y = 1.0 + Math.min(2.4, pa.distanceTo(pb) * 0.16 + 0.55);
    return new THREE.QuadraticBezierCurve3(pa, mid, pb);
  }, [a, b]);

  const geo = useMemo(() => new THREE.TubeGeometry(curve, 36, 0.055, 6, false), [curve]);
  const pulse = useRef();
  const tubeMat = useRef();

  const speed = failed ? 0.55 : status === "OPERATIONAL" ? 0.45 : 0.28;

  useFrame(({ clock }) => {
    if (tubeMat.current) {
      tubeMat.current.emissiveIntensity = failed
        ? 0.7 + 0.5 * Math.sin(clock.elapsedTime * 5 + phase)
        : 0.55;
    }
    if (!pulse.current) return;
    if (reduced) {
      pulse.current.position.copy(curve.getPointAt(0.5));
      return;
    }
    let t = (clock.elapsedTime * speed + phase) % 1;
    if (failed) t = 1 - t; // reverse: the failure wave runs upstream
    pulse.current.position.copy(curve.getPointAt(t));
  });

  return (
    <group>
      <mesh geometry={geo} receiveShadow>
        <meshStandardMaterial
          ref={tubeMat}
          color={color}
          emissive={color}
          emissiveIntensity={0.55}
          roughness={0.55}
          metalness={0.3}
          transparent={dim}
          opacity={dim ? 0.12 : 1}
        />
      </mesh>
      {!dim && (
        <mesh ref={pulse} position={tmp.set(0, 0, 0)}>
          <sphereGeometry args={[failed ? 0.14 : 0.11, 10, 8]} />
          <meshBasicMaterial color={color} />
        </mesh>
      )}
    </group>
  );
}

export default function Network({ states, reduced, dim }) {
  const byId = useMemo(() => Object.fromEntries(NODES.map((n) => [n.id, n])), []);
  const links = useMemo(
    () =>
      EDGE_LIST.map((e, i) => {
        const a = worldPos(byId[e.from]);
        const b = worldPos(byId[e.to]);
        return { key: `${e.from}>${e.to}`, a, b, from: e.from, phase: (i * 0.37) % 1 };
      }),
    [byId]
  );

  return (
    <group>
      {links.map((l) => (
        <Link key={l.key} a={l.a} b={l.b} status={states[l.from].status} phase={l.phase} reduced={reduced} dim={dim} />
      ))}
    </group>
  );
}
