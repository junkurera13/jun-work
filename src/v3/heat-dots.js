import { soundOn } from "../sound-setting.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const COLS = 10;
const ROWS = 7;
const PITCH = 41;
const SCALE = PITCH / 38;
const MARGIN = 62;
const W = (COLS - 1) * PITCH + MARGIN * 2;
const H = (ROWS - 1) * PITCH + MARGIN * 2;
const FIELD_RAD = 10.6 * SCALE;
const CRISP_RAD = 13.0 * SCALE;
const SWELL = 0.9;

const HEAT = 60;
const SOFT = 40;
const AREA = 50;
const SPREAD = 0.5 + AREA / 100;

const FLOOR = 34;
const GREY = [150, 150, 154];

const PALETTE_NAMES = ["Neon", "Fire", "Sea", "Pop"];
const PALETTES = {
  Neon: [
    [0.0, [255, 150, 225]],
    [0.1, [255, 90, 190]],
    [0.2, [255, 50, 60]],
    [0.32, [255, 150, 40]],
    [0.42, [255, 228, 100]],
    [0.54, [120, 215, 255]],
    [0.68, [40, 120, 245]],
    [0.84, [12, 44, 150]],
    [1.0, [6, 18, 80]],
  ],
  Fire: [
    [0.0, [255, 238, 180]],
    [0.16, [255, 200, 80]],
    [0.34, [255, 130, 30]],
    [0.52, [228, 58, 28]],
    [0.72, [150, 18, 44]],
    [0.88, [74, 6, 42]],
    [1.0, [30, 2, 24]],
  ],
  Sea: [
    [0.0, [210, 255, 225]],
    [0.16, [110, 245, 175]],
    [0.34, [40, 215, 200]],
    [0.52, [40, 150, 235]],
    [0.72, [80, 70, 205]],
    [0.88, [60, 20, 130]],
    [1.0, [24, 8, 60]],
  ],
  Pop: [
    [0.0, [255, 225, 240]],
    [0.16, [255, 160, 210]],
    [0.34, [245, 110, 190]],
    [0.52, [180, 110, 255]],
    [0.72, [100, 150, 255]],
    [0.88, [40, 70, 190]],
    [1.0, [20, 24, 100]],
  ],
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function buildLut(stops) {
  const t = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    if (i < FLOOR) {
      t[i * 4 + 3] = 0;
      continue;
    }
    const u = (i - FLOOR) / (255 - FLOOR);
    let k = 0;
    while (k < stops.length - 2 && u > stops[k + 1][0]) k++;
    const [u0, c0] = stops[k];
    const [u1, c1] = stops[k + 1];
    const f = clamp((u - u0) / (u1 - u0), 0, 1);
    for (let c = 0; c < 3; c++) t[i * 4 + c] = c0[c] + (c1[c] - c0[c]) * f;
    t[i * 4 + 3] = 255 * clamp((i - FLOOR) / 26, 0, 1);
  }
  return t;
}

const LUTS = Object.fromEntries(PALETTE_NAMES.map((name) => [name, buildLut(PALETTES[name])]));

const GREY_A = new Uint8ClampedArray(256);
for (let i = 0; i < 256; i++) GREY_A[i] = 255 * clamp((i - 70) / 45, 0, 1);

let audioCtx;
let noiseBuf;

function playWhisk() {
  if (!soundOn()) return;
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const ac = audioCtx;
    const t = ac.currentTime;
    if (!noiseBuf || noiseBuf.sampleRate !== ac.sampleRate) {
      const len = Math.floor(ac.sampleRate * 0.22);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
    }

    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2.6;
    bp.frequency.setValueAtTime(620, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 0.14);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    src.connect(bp).connect(gain).connect(ac.destination);
    src.start(t);
    src.stop(t + 0.2);
  } catch {}
}

function drawMatrix(g, w, h, r, baseRad, hand, scale = 1) {
  const cx = w / 2;
  const cy = h / 2;
  const reach = 62 * SCALE * r * SPREAD;
  const invReach2 = 1 / (reach * reach);
  const halfX = (COLS - 1) / 2;
  const halfY = (ROWS - 1) / 2;
  const step = PITCH * r;
  const rad0 = baseRad * r * scale;
  const active = hand && hand.on > 0.002;

  g.beginPath();
  for (let j = 0; j < ROWS; j++) {
    const y = cy + (j - halfY) * step;
    const dy = active ? y - hand.y : 0;
    const dy2 = dy * dy;
    for (let i = 0; i < COLS; i++) {
      const x = cx + (i - halfX) * step;
      let rad = rad0;
      if (active) {
        const dx = x - hand.x;
        const d2 = (dx * dx + dy2) * invReach2;
        rad *= 1 + SWELL * hand.on * Math.exp(-d2);
      }
      g.moveTo(x + rad, y);
      g.arc(x, y, rad, 0, Math.PI * 2);
    }
  }
  g.fill();
}

