// Interactive 3D mechanical 2-key macro pad (Alt + F4) built in Three.js:
// custom procedural sculpted SA-profile keycaps with concave spherical top
// dishes, glossy clearcoat PBR resin, double-shot legends, visible switch
// housings & stems in a CNC dark-anodized aluminum frame, spring-physics
// 4mm vertical travel, raycast click + real Alt/F4 keyboard support, and
// procedural thocky mechanical switch Web Audio.

import { getAudioContext, soundOn } from "../sound-setting.js";
import { pixelRatioFor } from "../render/zoom.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- modal physical-modeling mechanical switch audio ----
// Models a lubed tactile switch (Cherry MX Brown / Holy Panda) with thick SA
// caps on an FR4 plate inside a CNC aluminum case:
//   Downstroke: subtle tactile leaf bump (~7ms pre-impact) -> crisp bottom-out
//               impulse driving 4 fixed physical resonance modes (desk thump,
//               hollow marbly keycap cavity, housing/plate body, plastic snap)
//   Upstroke:   lighter, brighter polycarbonate top-out clack + hollow cap ring
//   Space:      subtle stereo pan (Alt left / F4 right) + tiny desk reflection
let ctx;
let bus;
let dryGain;
let wetGain;
let impulseBuf;
let noiseBuf;

