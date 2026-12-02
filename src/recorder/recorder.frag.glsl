#version 300 es
precision highp float;
precision highp int;

out vec4 outColor;

uniform vec2 uRes;
uniform vec3 uCamPos;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
uniform float uTanHalfFov;
uniform float uTime;
uniform float uBacklight;    // 0..1 smooth screen power-up luminance
uniform vec3 uBtnPress;      // 0..1 physical spring travel for buttons 0, 1, 2
uniform float uActiveBtn;    // 0.0, 1.0, or 2.0 active channel LED
uniform float uWheelAngle;   // rotary scroll wheel angle in radians
uniform sampler2D uFaceTex;  // 1600x2044 top-face pad-printed silkscreen
uniform sampler2D uScreenTex;// 1024x808 live matte-satin screen display

// ---------------------------------------------------------------------------
// Material IDs
// ---------------------------------------------------------------------------
const float MAT_SHELL      = 1.0;
const float MAT_ORANGE     = 2.0;
const float MAT_KEY_GREY   = 3.0;
const float MAT_SCREEN     = 4.0;
const float MAT_DARK       = 5.0;
const float MAT_METAL      = 6.0;
const float MAT_LED_STATUS = 7.0;
const float MAT_LED_0      = 8.0;
const float MAT_LED_1      = 9.0;
const float MAT_LED_2      = 10.0;

// ---------------------------------------------------------------------------
// Exact CAD Geometry Constants (matches src/recorder/textures.js)
// Device rests flat on the horizontal honed marble table (y = 0.0).
// ---------------------------------------------------------------------------
const float HW     = 1.080;
const float HH     = 1.380;
const float HD     = 0.148;
const float FOOT_H = 0.015;
const float CY     = FOOT_H + HD; // 0.163, top deck at world y = 0.311

// Screen outer bezel groove (with signature 45-deg bottom-left chamfer cut)
const vec2  BEZEL_C   = vec2(0.000, -0.175);
const vec2  BEZEL_H   = vec2(0.920,  0.780);
const float BEZEL_R   = 0.022;
const float BEZEL_CUT = 0.175;

// Recessed matte luminous display inside the bezel plate
const vec2  SCR_C = vec2(0.000, -0.220);
const vec2  SCR_H = vec2(0.812,  0.640);
const float SCR_R = 0.014;

// Bottom control bay & 3 sculpted square concave keycaps
const float BTN_Z    = 1.132;
const float BTN_HALF = 0.228;
const float BTN_X0   = -0.716;
const float BTN_X1   = -0.238;
const float BTN_X2   =  0.240;

// Studio key light from upper-top-left (casts soft shadows bottom-right across
// the marble, lights the bottom-right inner wall of concave keycap dishes, and
// casts a crisp overhang shadow from the top/left screen bezel onto the screen)
const vec3 L_KEY = normalize(vec3(-0.56, 0.86, -0.48));
const vec3 L_FILL = normalize(vec3(0.68, 0.52, 0.56));
const vec3 L_RIM  = normalize(vec3(0.32, 0.44, -0.84));

// ---------------------------------------------------------------------------
// Noise & Procedural FBM Utilities
// ---------------------------------------------------------------------------
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), u.x),
        mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), u.x), u.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), u.x),
        mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), u.x), u.y),
    u.z
  );
}

const mat2 M2 = mat2(0.80, -0.60, 0.60, 0.80);

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise2(p);
    p = M2 * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

// ---------------------------------------------------------------------------
// SDF Primitives & Boolean Ops
// ---------------------------------------------------------------------------
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float smax(float a, float b, float k) {
  return -smin(-a, -b, k);
}

vec2 opU(vec2 a, vec2 b) {
  return (a.x < b.x) ? a : b;
}

float sdRoundBox2D(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  return sdBox(p, b - r) - r;
}

