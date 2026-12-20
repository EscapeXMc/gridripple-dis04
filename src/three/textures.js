// Procedural CanvasTexture kit — every surface is drawn at runtime on a small
// canvas, so the bundle stays light (no 4K/asset-pack downloads) while the
// daylight scene gets real grain instead of flat plastic colour.

import * as THREE from "three";

function bake(size, draw) {
  return bakeRect(size, size, draw);
}

function bakeRect(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function speckle(ctx, size, count, lo, hi, alpha = 1) {
  for (let i = 0; i < count; i++) {
    const g = lo + Math.random() * (hi - lo);
    ctx.fillStyle = `rgba(${g},${g},${g},${alpha})`;
    const s = Math.random() < 0.85 ? 1 : 2;
    ctx.fillRect(Math.random() * size, Math.random() * size, s, s);
  }
}

let _asphalt;
export function asphaltTexture() {
  if (_asphalt) return _asphalt;
  _asphalt = bake(256, (ctx, s) => {
    ctx.fillStyle = "#3b4148";
    ctx.fillRect(0, 0, s, s);
    // patchy tarmac repairs
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = `rgba(${30 + Math.random() * 26},${34 + Math.random() * 26},${38 + Math.random() * 26},0.5)`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 18 + Math.random() * 40, 12 + Math.random() * 30, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, s, 5200, 96, 210, 0.5); // aggregate
    speckle(ctx, s, 1800, 12, 40, 0.55); // dark pits
    // faint tyre wear bands
    ctx.fillStyle = "rgba(20,23,27,0.14)";
    ctx.fillRect(0, 40, s, 26);
    ctx.fillRect(0, 150, s, 30);
  });
  return _asphalt;
}

let _walk;
export function sidewalkTexture() {
  if (_walk) return _walk;
  _walk = bake(256, (ctx, s) => {
    ctx.fillStyle = "#b4bac1";
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 3600, 120, 235, 0.55);
    speckle(ctx, s, 1400, 70, 130, 0.45);
    // slab joints on a 64px pitch
    ctx.strokeStyle = "rgba(88,94,102,0.85)";
    ctx.lineWidth = 3;
    for (let i = 0; i <= s; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(s, i);
      ctx.stroke();
    }
    // one hairline crack per slab run
    ctx.strokeStyle = "rgba(70,76,84,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(30, 70);
    ctx.lineTo(22, 140);
    ctx.lineTo(36, 210);
    ctx.stroke();
  });
  return _walk;
}

let _roof;
export function roofTexture() {
  if (_roof) return _roof;
  _roof = bake(256, (ctx, s) => {
    ctx.fillStyle = "#9aa0a8";
    ctx.fillRect(0, 0, s, s);
    // poured-concrete blotches
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = `rgba(${130 + Math.random() * 50},${136 + Math.random() * 50},${144 + Math.random() * 50},0.4)`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 20 + Math.random() * 46, 16 + Math.random() * 38, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, s, 4200, 110, 245, 0.5);
    speckle(ctx, s, 1500, 60, 120, 0.4);
    // weathering streaks
    ctx.strokeStyle = "rgba(78,84,92,0.28)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const x = Math.random() * s;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (Math.random() * 14 - 7), s);
      ctx.stroke();
    }
  });
  return _roof;
}