function makeSoftClip(drive = 1.6) {
  const n = 1024;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

function getAudio() {
  const ac = getAudioContext();
  if (!ac) return null;
  if (ctx !== ac) {
    ctx = ac;
    const sr = ctx.sampleRate;

    // Master warm soft-clipper so sharp mechanical transients stay punchy
    const shaper = ctx.createWaveShaper();
    shaper.curve = makeSoftClip(1.55);
    shaper.oversample = "2x";

    const master = ctx.createGain();
    master.gain.value = 0.85;
    shaper.connect(master).connect(ctx.destination);

    dryGain = ctx.createGain();
    dryGain.gain.value = 0.92;
    dryGain.connect(shaper);

    // Subtle 28ms near-field desk/room early reflections (makes it sound mic'd on a desk)
    const irLen = Math.floor(sr * 0.032);
    const ir = ctx.createBuffer(2, irLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        const env = Math.pow(1 - t, 3.4);
        d[i] = (Math.random() * 2 - 1) * env * 0.25;
      }
      // Crisp early desk bounce taps (~2.5ms, ~5.5ms, ~10ms)
      d[Math.floor(sr * (0.0024 + ch * 0.0004))] += 0.65;
      d[Math.floor(sr * (0.0056 + (1 - ch) * 0.0005))] -= 0.35;
      d[Math.floor(sr * 0.0105)] += 0.2;
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const wetLp = ctx.createBiquadFilter();
    wetLp.type = "lowpass";
    wetLp.frequency.value = 4600;
    wetGain = ctx.createGain();
    wetGain.gain.value = 0.24;
    wetGain.connect(conv).connect(wetLp).connect(shaper);

    bus = ctx.createGain();
    bus.connect(dryGain);
    bus.connect(wetGain);

    // Short broadband plastic impact excitation (~3.5ms shaped impulse burst)
    const impLen = Math.floor(sr * 0.0045);
    impulseBuf = ctx.createBuffer(1, impLen, sr);
    const imp = impulseBuf.getChannelData(0);
    for (let i = 0; i < impLen; i++) {
      const env = Math.exp(-i / (sr * 0.00085));
      imp[i] = (Math.random() * 2 - 1) * env;
    }
    // Sharp initial contact spike
    imp[0] = 0.95;
    imp[1] = -0.7;
    imp[2] = 0.45;

    // Micro-texture noise buffer for tactile leaf scrape/click
    const nLen = Math.floor(sr * 0.05);
    noiseBuf = ctx.createBuffer(1, nLen, sr);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

// Excite a bank of fixed physical acoustic modes with a crisp impact impulse.
// Compensates for bandpass biquad alpha = sin(w0)/(2Q) so low-frequency desk/cap
// thock modes ring with real physical weight alongside higher plastic transients.
function strikeModes(ac, dest, t, modes, gainScale = 1) {
  const sr = ac.sampleRate;
  for (const { freq, q, gain, type = "bandpass", buf = impulseBuf, dur = 0.08 } of modes) {
    const src = ac.createBufferSource();
    src.buffer = buf;
    const flt = ac.createBiquadFilter();
    flt.type = type;
    flt.frequency.value = freq;
    flt.Q.value = q;
    const alpha = Math.sin((2 * Math.PI * Math.min(freq, sr * 0.42)) / sr) / (2 * q);
    const g = ac.createGain();
    g.gain.value = (gain * gainScale * 0.052) / Math.max(0.0012, alpha);
    src.connect(flt).connect(g).connect(dest);
    src.start(t);
    src.stop(t + dur);
  }
}

function playKeyDown(pitch = 1, pan = 0, delay = 0) {
  if (!soundOn()) return;
  const ac = getAudio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const p = pitch * (0.975 + Math.random() * 0.05);
  const vel = 0.92 + Math.random() * 0.16;

  const panner = ac.createStereoPanner ? ac.createStereoPanner() : null;
  const dest = panner ? (panner.pan.value = pan, panner.connect(bus), panner) : bus;

  // 1. Tactile bump (stem leg snapping past copper contact leaf, ~6.5ms before bottom-out)
  const bump = ac.createBufferSource();
  bump.buffer = noiseBuf;
  const bumpFlt = ac.createBiquadFilter();
  bumpFlt.type = "bandpass";
  bumpFlt.frequency.value = 3100 * p;
  bumpFlt.Q.value = 3.2;
  const bumpEnv = ac.createGain();
  bumpEnv.gain.setValueAtTime(0.0001, t0);
  bumpEnv.gain.linearRampToValueAtTime(0.28 * vel, t0 + 0.0007);
  bumpEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.0042);
  bump.connect(bumpFlt).connect(bumpEnv).connect(dest);
  bump.start(t0);
  bump.stop(t0 + 0.006);

  // Subtle plastic stem tick on the tactile bump
  strikeModes(ac, dest, t0 + 0.0005, [{ freq: 1550 * p, q: 4.0, gain: 0.22 }], vel);

  // 2. Bottom-out impact (stem pole hits nylon housing on FR4 plate + hollow SA keycap resonance)
  const tHit = t0 + 0.0062 + Math.random() * 0.0018;
  strikeModes(
    ac,
    dest,
    tHit,
    [
      // Weighted desk & CNC aluminum case low body
      { freq: 168 * p, q: 2.2, gain: 0.72 },
      // Signature creamy/marbly hollow keycap cavity ("thock")
      { freq: 475 * p, q: 6.2, gain: 1.05 },
      // Secondary PBT/SA wall resonance
      { freq: 940 * p, q: 5.0, gain: 0.54 },
      // FR4 plate + switch bottom housing mid snap
      { freq: 1620 * p, q: 4.0, gain: 0.44 },
      // Crisp hard resin/PBT impact air ("clack")
      { freq: 3900 * p, q: 1.7, gain: 0.30 },
    ],
    vel
  );
}

function playKeyUp(pitch = 1, pan = 0) {
  if (!soundOn()) return;
  const ac = getAudio();
  if (!ac) return;
  const t0 = ac.currentTime;
  const p = pitch * (0.975 + Math.random() * 0.05);
  const vel = 0.85 + Math.random() * 0.2;

  const panner = ac.createStereoPanner ? ac.createStereoPanner() : null;
  const dest = panner ? (panner.pan.value = pan, panner.connect(bus), panner) : bus;

  // Lighter, brighter polycarbonate top-out clack (distinct from deeper bottom-out thock)
  strikeModes(
    ac,
    dest,
    t0,
    [
      { freq: 660 * p, q: 5.5, gain: 0.44 },
      { freq: 1940 * p, q: 4.2, gain: 0.52 },
      { freq: 4500 * p, q: 2.0, gain: 0.32 },
    ],
    vel * 0.78
  );
}

function playAltF4Chime() {
  if (!soundOn()) return;
  const ac = getAudio();
  if (!ac) return;
  const t = ac.currentTime + 0.04;
  [659.25, 523.25, 392.0].forEach((freq, i) => {
    const start = t + i * 0.075;
    const osc = ac.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.11, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + 0.26);
  });
}

// ---- procedural sculpted SA-profile 3D keycap geometry ----
// Builds a watertight, smooth-normal lofted keycap with rounded-rect cross
// sections, sculpted tapered walls, a curved top-rim shoulder fillet (that
// catches continuous glossy studio rim highlights), and a concave spherical
// dish on the top face.
// Uniformly sampled rounded-rectangle perimeter: subdivides BOTH the 4 straight
// edges AND the 4 corner arcs evenly so quads stay uniform (zero stretched
// 4-triangle wedges across the top dish).
function roundedRectRing(hx, hz, r, edgeSegs = 8, cornerSegs = 8) {
  const rr = Math.min(r, hx * 0.999, hz * 0.999);
  const cx = hx - rr;
  const cz = hz - rr;
  const pts = [];
  const corners = [
    [cx, cz, 0, Math.PI / 2],
    [-cx, cz, Math.PI / 2, Math.PI],
    [-cx, -cz, Math.PI, (3 * Math.PI) / 2],
    [cx, -cz, (3 * Math.PI) / 2, Math.PI * 2],
  ];
  const edges = [
    [cx, hz, -cx, hz],
    [-hx, cz, -hx, -cz],
    [-cx, -hz, cx, -hz],
    [hx, -cz, hx, cz],
  ];
  for (let side = 0; side < 4; side++) {
    const [ox, oz, a0, a1] = corners[side];
    for (let i = 0; i < cornerSegs; i++) {
      const a = a0 + ((a1 - a0) * i) / cornerSegs;
      pts.push([ox + Math.cos(a) * rr, oz + Math.sin(a) * rr]);
    }
    const [x0, z0, x1, z1] = edges[side];
    for (let i = 0; i < edgeSegs; i++) {
      const t = i / edgeSegs;
      pts.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
    }
  }
  return pts;
}

function buildKeycapGeometry(THREE, { w, d, h, topRatioX = 0.77, topRatioZ = 0.76, rBase = 0.22, rTop = 0.23, fillet = 0.13, dish = 0.052, tilt = 0.04 }) {
  const EDGE_SEGS = 8;
  const CORNER_SEGS = 8;
  const hx0 = w / 2;
  const hz0 = d / 2;
  const hxS = hx0 * topRatioX;
  const hzS = hz0 * topRatioZ;
  const hxDish = hxS - fillet;
  const hzDish = hzS - fillet;
  const rDishRim = Math.max(0.06, rTop - fillet * 0.55);
  const yShoulder = h - fillet;
  const R2 = hxDish * hxDish + hzDish * hzDish;

  // True spherical bowl height offset (pure C-infinity quadratic bowl)
  const sphereDrop = (x, z) => dish * Math.max(0, 1 - (x * x + z * z) / R2);

  const rings = [];

  // 1. Subtle bottom lip chamfer + tapered side walls
  const wallSteps = 10;
  for (let i = 0; i <= wallSteps; i++) {
    const t = i / wallSteps;
    const k = Math.pow(t, 1.08);
    const lip = i === 0 ? -0.02 : 0;
    const hx = hx0 + (hxS - hx0) * k + lip;
    const hz = hz0 + (hzS - hz0) * k + lip;
    const r = rBase + (rTop - rBase) * k;
    const y = t * yShoulder;
    rings.push({ pts: roundedRectRing(hx, hz, r, EDGE_SEGS, CORNER_SEGS), y, dishBlend: 0, isDish: false, slant: t });
  }

  // 2. Smooth 90-degree top shoulder fillet easing cleanly into the spherical bowl
  const filletSteps = 8;
  for (let i = 1; i <= filletSteps; i++) {
    const u = i / filletSteps;
    const a = (Math.PI / 2) * u;
    const inset = fillet * (1 - Math.cos(a));
    const hx = hxS - inset;
    const hz = hzS - inset;
    const r = Math.max(0.06, rTop - inset * 0.55);
    const y = yShoulder + fillet * Math.sin(a);
    const dishBlend = u * u * (3 - 2 * u);
    rings.push({ pts: roundedRectRing(hx, hz, r, EDGE_SEGS, CORNER_SEGS), y, dishBlend, isDish: i === filletSteps, slant: 1 });
  }

  // 3. Concentric dish rings smoothly shrinking inward with uniform edge & corner spacing
  const dishStartRing = rings.length;
  const dishSteps = 10;
  for (let i = 1; i <= dishSteps; i++) {
    const s = 1 - i / (dishSteps + 0.4);
    const hx = hxDish * s;
    const hz = hzDish * s;
    const tRound = 1 - Math.pow(s, 1.3);
    const r = rDishRim * s * (1 - tRound) + Math.min(hx, hz) * tRound;
    rings.push({ pts: roundedRectRing(hx, hz, r, EDGE_SEGS, CORNER_SEGS), y: h, dishBlend: 1, isDish: true, slant: 1 });
  }

  const N = rings[0].pts.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ri = 0; ri < rings.length; ri++) {
    const ring = rings[ri];
    for (let j = 0; j < N; j++) {
      const [x, z] = ring.pts[j];
      let y = ring.y - (z / hz0) * tilt * ring.slant;
      if (ring.dishBlend > 0) {
        y -= sphereDrop(x, z) * ring.dishBlend;
      }
      let u = 0.02;
      let v = 0.02;
      if (ring.isDish) {
        u = 0.5 + x / (2 * hxDish * 1.02);
        v = 0.5 - z / (2 * hzDish * 1.02);
      }
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const centerIdx = rings.length * N;
  positions.push(0, h - dish, 0);
  uvs.push(0.5, 0.5);

  for (let ri = 0; ri < rings.length - 1; ri++) {
    const r0 = ri * N;
    const r1 = (ri + 1) * N;
    for (let j = 0; j < N; j++) {
      const jn = (j + 1) % N;
      const a = r0 + j;
      const b = r0 + jn;
      const c = r1 + jn;
      const dIdx = r1 + j;
      indices.push(a, dIdx, c, a, c, b);
    }
  }

  const lastRing = (rings.length - 1) * N;
  for (let j = 0; j < N; j++) {
    const jn = (j + 1) % N;
    indices.push(lastRing + j, centerIdx, lastRing + jn);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Exact analytic sphere normals across the interior dish so mirror-like
  // clearcoat reflections are mathematically smooth with zero triangulation artifacts.
  const norm = geo.attributes.normal;
  const slopeZ = -tilt / hz0;
  for (let ri = dishStartRing; ri < rings.length; ri++) {
    const ring = rings[ri];
    for (let j = 0; j < N; j++) {
      const [x, z] = ring.pts[j];
      const dhx = (2 * dish * x) / R2;
      const dhz = (2 * dish * z) / R2 + slopeZ;
      const inv = 1 / Math.hypot(-dhx, 1, -dhz);
      norm.setXYZ(ri * N + j, -dhx * inv, inv, -dhz * inv);
    }
  }
  const cInv = 1 / Math.hypot(0, 1, -slopeZ);
  norm.setXYZ(centerIdx, 0, cInv, -slopeZ * cInv);
  norm.needsUpdate = true;

  return geo;
}

// High-DPI double-shot legend texture using the exact top-dish aspect ratio so
// typography is 100% undistorted and razor-sharp under the clearcoat.
function makeLegendTexture(THREE, { baseHex, legend, aspect = 1, maxAniso = 4 }) {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = Math.round(size * aspect);
  c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = baseHex;
  g.fillRect(0, 0, c.width, c.height);

  g.fillStyle = "#f9ffff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const fontSize = Math.round(size * 0.36);
  g.font = `700 ${fontSize}px "Figtree Variable", -apple-system, BlinkMacSystemFont, sans-serif`;
  g.fillText(legend, c.width / 2, c.height / 2 + size * 0.01);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

// Rounded-rectangle THREE.Path / THREE.Shape helper for seamless CNC unibody extrusion
function roundedRectShape(THREE, w, h, r, asPath = false) {
  const s = asPath ? new THREE.Path() : new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

// Soft grounded ambient occlusion shadow directly beneath the CNC macro pad
function makeContactShadow(THREE, w, d) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  const draw = (blur, alpha, insetX, insetY) => {
    g.save();
    g.filter = `blur(${blur}px)`;
    g.fillStyle = `rgba(12, 16, 22, ${alpha})`;
    const rw = c.width - insetX * 2;
    const rh = c.height - insetY * 2;
    g.beginPath();
    g.roundRect(insetX, insetY, rw, rh, 46);
    g.fill();
    g.restore();
  };
  draw(24, 0.22, 54, 42);
  draw(8, 0.3, 66, 52);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.32, d * 1.48),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// Fine bead-blasted anodized aluminum micro-grain for the 2-key CNC housing
function makeAnodizedRoughness(THREE) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const img = g.createImageData(256, 256);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 108 + Math.floor((Math.random() - 0.5) * 34);
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

// Studio softbox environment: RoomEnvironment + crisp overhead & rim softboxes
// so glossy sculpted keycaps get clean curved specular highlights along their dish rims.
function buildStudioEnv(THREE, RoomEnvironment, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  // Darken default RoomEnvironment walls slightly so studio softbox highlights pop crisply
  envScene.traverse((o) => {
    if (o.isMesh && o.material?.color) o.material.color.multiplyScalar(0.55);
  });
  // Crisp overhead-back softbox strip -> juicy specular curve along the rim without washing over the legends
  const softTop = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 3.8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.4), side: THREE.DoubleSide })
  );
  softTop.position.set(-4.0, 11.2, -2.6);
  softTop.lookAt(0, 0, 0);
  envScene.add(softTop);
  // Subtle front-right rim strip -> clean secondary catchlight on the front dish lip
  const softRim = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2.0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.1, 2.3), side: THREE.DoubleSide })
  );
  softRim.position.set(5.5, 3.2, 7.5);
  softRim.lookAt(0, 0, 0);
  envScene.add(softRim);

  const envTex = pmrem.fromScene(envScene, 0.02).texture;
  envScene.dispose?.();
  pmrem.dispose();
  return envTex;
}