float sdCylY(vec3 p, float h, float r) {
  vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float sdCylX(vec3 p, float h, float r) {
  vec2 d = abs(vec2(length(p.yz), p.x)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

// Exact equilateral triangle pointing +Y (pass vec2(z, x) to point +X / right)
float sdEqTri(vec2 p, float r) {
  const float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}

// Bezel 2D outline with crisp 45-degree chamfer cut on the bottom-left (-x, +z)
float sdBezel2D(vec2 q, vec2 h, float r, float cut) {
  float dBox = sdRoundBox2D(q, h, r);
  float dDiag = ((-q.x - h.x) + (q.y - h.y) + cut) * 0.7071068;
  return smax(dBox, dDiag, 0.008);
}

// ---------------------------------------------------------------------------
// Sculpted Dieter Rams Square Keycap with Smooth Concave Finger-Well & Icon
// iconKind: 0 = hollow circle (ABOUT), 1 = hollow play triangle (PLAY), 2 = hollow square (WORK)
// ---------------------------------------------------------------------------
float sdKeycap(vec3 p, float cx, float press, int iconKind) {
  float topY = HD + 0.008 - press * 0.048;
  vec3 bp = p - vec3(cx, topY, BTN_Z);

  // Coarse per-keycap early out
  float coarse = sdBox(bp + vec3(0.0, 0.055, 0.0), vec3(BTN_HALF + 0.02, 0.08, BTN_HALF + 0.02));
  if (coarse > 0.06) return coarse;

  // Precision-molded square block with micro-filleted corners & crisp top chamfer
  float dXZ = sdRoundBox2D(bp.xz, vec2(BTN_HALF, BTN_HALF), 0.015);
  float dY  = abs(bp.y + 0.092) - 0.092;
  float dCham = (dXZ + bp.y + 0.011) * 0.7071068;
  float dKey = smax(smax(dXZ, dY, 0.0028), dCham, 0.0036);

  // Smooth circular spherical concave finger-well (a = 0.156, h = 0.034 => R = 0.375)
  float dDish = length(vec3(bp.x, bp.y - 0.341, bp.z)) - 0.375;
  dKey = smax(dKey, -dDish, 0.022);

  // Uniform-depth crisp debossed minimal geometric icon centered inside the bowl
  if (length(bp.xz) < 0.090 && bp.y > -0.065) {
    float dIcon = 1.0;
    if (iconKind == 0) {
      // Hollow circle (ABOUT)
      dIcon = abs(length(bp.xz) - 0.037) - 0.0052;
    } else if (iconKind == 1) {
      // Hollow right-pointing play triangle (PLAY)
      dIcon = abs(sdEqTri(vec2(bp.z, bp.x - 0.004), 0.038)) - 0.0048;
    } else {
      // Hollow square (WORK)
      dIcon = abs(sdRoundBox2D(bp.xz, vec2(0.032, 0.032), 0.0045)) - 0.0048;
    }
    float dEngrave = max(dIcon, dDish - 0.0095);
    dKey = smax(dKey, -dEngrave, 0.0014);
  }

  return dKey;
}

// ---------------------------------------------------------------------------
// Fast Lightweight Shadow-Proxy SDF (for silky 60fps marble penumbra shadows)
// ---------------------------------------------------------------------------
float mapShadow(vec3 w) {
  vec3 p = w - vec3(0.0, CY, 0.0);
  float dXZ = sdRoundBox2D(p.xz, vec2(HW, HH), 0.088);
  float dY  = abs(p.y) - HD;
  float dBody = max(dXZ, dY);

  // Subtract open bottom button bay
  float dBay = sdBox(p - vec3(-0.238, 0.010, 1.164), vec3(0.722, 0.175, 0.276));
  dBody = max(dBody, -dBay);

  // Add the 3 square keycaps at their live depressed heights
  float k0 = sdBox(p - vec3(BTN_X0, HD - 0.052 - uBtnPress.x * 0.048, BTN_Z), vec3(BTN_HALF, 0.060, BTN_HALF));
  float k1 = sdBox(p - vec3(BTN_X1, HD - 0.052 - uBtnPress.y * 0.048, BTN_Z), vec3(BTN_HALF, 0.060, BTN_HALF));
  float k2 = sdBox(p - vec3(BTN_X2, HD - 0.052 - uBtnPress.z * 0.048, BTN_Z), vec3(BTN_HALF, 0.060, BTN_HALF));

  // Add right-edge horizontal jog thumbwheel silhouette
  float dWheel = sdCylY(p - vec3(0.955, 0.000, -0.220), 0.052, 0.205);

  return min(min(dBody, dWheel), min(k0, min(k1, k2)));
}

// ---------------------------------------------------------------------------
// Complete Full-Detail JP-01 Portable Recorder 3D Hardware SDF
// Input w is in world space; local p = w - vec3(0, CY, 0).
// ---------------------------------------------------------------------------
vec2 mapDevice(vec3 w) {
  vec3 p = w - vec3(0.0, CY, 0.0);

  // Fast coarse bounding early-out
  float b = sdBox(p, vec3(HW + 0.10, HD + 0.05, HH + 0.08));
  if (b > 0.12) return vec2(b, MAT_SHELL);

  // 1. Main Chamfered Architectural ABS Plastic Chassis
  float dXZ = sdRoundBox2D(p.xz, vec2(HW, HH), 0.088);
  float dY  = abs(p.y) - HD;
  float dCham = (dXZ + dY + 0.022) * 0.7071068;
  float dBody = smax(smax(dXZ, dY, 0.005), dCham, 0.006);

  // Crisp mid-body injection-molding parting seam around entire perimeter
  if (abs(p.y + 0.024) < 0.014 && dXZ > -0.028) {
    float dSeam = max(abs(p.y + 0.024) - 0.0028, -(dXZ + 0.010));
    dBody = smax(dBody, -dSeam, 0.0016);
  }

  vec2 res = vec2(1e5, MAT_SHELL);

  // -------------------------------------------------------------------------
  // 2. TOP DECK (+Y): Speaker Grille, Bezel Groove, Recessed Screen, Micro-LEDs
  // -------------------------------------------------------------------------
  if (p.y > 0.04) {
    // 2a. Signature Dieter Rams 4x15 Perforated Acoustic Speaker Grille (top-left)
    if (p.x > -0.94 && p.x < -0.06 && p.z > -1.30 && p.z < -1.03) {
      float pitchX = 0.056;
      float pitchZ = 0.056;
      float ix = clamp(round((p.x + 0.498) / pitchX), -7.0, 7.0);
      float iz = clamp(round((p.z + 1.165) / pitchZ - 0.5) + 0.5, -1.5, 1.5);
      vec2 hc = vec2(-0.498 + ix * pitchX, -1.165 + iz * pitchZ);
      float dHole2D = length(p.xz - hc) - 0.0142;
      float dHoleCut = max(dHole2D, -(p.y - (HD - 0.028)));
      dBody = smax(dBody, -dHoleCut, 0.0024);

      float dMesh = sdRoundBox(p - vec3(-0.498, HD - 0.030, -1.165), vec3(0.410, 0.010, 0.105), 0.004);
      res = opU(res, vec2(dMesh, MAT_DARK));
    }

    // 2b. Top-right Status Micro-LED & Twin Stereo Mic Pinholes
    if (p.x > 0.68 && p.x < 0.94 && p.z > -1.28 && p.z < -1.10) {
      // Status LED countersunk pinhole at (0.875, -1.165)
      float rLed = length(p.xz - vec2(0.875, -1.165));
      float dLedWell = max(rLed - 0.021, -(p.y - (HD - 0.014)));
      dBody = smax(dBody, -dLedWell, 0.003);
      float dLedLens = max(rLed - 0.016, abs(p.y - (HD - 0.012)) - 0.005);
      res = opU(res, vec2(dLedLens, MAT_LED_STATUS));

      // Twin L/R stereo microphone pinholes at (0.745, -1.215) & (0.790, -1.215)
      float dMicL = length(p.xz - vec2(0.745, -1.215)) - 0.0088;
      float dMicR = length(p.xz - vec2(0.790, -1.215)) - 0.0088;
      float dMics = max(min(dMicL, dMicR), -(p.y - (HD - 0.022)));
      dBody = smax(dBody, -dMics, 0.002);
      float dMicBack = max(min(dMicL, dMicR) - 0.002, abs(p.y - (HD - 0.020)) - 0.006);
      res = opU(res, vec2(dMicBack, MAT_DARK));
    }

    // 2c. Outer Hairline Bezel Groove with Signature 45-deg Bottom-Left Chamfer
    if (abs(p.x) < 0.96 && p.z > -0.99 && p.z < 0.65) {
      float dBezel = sdBezel2D(p.xz - BEZEL_C, BEZEL_H, BEZEL_R, BEZEL_CUT);
      float dGroove = max(abs(dBezel) - 0.0042, -(p.y - (HD - 0.015)));
      dBody = smax(dBody, -dGroove, 0.0018);

      // Deep physically recessed display window inside (SCR_C, SCR_H)
      float dScr2D = sdRoundBox2D(p.xz - SCR_C, SCR_H, SCR_R);
      float dScrPocket = max(dScr2D, -(p.y - (HD - 0.028)));
      dBody = smax(dBody, -dScrPocket, 0.0032);

      // Matte-satin luminous display surface seated cleanly at HD - 0.028
      float dScreen = max(dScr2D - 0.002, abs(p.y - (HD - 0.029)) - 0.004);
      res = opU(res, vec2(dScreen, MAT_SCREEN));
    }

    // 2d. 3 Recessed Channel Micro-LEDs centered above buttons 0, 1, 2 (z = 0.826)
    if (p.z > 0.79 && p.z < 0.87 && p.x > -0.78 && p.x < 0.30) {
      float r0 = length(p.xz - vec2(BTN_X0, 0.828));
      float r1 = length(p.xz - vec2(BTN_X1, 0.828));
      float r2 = length(p.xz - vec2(BTN_X2, 0.828));
      float rMin = min(r0, min(r1, r2));
      float dLedWell = max(rMin - 0.0145, -(p.y - (HD - 0.012)));
      dBody = smax(dBody, -dLedWell, 0.0022);

      res = opU(res, vec2(max(r0 - 0.011, abs(p.y - (HD - 0.010)) - 0.004), MAT_LED_0));
      res = opU(res, vec2(max(r1 - 0.011, abs(p.y - (HD - 0.010)) - 0.004), MAT_LED_1));
      res = opU(res, vec2(max(r2 - 0.011, abs(p.y - (HD - 0.010)) - 0.004), MAT_LED_2));
    }
  }

  // -------------------------------------------------------------------------
  // 3. BOTTOM PRECISION BUTTON BAY & 3 SCULPTED CONCAVE SQUARE KEYCAPS
  // -------------------------------------------------------------------------
  if (p.z > 0.82 && p.x > -1.02 && p.x < 0.56) {
    // Milled open-bottom pocket in the grey chassis (left leg stays at x < -0.960)
    // Cut deeply down to y = HD - 0.220 so chunky keycaps sit cleanly flush at bottom edge
    float dBayXZ = sdRoundBox2D(p.xz - vec2(-0.238, 1.178), vec2(0.722, 0.290), 0.014);
    float dBay = max(dBayXZ, -(p.y - (HD - 0.220)));
    dBody = smax(dBody, -dBay, 0.0040);

    // Dark recessed mechanical switch sub-plate tucked cleanly behind the keycap skirts
    float dSubPlate = sdRoundBox(p - vec3(-0.238, HD - 0.205, 1.070), vec3(0.714, 0.018, 0.175), 0.006);
    res = opU(res, vec2(dSubPlate, MAT_DARK));

    // Button 0: ABOUT — Braun Burnt International Orange, concave dish, debossed circle
    res = opU(res, vec2(sdKeycap(p, BTN_X0, uBtnPress.x, 0), MAT_ORANGE));
    // Button 1: PLAY  — Matte Architectural Grey, concave dish, debossed play triangle
    res = opU(res, vec2(sdKeycap(p, BTN_X1, uBtnPress.y, 1), MAT_KEY_GREY));
    // Button 2: WORK  — Matte Architectural Grey, concave dish, debossed square
    res = opU(res, vec2(sdKeycap(p, BTN_X2, uBtnPress.z, 2), MAT_KEY_GREY));
  }

  // -------------------------------------------------------------------------
  // 4. RIGHT EDGE (+X): Braun-Style Horizontal Knurled Jog Thumbwheel & Slide Switch
  // -------------------------------------------------------------------------
  if (p.x > 0.86) {
    // Precision milled horizontal side slot nestled cleanly inside the 0.296 slab
    vec3 wp = p - vec3(0.955, 0.000, -0.220);
    float dWheelSlot = sdRoundBox(p - vec3(HW, 0.000, -0.220), vec3(0.088, 0.068, 0.215), 0.016);
    dBody = smax(dBody, -dWheelSlot, 0.0045);

    // Dark mechanical recessed housing cavity behind the thumbwheel
    float dWheelCave = sdRoundBox(p - vec3(HW - 0.068, 0.000, -0.220), vec3(0.022, 0.060, 0.205), 0.008);
    res = opU(res, vec2(dWheelCave, MAT_DARK));

    // Protruding machined horizontal coin thumbwheel (vertical Y axis, knurled rim!)
    float rW = length(wp.xz);
    float dWheel = sdCylY(wp, 0.052, 0.205);
    float wheelBevel = (rW - 0.205 + abs(wp.y) - 0.052 + 0.012) * 0.7071068;
    dWheel = smax(dWheel, wheelBevel, 0.0035);
    float ang = atan(wp.z, wp.x) + uWheelAngle;
    float knurlMask = smoothstep(0.180, 0.202, rW) * smoothstep(0.049, 0.036, abs(wp.y));
    dWheel += 0.0032 * sin(ang * 36.0) * knurlMask;
    res = opU(res, vec2(dWheel, MAT_METAL));

    // Recessed Hold/Power slide switch on right side (z = +0.340)
    vec3 sp = p - vec3(HW, 0.000, 0.340);
    float dSwSlot = sdRoundBox(sp, vec3(0.026, 0.034, 0.125), 0.015);
    dBody = smax(dBody, -dSwSlot, 0.0035);
    float dSwBack = sdRoundBox(sp + vec3(0.022, 0.0, 0.0), vec3(0.008, 0.028, 0.118), 0.006);
    res = opU(res, vec2(dSwBack, MAT_DARK));
    float dSwKnob = sdRoundBox(sp - vec3(-0.002, 0.0, -0.038), vec3(0.020, 0.024, 0.062), 0.009);
    res = opU(res, vec2(dSwKnob, MAT_KEY_GREY));
  }

  // -------------------------------------------------------------------------
  // 5. LEFT EDGE (-X): Twin 3.5mm Audio Jacks (IN / OUT) & Recessed USB-C Port
  // -------------------------------------------------------------------------
  if (p.x < -0.94) {
    // 3.5mm TRS jacks at z = -0.44 and z = -0.18
    for (int j = 0; j < 2; j++) {
      float jz = (j == 0) ? -0.440 : -0.180;
      vec3 jp = p - vec3(-HW, 0.000, jz);
      float jr = length(jp.yz);
      float dJackCut = max(jr - 0.058, -(jp.x + 0.032));
      dBody = smax(dBody, -dJackCut, 0.004);
      // Machined metallic collar ring
      float dRing = max(jr - 0.052, abs(jp.x + 0.008) - 0.012);
      float dBore = max(jr - 0.034, jp.x + 0.030);
      dRing = smax(dRing, -dBore, 0.002);
      res = opU(res, vec2(dRing, MAT_METAL));
      // Dark interior jack barrel
      float dJackIn = max(jr - 0.036, abs(jp.x + 0.026) - 0.010);
      res = opU(res, vec2(dJackIn, MAT_DARK));
    }

    // Recessed USB-C port at z = +0.28
    vec3 up = p - vec3(-HW, 0.000, 0.280);
    float dUsb = sdRoundBox(up, vec3(0.032, 0.028, 0.098), 0.026);
    dBody = smax(dBody, -dUsb, 0.0035);
    float dUsbIn = sdRoundBox(up - vec3(0.026, 0.0, 0.0), vec3(0.012, 0.022, 0.090), 0.010);
    res = opU(res, vec2(dUsbIn, MAT_DARK));
  }

  // -------------------------------------------------------------------------
  // 6. UNDERSIDE (-Y): 4 Subtle Recessed Silicone Feet Resting on Marble
  // -------------------------------------------------------------------------
  if (p.y < -0.10) {
    vec2 fp = abs(p.xz) - vec2(0.84, 1.12);
    float dFoot = sdCylY(vec3(fp.x, p.y + HD + FOOT_H * 0.5, fp.y), FOOT_H * 0.55, 0.078);
    res = opU(res, vec2(dFoot, MAT_DARK));
  }

  res = opU(res, vec2(dBody, MAT_SHELL));
  return res;
}

float mapDist(vec3 w) {
  return mapDevice(w).x;
}

// ---------------------------------------------------------------------------
// Normals, Ambient Occlusion & Soft Shadows
// ---------------------------------------------------------------------------
vec3 calcNormal(vec3 w, float eps) {
  vec2 e = vec2(1.0, -1.0) * 0.5773 * eps;
  return normalize(
    e.xyy * mapDist(w + e.xyy) +
    e.yyx * mapDist(w + e.yyx) +
    e.yxy * mapDist(w + e.yxy) +
    e.xxx * mapDist(w + e.xxx)
  );
}

float calcAO(vec3 w, vec3 n) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 0; i < 5; i++) {
    float h = 0.007 + 0.028 * float(i);
    float d = min(mapDist(w + h * n), w.y + h * n.y);
    occ += (h - d) * sca;
    sca *= 0.68;
  }
  return clamp(1.0 - 3.2 * occ, 0.14, 1.0);
}

float calcDeviceShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
  float res = 1.0;
  float t = mint;
  for (int i = 0; i < 20; i++) {
    float h = mapDist(ro + rd * t);
    if (h < 0.0004) return 0.0;
    res = min(res, k * h / t);
    t += clamp(h, 0.006, 0.08);
    if (t > maxt) break;
  }
  return clamp(res, 0.0, 1.0);
}

