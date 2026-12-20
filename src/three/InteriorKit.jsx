// Shared interior prop kit — status-aware lights, furniture and low-poly people.
// Every piece reacts to the live propagate() status of its building.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { C, STATUS_COLOR } from "./world.js";

/* Live interior lighting state derived from the node's status */
export function lightFor(status) {
  switch (status) {
    case "BACKUP":
      return { amb: C.bk, ambI: 5.0, fixtures: 0.4, screens: 0.9, screenColor: C.bk, dead: false, emergency: false };
    case "DEGRADED":
      return { amb: C.dg, ambI: 3.5, fixtures: 0.12, screens: 0.7, screenColor: "#c98a5a", dead: false, emergency: true };
    case "OFFLINE":
      return { amb: C.off, ambI: 1.2, fixtures: 0, screens: 0.3, screenColor: "#7a4a46", dead: true, emergency: true };
    default:
      return { amb: "#cfe0f5", ambI: 8.0, fixtures: 1.2, screens: 0.9, screenColor: "#89b4c9", dead: false, emergency: false };
  }
}

/* ---------- primitives ---------- */

export function Wall({ p, s, c = "#2c333d" }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.95} />
    </mesh>
  );
}

export function Floor({ s, p = [0, 0.135, 0] }) {
  return (
    <mesh position={p} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={s} />
      <meshStandardMaterial color="#343c48" roughness={1} />
    </mesh>
  );
}

/* Emergency wall strip — flickers red when power is degraded or gone */
export function Strip({ p, s = [1.4, 0.06, 0.06], status, phase = 0 }) {
  const ref = useRef();
  const { emergency } = lightFor(status);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.material.emissiveIntensity = emergency
      ? 0.6 + 0.6 * Math.abs(Math.sin(clock.elapsedTime * 7 + phase))
      : 0.08;
  });
  return (
    <mesh position={p} ref={ref}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={emergency ? C.off : "#3a424d"} emissive={C.off} emissiveIntensity={0.08} />
    </mesh>
  );
}

/* Ceiling fixture — cuts out when the grid drops */
export function CeilingLight({ p, s = [1.1, 0.05, 0.22], status }) {
  const { fixtures } = lightFor(status);
  return (
    <mesh position={p}>
      <boxGeometry args={s} />
      <meshStandardMaterial color="#3a424d" emissive="#cfe0f5" emissiveIntensity={fixtures} />
    </mesh>
  );
}

/* Wall monitor / equipment screen */
export function Screen({ p, rot, s = [0.8, 0.5], status, tint }) {
  const L = lightFor(status);
  const color = tint ?? L.screenColor;
  return (
    <mesh position={p} rotation={rot}>
      <planeGeometry args={s} />
      <meshStandardMaterial color="#0f141a" emissive={color} emissiveIntensity={L.screens} roughness={1} />
    </mesh>
  );
}

/* Bed with a resting patient + live status marker at the head */
export function Bed({ p, rot = 0, status, patient = true }) {
  const mark = STATUS_COLOR[status];
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.78, 0.1, 0.42]} />
        <meshStandardMaterial color="#39424d" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.36, 0]} receiveShadow>
        <boxGeometry args={[0.74, 0.07, 0.38]} />
        <meshStandardMaterial color="#8b949e" roughness={1} />
      </mesh>
      <mesh position={[-0.3, 0.42, 0]}>
        <boxGeometry args={[0.16, 0.06, 0.3]} />
        <meshStandardMaterial color="#c9d1d9" roughness={1} />
      </mesh>
      {patient && (
        <group position={[0.04, 0.47, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <Person color="#7d8590" torso="#4d5866" />
        </group>
      )}
      {/* live status marker */}
      <mesh position={[0.44, 0.55, 0]}>
        <boxGeometry args={[0.07, 0.1, 0.07]} />
        <meshStandardMaterial color={mark} emissive={mark} emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

/* Shelter cot */
export function Cot({ p, rot = 0, status, person = false, seated = false }) {
  const mark = STATUS_COLOR[status];
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 0.06, 0.36]} />
        <meshStandardMaterial color="#3a424d" roughness={1} />
      </mesh>
      {[[-0.36, -0.15], [0.36, -0.15], [-0.36, 0.15], [0.36, 0.15]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.1, z]}>
          <boxGeometry args={[0.05, 0.2, 0.05]} />
          <meshStandardMaterial color={C.steel2} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.72, 0.05, 0.3]} />
        <meshStandardMaterial color="#5c6673" roughness={1} />
      </mesh>
      {person && (
        <group position={seated ? [0, 0.3, 0] : [0.04, 0.34, 0]} rotation={seated ? [0, Math.PI / 2, 0] : [0, 0, -Math.PI / 2]}>
          <Person color="#8b949e" torso="#4d5866" seated={seated} />
        </group>
      )}
      <mesh position={[0.42, 0.42, 0]}>
        <boxGeometry args={[0.06, 0.08, 0.06]} />
        <meshStandardMaterial color={mark} emissive={mark} emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