export function mountHeatDots(stageEl) {
  const canvas = document.createElement("canvas");
  canvas.className = "heat-dots-canvas";
  canvas.setAttribute("role", "button");
  canvas.setAttribute("tabindex", "0");
  canvas.setAttribute("aria-label", "Interactive heat map dot matrix. Hover to warm, press to switch palette");
  stageEl.append(canvas);

  const s = {
    base: document.createElement("canvas"),
    work: document.createElement("canvas"),
    crisp: document.createElement("canvas"),
    baseCtx: null,
    workCtx: null,
    crispCtx: null,
    outCtx: canvas.getContext("2d"),
    outImg: null,
    ratio: 1,
    px: 0.5,
    py: 0.5,
    tx: 0.5,
    ty: 0.5,
    power: 0,
    want: 0,
    grow: 1,
    swollen: false,
    paletteIdx: 0,
    raf: 0,
    pulseTimer: 0,
    destroyed: false,
  };

  function build() {
    const r = Math.min(2, devicePixelRatio || 1);
    s.ratio = r;
    const w = Math.round(W * r);
    const h = Math.round(H * r);
    s.base.width = w;
    s.base.height = h;
    s.work.width = w;
    s.work.height = h;
    s.crisp.width = w;
    s.crisp.height = h;
    canvas.width = w;
    canvas.height = h;
    s.baseCtx = s.base.getContext("2d", { willReadFrequently: true });
    s.workCtx = s.work.getContext("2d", { willReadFrequently: true });
    s.crispCtx = s.crisp.getContext("2d", { willReadFrequently: true });
    s.outImg = s.outCtx.createImageData(w, h);
    renderField();
  }

  function renderField() {
    const g = s.baseCtx;
    const w = s.base.width;
    const h = s.base.height;
    const r = s.ratio;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.shadowColor = "transparent";
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);

    const blur = (6 + (SOFT / 100) * 16) * SCALE * r;
    const off = w * 3;
    g.shadowColor = "#fff";
    g.shadowBlur = blur;
    g.shadowOffsetX = off;
    g.fillStyle = "#fff";
    g.save();
    g.translate(-off, 0);
    const hand = { x: s.px * w, y: s.py * h, on: s.power };
    drawMatrix(g, w, h, r, FIELD_RAD, hand);
    drawMatrix(g, w, h, r, FIELD_RAD, hand);
    g.restore();
  }

  function renderCrisp() {
    const g = s.crispCtx;
    const w = s.crisp.width;
    const h = s.crisp.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#fff";
    const hand = { x: s.px * w, y: s.py * h, on: s.power };
    drawMatrix(g, w, h, s.ratio, CRISP_RAD, hand);
  }

  function paint() {
    if (s.destroyed) return;
    const w = canvas.width;
    const h = canvas.height;
    const on = s.power;

    if (on <= 0.002 && s.grow >= 1) {
      if (s.swollen) {
        s.swollen = false;
        renderField();
      }
      const g = s.outCtx;
      g.clearRect(0, 0, w, h);
      g.fillStyle = `rgb(${GREY[0]},${GREY[1]},${GREY[2]})`;
      drawMatrix(g, w, h, s.ratio, CRISP_RAD, null);
      return;
    }

    if (on > 0.002 || s.swollen) {
      renderField();
      s.swollen = on > 0.002;
    }
    renderCrisp();

    const g = s.workCtx;
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    g.globalAlpha = s.grow;
    g.drawImage(s.base, 0, 0);
    g.globalAlpha = 1;

    const cx = s.px * w;
    const cy = s.py * h;

    if (on > 0.002) {
      const coolRad = (60 + (HEAT / 100) * 50) * SCALE * s.ratio * SPREAD;
      const amt = on * (0.35 + (HEAT / 100) * 0.55);
      g.globalCompositeOperation = "multiply";
      const cool = g.createRadialGradient(cx, cy, 0, cx, cy, coolRad);
      const v = (k) => Math.round(255 * (1 - amt * k));
      cool.addColorStop(0, `rgb(${v(1)},${v(1)},${v(1)})`);
      cool.addColorStop(0.45, `rgb(${v(0.6)},${v(0.6)},${v(0.6)})`);
      cool.addColorStop(1, "rgb(255,255,255)");
      g.fillStyle = cool;
      g.fillRect(0, 0, w, h);
    }

    const src = g.getImageData(0, 0, w, h).data;
    const crisp = s.crispCtx.getImageData(0, 0, w, h).data;
    const LUT = LUTS[PALETTE_NAMES[s.paletteIdx]];
    const d = s.outImg.data;
    const R = (95 + (HEAT / 100) * 55) * SCALE * s.ratio * SPREAD;
    const invR2 = 1 / (R * R);
    const active = on > 0.002;
    const gr0 = GREY[0];
    const gr1 = GREY[1];
    const gr2 = GREY[2];
    const growSharp = s.grow >= 1 ? 1 : clamp((s.grow - 0.55) / 0.45, 0, 1);

    for (let y = 0, i = 0; y < h; y++) {
      const dy = y - cy;
      const dy2 = dy * dy;
      for (let x = 0; x < w; x++, i += 4) {
        const f = src[i];
        const ga = growSharp >= 1 ? crisp[i + 3] : GREY_A[f] * (1 - growSharp) + crisp[i + 3] * growSharp;
        let m = 0;
        if (active) {
          const dx = x - cx;
          const q = (dx * dx + dy2) * invR2;
          if (q < 1) {
            const t = 1 - q;
            m = on * t * t * (3 - 2 * t);
          }
        }
        if (m <= 0) {
          d[i] = gr0;
          d[i + 1] = gr1;
          d[i + 2] = gr2;
          d[i + 3] = ga;
          continue;
        }
        const v = f << 2;
        const aG = ga * (1 - m);
        const aL = LUT[v + 3] * m;
        const aOut = aG + aL;
        if (aOut <= 0) {
          d[i + 3] = 0;
          continue;
        }
        const inv = 1 / aOut;
        d[i] = (gr0 * aG + LUT[v] * aL) * inv;
        d[i + 1] = (gr1 * aG + LUT[v + 1] * aL) * inv;
        d[i + 2] = (gr2 * aG + LUT[v + 2] * aL) * inv;
        d[i + 3] = aOut;
      }
    }
    s.outCtx.putImageData(s.outImg, 0, 0);
  }

  function run() {
    if (s.raf || s.destroyed) return;
    let prev = performance.now();
    const step = (now) => {
      if (s.destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
      prev = now;
      if (reduceMotion) {
        s.px = s.tx;
        s.py = s.ty;
        s.power = s.want;
        s.grow = 1;
      } else {
        const k = 1 - Math.pow(0.002, dt);
        s.px += (s.tx - s.px) * k;
        s.py += (s.ty - s.py) * k;
        s.power += (s.want - s.power) * (1 - Math.pow(0.01, dt));
        s.grow = Math.min(1, s.grow + dt / 0.9);
      }
      paint();
      const still =
        s.grow >= 1 &&
        Math.abs(s.want - s.power) < 0.004 &&
        Math.abs(s.tx - s.px) < 0.001 &&
        Math.abs(s.ty - s.py) < 0.001;
      if (still && s.want === 0) s.power = 0;
      s.raf = still ? 0 : requestAnimationFrame(step);
      if (still) paint();
    };
    s.raf = requestAnimationFrame(step);
  }

  function aim(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    s.tx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    s.ty = clamp((e.clientY - rect.top) / rect.height, 0, 1);
  }

  function cyclePalette(pulse) {
    s.paletteIdx = (s.paletteIdx + 1) % PALETTE_NAMES.length;
    s.grow = reduceMotion ? 1 : 0;
    playWhisk();
    if (pulse) {
      s.want = 1;
      clearTimeout(s.pulseTimer);
      s.pulseTimer = setTimeout(() => {
        s.want = 0;
        run();
      }, 1100);
    }
    run();
  }

  const onEnter = (e) => {
    clearTimeout(s.pulseTimer);
    aim(e);
    if (s.power < 0.01) {
      s.px = s.tx;
      s.py = s.ty;
    }
    s.want = 1;
    run();
  };
  const onMove = (e) => {
    clearTimeout(s.pulseTimer);
    aim(e);
    s.want = 1;
    run();
  };
  const onLeave = () => {
    clearTimeout(s.pulseTimer);
    s.want = 0;
    run();
  };
  let lastPointerType = "mouse";
  const onDown = (e) => {
    lastPointerType = e.pointerType || "mouse";
    if (lastPointerType !== "mouse") {
      aim(e);
      if (s.power < 0.01) {
        s.px = s.tx;
        s.py = s.ty;
      }
      s.want = 1;
      run();
    }
  };
  const onClick = (e) => {
    const isMouseHover = lastPointerType === "mouse" && e.detail > 0 && s.want > 0;
    if (e.detail === 0) {
      s.tx = s.px = 0.5;
      s.ty = s.py = 0.5;
    }
    cyclePalette(!isMouseHover);
  };
  const onKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      s.tx = s.px = 0.5;
      s.ty = s.py = 0.5;
      cyclePalette(true);
    }
  };

  canvas.addEventListener("pointerenter", onEnter);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("pointercancel", onLeave);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("keydown", onKeyDown);

  build();
  paint();
  stageEl.classList.add("is-live");

  return {
    destroy() {
      s.destroyed = true;
      cancelAnimationFrame(s.raf);
      clearTimeout(s.pulseTimer);
      canvas.removeEventListener("pointerenter", onEnter);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointercancel", onLeave);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.remove();
      stageEl.classList.remove("is-live");
    },
  };
}

export function heatDotsEntry() {
  const li = document.createElement("li");
  li.className = "widget widget--bare widget--play widget--heat-dots";
  const visH = (ROWS - 1) * PITCH + CRISP_RAD * 2;
  li.style.setProperty("--r", visH / 380);
  li.style.setProperty("--spill", W / 380);
  li.style.setProperty("--aspect", W / H);
  li.style.setProperty("--y", 0);
  li.setAttribute("aria-label", "Interactive heat map dot matrix");
  const stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  li.append(stageEl);
  return {
    li,
    mount: () => mountHeatDots(stageEl).destroy,
  };
}
