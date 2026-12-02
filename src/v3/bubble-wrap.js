import { getAudioContext, soundOn } from "../sound-setting.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const COLS = 6;
const ROWS = 6;
const PITCH = 63;
const SHEET_PAD = 12;
const OUTER_PAD = 19;
const SHEET_W = COLS * PITCH + SHEET_PAD * 2;
const SHEET_H = ROWS * PITCH + SHEET_PAD * 2;
const CANVAS_W = SHEET_W + OUTER_PAD * 2;
const CANVAS_H = SHEET_H + OUTER_PAD * 2;
const BUBBLE_R = 30.3;

const UNPOPPED_VARIANTS = 4;
const POPPED_VARIANTS = 10;

function mulberry(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 2D value noise + ridged/billow fBM for organic crumpled LDPE plastic film
function makeNoise2D(seed) {
  const rand = mulberry(seed);
  const perm = new Uint8Array(512);
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    perm[i] = i;
    vals[i] = rand() * 2 - 1;
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

  return function noise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const X = xi & 255;
    const Y = yi & 255;
    const n00 = vals[perm[perm[X] + Y]];
    const n10 = vals[perm[perm[X + 1] + Y]];
    const n01 = vals[perm[perm[X] + Y + 1]];
    const n11 = vals[perm[perm[X + 1] + Y + 1]];
    const nx0 = n00 + (n10 - n00) * u;
    const nx1 = n01 + (n11 - n01) * u;
    return nx0 + (nx1 - nx0) * v;
  };
}

function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

let noiseBuf;

function getAudio() {
  return getAudioContext();
}

function getNoise(ac) {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const len = Math.floor(ac.sampleRate * 0.14);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  return (noiseBuf = buf);
}

// Physical 4-layer bubble-wrap pop synthesis:
// 1. microscopic plastic stretch crackle
// 2. sharp supersonic air-rupture snap transient
// 3. hollow Helmholtz air-pocket downward pitch pop
// 4. delicate deflated LDPE plastic crinkle tail
function playBubblePop(pan = 0, pitchMul = 1) {
  if (!soundOn()) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    const p = pitchMul * (0.86 + Math.random() * 0.3);
    const juicy = 0.85 + Math.random() * 0.3;

    const master = ac.createGain();
    master.gain.value = 0.52 * juicy;
    if (typeof ac.createStereoPanner === "function") {
      const panner = ac.createStereoPanner();
      panner.pan.value = Math.max(-0.45, Math.min(0.45, pan));
      master.connect(panner).connect(ac.destination);
    } else {
      master.connect(ac.destination);
    }

    // 1. Sharp dry snap transient (air breaking plastic membrane)
    const snap = ac.createBufferSource();
    snap.buffer = getNoise(ac);
    const snapBp = ac.createBiquadFilter();
    snapBp.type = "bandpass";
    snapBp.frequency.setValueAtTime(2400 * p, t);
    snapBp.frequency.exponentialRampToValueAtTime(980 * p, t + 0.014);
    snapBp.Q.value = 1.05;
    const snapEnv = ac.createGain();
    snapEnv.gain.setValueAtTime(0.0001, t);
    snapEnv.gain.linearRampToValueAtTime(1.0, t + 0.0007);
    snapEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.013);
    snap.connect(snapBp).connect(snapEnv).connect(master);
    snap.start(t, Math.random() * 0.04, 0.02);

    // 2. Bright upper plastic tear crack (4.5-9 kHz)
    const crack = ac.createBufferSource();
    crack.buffer = getNoise(ac);
    const crackHp = ac.createBiquadFilter();
    crackHp.type = "highpass";
    crackHp.frequency.value = 4200 * p;
    const crackEnv = ac.createGain();
    crackEnv.gain.setValueAtTime(0.0001, t + 0.0004);
    crackEnv.gain.linearRampToValueAtTime(0.62, t + 0.0012);
    crackEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.009);
    crack.connect(crackHp).connect(crackEnv).connect(master);
    crack.start(t + 0.0004, Math.random() * 0.05, 0.015);

    // 3. Hollow air-pocket pop body (fast resonant drop)
    const body = ac.createOscillator();
    body.type = "sine";
    body.frequency.setValueAtTime(640 * p, t + 0.0005);
    body.frequency.exponentialRampToValueAtTime(165 * p, t + 0.018);
    const bodyEnv = ac.createGain();
    bodyEnv.gain.setValueAtTime(0.0001, t + 0.0005);
    bodyEnv.gain.linearRampToValueAtTime(0.72, t + 0.0018);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);
    body.connect(bodyEnv).connect(master);
    body.start(t + 0.0005);
    body.stop(t + 0.028);

    // 4. Tiny deflated polyethylene crinkle flutter
    const rustle = ac.createBufferSource();
    rustle.buffer = getNoise(ac);
    const rBp = ac.createBiquadFilter();
    rBp.type = "bandpass";
    rBp.frequency.value = 5100 * p;
    rBp.Q.value = 2.1;
    const rEnv = ac.createGain();
    rEnv.gain.setValueAtTime(0.0001, t + 0.006);
    rEnv.gain.linearRampToValueAtTime(0.11, t + 0.011);
    rEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);
    rustle.connect(rBp).connect(rEnv).connect(master);
    rustle.start(t + 0.006, Math.random() * 0.05, 0.04);
  } catch {}
}

