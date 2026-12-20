// Interior cutaway layouts for the five critical facilities.
// Mounted only while the roof is lifting (open), so interior lights never
// leak through closed walls.

import { lightFor, Wall, Floor, Strip, CeilingLight, Screen, Bed, Cot, Person, Walker, Generator, Beacon } from "./InteriorKit.jsx";
import { C } from "./world.js";

export default function Interior({ id, status, open }) {
  if (!open) return null;
  const L = lightFor(status);
  return (
    <group>
      {/* cool/warm ambient spill from the room itself */}
      <pointLight position={[0, 1.6, 0]} color={L.amb} intensity={L.ambI} distance={12} decay={2} />
      {id === "HM-01" && <Hospital big status={status} />}
      {id === "HM-02" && <Hospital big={false} status={status} />}
      {id === "SH-01" && <Shelter w={6.4} status={status} />}
      {id === "SH-02" && <Shelter w={5.6} status={status} />}
      {id === "CS-01" && <Ops status={status} />}
    </group>
  );
}

/* ---------------- Hospital: ICU + ward + reception + generator wing ---------------- */

function Hospital({ big, status }) {
  const w = big ? 5.4 : 4.2;
  const hw = w / 2;
  const bedsIcu = big ? [-2.1, -1.3] : [-1.5];
  const bedsWard = big ? [0.1, 1.0, 1.9] : [0.2, 1.1];
  return (
    <group>
      <Floor s={[5.15, 2.3]} p={[0, 0.135, -0.35]} />
      <Floor s={[1.7, 2.1]} p={[-1.8, 0.135, 1.4]} />
      {/* partitions */}
      <Wall p={[-0.85, 0.68, -0.7]} s={[0.06, 1.1, 1.5]} />
      <Wall p={[-1.7, 0.68, -0.15]} s={[1.7, 1.1, 0.06]} />
      <Wall p={[hw - 0.9, 0.68, 0.35]} s={[0.06, 1.1, 0.8]} />
      {/* ICU monitors */}
      {bedsIcu.map((x, i) => (
        <group key={x}>
          <Screen p={[x, 0.95, -1.42]} s={[0.5, 0.34]} status={status} tint="#7ee2a8" />
          <Bed p={[x, 0.13, -1.0]} status={status} />
        </group>
      ))}
      {/* general ward */}
      {bedsWard.map((x) => (
        <group key={x}>
          <Screen p={[x, 0.95, -1.42]} s={[0.4, 0.28]} status={status} />
          <Bed p={[x, 0.13, -1.0]} status={status} />
        </group>
      ))}
      {/* reception desk + staff */}
      <Wall p={[0.7, 0.36, 0.55]} s={[1.5, 0.46, 0.4]} c="#39424d" />
      <Screen p={[1.1, 0.68, 0.42]} rot={[-0.5, 0, 0]} s={[0.4, 0.26]} status={status} />
      <group position={[0.7, 0.13, 0.15]}>
        <Person color="#c9a27e" torso="#dfe6ee" />
      </group>
      {/* corridor traffic */}
      <Walker from={[-0.4, 0.13, 0.45]} to={[hw - 1.2, 0.13, 0.45]} color="#c9a27e" torso="#dfe6ee" speed={0.7} />
      {big && (
        <>
          {/* backup diesel generator room (wing) */}
          <Generator p={[-1.9, 0.13, 1.5]} status={status} />
          <Wall p={[-2.6, 0.68, 1.4]} s={[0.06, 1.1, 2.0]} />
          <Beacon p={[-1.0, 1.05, 0.9]} status={status} />
        </>
      )}
      {/* overhead emergency strips along the walls */}
      <Strip p={[-0.2, 1.08, -1.4]} s={[2.4, 0.06, 0.06]} status={status} phase={0} />
      <Strip p={[0.6, 1.08, 0.72]} s={[2.6, 0.06, 0.06]} status={status} phase={1.7} />
      <CeilingLight p={[-1.6, 1.05, -0.6]} status={status} />
      <CeilingLight p={[1.2, 1.05, -0.6]} status={status} />
      <CeilingLight p={[0.6, 1.05, 0.5]} status={status} />
      {/* ambulance-bay triage sign */}
      <Screen p={[hw - 0.4, 0.9, 0.79]} s={[0.5, 0.24]} status={status} tint={C.off} />
    </group>
  );
}

