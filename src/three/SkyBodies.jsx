// Sky bodies: a deterministic star dome that fades in during the night half
// of the day/night transition. No texture maps (a material `map` throws
// refreshTransformUniform errors in this rig), so stars are plain points.

import { useMemo } from "react";
import * as THREE from "three";

const STAR_COUNT = 420;
const STAR_R = 330;

function starPositions() {
  const pos = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const y = 2 * Math.random() - 1;
    const phi = Math.acos(Math.max(-1, Math.min(1, y)));
    const theta = Math.random() * Math.PI * 2;
    pos[i * 3] = Math.sin(phi) * Math.cos(theta) * STAR_R;
    pos[i * 3 + 1] = Math.abs(y) * STAR_R;
    pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * STAR_R;
  }
  return pos;
}

export default function SkyBodies({ blend }) {
  const starGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(starPositions(), 3));
    return g;
  }, []);
  const showStars = blend > 0.5;

  return (
    <points geometry={starGeo}>
      <pointsMaterial
        color="#e8eefc"
        size={0.7}
        transparent
        opacity={showStars ? 0.95 : 0}
        depthWrite={false}
      />
    </points>
  );
}