function playSoftCrinkle(pan = 0) {
  if (!soundOn()) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = getNoise(ac);
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 4600 + Math.random() * 1400;
    bp.Q.value = 2.4;
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.055, t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);
    if (typeof ac.createStereoPanner === "function") {
      const panner = ac.createStereoPanner();
      panner.pan.value = Math.max(-0.45, Math.min(0.45, pan));
      src.connect(bp).connect(env).connect(panner).connect(ac.destination);
    } else {
      src.connect(bp).connect(env).connect(ac.destination);
    }
    src.start(t, Math.random() * 0.06, 0.03);
  } catch {}
}

function playRefillTick(step = 0) {
  if (!soundOn()) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sine";
    const base = 360 + step * 28;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.035);
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.04, t + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
    osc.connect(env).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.048);
  } catch {}
}

// Physically-based per-pixel LDPE dome sprite (translucent polyethylene air pocket)
function makeUnpoppedSprite(variant, dpr) {
  const pad = 6;
  const logical = Math.ceil((BUBBLE_R + pad) * 2);
  const w = Math.round(logical * dpr);
  const h = Math.round(logical * dpr);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h);
  const d = img.data;

  const noise = makeNoise2D(4100 + variant * 137);
  const rand = mulberry(4200 + variant * 73);
  const cx = w / 2;
  const cy = h / 2;
  const R = BUBBLE_R * dpr * (0.992 + rand() * 0.015);
  const oxNoise = rand() * 40;
  const oyNoise = rand() * 40;

  // Normalized studio light directions: main overhead-left softbox + secondary top-right fill
  const lx1 = -0.46, ly1 = -0.58, lz1 = 0.67;
  const lx2 = 0.42, ly2 = 0.56, lz2 = 0.71; // lower-right internal bounce / caustic

  // Heightfield helper: smooth inflated dome with realistic heat-seal skirt fillet
  const heightAt = (nx, ny) => {
    const r2 = nx * nx + ny * ny;
    const r = Math.sqrt(r2);
    if (r >= 1.04) return 0;
    // Soft inflated pillow dome (flatter top than a rigid sphere, steeper translucent shoulder)
    const u = clamp(1 - r2 / 0.92, 0, 1);
    const dome = Math.pow(u, 0.44);
    // Tiny heat-seal collar bead right at the perimeter
    const collar = Math.exp(-((r - 0.96) * (r - 0.96)) / 0.0022) * 0.055;
    // Microscopic organic polyethylene film waviness
    const wav = noise(nx * 2.8 + oxNoise, ny * 2.8 + oyNoise) * 0.016 * (1 - r * 0.6);
    return dome * 0.78 + collar + wav;
  };

  const eps = 0.016;
  for (let py = 0; py < h; py++) {
    const ny = (py - cy) / R;
    for (let px = 0; px < w; px++) {
      const nx = (px - cx) / R;
      const r2 = nx * nx + ny * ny;
      const r = Math.sqrt(r2);
      const idx = (py * w + px) << 2;

      // Soft cast shadow shifted slightly down-right on the backing sheet
      const sx = nx - 0.075;
      const sy = ny - 0.11;
      const sr = Math.sqrt(sx * sx + sy * sy);
      const castShadow = (1 - smoothstep(0.74, 1.12, sr)) * smoothstep(0.84, 0.98, r) * 0.32;

      if (r >= 1.06) {
        if (castShadow > 0.004) {
          d[idx] = 132;
          d[idx + 1] = 136;
          d[idx + 2] = 145;
          d[idx + 3] = Math.round(castShadow * 255);
        }
        continue;
      }

      const hx = (heightAt(nx + eps, ny) - heightAt(nx - eps, ny)) / (2 * eps);
      const hy = (heightAt(nx, ny + eps) - heightAt(nx, ny - eps)) / (2 * eps);
      const invLen = 1 / Math.sqrt(hx * hx + hy * hy + 1);
      const N_x = -hx * invLen;
      const N_y = -hy * invLen;
      const N_z = invLen;

      // View vector is (0, 0, 1)
      const fresnel = Math.pow(clamp(1 - N_z, 0, 1), 1.45);

      // Softbox specular 1 (upper-left crisp curved window reflection)
      const H1x = lx1, H1y = ly1, H1z = lz1 + 1;
      const invH1 = 1 / Math.sqrt(H1x * H1x + H1y * H1y + H1z * H1z);
      const ndh1 = clamp(N_x * H1x * invH1 + N_y * H1y * invH1 + N_z * H1z * invH1, 0, 1);
      const specBroad = Math.pow(ndh1, 16) * 0.52;
      const specSharp = Math.pow(ndh1, 74) * 1.05;

      // Secondary upper-left rim arc catchlight (matches pin.jpg's curved glossy highlight crescent)
      const ang = Math.atan2(ny, nx);
      const ulArc = Math.exp(-Math.pow(r - 0.78, 2) / 0.0075) * smoothstep(-2.95, -2.35, ang) * (1 - smoothstep(-1.35, -0.85, ang));
      const brArc = Math.exp(-Math.pow(r - 0.81, 2) / 0.0065) * smoothstep(0.15, 0.65, ang) * (1 - smoothstep(1.55, 2.05, ang));

      // Lower-right internal refracted bounce arc (clear air pocket optical signature!)
      const H2x = lx2, H2y = ly2, H2z = lz2 + 1;
      const invH2 = 1 / Math.sqrt(H2x * H2x + H2y * H2y + H2z * H2z);
      const ndh2 = clamp(N_x * H2x * invH2 + N_y * H2y * invH2 + N_z * H2z * invH2, 0, 1);
      const caustic = Math.pow(ndh2, 20) * 0.62 * smoothstep(0.42, 0.88, r) + brArc * 0.68;

      // Diffuse directional curvature across the clear air pocket
      const ndl = clamp(N_x * lx1 + N_y * ly1 + N_z * lz1, 0, 1);

      // Inner refractive darkening band around shoulder & base (gives unmistakable 3D dome volume)
      const innerShadowRing = Math.exp(-Math.pow(r - 0.72, 2) / 0.032) * (0.45 + 0.55 * clamp(nx * 0.45 + ny * 0.65 + 0.3, 0, 1));
      const darkCrescent = smoothstep(0.36, 0.94, r) * clamp(-N_x * 0.55 - N_y * 0.68 + 0.28, 0, 1);

      // Outer edge fade of heat-seal collar
      const mask = 1 - smoothstep(0.95, 1.05, r);
      const sealRing = Math.exp(-((r - 0.95) * (r - 0.95)) / 0.0024);

      // Base polyethylene tone: delicate translucent silver-white with clear 3D refraction contrast
      let lum = 222 + ndl * 14 - innerShadowRing * 32 - darkCrescent * 46 + fresnel * 34 + sealRing * 12;
      const gloss = clamp(specBroad + specSharp + ulArc * 0.88 + caustic, 0, 1.2);
      lum = lum + (255 - lum) * clamp(gloss, 0, 1);

      // Alpha: clear in center so sheet/tabletop shows through, thicker/milkier at Fresnel walls & highlights
      let alpha =
        (0.28 + fresnel * 0.54 + sealRing * 0.24 + innerShadowRing * 0.2 + darkCrescent * 0.22 + clamp(gloss, 0, 1) * 0.72) * mask;

      // Blend cast shadow cleanly outside the dome rim
      if (castShadow > 0.004) {
        const sA = castShadow * (1 - mask * 0.85);
        const totalA = clamp(alpha + sA, 0, 1);
        if (totalA > 0) {
          lum = (lum * alpha + 134 * sA) / totalA;
          alpha = totalA;
        }
      }

      const rgb = clamp(Math.round(lum), 0, 255);
      d[idx] = rgb;
      d[idx + 1] = clamp(rgb + 1, 0, 255);
      d[idx + 2] = clamp(rgb + 3, 0, 255);
      d[idx + 3] = clamp(Math.round(alpha * 255), 0, 255);
    }
  }

  g.putImageData(img, 0, 0);
  return { canvas: c, size: logical };
}

