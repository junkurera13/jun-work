// Interactive WebGL2 3D controller for the JP-01 Dieter Rams portable recorder
// resting on honed white Calacatta marble.

import "@fontsource-variable/figtree";
import "@fontsource-variable/jetbrains-mono";

import fragSrc from "./recorder.frag.glsl?raw";
import { DEVICE, buildFaceTexture, RecorderScreen } from "./textures.js";
import { playKeySwitch, playWheelTick } from "./sound.js";
import { soundOn, setSoundOn, onSoundChange } from "../sound-setting.js";

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Hero tabletop pose: clean front-aligned slight three-quarter flat-lay
// (pitch = 1.34 rad => ~76.8 deg elevation above marble table, ~13.2 deg off overhead)
const REST_YAW = 0.0;
const REST_PITCH = 1.34;
const REST_ZOOM = 1.0;
const FOV = (25 * Math.PI) / 180;
const TARGET = [0.0, 0.14, 0.02];

// Ray-AABB intersection in world space for exact 3D physical control picking
function hitAABB(ro, rd, bMin, bMax) {
  let tMin = -1e9;
  let tMax = 1e9;
  for (let i = 0; i < 3; i++) {
    const d = Math.abs(rd[i]) < 1e-8 ? 1e-8 : rd[i];
    const inv = 1 / d;
    let t0 = (bMin[i] - ro[i]) * inv;
    let t1 = (bMax[i] - ro[i]) * inv;
    if (t0 > t1) [t0, t1] = [t1, t0];
    tMin = Math.max(tMin, t0);
    tMax = Math.min(tMax, t1);
  }
  return tMax >= Math.max(tMin, 0) ? Math.max(tMin, 0) : null;
}

const TOP_Y = DEVICE.CY + DEVICE.HD;
const HIT_ZONES = [
  ...DEVICE.BTN_X.map((cx, i) => ({
    id: `btn${i}`,
    index: i,
    min: [cx - DEVICE.BTN_HALF, TOP_Y - 0.09, DEVICE.BTN_Z - DEVICE.BTN_HALF],
    max: [cx + DEVICE.BTN_HALF, TOP_Y + 0.03, DEVICE.BTN_Z + DEVICE.BTN_HALF],
  })),
  {
    id: "wheel",
    index: -1,
    min: [1.04, DEVICE.CY - 0.08, -0.44],
    max: [1.22, DEVICE.CY + 0.08, 0.0],
  },
];

// Orthonormal spherical camera basis around TARGET (singularity-free up to 90 deg!)
function computeCamera(yaw, pitch, dist) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);

  const rx = cp * sy;
  const ry = sp;
  const rz = cp * cy;

  const pos = [TARGET[0] + dist * rx, TARGET[1] + dist * ry, TARGET[2] + dist * rz];
  const fwd = [-rx, -ry, -rz];
  const right = [cy, 0, -sy];
  // up = cross(right, fwd)
  const up = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  return { pos, fwd, right, up };
}

function setupSoundToggle() {
  const btn = document.querySelector(".desk-sound");
  if (!btn) return;
  const sync = (on) => btn.setAttribute("aria-pressed", String(on));
  sync(soundOn());
  onSoundChange(sync);
  btn.addEventListener("click", () => setSoundOn(!soundOn()));
}