float calcTableShadow(vec3 ro, vec3 rd) {
  float res = 1.0;
  float t = 0.015;
  for (int i = 0; i < 22; i++) {
    float h = mapShadow(ro + rd * t);
    if (h < 0.0005) return 0.0;
    res = min(res, 9.5 * h / t);
    t += clamp(h, 0.015, 0.18);
    if (t > 2.4) break;
  }
  return clamp(res, 0.0, 1.0);
}

// ---------------------------------------------------------------------------
// Studio Softbox Environment & GGX PBR BRDF
// ---------------------------------------------------------------------------
vec3 studioEnv(vec3 r, float rough) {
  vec3 low  = vec3(0.42, 0.41, 0.39); // warm creamy marble table bounce!
  vec3 mid  = vec3(0.68, 0.69, 0.70);
  vec3 high = vec3(0.96, 0.96, 0.95);

  vec3 env = mix(low, mid, smoothstep(-0.35, 0.18, r.y));
  env = mix(env, high, smoothstep(0.18, 0.85, r.y));

  float sharp = mix(1.0, 0.18, rough);
  float w1 = mix(6.5, 1.8, rough);
  float w2 = mix(8.0, 2.2, rough);

  // Broad upper-left daylight window softbox
  float s1 = exp(-pow(length(r.xz - vec2(-0.52, -0.45)) * w1 * 0.55, 2.0)) * smoothstep(0.05, 0.55, r.y);
  // Subtle right architectural fill strip
  float s2 = exp(-pow((r.x - 0.65) * w2 * 0.65, 2.0)) * smoothstep(0.0, 0.5, r.y);

  env += vec3(1.15, 1.13, 1.10) * s1 * (0.95 * sharp + 0.22);
  env += vec3(0.55, 0.57, 0.60) * s2 * (0.45 * sharp + 0.12);
  return env;
}