/* ---------------- Shelter: cot rows + crates + charging + water ---------------- */

function Shelter({ w, status }) {
  const cols = w > 6 ? [-2.4, -1.2, 0, 1.2] : [-1.9, -0.7, 0.5];
  const seatedIdx = w > 6 ? [1, 3] : [1];
  return (
    <group>
      <Floor s={[w - 0.3, 2.7]} />
      {/* cot rows */}
      {cols.map((x, i) => (
        <Cot key={`a${x}`} p={[x, 0.13, -0.75]} status={status} person={i % 2 === 0} />
      ))}
      {cols.map((x, i) => (
        <Cot key={`b${x}`} p={[x, 0.13, 0.15]} status={status} person={seatedIdx.includes(i)} seated={seatedIdx.includes(i)} />
      ))}
      {/* supply crates */}
      <group position={[w / 2 - 0.7, 0.13, -1.0]}>
        <mesh position={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[0.5, 0.5, 0.5]} />
          <meshStandardMaterial color="#4a5460" roughness={1} />
        </mesh>
        <mesh position={[0.4, 0.2, 0.1]} castShadow>
          <boxGeometry args={[0.4, 0.4, 0.4]} />
          <meshStandardMaterial color="#3d4650" roughness={1} />
        </mesh>
        <mesh position={[0.1, 0.7, 0.05]} castShadow>
          <boxGeometry args={[0.4, 0.4, 0.4]} />
          <meshStandardMaterial color="#525c69" roughness={1} />
        </mesh>
      </group>
      {/* charging station bench */}
      <group position={[-w / 2 + 0.5, 0.13, 1.0]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.3, 0.08, 0.4]} />
          <meshStandardMaterial color="#39424d" roughness={0.9} />
        </mesh>
        {[-0.4, 0, 0.4].map((x) => (
          <mesh key={x} position={[x, 0.4, 0]}>
            <boxGeometry args={[0.16, 0.12, 0.04]} />
            <meshStandardMaterial color="#14181e" emissive={status === "OPERATIONAL" ? C.op : status === "OFFLINE" ? C.off : C.bk} emissiveIntensity={1.2} />
          </mesh>
        ))}
      </group>
      {/* water dispenser */}
      <group position={[-w / 2 + 0.45, 0.13, -0.4]}>
        <mesh position={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[0.3, 0.5, 0.3]} />
          <meshStandardMaterial color="#39424d" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.3, 10]} />
          <meshStandardMaterial color="#31556b" roughness={0.4} metalness={0.2} />
        </mesh>
      </group>
      {/* residents */}
      <Walker from={[-1.6, 0.13, 1.05]} to={[w / 2 - 1.4, 0.13, 1.05]} color="#b98d6a" torso="#5c6673" speed={0.55} phase={2.1} />
      <group position={[w / 2 - 1.0, 0.13, 0.6]}>
        <Person color="#8f6f52" torso="#4d5866" />
      </group>
      {/* strips + fixtures + beacon */}
      <Strip p={[0, 1.08, -1.35]} s={[w - 1.2, 0.06, 0.06]} status={status} />
      <Strip p={[0, 1.08, 1.35]} s={[w - 1.2, 0.06, 0.06]} status={status} phase={2.4} />
      <CeilingLight p={[-w / 4, 1.05, -0.3]} status={status} />
      <CeilingLight p={[w / 4, 1.05, -0.3]} status={status} />
      <Beacon p={[w / 2 - 0.4, 1.05, 1.2]} status={status} />
    </group>
  );
}

/* ---------------- Ops Center: console arc + wall monitors + racks + briefing ---------------- */