async function init() {
  setupSoundToggle();

  const canvas = document.getElementById("recorder-canvas");
  const fallback = document.querySelector(".desk-fallback");
  if (!canvas) return;

  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  if (!gl) {
    if (fallback) fallback.hidden = false;
    return;
  }

  // Ensure Figtree & JetBrains Mono are loaded before rasterizing crisp silkscreen text
  await document.fonts?.ready;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || "Shader compile error");
    }
    return s;
  };

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "Program link error");
  }

  const u = {};
  for (const name of [
    "uRes",
    "uCamPos",
    "uCamRight",
    "uCamUp",
    "uCamFwd",
    "uTanHalfFov",
    "uTime",
    "uBacklight",
    "uBtnPress",
    "uActiveBtn",
    "uWheelAngle",
    "uFaceTex",
    "uScreenTex",
  ]) {
    u[name] = gl.getUniformLocation(prog, name);
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const anisoExt =
    gl.getExtension("EXT_texture_filter_anisotropic") ||
    gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
  const maxAniso = anisoExt ? Math.min(8, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;

  // Texture 0: Crisp pad-printed top-face silkscreen (mipmapped + anisotropic)
  const faceCanvas = buildFaceTexture();
  const faceTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, faceTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (anisoExt && maxAniso > 1) {
    gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, faceCanvas);
  gl.generateMipmap(gl.TEXTURE_2D);

  // Texture 1: Live matte-satin luminous display screen
  const screen = new RecorderScreen();
  const screenTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, screenTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (anisoExt && maxAniso > 1) {
    gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, screen.canvas);
  gl.generateMipmap(gl.TEXTURE_2D);

  // ---- Interactive Physics & Studio Camera State ----
  const startTime = performance.now();
  let yaw = reduceMotion ? REST_YAW : -0.14;
  let pitch = reduceMotion ? REST_PITCH : 1.06;
  let zoom = reduceMotion ? REST_ZOOM : 1.08;
  let targetYaw = REST_YAW;
  let targetPitch = REST_PITCH;
  let targetZoom = REST_ZOOM;
  let vYaw = 0;
  let vPitch = 0;
  let homing = !reduceMotion;

  // Subtle spring-damped cursor parallax
  let ptrX = 0;
  let ptrY = 0;
  let parYaw = 0;
  let parPitch = 0;

  // Physical button springs (0..1 travel)
  let activeBtn = 1; // default PLAY active, matching current site
  const btnPress = [0, 0, 0];
  const btnHeld = [false, false, false];
  const btnPulseUntil = [0, 0, 0];

  // Rotary wheel state
  let wheelAngle = 0;
  let wheelTarget = 0;
  let lastDetent = 0;

  // Pointer interaction tracking
  let activePointer = null;
  let mode = null; // "orbit" | "btn" | "wheel"
  let pressedBtn = -1;
  let moved = 0;
  let lastX = 0;
  let lastY = 0;
  let hoveredZone = null;

  // Current frame camera snapshot for exact 3D picking
  const tanHalfFov = Math.tan(FOV / 2);
  let curCam = computeCamera(REST_YAW, REST_PITCH, 9.0);

  function computeBaseDist() {
    const aspect = Math.max(0.4, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    const distY = DEVICE.HH / (0.69 * tanHalfFov);
    const distX = DEVICE.HW / (0.76 * tanHalfFov * aspect);
    return Math.max(distY, distX);
  }

  function screenRay(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const ux = ((clientX - r.left) - 0.5 * r.width) / (0.5 * r.height);
    const uy = (0.5 * r.height - (clientY - r.top)) / (0.5 * r.height);
    const rdx = curCam.fwd[0] + (ux * curCam.right[0] + uy * curCam.up[0]) * tanHalfFov;
    const rdy = curCam.fwd[1] + (ux * curCam.right[1] + uy * curCam.up[1]) * tanHalfFov;
    const rdz = curCam.fwd[2] + (ux * curCam.right[2] + uy * curCam.up[2]) * tanHalfFov;
    const inv = 1 / Math.hypot(rdx, rdy, rdz);
    return { ro: curCam.pos, rd: [rdx * inv, rdy * inv, rdz * inv] };
  }

  function pickZone(clientX, clientY) {
    const ray = screenRay(clientX, clientY);
    if (!ray) return null;
    let best = null;
    let bestT = Infinity;
    for (const z of HIT_ZONES) {
      const t = hitAABB(ray.ro, ray.rd, z.min, z.max);
      if (t !== null && t < bestT) {
        bestT = t;
        best = z;
      }
    }
    return best;
  }

  function syncSrControls() {
    document.querySelectorAll(".sr-controls button").forEach((el) => {
      el.setAttribute("aria-pressed", String(Number(el.dataset.btn) === activeBtn));
    });
  }

  function activateButton(idx) {
    activeBtn = idx;
    screen.setChannel(idx);
    syncSrControls();
  }

  function triggerKeyTap(idx) {
    const now = performance.now();
    btnPulseUntil[idx] = now + 170;
    playKeySwitch(idx, "down");
    setTimeout(() => playKeySwitch(idx, "up"), 115);
    activateButton(idx);
  }

  function updateCursor() {
    canvas.classList.remove("is-dragging", "is-pointer", "is-wheel");
    if (mode === "orbit") {
      canvas.classList.add("is-dragging");
    } else if (mode === "wheel" || hoveredZone?.id === "wheel") {
      canvas.classList.add("is-wheel");
    } else if (mode === "btn" || (hoveredZone && hoveredZone.index >= 0)) {
      canvas.classList.add("is-pointer");
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    activePointer = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    vYaw = 0;
    vPitch = 0;

    const hit = pickZone(e.clientX, e.clientY);
    if (hit && hit.index >= 0) {
      mode = "btn";
      pressedBtn = hit.index;
      btnHeld[pressedBtn] = true;
      playKeySwitch(pressedBtn, "down");
      activateButton(pressedBtn);
    } else if (hit && hit.id === "wheel") {
      mode = "wheel";
      pressedBtn = -1;
    } else {
      mode = "orbit";
      pressedBtn = -1;
      homing = false;
    }
    updateCursor();
  });

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      ptrX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptrY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    }

    if (activePointer === null || e.pointerId !== activePointer) {
      hoveredZone = pickZone(e.clientX, e.clientY);
      screen.setHover(hoveredZone && hoveredZone.index >= 0 ? hoveredZone.index : -1);
      updateCursor();
      return;
    }

    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.hypot(dx, dy);

    if (mode === "btn" && moved > 11) {
      // Smoothly yield into 3D orbit if user drags after touching a keycap
      if (pressedBtn >= 0) {
        btnHeld[pressedBtn] = false;
        pressedBtn = -1;
      }
      mode = "orbit";
      homing = false;
      updateCursor();
    }

    if (mode === "wheel") {
      const delta = dy * 0.025;
      wheelTarget += delta;
      screen.nudgeWheel(delta);
      const detent = Math.round(wheelTarget / 0.22);
      if (detent !== lastDetent) {
        lastDetent = detent;
        playWheelTick();
      }
      return;
    }

    if (mode === "orbit") {
      const sens = 0.0068;
      yaw -= dx * sens;
      pitch = Math.max(0.36, Math.min(1.53, pitch + dy * sens));
      vYaw = -dx * sens * 22;
      vPitch = dy * sens * 22;
    }
  });

  const endPointer = (e) => {
    if (activePointer === null || e.pointerId !== activePointer) return;
    canvas.releasePointerCapture?.(e.pointerId);
    if (mode === "btn" && pressedBtn >= 0) {
      btnHeld[pressedBtn] = false;
      playKeySwitch(pressedBtn, "up");
    }
    activePointer = null;
    mode = null;
    pressedBtn = -1;
    hoveredZone = pickZone(e.clientX, e.clientY);
    screen.setHover(hoveredZone && hoveredZone.index >= 0 ? hoveredZone.index : -1);
    updateCursor();
  };

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("pointerleave", () => {
    if (activePointer === null) {
      ptrX = 0;
      ptrY = 0;
      hoveredZone = null;
      screen.setHover(-1);
      updateCursor();
    }
  });

  // Double-click smoothly glides back to the studio hero flat-lay pose
  canvas.addEventListener("dblclick", () => {
    targetYaw = REST_YAW;
    targetPitch = REST_PITCH;
    targetZoom = REST_ZOOM;
    vYaw = 0;
    vPitch = 0;
    homing = true;
  });

  // Wheel: ratchet side scroll wheel if hovered, else gently zoom tabletop framing
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const hit = pickZone(e.clientX, e.clientY);
      if (hit && hit.id === "wheel") {
        const delta = Math.sign(e.deltaY) * 0.24;
        wheelTarget += delta;
        screen.nudgeWheel(delta);
        playWheelTick();
        return;
      }
      homing = false;
      targetZoom = Math.max(0.68, Math.min(1.28, targetZoom + e.deltaY * 0.0007));
    },
    { passive: false }
  );

  // Keyboard & accessible button hooks
  document.querySelectorAll(".sr-controls button").forEach((el) => {
    el.addEventListener("click", () => triggerKeyTap(Number(el.dataset.btn)));
  });

  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "1") triggerKeyTap(0);
    else if (e.key === "2") triggerKeyTap(1);
    else if (e.key === "3") triggerKeyTap(2);
    else if (e.key === "r" || e.key === "R" || e.key === "0") {
      targetYaw = REST_YAW;
      targetPitch = REST_PITCH;
      targetZoom = REST_ZOOM;
      vYaw = 0;
      vPitch = 0;
      homing = true;
    }
  });

  // ---- Render Loop ----
  let last = performance.now();
  let lastScreenUpload = 0;

  const resize = () => {
    const dpr = Math.min(1.75, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || canvas.clientWidth === 0) {
      last = now;
      return;
    }

    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const tSec = (now - startTime) / 1000;

    // 1. Studio entrance backlight ramp (calm matte screen glow-up)
    const backlight = reduceMotion
      ? 1.0
      : Math.min(1.0, Math.max(0.0, (tSec - 0.14) / 0.62));
    const backlightSmooth = backlight * backlight * (3 - 2 * backlight);

    // 2. Smooth homing / inertial orbit camera dynamics
    if (homing) {
      const k = 1 - Math.exp(-4.6 * dt);
      yaw += (targetYaw - yaw) * k;
      pitch += (targetPitch - pitch) * k;
      zoom += (targetZoom - zoom) * k;
      if (
        Math.abs(targetYaw - yaw) < 0.0008 &&
        Math.abs(targetPitch - pitch) < 0.0008 &&
        Math.abs(targetZoom - zoom) < 0.0008
      ) {
        yaw = targetYaw;
        pitch = targetPitch;
        zoom = targetZoom;
        homing = false;
      }
    } else {
      zoom += (targetZoom - zoom) * (1 - Math.exp(-9.0 * dt));
      if (mode !== "orbit" && (Math.abs(vYaw) > 0.0005 || Math.abs(vPitch) > 0.0005)) {
        yaw += vYaw * dt;
        pitch = Math.max(0.36, Math.min(1.53, pitch + vPitch * dt));
        const damp = Math.exp(-5.4 * dt);
        vYaw *= damp;
        vPitch *= damp;
      } else if (mode !== "orbit") {
        vYaw = 0;
        vPitch = 0;
      }
    }

    // Gentle cursor parallax (disabled during drag or reduced-motion)
    const parScale = reduceMotion || mode === "orbit" ? 0 : 1;
    const parK = 1 - Math.exp(-5.5 * dt);
    parYaw += (ptrX * 0.075 * parScale - parYaw) * parK;
    parPitch += (-ptrY * 0.055 * parScale - parPitch) * parK;

    // 3. Tactile spring physics for the 3 physical square keycaps + rotary wheel
    const btnK = Math.min(1, dt * 26);
    for (let i = 0; i < 3; i++) {
      const target = btnHeld[i] || now < btnPulseUntil[i] ? 1.0 : 0.0;
      btnPress[i] += (target - btnPress[i]) * btnK;
      if (Math.abs(target - btnPress[i]) < 0.0005) btnPress[i] = target;
    }
    wheelAngle += (wheelTarget - wheelAngle) * Math.min(1, dt * 18);

    // 4. Refresh live matte display screen at ~30fps (silky waveform, low upload overhead)
    if (now - lastScreenUpload > 30) {
      lastScreenUpload = now;
      screen.draw(tSec, 0.032);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, screenTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, screen.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    }

    resize();

    const effYaw = yaw + parYaw;
    const effPitch = Math.max(0.34, Math.min(1.545, pitch + parPitch));
    const dist = computeBaseDist() * zoom;
    curCam = computeCamera(effYaw, effPitch, dist);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog);
    gl.bindVertexArray(vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, faceTex);
    gl.uniform1i(u.uFaceTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, screenTex);
    gl.uniform1i(u.uScreenTex, 1);

    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform3fv(u.uCamPos, curCam.pos);
    gl.uniform3fv(u.uCamRight, curCam.right);
    gl.uniform3fv(u.uCamUp, curCam.up);
    gl.uniform3fv(u.uCamFwd, curCam.fwd);
    gl.uniform1f(u.uTanHalfFov, tanHalfFov);
    gl.uniform1f(u.uTime, tSec);
    gl.uniform1f(u.uBacklight, backlightSmooth);
    gl.uniform3f(u.uBtnPress, btnPress[0], btnPress[1], btnPress[2]);
    gl.uniform1f(u.uActiveBtn, activeBtn);
    gl.uniform1f(u.uWheelAngle, wheelAngle);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add("is-ready");
  }

  requestAnimationFrame(frame);
}

init().catch((err) => {
  console.error("JP-01 recorder failed to initialize:", err);
  const fallback = document.querySelector(".desk-fallback");
  if (fallback) fallback.hidden = false;
});
