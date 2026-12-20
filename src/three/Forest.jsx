// Seamless looping forest perimeter around the greater metro.
// One fixed block of instanced trees + terrain mounds is recentered on the
// camera in whole-period jumps (period 600 > 2 x fog far 260), so the swap
// only ever happens fully inside the fog and the horizon never shows a void.
// Instances whose wrapped position lands inside the city buffer are hidden,
// so nothing ever clips into the metro ground, roads or buildings.

import { useRef, useMemo, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const P = 600; // wrap period; block edge sits at 300, beyond fog far (260)
const S = 15; // grid pitch
const HALF = P / 2;
const METRO_X = 136; // city buffer: metro ground is 260 wide, buildings to 128
const METRO_Z = 111; // metro ground is 210 deep
const CORRIDOR = 10; // north sight corridor keeps the overview camera axis open

const GREENS = ["#3e5a3a", "#46623f", "#37513a", "#4d6b45", "#415f42", "#51704a"];
const TRUNK = "#54402e";
const MOUND = "#4e5a48";

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function buildCells() {
  const cells = [];
  const n = Math.round(P / S);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      cells.push({
        bx: -HALF + i * S + (hash(i * 73 + j * 131) - 0.5) * S * 0.85,
        bz: -HALF + j * S + (hash(i * 197 + j * 57) - 0.5) * S * 0.85,
        yaw: hash(i * 11 + j * 7) * Math.PI * 2,
        h: hash(i * 5 + j * 91),
        c: hash(i * 41 + j * 3),
        s: hash(i * 29 + j * 17),
      });
    }
  }
  return cells;
}

const insideCity = (x, z) =>
  (Math.abs(x) < METRO_X && Math.abs(z) < METRO_Z) || (Math.abs(x) < CORRIDOR && z > 105);

export default function Forest() {
  const camera = useThree((s) => s.camera);
  const trunkRef = useRef();
  const lowRef = useRef();
  const highRef = useRef();
  const moundRef = useRef();

  const cells = useMemo(buildCells, []);
  const mounds = useMemo(() => cells.filter((c) => c.s > 0.955), [cells]);
  const last = useRef({ ox: NaN, oz: NaN });

  const M = useMemo(() => new THREE.Matrix4(), []);
  const Q = useMemo(() => new THREE.Quaternion(), []);
  const V = useMemo(() => new THREE.Vector3(), []);
  const SC = useMemo(() => new THREE.Vector3(), []);
  const UP = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const COL = useMemo(() => new THREE.Color(), []);

  // static per-instance colors (set once; matrices update on wrap jumps)
  useEffect(() => {
    const paint = (mesh, pick) => {
      if (!mesh) return;
      for (let i = 0; i < cells.length; i++) {
        COL.set(pick(cells[i], i));
        mesh.setColorAt(i, COL);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    paint(trunkRef.current, () => TRUNK);
    paint(lowRef.current, (c) => GREENS[Math.floor(c.c * GREENS.length) % GREENS.length]);
    paint(highRef.current, (c) =>
      GREENS[Math.floor((c.c * 7.3 + 0.5) % 1 * GREENS.length) % GREENS.length]
    );
    paint(moundRef.current, () => MOUND);
  }, [cells]);

  const write = (mesh, ox, oz, kind) => {
    if (!mesh) return;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const x = c.bx + ox;
      const z = c.bz + oz;
      const hide = kind === "mound" ? insideCity(x, z) : insideCity(x, z);
      if (hide) {
        M.makeScale(0, 0, 0);
        V.set(0, -999, 0);
        M.setPosition(V);
        mesh.setMatrixAt(i, M);
        continue;
      }
      if (kind === "mound") {
        if (!mounds.includes(c)) {
          M.makeScale(0, 0, 0);
          M.setPosition(V.set(0, -999, 0));
          mesh.setMatrixAt(i, M);
          continue;
        }
        const k = 0.7 + c.h * 1.1;
        Q.setFromAxisAngle(UP, c.yaw);
        SC.set(k * (14 + c.s * 10), 0.5 + c.h * 0.7, k * (14 + c.s * 10));
        V.set(x, -1.5, z);
        M.compose(V, Q, SC);
        mesh.setMatrixAt(i, M);
        continue;
      }
      const k = 0.72 + c.h * 0.75; // tree scale variation
      Q.setFromAxisAngle(UP, c.yaw);
      if (kind === "trunk") {
        SC.set(k, k, k);
        V.set(x, 1.5 * k, z);
      } else if (kind === "low") {
        SC.set(k, k, k);
        V.set(x, (2.2 + 2.75) * k, z);
      } else {
        // upper canopy cone
        SC.set(k, k, k);
        V.set(x, (6.2 + 2.0) * k, z);
      }
      M.compose(V, Q, SC);
      mesh.setMatrixAt(i, M);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  useFrame(() => {
    const ox = P * Math.round(camera.position.x / P);
    const oz = P * Math.round(camera.position.z / P);
    if (ox === last.current.ox && oz === last.current.oz) return;
    last.current = { ox, oz };
    write(trunkRef.current, ox, oz, "trunk");
    write(lowRef.current, ox, oz, "low");
    write(highRef.current, ox, oz, "high");
    write(moundRef.current, ox, oz, "mound");
  });

  const dyn = (mesh) => {
    if (mesh) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  };

  return (
    <group>
      {/* rolling terrain mounds (drawn first, slightly sunk) */}
      <instancedMesh
        ref={(m) => {
          moundRef.current = m;
          dyn(m);
        }}
        args={[undefined, undefined, cells.length]}
        frustumCulled={false}
        receiveShadow={false}
        castShadow={false}
      >
        <coneGeometry args={[1, 4, 8]} />
        <meshStandardMaterial color={MOUND} roughness={1} metalness={0} flatShading />
      </instancedMesh>

      <instancedMesh
        ref={(m) => {
          trunkRef.current = m;
          dyn(m);
        }}
        args={[undefined, undefined, cells.length]}
        frustumCulled={false}
        castShadow={false}
      >
        <cylinderGeometry args={[0.3, 0.46, 3, 5]} />
        <meshStandardMaterial color={TRUNK} roughness={1} metalness={0} flatShading />
      </instancedMesh>

      <instancedMesh
        ref={(m) => {
          lowRef.current = m;
          dyn(m);
        }}
        args={[undefined, undefined, cells.length]}
        frustumCulled={false}
        castShadow={false}
      >
        <coneGeometry args={[2.4, 5.5, 6]} />
        <meshStandardMaterial roughness={1} metalness={0} flatShading />
      </instancedMesh>

      <instancedMesh
        ref={(m) => {
          highRef.current = m;
          dyn(m);
        }}
        args={[undefined, undefined, cells.length]}
        frustumCulled={false}
        castShadow={false}
      >
        <coneGeometry args={[1.55, 4.2, 6]} />
        <meshStandardMaterial roughness={1} metalness={0} flatShading />
      </instancedMesh>
    </group>
  );
}

/* Camera-following outer turf so the ground never ends inside the fog range.
   Featureless + fogged: sliding with the camera is imperceptible. */
export function OuterGround() {
  const camera = useThree((s) => s.camera);
  const ref = useRef();
  useFrame(() => {
    if (ref.current) {
      ref.current.position.x = camera.position.x;
      ref.current.position.z = camera.position.z;
    }
  });
  return (
    <mesh ref={ref} position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={false}>
      <planeGeometry args={[760, 760]} />
      <meshStandardMaterial color="#67745f" roughness={1} metalness={0} />
    </mesh>
  );
}