/* Low-poly capsule person: head + torso + limbs */
export function Person({ color = "#8b949e", torso, seated = false, lying = false }) {
  const body = torso ?? color;
  return (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow>
        <capsuleGeometry args={[0.11, 0.26, 4, 10]} />
        <meshStandardMaterial color={body} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.79, 0]} castShadow>
        <sphereGeometry args={[0.09, 12, 10]} />
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
      {!lying && (
        <>
          <mesh position={[-0.055, 0.17, 0]}>
            <capsuleGeometry args={[0.045, 0.2, 3, 8]} />
            <meshStandardMaterial color="#31383f" roughness={1} />
          </mesh>
          <mesh position={[0.055, 0.17, 0]}>
            <capsuleGeometry args={[0.045, 0.2, 3, 8]} />
            <meshStandardMaterial color="#31383f" roughness={1} />
          </mesh>
        </>
      )}
      <mesh position={[-0.16, seated ? 0.5 : 0.52, seated ? 0.08 : 0]} rotation={seated ? [-0.9, 0, 0] : [0, 0, 0.15]}>
        <capsuleGeometry args={[0.035, 0.2, 3, 8]} />
        <meshStandardMaterial color={body} roughness={1} />
      </mesh>
      <mesh position={[0.16, seated ? 0.5 : 0.52, seated ? 0.08 : 0]} rotation={seated ? [-0.9, 0, 0] : [0, 0, -0.15]}>
        <capsuleGeometry args={[0.035, 0.2, 3, 8]} />
        <meshStandardMaterial color={body} roughness={1} />
      </mesh>
    </group>
  );
}

/* Walking figure — ping-pongs along a path with a stride bob */
export function Walker({ from, to, color = "#8b949e", torso, speed = 1, phase = 0 }) {
  const g = useRef();
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = (Math.sin(clock.elapsedTime * speed + phase) + 1) / 2;
    const x = from[0] + (to[0] - from[0]) * t;
    const z = from[2] + (to[2] - from[2]) * t;
    const dir = Math.cos(clock.elapsedTime * speed + phase) >= 0 ? 1 : -1;
    g.current.position.set(x, from[1] + Math.abs(Math.sin(clock.elapsedTime * speed * 4 + phase)) * 0.02, z);
    g.current.rotation.y = (to[0] !== from[0] ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI);
  });
  return (
    <group ref={g} position={from}>
      <Person color={color} torso={torso} />
    </group>
  );
}

/* Backup diesel generator — vibrates and glows when the node falls to reserve */
export function Generator({ p, status }) {
  const g = useRef();
  const { dead } = lightFor(status);
  const on = status === "BACKUP" || status === "DEGRADED";
  useFrame(({ clock }) => {
    if (!g.current) return;
    if (on) {
      g.current.position.x = p[0] + Math.sin(clock.elapsedTime * 40) * 0.006;
      g.current.position.z = p[2] + Math.cos(clock.elapsedTime * 37) * 0.006;
    }
  });
  return (
    <group ref={g} position={p}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 0.7, 0.7]} />
        <meshStandardMaterial color="#39424d" roughness={0.7} metalness={0.35} />
      </mesh>
      <mesh position={[0.3, 0.55, 0.36]}>
        <boxGeometry args={[0.3, 0.25, 0.03]} />
        <meshStandardMaterial
          color="#14181e"
          emissive={dead ? "#14181e" : on ? C.bk : C.op}
          emissiveIntensity={on ? 1.6 : dead ? 0 : 0.6}
        />
      </mesh>
      <mesh position={[-0.4, 0.85, 0]}>
        <cylinderGeometry args={[0.07, 0.07, 0.4, 8]} />
        <meshStandardMaterial color={C.steel2} roughness={0.7} metalness={0.4} />
      </mesh>
    </group>
  );
}

/* Red emergency beacon — flickers when the building is dark */
export function Beacon({ p, status }) {
  const ref = useRef();
  const { emergency } = lightFor(status);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.material.emissiveIntensity = emergency
      ? (Math.sin(clock.elapsedTime * 9) > 0 ? 2.4 : 0.15)
      : 0.1;
  });
  return (
    <mesh position={p} ref={ref}>
      <sphereGeometry args={[0.07, 8, 6]} />
      <meshStandardMaterial color={C.off} emissive={C.off} emissiveIntensity={0.1} />
    </mesh>
  );
}