// Physically-based per-pixel crumpled LDPE film sprite (organic ridged-billow folds, zero straight glass lines!)
function makePoppedSprite(variant, dpr) {
  const pad = 6;
  const logical = Math.ceil((BUBBLE_R + pad) * 2);
  const w = Math.round(logical * dpr);
  const h = Math.round(logical * dpr);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h);
  const d = img.data;

  const n1 = makeNoise2D(9100 + variant * 251);
  const n2 = makeNoise2D(13700 + variant * 313);
  const rand = mulberry(7700 + variant * 199);

  const cx = w / 2;
  const cy = h / 2;
  const R = BUBBLE_R * dpr * 0.96;
  const ox1 = rand() * 50, oy1 = rand() * 50;
  const ox2 = rand() * 50, oy2 = rand() * 50;
  const pinchX = (rand() - 0.5) * 0.34;
  const pinchY = (rand() - 0.5) * 0.34;
  const rotA = rand() * Math.PI * 2;
  const cosA = Math.cos(rotA);
  const sinA = Math.sin(rotA);

  // Same studio lighting world as unpopped bubbles, plus an overhead bright bounce for crisp fold glints
  const lx1 = -0.48, ly1 = -0.58, lz1 = 0.65;
  const lx2 = 0.52, ly2 = -0.32, lz2 = 0.79;

  // Broad organic crumpled polyethylene heightfield (large collapsed cellophane planes, crisp curved ridges)
  const crumpleH = (nx, ny) => {
    const r2 = nx * nx + ny * ny;
    const r = Math.sqrt(r2);
    if (r >= 1.05) return 0;

    const rx = nx * cosA - ny * sinA;
    const ry = nx * sinA + ny * cosA;

    // Gentle warp keeps folds broad and natural (avoids wormy high-freq squiggles)
    const wx = rx + n2(rx * 1.35 + ox2, ry * 1.35 + oy2) * 0.18;
    const wy = ry + n2(rx * 1.35 + ox2 + 17.3, ry * 1.35 + oy2 + 9.1) * 0.18;

    // Octave 1: 3-4 broad collapsed plastic planes meeting at sharp crease valleys
    const f1 = 1 - Math.abs(n1(wx * 1.45 + ox1, wy * 1.45 + oy1));
    // Octave 2: secondary broader diagonal crinkles
    const f2 = 1 - Math.abs(n2(wx * 2.55 + ox1 + 11.4, wy * 2.55 + oy1 + 5.7));

    // Broad radial pinch creases pulling toward the off-center collapse dimple
    const dx = nx - pinchX;
    const dy = ny - pinchY;
    const ang = Math.atan2(dy, dx);
    const radFold =
      (0.5 + 0.5 * Math.cos(ang * 3 + n1(nx * 1.5 + ox1, ny * 1.5 + oy1) * 1.6)) *
      smoothstep(0.08, 0.82, Math.hypot(dx, dy));

    const inside = 1 - smoothstep(0.76, 0.99, r);
    const concave = -0.16 * (1 - clamp(r2, 0, 1));
    const ridge = Math.pow(f1, 1.35) * 0.52 + Math.pow(f2, 1.55) * 0.24 + radFold * 0.26;

    return (concave + ridge * 0.56) * inside;
  };

  const eps = 0.018;
  for (let py = 0; py < h; py++) {
    const ny = (py - cy) / R;
    for (let px = 0; px < w; px++) {
      const nx = (px - cx) / R;
      const r = Math.sqrt(nx * nx + ny * ny);
      const idx = (py * w + px) << 2;

      // Subtle organic edge wobble where the collapsed pocket pinched slightly inward
      const edgeWobble = 0.965 + n1(nx * 3.2 + ox1, ny * 3.2 + oy1) * 0.032;
      if (r >= edgeWobble + 0.09) continue;

      const hC = crumpleH(nx, ny);
      const hx = (crumpleH(nx + eps, ny) - crumpleH(nx - eps, ny)) / (2 * eps);
      const hy = (crumpleH(nx, ny + eps) - crumpleH(nx, ny - eps)) / (2 * eps);
      const invLen = 1 / Math.sqrt(hx * hx + hy * hy + 1);
      const N_x = -hx * invLen;
      const N_y = -hy * invLen;
      const N_z = invLen;

      // Curvature / valley depth: deep folds sit darker cool-grey, ridges catch bright white light
      const ridgeCrest = clamp((hC + 0.12) * 2.2, 0, 1);
      const slope = clamp(1 - N_z, 0, 1);

      // Studio light diffuse + two glossy specular softboxes across the curved folds
      const ndl1 = clamp(N_x * lx1 + N_y * ly1 + N_z * lz1, 0, 1);

      const H1x = lx1, H1y = ly1, H1z = lz1 + 1;
      const invH1 = 1 / Math.sqrt(H1x * H1x + H1y * H1y + H1z * H1z);
      const ndh1 = clamp(N_x * H1x * invH1 + N_y * H1y * invH1 + N_z * H1z * invH1, 0, 1);
      const spec1 = Math.pow(ndh1, 10) * 0.52 + Math.pow(ndh1, 42) * 0.85;

      const H2x = lx2, H2y = ly2, H2z = lz2 + 1;
      const invH2 = 1 / Math.sqrt(H2x * H2x + H2y * H2y + H2z * H2z);
      const ndh2 = clamp(N_x * H2x * invH2 + N_y * H2y * invH2 + N_z * H2z * invH2, 0, 1);
      const spec2 = Math.pow(ndh2, 16) * 0.45 + Math.pow(ndh2, 54) * 0.72;

      const mask = 1 - smoothstep(edgeWobble - 0.04, edgeWobble + 0.04, r);
      const outerSeam = Math.exp(-((r - 0.98) * (r - 0.98)) / 0.0022) * 0.32;
      const rimAO = smoothstep(0.66, 0.98, r) * 0.24;

      // Photographic crumpled clear plastic shading (matches pin.jpg's soft grey pockets & bright white crumpled folds!)
      let lum = 166 + ndl1 * 48 + ridgeCrest * 28 - (1 - ridgeCrest) * 24 - rimAO * 42 + slope * 18;
      const gloss = clamp(spec1 + spec2 + slope * 0.25, 0, 1);
      lum = lum + (255 - lum) * gloss;

      const alpha = clamp((0.52 + (1 - ridgeCrest) * 0.2 + gloss * 0.36) * mask + outerSeam, 0, 0.96);

      const rgb = clamp(Math.round(lum), 0, 255);
      d[idx] = rgb;
      d[idx + 1] = clamp(rgb + 1, 0, 255);
      d[idx + 2] = clamp(rgb + 3, 0, 255);
      d[idx + 3] = clamp(Math.round(alpha * 255), 0, 255);
    }
  }

  g.putImageData(img, 0, 0);
  return { canvas: c, size: logical };
}

