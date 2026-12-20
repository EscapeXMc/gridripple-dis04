// Street life: instanced traffic and pedestrians on the metro grid.
// One draw call each, deterministic paths, no physics engine needed:
// lanes run along avenue/street centrelines and wrap at the district edge.

import { useMemo, useRef, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { AVE_X, AVE_W, AVE_LEN, STZ_Z, STZ_W, GROUND, blockSight } from "./world.js";

const CAR_COLORS = [
  "#e8a317", "#e8a317", "#e8a317", // NYC cabs dominate
  "#2f3439", "#c9ccd1", "#7d858c", "#8f1d1d", "#1f4e79", "#e6e8ea",
];

function rnd(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function carGeometry() {
  const body = new THREE.BoxGeometry(1.62, 0.62, 3.5);
  body.translate(0, 0.5, 0);
  const cabin = new THREE.BoxGeometry(1.44, 0.56, 1.9);
  cabin.translate(0, 1.02, -0.25);
  const nose = new THREE.BoxGeometry(1.5, 0.2, 0.5);
  nose.translate(0, 0.78, 1.55);
  const g = mergeGeometries([body, cabin, nose], false);
  body.dispose();
  cabin.dispose();
  nose.dispose();
  return g;
}

function buildCars() {
  const items = [];
  let seed = 7;
  // avenues: two lanes each direction
  for (const ax of AVE_X) {
    for (const dir of [1, -1]) {
      for (let k = 0; k < 2; k++) {
        const lane = dir * (AVE_W / 4 + k * 0.95 * dir);
        items.push({
          axis: "z",
          line: ax + lane,
          s: (rnd(seed) * AVE_LEN) - AVE_LEN / 2,
          v: (3.5 + rnd(seed + 1) * 2.5) * dir,
          color: CAR_COLORS[Math.floor(rnd(seed + 2) * CAR_COLORS.length)],
          seed,
        });
        seed += 7;
      }
    }
  }
  // cross streets: skip the central band where the district lives
  for (const sz of STZ_Z) {
    for (const dir of [1, -1]) {
      for (let k = 0; k < 2; k++) {
        const lane = dir * (STZ_W / 4 + k * 0.95 * dir);
        items.push({
          axis: "x",
          line: sz + lane,
          s: (rnd(seed) * GROUND.w) - GROUND.w / 2,
          v: (3 + rnd(seed + 1) * 1.5) * dir,
          color: CAR_COLORS[Math.floor(rnd(seed + 2) * CAR_COLORS.length)],
          seed,
        });
        seed += 7;
      }
    }
  }
  return items;
}

function buildWalkers() {
  const items = [];
  let seed = 99;
  for (const sz of STZ_Z) {
    for (const side of [1, -1]) {
      for (let x = -GROUND.w / 2 + 8; x < GROUND.w / 2 - 8; x += 11) {
        if (rnd(seed) > 0.62) {
          seed += 3;
          continue;
        }
        const z = sz + side * (STZ_W / 2 + 0.65);
        if (blockSight(x, z)) {
          seed += 3;
          continue;
        }
        items.push({
          x0: x,
          z,
          v: (0.9 + rnd(seed + 1) * 0.7) * (rnd(seed + 2) > 0.5 ? 1 : -1),
          phase: rnd(seed + 3) * Math.PI * 2,
          coat: ["#3a3f46", "#5a4632", "#2c3e50", "#6b6f76", "#7a3b3b", "#455052"][
            Math.floor(rnd(seed + 4) * 6)
          ],
          seed,
        });
        seed += 3;
      }
    }
  }
  return items;
}

export default function Traffic({ reduced }) {
  const cars = useMemo(buildCars, []);
  const walkers = useMemo(buildWalkers, []);
  const carRef = useRef();
  const pedRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const carGeo = useMemo(carGeometry, []);
  const pedGeo = useMemo(() => {
    const body = new THREE.CapsuleGeometry(0.17, 0.5, 3, 8);
    body.translate(0, 0.52, 0);
    const head = new THREE.SphereGeometry(0.13, 8, 6);
    head.translate(0, 0.98, 0);
    const g = mergeGeometries([body, head], false);
    body.dispose();
    head.dispose();
    return g;
  }, []);

  const carTints = useMemo(
    () => cars.map((c) => new THREE.Color(c.color)),
    [cars]
  );
  const pedTints = useMemo(
    () => walkers.map((w) => new THREE.Color(w.coat)),
    [walkers]
  );

  // per-instance paint / coat colours (setColorAt builds instanceColor for us)
  useEffect(() => {
    const cm = carRef.current;
    const pm = pedRef.current;
    if (cm) {
      cars.forEach((c, i) => cm.setColorAt(i, carTints[i]));
      if (cm.instanceColor) cm.instanceColor.needsUpdate = true;
    }
    if (pm) {
      walkers.forEach((w, i) => pm.setColorAt(i, pedTints[i]));
      if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
    }
  }, [cars, walkers, carTints, pedTints]);

  useFrame((state, dt) => {
    const d = Math.min(dt, 0.05);
    const t = state.clock.elapsedTime;
    const cm = carRef.current;
    const pm = pedRef.current;
    if (!cm || !pm) return;

    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (!reduced) c.s += c.v * d;
      const half = c.axis === "z" ? AVE_LEN / 2 : GROUND.w / 2;
      if (c.s > half) c.s -= half * 2;
      else if (c.s < -half) c.s += half * 2;
      if (c.axis === "z") {
        dummy.position.set(c.line, 0.2, c.s);
        dummy.rotation.set(0, c.v > 0 ? 0 : Math.PI, 0);
      } else {
        dummy.position.set(c.s, 0.2, c.line);
        dummy.rotation.set(0, c.v > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      }
      dummy.updateMatrix();
      cm.setMatrixAt(i, dummy.matrix);
    }
    cm.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      if (!reduced) w.x0 += w.v * d;
      const half = GROUND.w / 2 - 6;
      if (w.x0 > half) w.x0 -= half * 2;
      else if (w.x0 < -half) w.x0 += half * 2;
      const bob = reduced ? 0 : Math.abs(Math.sin(t * 5 + w.phase)) * 0.05;
      dummy.position.set(w.x0, 0.09 + bob, w.z);
      dummy.rotation.set(0, w.v > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      dummy.updateMatrix();
      pm.setMatrixAt(i, dummy.matrix);
    }
    pm.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={carRef}
        args={[carGeo, undefined, cars.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial roughness={0.35} metalness={0.25} />
      </instancedMesh>
      <instancedMesh
        ref={pedRef}
        args={[pedGeo, undefined, walkers.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial roughness={0.9} metalness={0} />
      </instancedMesh>
      <Signals />
    </group>
  );
}

/* Traffic signals at avenue x street crossings (red / yellow / green cycle). */
function Signals() {
  const signs = useMemo(() => {
    const arr = [];
    for (const x of AVE_X) for (const z of STZ_Z) if (!blockSight(x, z)) arr.push({ x, z });
    return arr;
  }, []);
  const ref = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const sigGeo = useMemo(() => {
    const pole = new THREE.CylinderGeometry(0.045, 0.045, 1.7, 6);
    pole.translate(0, 0.85, 0);
    const hab = new THREE.BoxGeometry(0.62, 0.5, 0.5);
    hab.translate(0, 1.5, 0);
    const red = new THREE.BoxGeometry(0.2, 0.09, 0.2);
    red.translate(-0.22, 1.5, 0);
    const yel = new THREE.BoxGeometry(0.2, 0.09, 0.2);
    yel.translate(0, 1.5, 0);
    const grn = new THREE.BoxGeometry(0.2, 0.09, 0.2);
    grn.translate(0.22, 1.5, 0);
    return mergeGeometries([pole, hab, red, yel, grn], false);
  }, []);
  const COLS = ["#f85149", "#e8c98a", "#2ea043", "#8b949e", "#8b949e"];

  useFrame((state) => {
    const m = ref.current;
    if (!m || !signs.length) return;
    const t = state.clock.elapsedTime;
    const phase = Math.floor(t / 1) % 4;
    const on = phase === 0 ? 0 : phase === 1 ? 1 : phase === 2 ? 2 : 3;
    const n = signs.length * 5;
    for (let i = 0; i < n; i++) {
      const s = signs[Math.floor(i / 5)];
      const k = i % 5;
      const dx = [-0.31, 0, -0.22, 0, 0.22][k];
      const dy = [0.85, 1.5, 1.5, 1.5, 1.5][k];
      dummy.position.set(s.x + dx, dy, s.z);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (m.setColorAt) m.setColorAt(i, new THREE.Color(k === on ? COLS[k] : "#4a525c"));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  if (!signs.length || !sigGeo) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[sigGeo, undefined, signs.length * 5]}
      frustumCulled={false}
    >
      <meshStandardMaterial roughness={0.4} metalness={0.1} />
    </instancedMesh>
  );
}
