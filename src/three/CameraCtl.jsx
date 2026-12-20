// Custom camera input: drag to orbit, scroll to zoom, W/A/S/D + Space/Shift to
// fly, and click the 3D block to capture the mouse (pointer lock) for
// Minecraft-style free look, plus imperative zoomIn/zoomOut.
// Any user input cancels a preset flight (onUserInput).

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const MIN_PHI = 0.2;
const MAX_PHI = 1.38;
const MIN_DIST = 7;
const MAX_DIST = 300;
const MIN_PITCH = -1.4; // look down limit (rad)
const MAX_PITCH = 1.4; // look up limit (rad)
const LOOK_SENS = 0.00154; // rad per pixel (70% of the original 0.0022)
const MOVE_SPEED = 28; // world units / second (2x)
const SMOOTH = 10; // velocity easing (higher = snappier ramp)
const ZOOM_STEP = 1.2;
const MOVE_CODES = ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft", "ShiftRight"];

export default function CameraCtl({ targetRef, apiTarget, onUserInput }) {
  const camera = useThree((s) => s.camera);
  const drag = useRef(null);
  const keys = useRef(new Set());
  const orbit = useRef(null); // { theta, phi, dist } — source of truth when unlocked
  const fl = useRef({ yaw: 0, pitch: 0 }); // freelook orientation when locked
  const euler = useRef(new THREE.Euler(0, 0, 0, "YXZ"));
  const off = useRef(new THREE.Vector3());
  const fwd = useRef(new THREE.Vector3());
  const right = useRef(new THREE.Vector3());
  const up = useRef(new THREE.Vector3(0, 1, 0));
  const delta = useRef(new THREE.Vector3());
  const desired = useRef(new THREE.Vector3());
  const vel = useRef(new THREE.Vector3());

  const isLocked = () => !!document.pointerLockElement;

  // position the camera on the orbit sphere around the target and aim at it
  const applyOrbit = () => {
    const o = orbit.current;
    const t = targetRef.current.position;
    camera.position.copy(t).add(new THREE.Vector3().setFromSpherical(new THREE.Spherical(o.theta, o.phi, o.dist)));
    camera.lookAt(t);
  };

  // re-derive the orbit sphere from wherever the camera currently is
  const syncOrbitFromCamera = () => {
    off.current.subVectors(camera.position, targetRef.current.position);
    const sp = new THREE.Spherical().setFromVector3(off.current);
    orbit.current.theta = sp.theta;
    orbit.current.phi = sp.phi;
    orbit.current.dist = sp.radius;
  };

  // move camera + target together so the orbit offset (and view) stays put
  const translate = (vec) => {
    camera.position.add(vec);
    targetRef.current.position.add(vec);
  };

  // zoom in/out: orbit distance when unlocked, dolly along the view when locked
  const zoom = (out) => {
    if (isLocked()) {
      camera.getWorldDirection(fwd.current);
      delta.current.copy(fwd.current).multiplyScalar((out ? -1 : 1) * 6);
      translate(delta.current);
      syncOrbitFromCamera();
    } else {
      const o = orbit.current;
      o.dist = Math.max(MIN_DIST, Math.min(MAX_DIST, o.dist * (out ? ZOOM_STEP : 1 / ZOOM_STEP)));
      applyOrbit();
    }
  };

  useEffect(() => {
    // seed the orbit from the initial camera placement
    off.current.subVectors(camera.position, targetRef.current.position);
    const sp = new THREE.Spherical().setFromVector3(off.current);
    orbit.current = { theta: sp.theta, phi: sp.phi, dist: sp.radius };

    const onDown = (e) => {
      if (e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest("button")) return;
      // re-click while locked releases the mouse
      if (isLocked()) {
        document.exitPointerLock();
        return;
      }
      if (onUserInput) onUserInput();
      // start a drag-orbit as a fallback; it is ignored once the lock engages
      drag.current = { x: e.clientX, y: e.clientY };
      const cv = document.querySelector("canvas");
      if (cv && cv.requestPointerLock) {
        try {
          const r = cv.requestPointerLock();
          if (r && typeof r.catch === "function") r.catch(() => {});
        } catch (_) {
          /* keep the drag fallback */
        }
      }
    };

    const onMove = (e) => {
      if (isLocked() || !drag.current) return; // freelook owns the mouse when locked
      const dx = e.clientX - drag.current.x;
      const dy = e.clientY - drag.current.y;
      drag.current = { x: e.clientX, y: e.clientY };
      const o = orbit.current;
      o.theta -= dx * 0.0035;
      o.phi = Math.max(MIN_PHI, Math.min(MAX_PHI, o.phi - dy * 0.0035));
      applyOrbit();
    };

    const onUp = () => {
      drag.current = null;
    };

    const onWheel = (e) => {
      e.preventDefault();
      if (onUserInput) onUserInput();
      zoom(e.deltaY > 0);
    };

    const kd = (e) => {
      if (MOVE_CODES.includes(e.code)) {
        if (e.code === "Space") e.preventDefault(); // stop scroll / button activation
        keys.current.add(e.code);
        if (onUserInput) onUserInput();
      }
    };
    const ku = (e) => {
      if (e.code === "Space") e.preventDefault();
      keys.current.delete(e.code);
    };

    // pointer-lock free look: movementX/movementY is the reliable API while captured
    const onLockMove = (e) => {
      if (!isLocked()) return;
      const f = fl.current;
      f.yaw -= (e.movementX ?? 0) * LOOK_SENS;
      f.pitch -= (e.movementY ?? 0) * LOOK_SENS;
      f.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, f.pitch));
      euler.current.set(f.pitch, f.yaw, 0);
      camera.quaternion.setFromEuler(euler.current);
    };

    const onLockChange = () => {
      if (isLocked()) {
        // seed freelook from the current view so locking never jumps
        euler.current.setFromQuaternion(camera.quaternion, "YXZ");
        fl.current.yaw = euler.current.y;
        fl.current.pitch = euler.current.x;
        drag.current = null;
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      } else {
        // unlock: re-aim at the target and resync the orbit from where we are
        camera.lookAt(targetRef.current.position);
        syncOrbitFromCamera();
      }
    };

    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    document.addEventListener("mousemove", onLockMove);
    document.addEventListener("pointerlockchange", onLockChange);

    if (apiTarget) {
      apiTarget.current = { zoomIn: () => zoom(false), zoomOut: () => zoom(true) };
    }

    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      document.removeEventListener("mousemove", onLockMove);
      document.removeEventListener("pointerlockchange", onLockChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const k = keys.current;
    const active = k.size > 0;
    const moving = vel.current.lengthSq() > 1e-6;
    if (!active && !moving) return;

    desired.current.set(0, 0, 0);
    if (active) {
      // W/S follow the horizontal view direction, A/D strafe, Space/Shift rise/sink
      camera.getWorldDirection(fwd.current);
      fwd.current.y = 0;
      if (fwd.current.lengthSq() < 1e-6) fwd.current.set(0, 0, -1);
      fwd.current.normalize();
      right.current.crossVectors(fwd.current, up.current).normalize();
      const strafe = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0);
      const ahead = (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0);
      const rise = (k.has("Space") ? 1 : 0) - ((k.has("ShiftLeft") || k.has("ShiftRight")) ? 1 : 0);
      desired.current
        .addScaledVector(right.current, strafe)
        .addScaledVector(fwd.current, ahead)
        .addScaledVector(up.current, rise);
      if (desired.current.lengthSq() > 0) desired.current.normalize().multiplyScalar(MOVE_SPEED);
    }

    // ease velocity toward the desired speed: ramps up on press, glides to a stop on release
    const t = 1 - Math.exp(-SMOOTH * d);
    vel.current.lerp(desired.current, t);

    if (vel.current.lengthSq() > 1e-6) {
      delta.current.copy(vel.current).multiplyScalar(d);
      translate(delta.current);
    }
  });

  return null;
}