function Ops({ status }) {
  const consoles = [-2, -1, 0, 1, 2];
  return (
    <group>
      <Floor s={[5.9, 3.0]} />
      {/* curved console desks facing the wall */}
      {consoles.map((x) => {
        const z = -1.05 + Math.abs(x) * 0.12;
        const rot = -x * 0.16;
        return (
          <group key={x} position={[x, 0.13, z]} rotation={[0, rot, 0]}>
            <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.9, 0.1, 0.5]} />
              <meshStandardMaterial color="#39424d" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.17, 0]}>
              <boxGeometry args={[0.8, 0.34, 0.4]} />
              <meshStandardMaterial color="#2a313a" roughness={0.9} />
            </mesh>
            <Screen p={[0, 0.5, -0.18]} rot={[-0.5, 0, 0]} s={[0.6, 0.36]} status={status} />
            <Screen p={[0, 0.47, 0.1]} rot={[-1.1, 0, 0]} s={[0.5, 0.26]} status={status} tint="#8fb4c9" />
          </group>
        );
      })}
      {/* operators at the consoles */}
      <group position={[-1, 0.13, -0.35]} rotation={[0, Math.PI, 0]}>
        <Person color="#c9a27e" torso="#4d5866" seated />
      </group>
      <group position={[1, 0.13, -0.35]} rotation={[0, Math.PI, 0]}>
        <Person color="#a5795a" torso="#4d5866" seated />
      </group>
      {/* glowing wall monitors */}
      <Screen p={[-1.6, 1.0, -1.52]} s={[1.7, 0.9]} status={status} />
      <Screen p={[0.4, 1.0, -1.52]} s={[1.7, 0.9]} status={status} tint="#8fb4c9" />
      <Screen p={[2.2, 1.0, -1.52]} s={[1.1, 0.7]} status={status} tint={status === "OFFLINE" ? C.off : C.op} />
      {/* server racks */}
      {[0, 1, 2].map((i) => (
        <group key={i} position={[2.55, 0.13, -0.6 + i * 0.75]}>
          <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.5, 1.1, 0.55]} />
            <meshStandardMaterial color="#20262e" roughness={0.7} metalness={0.3} />
          </mesh>
          {[0.3, 0.55, 0.8].map((y) => (
            <mesh key={y} position={[-0.26, y, 0]}>
              <boxGeometry args={[0.02, 0.1, 0.3]} />
              <meshStandardMaterial
                color="#0f141a"
                emissive={status === "OPERATIONAL" ? C.op : status === "OFFLINE" ? C.off : C.bk}
                emissiveIntensity={1.1}
              />
            </mesh>
          ))}
        </group>
      ))}
      {/* briefing table */}
      <group position={[-1.4, 0.13, 0.85]}>
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.08, 0.8]} />
          <meshStandardMaterial color="#3d4650" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.18, 0]}>
          <boxGeometry args={[1.3, 0.36, 0.5]} />
          <meshStandardMaterial color="#2a313a" roughness={0.9} />
        </mesh>
        {[[-0.5, 0.62], [0.5, 0.62], [-0.5, -0.62], [0.5, -0.62]].map(([x, z], i) => (
          <group key={i} position={[x, 0, z]} rotation={[0, z > 0 ? Math.PI : 0, 0]}>
            <Person color="#8f6f52" torso="#5c6673" seated />
          </group>
        ))}
      </group>
      {/* traffic + strips */}
      <Walker from={[-2.6, 0.13, 1.2]} to={[1.6, 0.13, 1.2]} color="#c9a27e" torso="#dfe6ee" speed={0.6} phase={1.2} />
      <Strip p={[0, 1.08, 1.45]} s={[4.6, 0.06, 0.06]} status={status} />
      <Strip p={[-2.9, 1.08, 0]} s={[0.06, 0.06, 2.4]} status={status} phase={1.9} />
      <CeilingLight p={[-1.6, 1.05, 0.2]} status={status} />
      <CeilingLight p={[1.4, 1.05, 0.2]} status={status} />
      <Beacon p={[-2.7, 1.05, -1.3]} status={status} />
      <Generator p={[-2.4, 0.13, 1.05]} status={status} />
    </group>
  );
}