let _turf;
export function turfTexture() {
  if (_turf) return _turf;
  _turf = bake(256, (ctx, s) => {
    ctx.fillStyle = "#67745f";
    ctx.fillRect(0, 0, s, s);
    // mown bands
    for (let i = 0; i < s; i += 32) {
      ctx.fillStyle = i % 64 === 0 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.05)";
      ctx.fillRect(0, i, s, 32);
    }
    // dry patches + clover clumps
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(${118 + Math.random() * 40},${112 + Math.random() * 34},${72 + Math.random() * 30},0.35)`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 16 + Math.random() * 40, 14 + Math.random() * 32, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = `rgba(${58 + Math.random() * 30},${96 + Math.random() * 34},${58 + Math.random() * 26},0.45)`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 12 + Math.random() * 26, 12 + Math.random() * 24, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    speckle(ctx, s, 6000, 70, 190, 0.35);
  });
  return _turf;
}

/* Clone a cached texture with its own repeat (clones share the bitmap). */
export function tiled(tex, rx, ry) {
  const t = tex.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

/* ---------------- metro facades ----------------
   White base + drawn windows, tinted by the material colour. Cached by
   (cols, floors, style) bucket so ~50 canvases cover the whole outer city. */

const FACADE_BUCKET_FLOORS = [3, 5, 8, 12, 16, 22, 30, 40];
const FACADE_BUCKET_COLS = [4, 6, 8, 10];
const facadeCache = new Map();

function bucket(v, list) {
  let best = list[0];
  for (const b of list) if (Math.abs(b - v) < Math.abs(best - v)) best = b;
  return best;
}

export function facadeTexture(w, h, style = "brick") {
  const cols = bucket(Math.max(3, Math.round(w / 1.45)), FACADE_BUCKET_COLS);
  const floors = bucket(Math.max(2, Math.round(h / 1.15)), FACADE_BUCKET_FLOORS);
  const key = `${cols}|${floors}|${style}`;
  const hit = facadeCache.get(key);
  if (hit) return hit;

  const cw = cols * 30;
  const ch = floors * 30;
  const tex = bakeRect(cw, ch, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);

    if (style === "brick") {
      ctx.strokeStyle = "rgba(0,0,0,0.09)";
      ctx.lineWidth = 1;
      for (let y = 0; y < ch; y += 6) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(cw, y + 0.5);
        ctx.stroke();
      }
      for (let r = 0; r < floors; r++) {
        for (let x = (r % 2) * 8; x < cw; x += 16) {
          ctx.beginPath();
          ctx.moveTo(x + 0.5, r * 30);
          ctx.lineTo(x + 0.5, r * 30 + 6);
          ctx.stroke();
        }
      }
    } else if (style === "glass") {
      ctx.strokeStyle = "rgba(20,30,40,0.35)";
      ctx.lineWidth = 3;
      for (let c = 0; c <= cols; c++) {
        ctx.beginPath();
        ctx.moveTo(c * (cw / cols), 0);
        ctx.lineTo(c * (cw / cols), ch);
        ctx.stroke();
      }
    }

    const gw = cw / cols;
    const gh = ch / floors;
    for (let r = 0; r < floors; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = c * gw + gw * 0.24;
        const wy = r * gh + gh * (style === "glass" ? 0.16 : 0.24);
        const ww = gw * (style === "glass" ? 0.52 : 0.5);
        const wh = gh * (style === "glass" ? 0.62 : 0.48);
        const v = Math.random();
        const base = style === "glass" ? 58 : 44;
        const lift = Math.floor(v * 46);
        ctx.fillStyle = `rgba(${base + lift},${base + 14 + lift},${base + 26 + lift},0.95)`;
        ctx.fillRect(wx, wy, ww, wh);
        if (v > 0.84) {
          // half-drawn blind
          ctx.fillStyle = "rgba(240,240,236,0.7)";
          ctx.fillRect(wx, wy, ww, wh * 0.4);
        }
      }
    }

    // dark storefront band on the ground floor
    if (floors >= 5) {
      const gy = ch - gh;
      ctx.fillStyle = "rgba(26,32,40,0.92)";
      ctx.fillRect(0, gy, cw, gh);
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = "rgba(126,154,176,0.55)";
        ctx.fillRect(c * gw + gw * 0.12, gy + gh * 0.18, gw * 0.76, gh * 0.6);
      }
    }
  });
  facadeCache.set(key, tex);
  return tex;
}

/* Zebra-crossing intersection patch (asphalt + stripes on all four edges). */
let _cross;
export function crosswalkTexture() {
  if (_cross) return _cross;
  _cross = bake(256, (ctx, s) => {
    ctx.fillStyle = "#3b4148";
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 2400, 96, 210, 0.45);
    const n = 5;
    const gap = s / (n + 1);
    ctx.fillStyle = "rgba(238,241,245,0.93)";
    for (let i = 1; i <= n; i++) {
      const p = i * gap;
      ctx.fillRect(p - gap * 0.22, 8, gap * 0.44, 52); // north edge
      ctx.fillRect(p - gap * 0.22, s - 60, gap * 0.44, 52); // south edge
      ctx.fillRect(8, p - gap * 0.22, 52, gap * 0.44); // west edge
      ctx.fillRect(s - 60, p - gap * 0.22, 52, gap * 0.44); // east edge
    }
  });
  return _cross;
}