const QUIPS = ["nice try.", "still here.", "almost got me.", "tab survived.", "classic."];

// Build once and reuse across WORK <-> PLAY switches so remounting is instant.
let shared;
// (also called ahead of time, while WORK is up, so PLAY's keys are ready
// the moment it opens rather than last)
export const prepareKeys = () => (shared ??= buildScene().catch(() => (shared = null)));

async function buildScene() {
  const [THREE, { RoomEnvironment }, { RoundedBoxGeometry }] = await Promise.all([
    import("three"),
    import("three/addons/environments/RoomEnvironment.js"),
    import("three/addons/geometries/RoundedBoxGeometry.js"),
    document.fonts?.ready,
  ]);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  const pixelCap = innerWidth <= 760 ? 1.4 : 1.75;
  renderer.setPixelRatio(pixelRatioFor(null, pixelCap));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const canvas = renderer.domElement;
  canvas.className = "keys-canvas";
  canvas.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:pan-y";
  canvas.setAttribute("role", "group");
  canvas.setAttribute("aria-label", "Interactive 3D Alt and F4 mechanical keys");
  canvas.tabIndex = 0;

  const scene = new THREE.Scene();
  scene.environment = buildStudioEnv(THREE, RoomEnvironment, renderer);
  scene.environmentIntensity = 0.72;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 100);

  // Studio lights
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
  keyLight.position.set(-5.5, 11.5, 7.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  Object.assign(keyLight.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 30 });
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xdaf4ff, 0.58);
  rimLight.position.set(6.5, 5.5, -5.5);
  scene.add(rimLight);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8d0d8, 0.34));

  // Ground contact shadow plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.ShadowMaterial({ opacity: 0.22, color: 0x10151c })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---- CNC dark-anodized 2-key macro pad assembly ----
  const pad = new THREE.Group();
  scene.add(pad);

  const U = 1.84; // 1u keycap pitch (cm scale)
  const ALT_W = U * 1.25;
  const F4_W = U;
  const GAP = 0.14;
  const totalKeysW = ALT_W + GAP + F4_W;
  const altX = -totalKeysW / 2 + ALT_W / 2;
  const f4X = totalKeysW / 2 - F4_W / 2;

  const BEZEL = 0.3;
  const CASE_W = totalKeysW + BEZEL * 2;
  const CASE_D = U + BEZEL * 2;
  const CASE_H = 0.68;

  const aniso = renderer.capabilities.getMaxAnisotropy();
  const aluRough = makeAnodizedRoughness(THREE);
  // Machined dark-titanium anodized aluminum (light enough to catch crisp chamfer highlights)
  const caseMat = new THREE.MeshPhysicalMaterial({
    color: 0x333942,
    metalness: 0.45,
    roughness: 0.42,
    roughnessMap: aluRough,
    clearcoat: 0.16,
    clearcoatRoughness: 0.32,
  });

  // Single seamless CNC monoblock aluminum chassis with recessed switch cavity (zero seams!)
  const wellW = totalKeysW + 0.18;
  const wellD = U + 0.18;
  const bezelShape = roundedRectShape(THREE, CASE_W - 0.12, CASE_D - 0.12, 0.24);
  bezelShape.holes.push(roundedRectShape(THREE, wellW + 0.06, wellD + 0.06, 0.14, true));
  const chassis = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bezelShape, {
      depth: CASE_H - 0.12,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 5,
      curveSegments: 24,
    }),
    caseMat
  );
  chassis.rotation.x = -Math.PI / 2;
  chassis.position.y = 0.06;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  pad.add(chassis);

  // Dark matte FR4 switch plate closing the cavity floor cleanly inside the monoblock
  const PLATE_Y = 0.36;
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(wellW + 0.12, PLATE_Y, wellD + 0.12),
    new THREE.MeshStandardMaterial({ color: 0x13171d, roughness: 0.72, metalness: 0.15 })
  );
  plate.position.y = PLATE_Y / 2 + 0.02;
  plate.castShadow = true;
  plate.receiveShadow = true;
  pad.add(plate);

  // Soft grounded ambient occlusion shadow directly beneath the CNC pad
  const aoShadow = makeContactShadow(THREE, CASE_W, CASE_D);
  aoShadow.position.y = -0.01;
  scene.add(aoShadow);

  // Tiny recessed status LED dot on the top-right bezel corner
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x1b333a,
    emissive: 0x38e8f0,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const led = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 16), ledMat);
  led.position.set(CASE_W / 2 - 0.19, CASE_H - 0.005, -(CASE_D / 2 - 0.19));
  pad.add(led);

  // ---- Mechanical switches & sculpted glossy keycaps ----
  const REST_Y = PLATE_Y + 0.18;
  const TRAVEL = 0.29; // crisp ~4mm mechanical plunge straight down into the recessed bezel well

  const switchHousingMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c2128,
    roughness: 0.35,
    metalness: 0.1,
    clearcoat: 0.2,
  });
  const stemMat = new THREE.MeshPhysicalMaterial({
    color: 0x4de6e2,
    roughness: 0.22,
    clearcoat: 0.5,
  });

  function makeKey({ id, legend, x, w, baseHex, pitch, pan }) {
    // Fixed switch housing mounted in the plate
    const sw = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.28, 1.18, 2, 0.04), switchHousingMat);
    sw.position.set(x, PLATE_Y + 0.12, 0);
    sw.receiveShadow = true;
    pad.add(sw);

    // Moving stem + sculpted keycap group
    const group = new THREE.Group();
    group.position.set(x, REST_Y, 0);
    pad.add(group);

    // Translucent teal MX stem beneath the keycap skirt
    const stemBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.54), stemMat);
    stemBase.position.y = -0.02;
    group.add(stemBase);

    const capW = w - 0.04;
    const capD = U - 0.04;
    const topRatioX = w > U ? 0.81 : 0.77;
    const topRatioZ = 0.77;
    const fillet = 0.125;
    const geo = buildKeycapGeometry(THREE, {
      w: capW,
      d: capD,
      h: 0.86,
      topRatioX,
      topRatioZ,
      rBase: 0.2,
      rTop: 0.21,
      fillet,
      dish: 0.052,
      tilt: 0.04,
    });
    const dishW = capW * topRatioX - fillet * 2;
    const dishD = capD * topRatioZ - fillet * 2;
    const legendTex = makeLegendTexture(THREE, {
      baseHex,
      legend,
      aspect: dishW / dishD,
      maxAniso: aniso,
    });
    // Glossy molded ABS/resin PBR material matching the studio reference sheen
    const capMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: legendTex,
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.045,
      ior: 1.52,
      reflectivity: 0.9,
      envMapIntensity: 1.15,
    });
    const mesh = new THREE.Mesh(geo, capMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.keyId = id;
    group.add(mesh);

    return { id, pitch, pan, group, mesh, down: false, depth: 0, vel: 0 };
  }

  // Two-tone light teal + glacier sky blue glossy artisan keycaps
  const keys = {
    alt: makeKey({ id: "alt", legend: "Alt", x: altX, w: ALT_W, baseHex: "#10b9bd", pitch: 0.9, pan: -0.14 }),
    f4: makeKey({ id: "f4", legend: "F4", x: f4X, w: F4_W, baseHex: "#1996f2", pitch: 1.08, pan: 0.14 }),
  };
  const hitMeshes = [keys.alt.mesh, keys.f4.mesh];

  // Center the assembly vertically on screen
  const TARGET = new THREE.Vector3(0, 0.72, 0.04);
  const BASE_AZ = -0.14;
  const BASE_EL = 0.76; // ~43.5 deg elevated 3/4 studio hero view (clear top dishes + full 3D side depth)
  const BOUNDS = [];
  for (const x of [-CASE_W / 2 - 0.35, CASE_W / 2 + 0.35])
    for (const y of [0, REST_Y + 0.95])
      for (const z of [-CASE_D / 2 - 0.35, CASE_D / 2 + 0.35]) BOUNDS.push(new THREE.Vector3(x, y, z));

  let dist = 12;
  const pointer = { x: 0, y: 0, ex: 0, ey: 0, over: false };
  let padDip = 0;
  let padDipVel = 0;
  let ledFlash = 0;

  function placeCamera(d, px = 0, py = 0) {
    const az = BASE_AZ + px * 0.22;
    const el = Math.max(0.32, Math.min(1.05, BASE_EL - py * 0.14));
    camera.position.set(
      TARGET.x + Math.sin(az) * Math.cos(el) * d,
      TARGET.y + Math.sin(el) * d,
      TARGET.z + Math.cos(az) * Math.cos(el) * d
    );
    camera.lookAt(TARGET);
  }

  function frameIt() {
    const fits = (d) => {
      placeCamera(d, 0, 0);
      camera.updateMatrixWorld();
      return BOUNDS.every((p) => {
        const q = p.clone().project(camera);
        return Math.abs(q.x) < 0.88 && Math.abs(q.y) < 0.86;
      });
    };
    let lo = 4;
    let hi = 40;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid;
      else lo = mid;
    }
    dist = hi;
  }

  // ---- interaction & spring travel physics ----
  let host = null;
  let quipEl = null;
  let quipIdx = 0;
  let quipTimer = 0;
  let altDraggedByF4 = false;
  let altHeldDirectly = false;
  const releaseTimers = { alt: 0, f4: 0 };
  const pressTimes = { alt: 0, f4: 0 };
  const MIN_HOLD_MS = 105; // ensures even a fast trackpad tap shows a full 4mm bottom-out
  const activePointers = new Map();
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function triggerCombo() {
    playAltF4Chime();
    ledFlash = 1;
    padDipVel -= 1.8;
    if (quipEl) {
      quipEl.textContent = QUIPS[quipIdx++ % QUIPS.length];
      quipEl.classList.remove("is-shown");
      void quipEl.offsetWidth;
      quipEl.classList.add("is-shown");
      clearTimeout(quipTimer);
      quipTimer = setTimeout(() => quipEl?.classList.remove("is-shown"), 1650);
    }
  }

  function engageKey(id, audioDelay = 0) {
    const k = keys[id];
    if (!k) return;
    clearTimeout(releaseTimers[id]);
    releaseTimers[id] = 0;
    pressTimes[id] = performance.now();
    if (k.down) return;
    k.down = true;
    k.vel = Math.max(k.vel, 11.5);
    padDipVel -= 0.75;
    playKeyDown(k.pitch, k.pan, audioDelay);
  }

  function disengageKey(id) {
    const k = keys[id];
    if (!k || !k.down) return;
    const elapsed = performance.now() - pressTimes[id];
    const wait = reduceMotion ? 0 : Math.max(0, MIN_HOLD_MS - elapsed);
    const finish = () => {
      releaseTimers[id] = 0;
      if (!k.down) return;
      if (id === "alt" && (altHeldDirectly || altDraggedByF4)) return;
      k.down = false;
      playKeyUp(k.pitch, k.pan);
      wake();
    };
    clearTimeout(releaseTimers[id]);
    if (wait > 0) releaseTimers[id] = setTimeout(finish, wait);
    else finish();
  }

  function pressKey(id) {
    if (!keys[id]) return;
    if (id === "alt") altHeldDirectly = true;
    engageKey(id, 0);
    wake();
    if (id === "f4") {
      // Randomly (~60%) drags Alt down with it like an accidental Alt+F4;
      // always triggers if Alt is already held directly.
      const accidental = !altHeldDirectly && Math.random() < 0.6;
      if (accidental) {
        altDraggedByF4 = true;
        engageKey("alt", 0.012);
      }
      if (altHeldDirectly || accidental) triggerCombo();
    }
  }

  function releaseKey(id) {
    if (!keys[id]) return;
    if (id === "alt") altHeldDirectly = false;
    disengageKey(id);
    if (id === "f4" && altDraggedByF4) {
      altDraggedByF4 = false;
      if (!altHeldDirectly) disengageKey("alt");
    }
  }

  function pickKey(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1));
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(hitMeshes, false);
    return hits.length ? hits[0].object.userData.keyId : null;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const hit = pickKey(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      /* synthetic pointer */
    }
    activePointers.set(e.pointerId, hit);
    pressKey(hit);
  });

  const endPointer = (e) => {
    const id = activePointers.get(e.pointerId);
    if (!id) return;
    activePointers.delete(e.pointerId);
    if (![...activePointers.values()].includes(id)) releaseKey(id);
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("lostpointercapture", endPointer);

  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    pointer.over = true;
    wake();
    if (e.pointerType === "mouse") {
      canvas.style.cursor = pickKey(e.clientX, e.clientY) ? "pointer" : "default";
    }
  });
  canvas.addEventListener("pointerleave", () => {
    pointer.over = false;
    pointer.x = pointer.y = 0;
    canvas.style.cursor = "default";
    wake();
  });

  const onWinKeyDown = (e) => {
    if (!host || e.repeat) return;
    if (e.key === "Alt") pressKey("alt");
    if (e.key === "F4") {
      e.preventDefault();
      pressKey("f4");
    }
  };
  const onWinKeyUp = (e) => {
    if (!host) return;
    if (e.key === "Alt") releaseKey("alt");
    if (e.key === "F4") releaseKey("f4");
  };

  function step(dt) {
    let moving = false;
    // Spring-damper physics on each keycap's 4mm plunge & snap-back
    for (const k of [keys.alt, keys.f4]) {
      const target = k.down ? 1 : 0;
      const stiff = k.down ? 920 : 620;
      const damp = k.down ? 44 : 26;
      const a = (target - k.depth) * stiff - k.vel * damp;
      k.vel += a * dt;
      k.depth += k.vel * dt;
      if (k.depth > 1.02) {
        k.depth = 1.02;
        if (k.vel > 0) k.vel *= -0.15;
      } else if (k.depth < -0.04) {
        k.depth = -0.04;
        if (k.vel < 0) k.vel *= -0.15;
      }
      if (Math.abs(target - k.depth) > 0.001 || Math.abs(k.vel) > 0.005) moving = true;
      else {
        k.depth = target;
        k.vel = 0;
      }
      k.group.position.y = REST_Y - Math.max(-0.04, k.depth) * TRAVEL;
    }

    // Subtle weighted housing recoil when keys bottom out
    const padA = -padDip * 260 - padDipVel * 22;
    padDipVel += padA * dt;
    padDip += padDipVel * dt;
    if (Math.abs(padDip) > 0.001 || Math.abs(padDipVel) > 0.005) moving = true;
    else {
      padDip = 0;
      padDipVel = 0;
    }
    pad.position.y = Math.max(-0.045, Math.min(0.015, padDip * 0.045));

    // LED combo pulse decay
    if (ledFlash > 0) {
      ledFlash = Math.max(0, ledFlash - dt * 2.2);
      if (ledFlash > 0) moving = true;
    }
    ledMat.emissiveIntensity = 0.35 + ledFlash * 3.8;

    // Gentle pointer parallax tilt
    const tx = reduceMotion ? 0 : pointer.over ? pointer.x : 0;
    const ty = reduceMotion ? 0 : pointer.over ? pointer.y : 0;
    const k = Math.min(1, dt * 6);
    pointer.ex += (tx - pointer.ex) * k;
    pointer.ey += (ty - pointer.ey) * k;
    if (Math.abs(tx - pointer.ex) > 0.0008 || Math.abs(ty - pointer.ey) > 0.0008) moving = true;
    else {
      pointer.ex = tx;
      pointer.ey = ty;
    }
    placeCamera(dist, pointer.ex, pointer.ey);
    return moving;
  }

  let raf = 0;
  let last = 0;
  let shown = false;
  let inView = true;

  function wake() {
    if (!host || !inView || document.hidden || raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    const w = Math.max(1, host?.clientWidth || 400);
    const h = Math.max(1, host?.clientHeight || 300);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    frameIt();
    if (host) wake();
  }

  const ro = new ResizeObserver(resize);
  const io = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      if (inView) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    { rootMargin: "160px" }
  );

  function frame(now) {
    raf = 0;
    if (!host || !inView || document.hidden) return;
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
    last = now;
    const moving = step(dt);
    renderer.render(scene, camera);
    if (!shown) {
      shown = true;
      host?.classList.add("is-live");
    }
    if (moving) raf = requestAnimationFrame(frame);
  }

  const onVis = () => {
    if (!document.hidden && inView) wake();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  resize();
  step(0);
  await renderer.compileAsync?.(scene, camera);
  renderer.render(scene, camera);

  return {
    attach(stageEl, quip) {
      host = stageEl;
      quipEl = quip;
      // the scene is built once, before it has a home: sharpness is set for
      // the stage it lands on (zoomed down in PLAY's grid)
      renderer.setPixelRatio(pixelRatioFor(host, pixelCap));
      shown = false;
      inView = true;
      host.append(canvas);
      ro.observe(host);
      io.observe(host);
      document.addEventListener("visibilitychange", onVis);
      resize();
      addEventListener("keydown", onWinKeyDown);
      addEventListener("keyup", onWinKeyUp);
      wake();
      return () => {
        cancelAnimationFrame(raf);
        raf = 0;
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        clearTimeout(quipTimer);
        clearTimeout(releaseTimers.alt);
        clearTimeout(releaseTimers.f4);
        altDraggedByF4 = altHeldDirectly = false;
        removeEventListener("keydown", onWinKeyDown);
        removeEventListener("keyup", onWinKeyUp);
        activePointers.clear();
        keys.alt.down = keys.f4.down = false;
        canvas.remove();
        if (host === stageEl) {
          host = null;
          quipEl = null;
        }
      };
    },
  };
}

export function mountKeys(stageEl, quipEl) {
  let destroyed = false;
  let detach = () => {};
  prepareKeys().then((k) => {
    if (!destroyed && k) detach = k.attach(stageEl, quipEl);
  });
  return {
    destroy() {
      destroyed = true;
      detach();
    },
  };
}

export function keysEntry() {
  const li = document.createElement("li");
  li.className = "widget widget--bare widget--play widget--keys widget--smaller";
  li.style.setProperty("--r", 0.574);
  li.style.setProperty("--spill", 1.62);
  li.style.setProperty("--aspect", 1.35);
  li.style.setProperty("--y", -0.05);
  li.setAttribute("aria-label", "Alt + F4 3D mechanical keys");
  const stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  const quipEl = document.createElement("span");
  quipEl.className = "keypad-quip";
  quipEl.setAttribute("aria-live", "polite");
  li.append(stageEl, quipEl);
  return {
    li,
    mount: () => mountKeys(stageEl, quipEl).destroy,
  };
}
