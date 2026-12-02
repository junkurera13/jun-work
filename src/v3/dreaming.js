// Built from the Slate repo (~/slate/src/slate/dreaming: glow.ts + tile.ts). Edit there, then rebuild:
// node_modules/.bin/esbuild src/slate/dreaming/tile.ts --bundle --format=esm --target=es2020 --outfile=<jun-work>/src/v3/dreaming.js

// src/slate/dreaming/glow.ts
var DREAM_LOOP = 28;
var DREAM_STAGES = [
  { key: "reading", at: 0 },
  { key: "remembering", at: 8.4 },
  { key: "learning", at: 12.6 },
  { key: "connecting", at: 15.6 },
  { key: "finding", at: 19.4 },
  { key: "done", at: 25.6 }
];
var K = (t, n, rot, r, wob, cool, zoom, soft, ring, arc, lum, cy) => ({ t, n, rot, r, wob, cool, zoom, soft, ring, arc, lum, cy });
var KEYS = [
  //  t     n     rot    r     wob   cool  zoom  soft  ring  arc   lum   cy
  K(0, 0.6, -0.2, 0.06, 0, 0, 1, 0, 0, 0, 0, 0.06),
  K(1.4, 0.6, 0, 0.5, 0, 0, 1, 0, 0, 0, 1, 0.06),
  K(3.4, 0.62, 0.18, 0.52, 0.02, 0.92, 1, 0, 0, 0, 1, 0.06),
  K(5.2, 1.12, 0.42, 0.5, 0.02, 1, 1, 0, 0, 0, 1, 0.06),
  K(6.9, 2, 0.62, 0.53, 0.04, 0.55, 1, 0, 0, 0, 1, 0.06),
  K(8.4, 2.05, 0.74, 0.54, 0.03, 0, 1, 0, 0, 0, 1, 0.06),
  K(10.2, 2.85, 0.92, 0.52, 0.07, 0, 1, 0, 0, 0, 1, 0.06),
  K(12, 2.2, 1.1, 0.54, 0.17, 0.62, 1, 0, 0, 0, 1, 0.06),
  K(13.8, 2, 1.22, 0.55, 0.03, 1, 1, 0, 0, 0, 1, 0.06),
  K(15.4, 2, 1.3, 0.56, 0.06, 1, 1, 0.02, 0, 0, 1, 0.06),
  K(17.4, 2, 1.55, 0.62, 0.12, 0.45, 2.7, 0.42, 0, 0, 1, -0.1),
  K(18.5, 2, 1.62, 0.58, 0.06, 0.4, 1.4, 0.16, 0.85, 0.06, 0.22, 0),
  K(19.6, 2, 1.7, 0.56, 0, 0.4, 1, 0, 1, 0.2, 1, 0.06),
  K(22.4, 2, 1.7, 0.56, 0, 0.55, 1, 0, 1, 0.62, 1, 0.06),
  K(25.2, 2, 1.7, 0.56, 0, 0.7, 1, 0, 1, 0.985, 1, 0.06),
  K(25.9, 2, 1.7, 0.56, 0, 0.7, 1, 0, 1, 1, 1.1, 0.06),
  K(27.3, 2, 1.7, 0.1, 0, 0.2, 1, 0, 1, 1, 0, 0.06),
  K(28, 0.6, -0.2, 0.06, 0, 0, 1, 0, 0, 0, 0, 0.06)
];
var FIELDS = ["n", "rot", "r", "wob", "cool", "zoom", "soft", "ring", "arc", "lum", "cy"];
function sample(t) {
  t = (t % DREAM_LOOP + DREAM_LOOP) % DREAM_LOOP;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const u = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
  const e = 0.5 - 0.5 * Math.cos(Math.PI * u);
  const out = { t };
  for (const f of FIELDS) out[f] = a[f] + (b[f] - a[f]) * e;
  return out;
}
function stageAt(t) {
  let i = 0;
  while (i < DREAM_STAGES.length - 1 && DREAM_STAGES[i + 1].at <= t) i++;
  return i;
}
var VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;
var FRAG = `
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform float uN, uRot, uR, uWob, uCool, uZoom, uSoft, uRing, uArc, uLum, uCy;

const float PI = 3.14159265;

/* radius of |x|^n + |y|^n = 1 along angle a */
float superR(float a, float n) {
  float c = max(abs(cos(a)), 1e-4);
  float s = max(abs(sin(a)), 1e-4);
  return pow(pow(c, n) + pow(s, n), -1.0 / n);
}

/* the spark: four rounded points with concave sides */
float starR(float a) {
  return mix(1.0, 0.47, pow(abs(sin(2.0 * a)), 0.95));
}

/* how far the silhouette reaches along angle a (1 = uR) */
float reach(float a, float n) {
  float r = mix(starR(a), superR(a, max(n, 1.0)), smoothstep(0.6, 1.0, n));
  return r / max(1.0, superR(PI * 0.25, max(n, 1.0)));   /* squircles keep the same reach */
}

/* signed distance to an arc centred on -y (the gap sits at the top) */
float sdArc(vec2 p, float ra, float ha) {
  p.y = -p.y;
  p.x = abs(p.x);
  vec2 sc = vec2(sin(ha), cos(ha));
  return (sc.y * p.x > sc.x * p.y) ? length(p - sc * ra) : abs(length(p) - ra);
}

float ringW() { return 0.012 + 0.01 * (1.0 - uRing); }

vec2 turn(vec2 p) {
  float c = cos(uRot), s = sin(uRot);
  return mat2(c, -s, s, c) * p;
}

float wobble(float a) {
  float t = uTime;
  return uWob * (0.55 * sin(5.0 * a + t * 0.9)
               + 0.35 * sin(3.0 * a - t * 1.3 + 1.7)
               + 0.22 * sin(7.0 * a + t * 1.9 + 0.4));
}

/* the silhouette: a lobed spark/superellipse morphing into a thin arc */
float field(vec2 p) {
  vec2 q = turn(p);
  float a = atan(q.y, q.x);
  float rr = reach(a, uN) + wobble(a);
  float rounding = 0.09 * uR;
  float blob = length(q) - (uR - rounding) * rr - rounding;
  float ring = sdArc(p, uR, PI * clamp(uArc, 0.002, 1.0)) - ringW();
  return mix(blob, ring, uRing);
}

/* a rounder twin of the silhouette for the halo, so glows never streak off the points */
float haloField(vec2 p) {
  vec2 q = turn(p);
  float a = atan(q.y, q.x);
  float n = clamp(mix(uN, 2.0, 0.55), 1.15, 2.4);
  float rr = superR(a, n) / max(1.0, superR(PI * 0.25, n)) + 0.6 * wobble(a);
  rr = mix(rr, 0.82, (1.0 - smoothstep(0.6, 1.2, uN)) * 0.35);
  return length(q) - uR * rr;
}

vec3 ramp4(float x, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e) {
  x = clamp(x, 0.0, 1.0) * 4.0;
  if (x < 1.0) return mix(a, b, x);
  if (x < 2.0) return mix(b, c, x - 1.0);
  if (x < 3.0) return mix(c, d, x - 2.0);
  return mix(d, e, x - 3.0);
}

/* the body's colour: warm reads the light straight, cool reads it upside down */
vec3 warmBody(float v) {
  return ramp4(v, vec3(0.66, 0.04, 0.03), vec3(0.97, 0.22, 0.06), vec3(1.0, 0.52, 0.12), vec3(1.0, 0.84, 0.38), vec3(1.0, 0.99, 0.95));
}
vec3 coolBody(float w) {
  return ramp4(w, vec3(0.02, 0.01, 0.12), vec3(0.11, 0.08, 0.52), vec3(0.25, 0.25, 0.92), vec3(0.56, 0.58, 1.0), vec3(0.95, 0.96, 1.0));
}

/* the glow outside: t = 0 at the edge, 1 where it has faded out */
vec3 warmHalo(float t) {
  return ramp4(pow(t, 0.5), vec3(1.0, 0.30, 0.10), vec3(0.62, 0.22, 0.70), vec3(0.36, 0.30, 0.96), vec3(0.12, 0.09, 0.40), vec3(0.0));
}
vec3 coolHalo(float t) {
  return ramp4(pow(t, 0.85), vec3(0.36, 0.32, 1.0), vec3(0.64, 0.62, 1.0), vec3(0.90, 0.60, 0.46), vec3(0.70, 0.16, 0.06), vec3(0.0));
}

/* the wash: soft horizontal bands of the whole palette, stirred */
vec3 wash(vec2 p, float t) {
  float y = p.y + 0.22 * sin(p.x * 1.6 + t * 0.45) + 0.12 * sin(p.x * 3.3 - t * 0.7 + p.y * 2.1);
  vec2 sw = p - vec2(-0.25, 0.42);
  float a = 1.6 * exp(-dot(sw, sw) * 4.0) * sin(t * 0.35 + 0.6);
  sw = mat2(cos(a), -sin(a), sin(a), cos(a)) * sw;
  y += 0.16 * sin(sw.x * 4.0) * exp(-dot(sw, sw) * 2.5);
  float x = clamp(0.5 - y * 0.42, 0.0, 1.0) * 5.0;
  vec3 c0 = vec3(0.30, 0.30, 0.58), c1 = vec3(0.56, 0.56, 0.52), c2 = vec3(0.80, 0.62, 0.36);
  vec3 c3 = vec3(0.66, 0.18, 0.07), c4 = vec3(0.02, 0.01, 0.02), c5 = vec3(0.22, 0.19, 0.55);
  if (x < 1.0) return mix(c0, c1, x);
  if (x < 2.0) return mix(c1, c2, x - 1.0);
  if (x < 3.0) return mix(c2, c3, x - 2.0);
  if (x < 4.0) return mix(c3, c4, smoothstep(0.0, 1.0, x - 3.0));
  return mix(c4, c5, x - 4.0);
}

float fill0(float d, float px) { return 1.0 - smoothstep(-px, px, d); }

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  float unit = 2.0 / min(uRes.x, uRes.y);
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) * unit;
  p.y -= uCy;
  float t = uTime;

  /* the wash: the camera sinks into the body while it melts and swirls */
  vec2 q = p / uZoom;
  q += uSoft * 0.2 * vec2(sin(q.y * 2.6 + t * 0.7), cos(q.x * 2.2 - t * 0.55));
  float px = unit / uZoom;

  /* distance + outward normal from central differences */
  float e = px;
  float f0 = field(q);
  vec2 g = vec2(field(q + vec2(e, 0.0)) - field(q - vec2(e, 0.0)),
                field(q + vec2(0.0, e)) - field(q - vec2(0.0, e))) / (2.0 * e);
  float gl = length(g);
  float d = mix(f0 / clamp(gl, 0.4, 2.0), f0, uRing);

  /* the normal from a wider step: the inflated shape has no creases */
  float rN = max(uR, 0.05);
  float eN = mix(mix(0.13, 0.07, smoothstep(0.6, 1.2, uN)) * rN, e, uRing);
  vec2 gN = vec2(field(q + vec2(eN, 0.0)) - field(q - vec2(eN, 0.0)),
                 field(q + vec2(0.0, eN)) - field(q - vec2(0.0, eN)));
  vec2 nd = gN / max(length(gN), 1e-5);

  vec2 L2 = normalize(vec2(-0.6, 0.8));                 /* light from the top-left */
  /* palettes don't fade through grey: the new one sweeps up from below */
  float sweep = dot(q / rN, vec2(0.25, -0.97));
  float cool = smoothstep(0.0, 1.0, uCool * 2.6 - 0.8 + 0.8 * sweep);
  float inside = -d;

  /* ---------------- the body: a dome with a steep lip ---------------- */
  float s = clamp(inside / (0.26 * rN), 0.0, 1.0);
  vec3 N = normalize(vec3(q / rN * 0.66 + nd * pow(1.0 - s, 2.6) * 2.8, 1.0));
  vec3 L = normalize(vec3(L2 * 0.82, 0.58));
  float lam = dot(N, L);
  float vw = clamp(0.56 + 0.66 * (lam - 0.25), 0.0, 1.0);
  float vc = clamp(0.5 + 0.55 * (lam - 0.25), 0.0, 1.0);

  vec3 warm = warmBody(vw);
  vec3 cold = coolBody(clamp(1.38 - 1.3 * vc, 0.0, 1.0));
  vec3 body = mix(warm, cold, cool);

  /* hairline just inside the edge */
  float edgeW = 0.024 * rN + px;
  float edge = 1.0 - smoothstep(0.0, edgeW, inside);
  vec3 edgeCol = mix(vec3(1.0, 0.28, 0.09), vec3(0.08, 0.04, 0.30), cool);
  body = mix(body, edgeCol, edge * 0.85);

  /* the specular lip on the lit edge, in the other palette */
  float lit = smoothstep(-0.1, 0.9, dot(nd, L2));
  float rimW = mix(0.045, 0.085, cool) * rN;
  float rim = (1.0 - smoothstep(0.35 * rimW, rimW, inside)) * smoothstep(0.0, 0.5 * edgeW, inside) * lit;
  vec3 rimCol = mix(vec3(0.82, 0.80, 1.0), vec3(1.0, 0.34, 0.12), cool);
  body = mix(body, rimCol, rim * 0.95);
  float catchL = exp(-pow((inside - 0.3 * rimW) / (0.16 * rimW + px), 2.0)) * pow(lit, 4.0);
  body += catchL * mix(vec3(0.35, 0.33, 0.45), vec3(0.6, 0.34, 0.2), cool);

  /* ---------------- the ring as a chrome tube ---------------- */
  float rc = length(q) - uR;                           /* + outside, - inside */
  float u = clamp(rc / ringW(), -1.0, 1.0);
  float ang = atan(q.x, -q.y);                         /* 0 at the bottom, +-PI at the gap */
  float along = abs(ang) / (PI * max(uArc, 0.01));
  float tip = smoothstep(0.7, 1.0, along);
  vec3 outer = mix(vec3(1.0, 0.55, 0.32), vec3(1.0, 0.32, 0.12), cool);
  vec3 innerC = mix(vec3(0.74, 0.72, 1.0), vec3(0.48, 0.42, 1.0), cool);
  vec3 tube = mix(innerC, outer, smoothstep(-0.3, 0.6, u));
  tube = mix(tube, vec3(0.10, 0.05, 0.22), exp(-pow((u - 0.1) / 0.24, 2.0)) * 0.8);
  tube = mix(tube, vec3(0.94, 0.93, 1.0), tip * 0.75);
  body = mix(body, tube, uRing);

  /* ---------------- the halo ---------------- */
  float hd = max(mix(haloField(q), abs(rc), uRing), 0.0);
  hd = max(hd, max(d, 0.0) * 0.6);
  vec2 dir = normalize(q + 1e-5);
  float sag = 1.0 + cool * 0.6 * smoothstep(0.0, 1.0, -dir.y);
  float ext = mix(0.6, 0.52, cool) * rN * sag + 0.04;
  float ht = clamp(hd / ext, 0.0, 1.0);
  vec3 halo = mix(warmHalo(ht), coolHalo(ht), cool);
  halo *= 0.9 + 0.22 * dot(dir, L2) * (1.0 - cool);
  /* the lit lip blooms out into the glow */
  float bloom = exp(-max(d, 0.0) / (0.07 * rN)) * pow(lit, 1.5) * (1.0 - fill0(d, px));
  halo += rimCol * bloom * mix(0.35, 0.75, cool);
  halo *= 1.0 - uRing;

  /* ring glow: blurred ember/blue smoke orbiting the ring, dark in the middle */
  float gd = rc < 0.0 ? rc / (0.2 * rN) : rc / (0.34 * rN);
  float rg = exp(-gd * gd);
  float spin = atan(q.y, q.x) - t * 0.42;
  vec3 gcol = vec3(0.70, 0.13, 0.05) * (0.7 + 0.3 * cos(spin))
            + vec3(0.30, 0.26, 0.85) * pow(max(0.0, cos(spin + 2.3)), 1.5)
            + vec3(0.85, 0.46, 0.18) * pow(max(0.0, cos(spin - 2.1)), 1.5) * 0.8;
  float gapDim = 1.0 - 0.6 * smoothstep(0.7, 1.6, along);
  halo += gcol * rg * uRing * gapDim * 0.95;

  /* ---------------- together ---------------- */
  float aa = px * 1.1 + uSoft * 0.3;
  float fill = 1.0 - smoothstep(-aa, aa, d);
  vec3 col = mix(halo, body, fill);

  /* the wash takes over while the body melts */
  col = mix(col, wash(p, t), smoothstep(0.08, 0.38, uSoft));

  col *= uLum;

  /* film grain + dither */
  float gr = hash(gl_FragCoord.xy + fract(t * 7.13) * 91.7) - 0.5;
  col += gr * (0.022 + 0.035 * dot(col, vec3(0.33)));

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
function dreamGlow(canvas, opts = {}) {
  const noop = { seek() {
  }, pause() {
  }, play() {
  }, destroy() {
  } };
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return noop;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn("[dream-glow]", gl.getShaderInfoLog(sh));
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn("[dream-glow]", gl.getProgramInfoLog(prog));
    return noop;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = (name) => gl.getUniformLocation(prog, name);
  const uRes = U("uRes");
  const uTime = U("uTime");
  const uni = {
    n: U("uN"),
    rot: U("uRot"),
    r: U("uR"),
    wob: U("uWob"),
    cool: U("uCool"),
    zoom: U("uZoom"),
    soft: U("uSoft"),
    ring: U("uRing"),
    arc: U("uArc"),
    lum: U("uLum"),
    cy: U("uCy")
  };
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frozen = opts.time ?? (reduced ? 13.8 : void 0);
  const speed = opts.speed ?? 1;
  const maxDpr = opts.maxDpr ?? 1.5;
  let loopT = frozen ?? 0;
  let clock = 0;
  let last = 0;
  let raf = 0;
  let playing = frozen === void 0;
  let visible = true;
  let stage = -1;
  let dead = false;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const draw = () => {
    resize();
    const k = sample(loopT);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, clock + loopT);
    for (const f of FIELDS) gl.uniform1f(uni[f], k[f]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const s = stageAt(loopT);
    if (s !== stage) {
      stage = s;
      opts.onStage?.(DREAM_STAGES[s], s);
    }
    opts.onFrame?.(loopT);
  };
  const tick = (now) => {
    raf = 0;
    if (dead || !playing || !visible) return;
    const dt = last ? Math.min(0.1, (now - last) / 1e3) : 0;
    last = now;
    loopT += dt * speed;
    if (loopT >= DREAM_LOOP) {
      loopT -= DREAM_LOOP;
      clock += DREAM_LOOP;
    }
    draw();
    raf = requestAnimationFrame(tick);
  };
  const kick = () => {
    if (!raf && playing && visible && !dead) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
    if (!playing || !visible) draw();
  }) : null;
  ro?.observe(canvas);
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting && document.visibilityState !== "hidden";
    if (visible) kick();
  }) : null;
  io?.observe(canvas);
  const onVis = () => {
    visible = document.visibilityState !== "hidden";
    if (visible) kick();
  };
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    raf = 0;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  draw();
  kick();
  return {
    seek(t) {
      loopT = (t % DREAM_LOOP + DREAM_LOOP) % DREAM_LOOP;
      draw();
    },
    pause() {
      playing = false;
    },
    play() {
      playing = true;
      kick();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(prog);
      gl.deleteBuffer(buf);
    }
  };
}

// src/slate/dreaming/tile.ts
var DEMO_FACTS = {
  messages: 1284,
  emails: 46,
  apps: 9,
  learned: 14,
  rewritten: 3,
  linked: 212,
  forYou: 3,
  forSlate: 2
};
var num = (n) => Math.round(n).toLocaleString("en-US");
var count = (n, word) => `${num(n)} ${word}${Math.round(n) === 1 ? "" : "s"}`;
function captionAt(t, facts = DEMO_FACTS) {
  let i = 0;
  while (i < DREAM_STAGES.length - 1 && DREAM_STAGES[i + 1].at <= t) i++;
  const stage = DREAM_STAGES[i];
  const end = i < DREAM_STAGES.length - 1 ? DREAM_STAGES[i + 1].at : DREAM_LOOP;
  const raw = Math.min(1, Math.max(0, (t - stage.at) / ((end - stage.at) * 0.8)));
  const k = 1 - Math.pow(1 - raw, 3);
  const f = facts;
  switch (stage.key) {
    case "reading":
      return { key: stage.key, line: "Reading back over your day", meta: `${count(f.messages * k, "message")} \xB7 ${count(f.emails * k, "email")} \xB7 ${count(f.apps * k, "app")}` };
    case "remembering":
      return { key: stage.key, line: "Updating memory", meta: `${num(f.learned * k)} new \xB7 ${num(f.rewritten * k)} rewritten` };
    case "learning":
      return { key: stage.key, line: "Learning what matters to you", meta: "Goals \xB7 priorities \xB7 interests" };
    case "connecting":
      return { key: stage.key, line: "Connecting the dots", meta: `${count(f.linked * k, "thread")} linked` };
    case "finding":
      return { key: stage.key, line: "Finding things to do", meta: `${num(f.forYou * k)} for you \xB7 ${num(f.forSlate * k)} Slate can handle` };
    case "done":
      return { key: stage.key, line: "Ready for the morning", meta: `${f.forYou} for you \xB7 ${f.forSlate} already handled` };
  }
}
var DREAMING_HTML = `
  <canvas class="dreaming-glow" aria-hidden="true"></canvas>
  <div class="dreaming-top">
    <span class="dreaming-name">Dreaming</span>
  </div>
  <div class="dreaming-say" aria-live="polite">
    <p class="dreaming-line">Reading back over your day</p>
    <p class="dreaming-meta">&nbsp;</p>
  </div>`;
function mountDreaming(root, opts = {}) {
  root.classList.add("dreaming");
  root.innerHTML = DREAMING_HTML;
  const canvas = root.querySelector(".dreaming-glow");
  const line = root.querySelector(".dreaming-line");
  const meta = root.querySelector(".dreaming-meta");
  const facts = opts.facts ?? DEMO_FACTS;
  let lastKey = "";
  let lastMeta = "";
  const glow = dreamGlow(canvas, {
    time: opts.time,
    speed: opts.speed,
    maxDpr: opts.maxDpr,
    onFrame: (t) => {
      const c = captionAt(t, facts);
      if (c.key !== lastKey) {
        const first = !lastKey;
        lastKey = c.key;
        root.dataset.stage = c.key;
        line.textContent = c.line;
        if (!first) {
          root.classList.remove("is-swapping");
          void root.offsetWidth;
          root.classList.add("is-swapping");
        }
      }
      if (c.meta !== lastMeta) {
        lastMeta = c.meta;
        meta.textContent = c.meta;
      }
    }
  });
  return () => {
    glow.destroy();
    root.classList.remove("dreaming", "is-swapping");
    root.innerHTML = "";
  };
}
export {
  DEMO_FACTS,
  DREAMING_HTML,
  DREAM_LOOP,
  DREAM_STAGES,
  captionAt,
  dreamGlow,
  mountDreaming
};
