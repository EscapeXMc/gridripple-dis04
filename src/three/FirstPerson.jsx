// Minecraft-style first-person overlay: an inverted crosshair and a blocky
// arm that swings on click and bobs while flying. Pure DOM/CSS (no textures,
// so it never touches the three.js material pipeline).

import { useEffect, useRef } from "react";

const MOVE_CODES = ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft", "ShiftRight"];

export default function FirstPerson() {
  const armRef = useRef(null); // swings on click
  const bobRef = useRef(null); // bobs while a movement key is held
  const keys = useRef(new Set());

  useEffect(() => {
    const syncBob = () => {
      bobRef.current?.classList.toggle("fp-bob", keys.current.size > 0);
    };
    const kd = (e) => {
      if (MOVE_CODES.includes(e.code)) {
        keys.current.add(e.code);
        syncBob();
      }
    };
    const ku = (e) => {
      keys.current.delete(e.code);
      syncBob();
    };
    const blur = () => {
      keys.current.clear();
      syncBob();
    };
    // swing on click, but never when clicking HUD controls
    const swing = (e) => {
      if (e.target && e.target.closest && e.target.closest("button, input, a, label")) return;
      const el = armRef.current;
      if (!el) return;
      el.classList.remove("fp-swinging");
      void el.offsetWidth; // reflow restarts the animation
      el.classList.add("fp-swinging");
    };
    const stopSwing = () => armRef.current?.classList.remove("fp-swinging");

    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", blur);
    window.addEventListener("pointerdown", swing);
    armRef.current?.addEventListener("animationend", stopSwing);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerdown", swing);
      armRef.current?.removeEventListener("animationend", stopSwing);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* crosshair: white cross that inverts against whatever is behind it */}
      <div className="fp-crosshair" />
      {/* right arm pivots at its base (bottom of the screen) */}
      <div className="fp-arm" ref={bobRef}>
        <div className="fp-arm-visual" ref={armRef}>
          <div className="fp-hand">
            <span className="fp-knuckles" />
          </div>
          <div className="fp-sleeve" />
          <div className="fp-shade" />
        </div>
      </div>
    </div>
  );
}