float D_GGX(float ndh, float a2) {
  float d = (ndh * ndh) * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d + 1e-6);
}

float G_Smith(float ndv, float ndl, float rough) {
  float r = rough + 1.0;
  float k = (r * r) * 0.125;
  float gv = ndv / (ndv * (1.0 - k) + k);
  float gl = ndl / (ndl * (1.0 - k) + k);
  return gv * gl;
}

// Official Khronos PBR Neutral Tone Mapping (exact hue fidelity for plastics & screens!)
vec3 pbrNeutral(vec3 color) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;
  const float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}

// ---------------------------------------------------------------------------
// Luxury Honed White Calacatta / Statuario Marble Table Surface (y = 0.0)
// Natural geological diagonal mineral strata using ridged domain-warped FBM
// (feathery, organic Italian stone veins with generous calm alabaster fields).
// ---------------------------------------------------------------------------
float ridgedFbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  float prev = 1.0;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(vnoise2(p) * 2.0 - 1.0);
    n = n * n;
    v += n * a * prev;
    prev = mix(0.65, 1.0, n);
    p = M2 * p * 2.06 + vec2(11.7, 23.4);
    a *= 0.48;
  }
  return v;
}

vec3 shadeMarble(vec3 w, vec3 v) {
  // Large, calm architectural slab coordinates gently angled diagonally
  vec2 uv = mat2(0.86, -0.51, 0.51, 0.86) * (w.xz * 0.30) + vec2(1.85, -0.64);

  // Subtle organic mineral shear warp (keeps strata flowing naturally without closed loops)
  vec2 q = vec2(fbm2(uv * 1.10), fbm2(uv * 1.10 + vec2(5.2, 1.3)));
  vec2 warped = uv + 0.55 * (q - 0.5);

  // Soft milky translucent mineral clouds beneath the honed stone surface
  float cloud = smoothstep(0.36, 0.78, fbm2(warped * 0.95 + vec2(2.4, 6.1)));

  // Feathery primary Calacatta mineral veins (ridged noise stretched along strata)
  float strata = ridgedFbm(vec2(warped.x * 0.72, warped.y * 1.38) + vec2(0.0, q.x * 0.62));
  float veinMask = smoothstep(0.24, 0.68, fbm2(uv * 0.54 + vec2(4.2, 1.9)));
  float primaryVein = pow(smoothstep(0.45, 0.86, strata), 2.0) * veinMask;
  float softHalo    = smoothstep(0.32, 0.78, strata) * veinMask * 0.48;

  // Delicate secondary warm-taupe/champagne hairline fissures
  float fine = ridgedFbm(vec2(warped.x * 1.48, warped.y * 2.25) + vec2(7.3, 3.1));
  float fineVein = pow(smoothstep(0.58, 0.90, fine), 2.8) * smoothstep(0.30, 0.74, q.y) * 0.62;

  // Ultra-subtle calcite micro-crystalline honed stone grain
  float grain = vnoise2(w.xz * 65.0) * 0.6 + vnoise2(w.xz * 185.0) * 0.4;

  // Luxury Italian Calacatta Gold / Statuario linear palette
  vec3 alabaster = vec3(0.892, 0.880, 0.856);
  vec3 coolCloud = vec3(0.775, 0.766, 0.746);
  vec3 veinGrey  = vec3(0.465, 0.460, 0.448);
  vec3 warmGold  = vec3(0.615, 0.576, 0.512);

  vec3 albedo = mix(alabaster, coolCloud, cloud * 0.42 + softHalo * 0.48);
  albedo = mix(albedo, veinGrey, primaryVein * 0.68);
  albedo = mix(albedo, warmGold, fineVein * 0.46);
  albedo *= 0.988 + 0.024 * grain;

  // Honed satin marble roughness
  float rough = clamp(0.27 - primaryVein * 0.04 + (grain - 0.5) * 0.05, 0.18, 0.36);
  vec3 n = normalize(vec3((grain - 0.5) * 0.012, 1.0, (vnoise2(w.xz * 72.0 + 4.3) - 0.5) * 0.012));

  // Real raymarched soft studio shadow from the 3D recorder onto the marble
  float shad = 1.0;
  if (w.x > -1.4 && w.x < 2.2 && w.z > -1.7 && w.z < 2.4) {
    shad = calcTableShadow(w + vec3(0.0, 0.003, 0.0), L_KEY);
  }

  // Tight physical contact ambient occlusion directly beneath the device slab & feet
  float dFootprint = sdRoundBox2D(w.xz, vec2(HW, HH), 0.088);
  float dBayCut = sdRoundBox2D(w.xz - vec2(-0.238, 1.174), vec2(0.710, 0.275), 0.014);
  float k0 = sdRoundBox2D(w.xz - vec2(BTN_X0, BTN_Z), vec2(BTN_HALF), 0.015);
  float k1 = sdRoundBox2D(w.xz - vec2(BTN_X1, BTN_Z), vec2(BTN_HALF), 0.015);
  float k2 = sdRoundBox2D(w.xz - vec2(BTN_X2, BTN_Z), vec2(BTN_HALF), 0.015);
  float dButtons = min(k0, min(k1, k2));
  float dHull = min(max(dFootprint, -dBayCut), dButtons);

  float contactAO = smoothstep(-0.04, 0.16, dHull);
  contactAO = mix(0.20, 1.0, contactAO);
  float tightCrease = smoothstep(-0.01, 0.048, dHull);
  contactAO *= mix(0.56, 1.0, tightCrease);

  float broadAO = mix(0.74, 1.0, smoothstep(-0.1, 0.78, dHull));

  float ndv = max(dot(n, v), 0.001);
  float ndl = max(dot(n, L_KEY), 0.0);
  float a2 = pow(rough, 4.0);
  vec3 f0 = vec3(0.042);

  // Key light diffuse + honed stone specular
  vec3 hKey = normalize(L_KEY + v);
  float ndh = max(dot(n, hKey), 0.0);
  float vdh = max(dot(v, hKey), 0.0);
  vec3 fKey = f0 + (1.0 - f0) * pow(1.0 - vdh, 5.0);
  vec3 specKey = (D_GGX(ndh, a2) * G_Smith(ndv, ndl, rough) * fKey) / max(4.0 * ndv * ndl, 0.001);
  vec3 diffKey = (1.0 - fKey) * albedo / 3.14159265;

  // Grounded cool-neutral studio shadow on the white stone
  vec3 shadowTint = mix(vec3(0.50, 0.515, 0.545), vec3(1.0), shad);
  vec3 col = diffKey * vec3(1.74, 1.71, 1.66) * ndl * shadowTint;
  col += specKey * vec3(1.55, 1.54, 1.50) * ndl * shad;

  // Soft overhead studio hemisphere & honed satin environment reflection
  vec3 rVec = reflect(-v, n);
  vec3 envSpec = studioEnv(rVec, rough);
  if (dHull > 0.0 && dHull < 0.48) {
    float reflMask = exp(-dHull * 6.8) * 0.24;
    vec3 bounceCol = vec3(0.44, 0.45, 0.43);
    float nearOrange = exp(-length(w.xz - vec2(BTN_X0, BTN_Z + 0.20)) * 5.0);
    bounceCol = mix(bounceCol, vec3(0.76, 0.22, 0.07), nearOrange * 0.58);
    envSpec = mix(envSpec, bounceCol, reflMask);
  }
  vec3 fEnv = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
  col += (1.0 - fEnv) * albedo * vec3(0.54, 0.54, 0.55) * contactAO * broadAO;
  col += envSpec * fEnv * mix(0.40, 0.86, shad) * contactAO;

  float distC = length(w.xz * vec2(0.19, 0.16));
  float studioFalloff = 1.0 - 0.13 * smoothstep(0.38, 1.60, distC);
  col *= studioFalloff;

  return col;
}