// Pre-render the clear translucent polyethylene sheet backing (soft continuous LDPE film, no hard ruled lines)
function makeSheetBase(dpr) {
  const c = document.createElement("canvas");
  c.width = Math.round(CANVAS_W * dpr);
  c.height = Math.round(CANVAS_H * dpr);
  const g = c.getContext("2d");
  g.scale(dpr, dpr);

  const sx = OUTER_PAD;
  const sy = OUTER_PAD;
  const r = 18;

  // Soft grounded shadow beneath the cut polyethylene sheet
  g.save();
  g.shadowColor = "rgba(15, 20, 30, 0.09)";
  g.shadowBlur = 22;
  g.shadowOffsetX = 0;
  g.shadowOffsetY = 8;
  g.fillStyle = "rgba(255, 255, 255, 0.36)";
  g.beginPath();
  g.roundRect(sx, sy, SHEET_W, SHEET_H, r);
  g.fill();
  g.restore();

  // Translucent milky-clear plastic film body
  g.save();
  g.beginPath();
  g.roundRect(sx, sy, SHEET_W, SHEET_H, r);
  g.clip();

  const film = g.createLinearGradient(sx, sy, sx + SHEET_W, sy + SHEET_H);
  film.addColorStop(0, "rgba(255, 255, 255, 0.56)");
  film.addColorStop(0.5, "rgba(244, 246, 249, 0.34)");
  film.addColorStop(1, "rgba(234, 237, 242, 0.44)");
  g.fillStyle = film;
  g.fillRect(sx, sy, SHEET_W, SHEET_H);

  // Broad diagonal studio reflection across the clear plastic
  const sheen = g.createLinearGradient(sx, sy, sx + SHEET_W * 0.9, sy + SHEET_H * 0.8);
  sheen.addColorStop(0.0, "rgba(255, 255, 255, 0.24)");
  sheen.addColorStop(0.28, "rgba(255, 255, 255, 0)");
  sheen.addColorStop(0.52, "rgba(255, 255, 255, 0.18)");
  sheen.addColorStop(0.75, "rgba(255, 255, 255, 0)");
  sheen.addColorStop(1.0, "rgba(255, 255, 255, 0.14)");
  g.fillStyle = sheen;
  g.fillRect(sx, sy, SHEET_W, SHEET_H);
  g.restore();

  // Subtle refracted cut-plastic film border
  g.save();
  g.beginPath();
  g.roundRect(sx + 0.5, sy + 0.5, SHEET_W - 1, SHEET_H - 1, r);
  g.strokeStyle = "rgba(170, 176, 188, 0.26)";
  g.lineWidth = 1;
  g.stroke();

  g.beginPath();
  g.roundRect(sx + 1.5, sy + 1.5, SHEET_W - 3, SHEET_H - 3, r - 1);
  g.strokeStyle = "rgba(255, 255, 255, 0.8)";
  g.lineWidth = 1;
  g.stroke();
  g.restore();

  return c;
}

