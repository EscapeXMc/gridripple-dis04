// Watches whether the city is still in view and reports a screen-space
// bearing to the HUD pill. Shows when the city center leaves the camera
// frustum (or sits behind the camera) or the camera drifts too far out,
// hides the moment the city is framed again. While a cutaway is focused the
// guide stays off (the focus readout + Esc already lead back).

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const CENTER = new THREE.Vector3(0, 10, 0);
const SPHERE = new THREE.Sphere(CENTER, 90); // metro footprint radius
const FAR = 380; // beyond this the city is lost in the fog anyway

export default function CityGuide({ enabled, onGuide }) {
  const camera = useThree((s) => s.camera);
  const frustum = useRef(new THREE.Frustum());
  const pm = useRef(new THREE.Matrix4());
  const dir = useRef(new THREE.Vector3());
  const last = useRef("|");

  useFrame(() => {
    if (!enabled) {
      if (last.current !== "|") {
        last.current = "|";
        onGuide({ show: false, angle: 0 });
      }
      return;
    }
    pm.current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.current.setFromProjectionMatrix(pm.current);
    const dist = camera.position.distanceTo(CENTER);
    const inView = dist <= FAR && frustum.current.intersectsSphere(SPHERE);

    // camera-space bearing toward the city (x right, y up); when the city is
    // behind the camera these signs still give the correct turn direction
    dir.current.copy(CENTER).sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
    const angle = Math.round((Math.atan2(-dir.current.y, dir.current.x) * 180) / Math.PI / 15) * 15;

    const show = !inView;
    const key = `${show ? 1 : 0}:${show ? angle : 0}`;
    if (key !== last.current) {
      last.current = key;
      onGuide({ show, angle });
    }
  });

  return null;
}