// ---------------------------------------------------------------------------
// Device Physical Material Shading (Bead-Blasted ABS Plastic, Satin Screen,
// Brushed Aluminum Wheel, Pad-Printed Silkscreen & Warm Micro-LEDs)
// ---------------------------------------------------------------------------
vec3 shadeDevice(vec3 w, vec3 n, vec3 v, float matId) {
  vec3 p = w - vec3(0.0, CY, 0.0);
  float ao = calcAO(w, n);

  // Authentic Dieter Rams bead-blasted matte ABS polycarbonate micro-stipple
  float st1 = vnoise3(p * 195.0);
  float st2 = vnoise3(p * 370.0 + 7.3);
  float st3 = vnoise3(p * 205.0 + 19.1);
  vec3 microBump = (vec3(st1, st2, st3) - 0.5);

  vec3 albedo = vec3(0.52, 0.53, 0.505);
  float metal = 0.0;
  float rough = 0.44;
  vec3 bump = vec3(0.0);
  vec3 emissive = vec3(0.0);
  float wrapDiff = 0.08; // subtle warm polymer subsurface scattering softness

  if (matId == MAT_SHELL) {
    // Architectural Braun light putty-grey matte ABS (noticeably richer & deeper
    // in tone than the bright alabaster white marble for crisp separation!)
    vec3 shellBase = vec3(0.475, 0.482, 0.464);
    albedo = shellBase * (0.955 + 0.09 * st1);
    rough = 0.44 + 0.09 * (1.0 - st1);
    bump = microBump * 0.028;

    // Sample pad-printed silkscreen typography directly into the plastic albedo
    // on the flat top (+Y) deck so ink inherits real lighting, shadows & grain!
    if (n.y > 0.82 && p.y > HD - 0.018) {
      vec2 fuv = vec2((p.x + HW) / (2.0 * HW), (p.z + HH) / (2.0 * HH));
      vec4 ink = texture(uFaceTex, clamp(fuv, 0.0, 1.0));
      vec3 inkLin = pow(ink.rgb, vec3(2.2));
      albedo = mix(albedo, inkLin, ink.a * 0.92);
      rough = mix(rough, 0.36, ink.a * 0.4);
    }

    // Subtle soft violet-lavender screen bounce glow onto the recessed bezel drop wall!
    if (uBacklight > 0.01 && p.y > HD - 0.036) {
      float dScr = sdRoundBox2D(p.xz - SCR_C, SCR_H, SCR_R);
      float nearLip = smoothstep(0.042, 0.0, dScr) * smoothstep(-0.015, 0.004, dScr);
      emissive += vec3(0.18, 0.12, 0.32) * nearLip * uBacklight * 0.26;
    }
  } else if (matId == MAT_ORANGE) {
    // Iconic Braun Burnt International Orange / Vermilion velvety matte-satin ABS keycap
    // Broad silky highlight across the concave dish (no glossy pinprick hotspot!)
    vec3 orangeBase = vec3(0.71, 0.112, 0.024);
    albedo = orangeBase * (0.96 + 0.08 * st1);
    rough = 0.42 + 0.07 * (1.0 - st1);
    bump = microBump * 0.020;
    wrapDiff = 0.11;
  } else if (matId == MAT_KEY_GREY) {
    // Matching sculpted light architectural grey velvety matte ABS keycaps (PLAY & WORK)
    vec3 keyBase = vec3(0.515, 0.522, 0.506);
    albedo = keyBase * (0.96 + 0.08 * st1);
    rough = 0.44 + 0.07 * (1.0 - st1);
    bump = microBump * 0.021;
    wrapDiff = 0.08;
  } else if (matId == MAT_SCREEN) {
    // Recessed velvety matte-satin luminous LCD screen (matching reference photo!)
    vec2 suv = (p.xz - (SCR_C - SCR_H)) / (2.0 * SCR_H);
    vec3 px = texture(uScreenTex, clamp(suv, 0.0, 1.0)).rgb;
    vec3 pxLin = pow(px, vec3(2.2));
    // Soft anti-glare matte coating: receives real overhang shadow from the top/left
    // bezel while emitting calm, even luminous violet-periwinkle radiance
    albedo = mix(vec3(0.035, 0.032, 0.045), pxLin * 0.42, uBacklight);
    rough = 0.28 + 0.03 * st2;
    bump = microBump * 0.004;
    wrapDiff = 0.0;
    emissive = pxLin * uBacklight * 0.72;
  } else if (matId == MAT_METAL) {
    // Bead-blasted machined anodized aluminum (knurled rotary wheel & TRS rings)
    albedo = vec3(0.66, 0.67, 0.65);
    metal = 0.86;
    rough = 0.28 + 0.06 * st1;
    bump = microBump * 0.012;
    wrapDiff = 0.0;
  } else if (matId == MAT_LED_STATUS) {
    // Top-right warm breathing status micro-LED
    float pulse = 0.65 + 0.35 * sin(uTime * 2.2);
    albedo = vec3(0.08, 0.03, 0.02);
    rough = 0.14;
    emissive = vec3(1.35, 0.30, 0.06) * uBacklight * (0.55 + 0.45 * pulse);
    wrapDiff = 0.0;
  } else if (matId >= MAT_LED_0 && matId <= MAT_LED_2) {
    float idx = matId - MAT_LED_0;
    float on = 1.0 - smoothstep(0.0, 0.5, abs(uActiveBtn - idx));
    albedo = vec3(0.04, 0.04, 0.045);
    rough = 0.14;
    emissive = vec3(1.55, 0.36, 0.06) * on * uBacklight;
    wrapDiff = 0.0;
  } else {
    // MAT_DARK: acoustic mesh, milled pocket floor, USB-C interior, silicone feet
    albedo = vec3(0.022, 0.024, 0.026);
    metal = 0.12;
    rough = 0.55;
    wrapDiff = 0.0;
  }

  vec3 nS = normalize(n + bump);
  float ndv = max(dot(nS, v), 0.001);
  vec3 f0 = mix(vec3(0.040), albedo, metal);
  if (matId == MAT_SCREEN) f0 = vec3(0.032); // low-glare matte anti-reflective polarizer
  float a2 = pow(max(rough, 0.04), 4.0);

  // 1. Key Light (upper-top-left studio window) with crisp raymarched self-shadowing!
  float ndlRaw = dot(nS, L_KEY);
  float ndl = max(ndlRaw, 0.0);
  float ndlWrap = clamp((ndlRaw + wrapDiff) / (1.0 + wrapDiff), 0.0, 1.0);
  float shad = (ndl > 0.001) ? calcDeviceShadow(w + n * 0.003, L_KEY, 0.006, 1.1, 13.0) : 0.0;
  // Slightly softer shadow floor so recessed plastic pockets stay richly sculptural
  float shadSoft = mix(0.24, 1.0, shad);

  vec3 hKey = normalize(L_KEY + v);
  float ndhKey = max(dot(nS, hKey), 0.0);
  float vdhKey = max(dot(v, hKey), 0.0);
  vec3 fKey = f0 + (1.0 - f0) * pow(1.0 - vdhKey, 5.0);
  vec3 specKey = (D_GGX(ndhKey, a2) * G_Smith(ndv, ndl, rough) * fKey) / max(4.0 * ndv * ndl, 0.001);
  vec3 diffKey = (1.0 - fKey) * (1.0 - metal) * albedo / 3.14159265;
  vec3 col = diffKey * vec3(1.96, 1.91, 1.84) * ndlWrap * shadSoft;
  col += specKey * vec3(2.18, 2.13, 2.06) * ndl * shad;

  // 2. Soft Cool Right-Front Studio Fill Light (warm key / cool fill photographic contrast)
  float ndlFill = max(dot(nS, L_FILL), 0.0);
  vec3 hFill = normalize(L_FILL + v);
  float ndhFill = max(dot(nS, hFill), 0.0);
  float vdhFill = max(dot(v, hFill), 0.0);
  vec3 fFill = f0 + (1.0 - f0) * pow(1.0 - vdhFill, 5.0);
  vec3 specFill = (D_GGX(ndhFill, a2) * G_Smith(ndv, ndlFill, rough) * fFill) / max(4.0 * ndv * ndlFill, 0.001);
  vec3 diffFill = (1.0 - fFill) * (1.0 - metal) * albedo / 3.14159265;
  col += (diffFill + specFill * 0.65) * vec3(0.50, 0.55, 0.63) * ndlFill * ao;

  // 3. Crisp Back-Top Rim Light (catches the top-chamfer edge highlight!)
  float ndlRim = max(dot(nS, L_RIM), 0.0);
  vec3 hRim = normalize(L_RIM + v);
  float ndhRim = max(dot(nS, hRim), 0.0);
  vec3 specRim = (D_GGX(ndhRim, a2) * G_Smith(ndv, ndlRim, rough) * f0) / max(4.0 * ndv * ndlRim, 0.001);
  col += specRim * vec3(0.65, 0.66, 0.68) * ndlRim * ao;

  // 4. Studio Environment IBL + Warm White Marble Table Bounce on Lower/Side Bevels
  vec3 rVec = reflect(-v, nS);
  vec3 envSpec = studioEnv(rVec, rough);
  vec3 envDiff = mix(vec3(0.58, 0.56, 0.52), vec3(0.68, 0.69, 0.70), 0.5 + 0.5 * nS.y);
  vec3 fEnv = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
  col += (1.0 - fEnv) * (1.0 - metal) * albedo * envDiff * 0.66 * ao;
  col += envSpec * fEnv * mix(0.45, 0.92, ao);

  // Subtle warm marble table bounce onto the lower side walls
  float lowerBounce = smoothstep(0.25, -0.35, nS.y) * smoothstep(0.28, 0.0, w.y);
  col += albedo * (1.0 - metal) * vec3(0.24, 0.23, 0.21) * lowerBounce * ao;

  // For the matte recessed screen, apply subtle bezel overhang shadow onto its emissive
  // luminance too (simulating ambient light + overhang contrast like the reference photo!)
  if (matId == MAT_SCREEN) {
    emissive *= mix(0.76, 1.0, shad) * mix(0.84, 1.0, ao);
  }

  col += emissive;
  return col;
}

