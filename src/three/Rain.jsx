// Rain: falling streaks over the city (only when the user's weather says rain).
// Instanced thin vertical rods, no texture (avoids shader uniform pitfalls).

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const COUNT = 380;

export default function Rain({ count = COUNT }) {
  const geo = useMemo(() => new THREE.BoxGeometry(0.03, 0.5, 0.03), []);
  const pos = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 280;
      arr[i * 3 + 1] = Math.random() * 130 - 10;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 280;
    }
    return arr;
  }, [count]);
  const ref = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, dt) => {
    if (!ref.current) return;
    const m = ref.current;
    for (let i = 0; i < count; i++) {
      let y = pos[i * 3 + 1] - 9 * dt;
      if (y < -5) {
        y = 125;
        pos[i * 3] = (Math.random() - 0.5) * 280;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 280;
      }
      dummy.position.set(pos[i * 3], y, pos[i * 3 + 2]);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]} frustumCulled={false}>
      <meshBasicMaterial color="#a8c4e8" transparent opacity={0.55} />
    </instancedMesh>
  );
}