let cachedAssets = null;

function getBubbleAssets(dpr) {
  if (!cachedAssets || cachedAssets.dpr !== dpr) {
    cachedAssets = {
      dpr,
      sheetBase: makeSheetBase(dpr),
      unpoppedSprites: Array.from({ length: UNPOPPED_VARIANTS }, (_, i) => makeUnpoppedSprite(i, dpr)),
      poppedSprites: new Array(POPPED_VARIANTS),
    };
  }
  return cachedAssets;
}

function getPoppedSprite(assets, idx) {
  return (assets.poppedSprites[idx] ??= makePoppedSprite(idx, assets.dpr));
}

const bubbleDpr = () => Math.min(innerWidth <= 760 ? 1.5 : 2, devicePixelRatio || 1);

export function warmBubbleWrap() {
  getBubbleAssets(bubbleDpr());
}

export function mountBubbleWrap(stageEl) {
  const canvas = document.createElement("canvas");
  canvas.className = "bw-canvas";
  canvas.setAttribute("role", "application");
  canvas.setAttribute("aria-label", "Interactive bubble wrap sheet. Press or drag across bubbles to pop");
  stageEl.append(canvas);

  const dpr = bubbleDpr();
  canvas.width = Math.round(CANVAS_W * dpr);
  canvas.height = Math.round(CANVAS_H * dpr);
  const ctx = canvas.getContext("2d");

  const assets = getBubbleAssets(dpr);
  const { sheetBase, unpoppedSprites } = assets;

  const bubbles = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const idx = row * COLS + col;
      bubbles.push({
        row,
        col,
        cx: OUTER_PAD + SHEET_PAD + (col + 0.5) * PITCH,
        cy: OUTER_PAD + SHEET_PAD + (row + 0.5) * PITCH,
        unpoppedIdx: (idx * 7 + row * 3) % UNPOPPED_VARIANTS,
        poppedIdx: (idx * 5 + col * 3) % POPPED_VARIANTS,
        popped: false,
        popAnim: 1, // 0 -> 1 on pop
        inflateAnim: 1, // 0 -> 1 on refill
        ox: 0,
        oy: 0,
        vx: 0,
        vy: 0,
        press: 0,
      });
    }
  }

  let raf = 0;
  let lastNow = 0;
  let destroyed = false;
  let refillTimer = 0;
  const timers = new Set();
  const activePointers = new Map(); // pointerId -> last popped bubble index

  function later(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!destroyed) fn();
    }, ms);
    timers.add(id);
    return id;
  }

  function hitBubble(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((clientY - rect.top) / rect.height) * CANVAS_H;
    let best = null;
    let bestD2 = (BUBBLE_R * 1.05) ** 2;
    for (const b of bubbles) {
      const dx = x - b.cx;
      const dy = y - b.cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = b;
      }
    }
    return best;
  }

  function scheduleRefillIfComplete() {
    if (bubbles.some((b) => !b.popped)) return;
    clearTimeout(refillTimer);
    refillTimer = later(() => {
      bubbles.forEach((b) => {
        const wave = b.row + b.col;
        later(() => {
          b.popped = false;
          b.poppedIdx = (b.poppedIdx + 3) % POPPED_VARIANTS;
          b.popAnim = 1;
          b.inflateAnim = reduceMotion ? 1 : 0;
          if (b.col === 0) playRefillTick(wave);
          startLoop();
        }, reduceMotion ? 0 : wave * 42);
      });
    }, 1050);
  }

  function popBubble(b) {
    if (!b) return;
    const pan = ((b.col / (COLS - 1)) * 2 - 1) * 0.36;
    if (b.popped) {
      b.press = 1;
      playSoftCrinkle(pan);
      startLoop();
      return;
    }

    b.popped = true;
    b.popAnim = reduceMotion ? 1 : 0;
    b.inflateAnim = 1;
    b.poppedIdx = (b.poppedIdx + Math.floor(Math.random() * 5)) % POPPED_VARIANTS;

    // Subtle physical shockwave ripple to adjacent bubbles
    if (!reduceMotion) {
      for (const n of bubbles) {
        if (n === b) continue;
        const dx = n.cx - b.cx;
        const dy = n.cy - b.cy;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < PITCH * 1.55) {
          const imp = (1 - dist / (PITCH * 1.65)) * 26;
          n.vx += (dx / dist) * imp;
          n.vy += (dy / dist) * imp;
        }
      }
    }

    const rowPitch = 0.94 + (b.row / (ROWS - 1)) * 0.14;
    playBubblePop(pan, rowPitch);
    scheduleRefillIfComplete();
    startLoop();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.drawImage(sheetBase, 0, 0, CANVAS_W, CANVAS_H);

    for (const b of bubbles) {
      const x = b.cx + b.ox;
      const y = b.cy + b.oy;

      if (b.popped) {
        const t = b.popAnim;
        const popSprite = getPoppedSprite(assets, b.poppedIdx);
        const unSprite = unpoppedSprites[b.unpoppedIdx];

        if (t < 0.22) {
          // Instant 35ms squish-burst frame right as the plastic snaps
          const k = t / 0.22;
          const sc = 1 - 0.11 * Math.sin(k * Math.PI);
          const s = unSprite.size * sc;
          ctx.save();
          ctx.globalAlpha = 1 - k * 0.65;
          ctx.drawImage(unSprite.canvas, x - s / 2, y - s / 2, s, s);
          ctx.restore();
        } else {
          const k = (t - 0.22) / 0.78;
          const recoil = 1 + Math.sin(k * Math.PI) * 0.045 * (1 - k);
          const pressScale = 1 - b.press * 0.035;
          const s = popSprite.size * recoil * pressScale;
          ctx.drawImage(popSprite.canvas, x - s / 2, y - s / 2, s, s);
        }

        // Brief translucent air-burst rim ring during snap
        if (t < 0.65) {
          const rk = t / 0.65;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 255, 255, ${((1 - rk) * 0.62).toFixed(3)})`;
          ctx.lineWidth = 1.6 * (1 - rk * 0.5);
          ctx.beginPath();
          ctx.arc(x, y, BUBBLE_R * (0.86 + rk * 0.34), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        const unSprite = unpoppedSprites[b.unpoppedIdx];
        const t = b.inflateAnim;
        if (t < 1) {
          const popSprite = getPoppedSprite(assets, b.poppedIdx);
          const ease = 1 - Math.pow(1 - t, 3);
          const over = 1 + Math.sin(t * Math.PI) * 0.06;
          ctx.save();
          ctx.globalAlpha = 1 - ease;
          ctx.drawImage(popSprite.canvas, x - popSprite.size / 2, y - popSprite.size / 2, popSprite.size, popSprite.size);
          ctx.globalAlpha = ease;
          const s = unSprite.size * (0.88 + 0.12 * ease) * over;
          ctx.drawImage(unSprite.canvas, x - s / 2, y - s / 2, s, s);
          ctx.restore();
        } else {
          ctx.drawImage(unSprite.canvas, x - unSprite.size / 2, y - unSprite.size / 2, unSprite.size, unSprite.size);
        }
      }
    }
  }

  function step(dt) {
    let moving = false;
    for (const b of bubbles) {
      if (b.popAnim < 1) {
        b.popAnim = Math.min(1, b.popAnim + dt / 0.16);
        moving = true;
      }
      if (b.inflateAnim < 1) {
        b.inflateAnim = Math.min(1, b.inflateAnim + dt / 0.28);
        moving = true;
      }
      if (b.press > 0.004) {
        b.press *= Math.exp(-16 * dt);
        if (b.press < 0.004) b.press = 0;
        else moving = true;
      }
      if (Math.abs(b.ox) > 0.02 || Math.abs(b.oy) > 0.02 || Math.abs(b.vx) > 0.2 || Math.abs(b.vy) > 0.2) {
        const ax = -b.ox * 340 - b.vx * 22;
        const ay = -b.oy * 340 - b.vy * 22;
        b.vx += ax * dt;
        b.vy += ay * dt;
        b.ox += b.vx * dt;
        b.oy += b.vy * dt;
        moving = true;
      } else {
        b.ox = b.oy = b.vx = b.vy = 0;
      }
    }
    return moving;
  }

  function frame(now) {
    if (destroyed) return;
    const dt = Math.min(0.04, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    const moving = step(dt);
    draw();
    raf = moving ? requestAnimationFrame(frame) : 0;
  }

  function startLoop() {
    if (raf || destroyed) return;
    lastNow = performance.now();
    raf = requestAnimationFrame(frame);
  }

  const onDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const b = hitBubble(e.clientX, e.clientY);
    activePointers.set(e.pointerId, b);
    if (b) popBubble(b);
  };

  const onMove = (e) => {
    if (e.pointerType === "mouse") {
      const hover = hitBubble(e.clientX, e.clientY);
      canvas.style.cursor = hover ? "pointer" : "default";
    }
    if (!activePointers.has(e.pointerId)) return;
    const b = hitBubble(e.clientX, e.clientY);
    if (!b || activePointers.get(e.pointerId) === b) return;
    activePointers.set(e.pointerId, b);
    if (!b.popped) popBubble(b);
  };

  const onUp = (e) => {
    activePointers.delete(e.pointerId);
  };

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onUp);

  draw();
  stageEl.classList.add("is-live");

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      clearTimeout(refillTimer);
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onUp);
      canvas.remove();
      stageEl.classList.remove("is-live");
    },
  };
}

export function bubbleWrapEntry() {
  const li = document.createElement("li");
  li.className = "widget widget--bare widget--play widget--bubble-wrap";
  li.style.setProperty("--r", SHEET_H / 380);
  li.style.setProperty("--spill", CANVAS_W / 380);
  li.style.setProperty("--aspect", 1);
  li.style.setProperty("--y", 0);
  li.setAttribute("aria-label", "Interactive bubble wrap");
  const stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  li.append(stageEl);
  return {
    li,
    mount: () => mountBubbleWrap(stageEl).destroy,
  };
}