// ---------------------------------------------------------------------------
// Fast Ray-AABB Intersection for Device Bounding Box Early-Out
// ---------------------------------------------------------------------------
vec2 intersectAABB(vec3 ro, vec3 rd, vec3 bMin, vec3 bMax) {
  vec3 safeRd = vec3(
    abs(rd.x) < 1e-6 ? 1e-6 : rd.x,
    abs(rd.y) < 1e-6 ? 1e-6 : rd.y,
    abs(rd.z) < 1e-6 ? 1e-6 : rd.z
  );
  vec3 invD = 1.0 / safeRd;
  vec3 t0 = (bMin - ro) * invD;
  vec3 t1 = (bMax - ro) * invD;
  vec3 tSmall = min(t0, t1);
  vec3 tBig   = max(t0, t1);
  float tEnter = max(max(tSmall.x, tSmall.y), tSmall.z);
  float tExit  = min(min(tBig.x,   tBig.y),   tBig.z);
  return vec2(tEnter, tExit);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * uRes.y);
  vec3 ro = uCamPos;
  vec3 rd = normalize(uCamFwd + (uv.x * uCamRight + uv.y * uCamUp) * uTanHalfFov);

  // 1. Test tight Device Bounding Box in world space
  vec3 boxMin = vec3(-HW - 0.08, 0.0, -HH - 0.05);
  vec3 boxMax = vec3( HW + 0.14, CY + HD + 0.05, HH + 0.06);
  vec2 boxHit = intersectAABB(ro, rd, boxMin, boxMax);

  bool hitDevice = false;
  float tDev = 0.0;
  float matId = MAT_SHELL;

  if (boxHit.y > max(boxHit.x, 0.0)) {
    float t = max(boxHit.x, 0.0);
    float tMax = boxHit.y;
    for (int i = 0; i < 64; i++) {
      vec3 pos = ro + rd * t;
      vec2 h = mapDevice(pos);
      if (h.x < 0.00055) {
        hitDevice = true;
        tDev = t;
        matId = h.y;
        break;
      }
      t += h.x * 0.92;
      if (t > tMax) break;
    }
  }

  vec3 col;
  if (hitDevice) {
    vec3 wPos = ro + rd * tDev;
    vec3 n = calcNormal(wPos, 0.0008);
    col = shadeDevice(wPos, n, -rd, matId);
  } else {
    // 2. Analytic intersection with the horizontal honed white Calacatta marble table (y = 0)
    if (rd.y < -0.001) {
      float tTable = -ro.y / rd.y;
      vec3 wTable = ro + rd * tTable;
      col = shadeMarble(wTable, -rd);
      // Graceful atmospheric studio horizon blend for extreme low-angle orbit views
      float fog = smoothstep(8.5, 28.0, tTable);
      col = mix(col, vec3(0.86, 0.85, 0.83), fog);
    } else {
      col = vec3(0.86, 0.85, 0.83);
    }
  }

  // Khronos PBR Neutral tone mapping & exact sRGB gamma encoding
  col = pbrNeutral(max(col, 0.0));
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));

  // Whisper-thin high-frequency dither to prevent 8-bit banding on smooth studio gradients
  float dither = (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(col + dither, 1.0);
}
