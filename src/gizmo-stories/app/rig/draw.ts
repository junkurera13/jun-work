// Draws one frame of Gizmo onto a canvas, in his source drawing's coordinates.
// Shapes that belong together merge into one silhouette: every outline of a
// group is drawn first, then every fill, so joints never show a seam.
import { bez, ellipse, lerpV, place, poly, rad, rot, smooth, tube, type V } from "./geometry";
import {
  ANKLE_L, ANKLE_R, GROUND, HIPS, HIP_L, HIP_R, INK, MIRROR_X, MORPH, NECK, PARTS, PINK, PUPIL,
  SHOULDER_L, SHOULDER_R, W, YELLOW, fingerShape, handCenter, type Arm, type Fx, type Leg, type Pose,
} from "./model";

type Ctx = CanvasRenderingContext2D;
/** A shape: points built this frame, or a cached path drawn through transform steps. */
type Shape = { pts?: V[]; path?: Path2D; steps?: Step[]; smooth: boolean; miter?: boolean; fill?: string };

// His fixed parts, built once.
const cache = new Map<string, Path2D>();
function cached(key: string, pts: V[], smoothed: boolean): Path2D {
  let path = cache.get(key);
  if (!path) {
    path = new Path2D();
    (smoothed ? smooth : poly)(path, pts);
    cache.set(key, path);
  }
  return path;
}

/** Colours, lit a little by the scene. */
const tinted = new Map<string, { pink: string; yellow: string }>();
let colors = { pink: PINK, yellow: YELLOW };
function mixHex(hex: string, rgb: number[], k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (rgb[i] - v) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}
function lightBy(tone: string) {
  if (!tone) {
    colors = { pink: PINK, yellow: YELLOW };
    return;
  }
  let lit = tinted.get(tone);
  if (!lit) {
    const rgb = (tone.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    lit = rgb.length === 3 ? { pink: mixHex(PINK, rgb, 0.16), yellow: mixHex(YELLOW, rgb, 0.12) } : { pink: PINK, yellow: YELLOW };
    tinted.set(tone, lit);
  }
  colors = lit;
}

export type Look = {
  /** 1 facing as drawn (toward the right of the screen), -1 mirrored; between is mid-turn. */
  facing: number;
  /** His voice, 0 to 1. */
  talk: number;
  /** Seconds, for twinkles and wobbles. */
  time: number;
  /** The scene's colour, laid lightly over him; "" for none. */
  tone: string;
  /** Dozing: tipping forward towards you (0 .. 1; below 0 springing back). */
  pitch?: number;
  /** Extra marks drawn in his world (paint dots). */
  extra?: (ctx: Ctx) => void;
  /** A soft shadow where he stands (the home screen draws its own). */
  shadow?: boolean;
};

/** An affine step: rotate about c, then move by d. */
type Step = { a: number; c: V; d: V };
const apply = (p: V, steps: Step[]): V => steps.reduce((q, s) => {
  const r = rot(q, s.a, s.c);
  return [r[0] + s.d[0], r[1] + s.d[1]] as V;
}, p);
const angleOf = (steps: Step[]) => steps.reduce((a, s) => a + s.a, 0);

function stepsInto(ctx: Ctx, steps: Step[]) {
  // apply() runs steps first to last on a point, so the canvas takes them last to first.
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i];
    ctx.translate(s.c[0] + s.d[0], s.c[1] + s.d[1]);
    ctx.rotate(rad(s.a));
    ctx.translate(-s.c[0], -s.c[1]);
  }
}

function group(ctx: Ctx, shapes: Shape[]) {
  const paths = shapes.map(s => {
    if (s.path) return s.path;
    const path = new Path2D();
    (s.smooth ? smooth : poly)(path, s.pts ?? []);
    return path;
  });
  const each = (fn: (path: Path2D, s: Shape) => void) => shapes.forEach((s, i) => {
    if (s.steps) {
      ctx.save();
      stepsInto(ctx, s.steps);
      fn(paths[i], s);
      ctx.restore();
    } else {
      fn(paths[i], s);
    }
  });
  ctx.lineWidth = 2 * W;
  ctx.strokeStyle = INK;
  ctx.miterLimit = 4;
  each((path, s) => {
    ctx.fillStyle = INK;
    ctx.lineJoin = s.miter ? "miter" : "round";
    ctx.fill(path);
    ctx.stroke(path);
  });
  each((path, s) => {
    ctx.fillStyle = s.fill ?? colors.pink;
    ctx.fill(path);
  });
}

/** An arm in body coordinates: either his traced resting arm, morphing, or a noodle with a hand. */
function armShapes(armP: Arm, side: "L" | "R"): Shape[] {
  const morph = MORPH[side === "L" ? "armL" : "armR"];
  if (armP.morph > 0.999) return [{ path: cached("arm" + side, morph.traced, true), smooth: true }];
  if (armP.morph > 0.001) {
    const k = armP.morph;
    return [{ pts: morph.traced.map((p, i) => lerpV(morph.approx[i], p, k)), smooth: true }];
  }
  const shoulder = side === "L" ? SHOULDER_L : SHOULDER_R;
  const shapes: Shape[] = [{ pts: tube(bez(shoulder, armP.ctrl, armP.wrist, 24), armP.w0, armP.w1), smooth: false }];
  const h = armP.hand;
  shapes.push({ pts: place(ellipse(h.cx, h.cy, h.rx, h.ry), armP.wrist, armP.angle), smooth: true });
  if (h.thumb > 0.02) {
    shapes.push({ pts: place(ellipse(h.tx, h.ty, h.trx * h.thumb, h.try * h.thumb, h.trot), armP.wrist, armP.angle), smooth: true });
  }
  if (h.finger > 0.02) {
    const f = fingerShape(armP.flip).map(([x, y]): V => [50 + (x - 50) * h.finger, y]);
    shapes.push({ pts: place(f, armP.wrist, armP.angle), smooth: true });
  }
  return shapes;
}

/**
 * An arm drawn over him grows out of him without a seam: where it starts, inside
 * his body, his pink is laid back over the arm's own outline. Only right by the
 * shoulder, so the arm still shows where it crosses in front of him.
 */
function seam(ctx: Ctx, armP: Arm, side: "L" | "R") {
  const shoulder = side === "L" ? SHOULDER_L : SHOULDER_R;
  const start = bez(shoulder, armP.ctrl, armP.wrist, 24).slice(0, 5);
  const around = new Path2D();
  poly(around, tube(start, armP.w0 + 2 * W + 4, armP.w0 + 2 * W + 4));
  ctx.save();
  ctx.clip(around);
  ctx.fillStyle = colors.pink;
  ctx.fill(cached("torso", PARTS.torso, true));
  ctx.restore();
}

/** Where his resting legs meet his body, and where they meet his feet. */
const HIP_Y = 885;
const ANKLE_Y = 1060;

/**
 * His resting legs stretch (or squash) as his body rises or dips, the rubber-hose
 * way, so a hop never lifts his body off them. His feet stay as drawn.
 */
function stretched(pts: V[], p: Pose): V[] {
  const k = (ANKLE_Y - (HIP_Y - p.lift)) / (ANKLE_Y - HIP_Y);
  return pts.map(([x, y]): V => [x + p.shift, y < ANKLE_Y ? ANKLE_Y - (ANKLE_Y - y) * k : y]);
}

function legShapes(p: Pose, body: Step[]): Shape[] {
  // His traced legs (the home screen) or movable ones (in the pictures): never a blend of the two.
  if (p.legMorph >= 0.5) {
    if (Math.abs(p.lift) < 0.5) return [{ path: cached("legs", MORPH.legs.traced, true), steps: [{ a: 0, c: [0, 0], d: [p.shift, 0] }], smooth: true }];
    return [{ pts: stretched(MORPH.legs.traced, p), smooth: true }];
  }
  const out: Shape[] = [];
  for (const [legP, hip, anchor, foot] of [
    [p.legL, HIP_L, ANKLE_L, PARTS.footL], [p.legR, HIP_R, ANKLE_R, PARTS.footR],
  ] as [Leg, V, V, V[]][]) {
    const h = apply(hip, body);
    const ankle: V = [legP.ankle[0] + p.shift, legP.ankle[1]];
    const knee: V = [legP.ctrl[0] + p.shift, legP.ctrl[1]];
    out.push({ pts: tube(bez(h, knee, ankle, 24), legP.w0, legP.w1), smooth: false });
    out.push({ path: cached(anchor === ANKLE_L ? "footL" : "footR", foot, true), steps: [{ a: legP.foot, c: anchor, d: [ankle[0] - anchor[0], ankle[1] - anchor[1]] }], smooth: true });
  }
  return out;
}

// ----- eyes -----

/**
 * Where a lid's edge is, closing over an eye of half-height ry with an ink ring:
 * fully down (lid 1) it reaches past the bottom of the ring, so nothing of the
 * open eye shows. Past mid the eye is drawn shut.
 */
/**
 * His closed eyes as the artist drew them (closed.webp, in his sleeping frame): a thin
 * curve low in each eye, measured in the eye's own frame (fractions of its half-size).
 */
const CLOSED = [
  { mid: 0.044, span: 0.82, ends: 0.62, depth: 0.351 },
  { mid: 0.004, span: 0.847, ends: 0.628, depth: 0.355 },
];
export const CLOSED_STROKE = 6.5;

export function lidLine(lid: number, ry: number, ring: number): { reach: number; edge: number; mid: number } {
  const reach = ry + ring + 6;
  return { reach, edge: -reach + 2 * reach * Math.min(1, lid), mid: ry + ring / 2 };
}

function eye(ctx: Ctx, index: number, p: Pose, head: Step[], scale = 1, kindOverride?: string) {
  const e = PARTS.eyes[index];
  const [cx, cy, w, h, a] = e.interior;
  const c = apply([cx, cy], head);
  const ang = a + angleOf(head);
  const rx = (w / 2) * scale;
  const ry = (h / 2) * scale;
  const kind = kindOverride ?? p.eyes[index];
  ctx.save();
  ctx.translate(c[0], c[1]);
  ctx.rotate(rad(ang));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  if (kind === "happy" || kind === "closed" || kind === "squint") {
    ctx.lineWidth = kind === "closed" ? CLOSED_STROKE * scale : 16;
    ctx.beginPath();
    if (kind === "squint") {
      const k = index ? -1 : 1;
      ctx.moveTo(-k * rx * 0.7, -ry * 0.35);
      ctx.lineTo(k * rx * 0.6, 0);
      ctx.lineTo(-k * rx * 0.7, ry * 0.35);
    } else {
      const pts: V[] = [];
      const shut = CLOSED[index] ?? CLOSED[0];
      for (let i = 0; i <= 16; i++) {
        const t = (Math.PI * i) / 16;
        pts.push(kind === "happy"
          ? [rx * 0.9 * Math.cos(t), ry * 0.25 - ry * 0.55 * Math.sin(t)]
          : [rx * (shut.mid + shut.span * Math.cos(t)), ry * (shut.ends + shut.depth * Math.sin(t))]);
      }
      smooth(ctx, pts, false);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }
  const ring = e.ring;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + ring, ry + ring, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.yellow;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (kind === "spiral") {
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let i = 0; i < 80; i++) {
      const t = (i / 80) * 5 * Math.PI + p.look[0] * 2;
      const r = 0.92 * (i / 80);
      const x = rx * r * Math.cos(t);
      const y = ry * r * Math.sin(t);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
  } else {
    // The pupil, where he looks (in his drawing's own eye frame).
    ctx.rotate(-rad(ang) + rad(angleOf(head)));
    const px = p.look[0] * (w / 2) * scale;
    const py = p.look[1] * (h / 2) * scale;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(px, py, PUPIL[0] * (w / 2) * p.pupil * scale, PUPIL[1] * (h / 2) * p.pupil * scale, rad(a), 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(rad(ang) - rad(angleOf(head)));
  }
  ctx.restore();
  // Lids, over the ring too, as in his sleepy frame: heavy (half), or closing in a blink.
  let shut = false;
  if (kind === "open" && p.lid > 0.01) {
    const { reach, edge, mid } = lidLine(p.lid, ry, ring);
    shut = edge >= mid;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + ring + 5, ry + ring + 5, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = colors.pink;
    ctx.fillRect(-rx - ring - 6, -reach, 2 * (rx + ring + 6), edge + reach);
    ctx.restore();
    // The lid's inked edge meets the ring still showing below it. Once the edge is past the
    // middle of the ring there is no ring left to meet: the eye reads as shut, never blank.
    if (!shut && Math.abs(edge) < mid) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = ring;
      ctx.beginPath();
      const half = (rx + ring / 2) * Math.sqrt(1 - (edge / mid) ** 2);
      ctx.moveTo(-half, edge);
      ctx.lineTo(half, edge);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (shut) {
    // Shut: his closed-eye curve, as in his blinking frames.
    eye(ctx, index, p, head, scale, "closed");
  }
}

// ----- props -----

function mic(ctx: Ctx, hand: V, angle: number) {
  const a = rad(angle);
  const u: V = [Math.cos(a), Math.sin(a)];
  const n: V = [-u[1], u[0]];
  const at = (k: number, s = 0): V => [hand[0] + u[0] * k + n[0] * s, hand[1] + u[1] * k + n[1] * s];
  const line = (p: V, q: V, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  };
  line(at(-50), at(130), 58, INK);
  line(at(-50), at(130), 34, "#3a3540");
  line(at(104, -30), at(104, 30), 40, INK);
  line(at(104, -26), at(104, 26), 20, YELLOW);
  const c = at(190);
  ctx.fillStyle = "#cfd3dc";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(c[0], c[1], 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (const k of [-1, 1]) {
    line([c[0] + n[0] * k * 22 - u[0] * 50, c[1] + n[1] * k * 22 - u[1] * 50], [c[0] + n[0] * k * 22 + u[0] * 50, c[1] + n[1] * k * 22 + u[1] * 50], 7, "#8e93a0");
    line([c[0] - n[0] * 50 + u[0] * k * 22, c[1] - n[1] * 50 + u[1] * k * 22], [c[0] + n[0] * 50 + u[0] * k * 22, c[1] + n[1] * 50 + u[1] * k * 22], 7, "#8e93a0");
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(c[0] - u[0] * 18 - n[0] * 18, c[1] - u[1] * 18 - n[1] * 18, 12, 0, Math.PI * 2);
  ctx.fill();
}

function magnifier(ctx: Ctx, p: Pose, hand: V, lensC: V, head: Step[], r = 136) {
  const tail: V = [hand[0] - Math.cos(rad(-125)) * 60, hand[1] - Math.sin(rad(-125)) * 60];
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 56;
  ctx.beginPath();
  ctx.moveTo(tail[0], tail[1]);
  ctx.lineTo(lensC[0], lensC[1]);
  ctx.stroke();
  ctx.strokeStyle = "#a0603a";
  ctx.lineWidth = 30;
  ctx.stroke();
  // Through the lens: his eye, enormous.
  ctx.save();
  ctx.beginPath();
  ctx.arc(lensC[0], lensC[1], r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = colors.pink;
  ctx.fill();
  eye(ctx, 1, { ...p, pupil: 0.6, lid: 0 }, head, 1.22, "open");
  ctx.restore();
  ctx.beginPath();
  ctx.arc(lensC[0], lensC[1], r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(230,247,255,0.18)";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 36;
  ctx.stroke();
  ctx.strokeStyle = "#7a7f8c";
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(lensC[0] - r * 0.15, lensC[1] - r * 0.05, r * 0.6, rad(195), rad(255));
  ctx.stroke();
}

const PAINTS = ["#ff5eac", YELLOW, "#3fd0ff", "#7be36b"];
/** From the middle of his hand to the tip of the brush. */
const BRUSH_TIP = 255;

/** The palette, held at its edge by his hand and reaching out to his side. */
function palette(ctx: Ctx, hand: V, amount: number) {
  ctx.save();
  ctx.translate(hand[0], hand[1]);
  ctx.scale(amount, amount);
  ctx.translate(-96, -18);
  ctx.rotate(rad(12));
  ctx.beginPath();
  ctx.ellipse(0, 0, 150, 98, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#f6e6c8";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-78, 30, 24, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = PINK;
  ctx.fill();
  ctx.stroke();
  const dots: V[] = [[-30, -50], [40, -54], [92, -6], [40, 46]];
  dots.forEach(([x, y], i) => {
    ctx.beginPath();
    ctx.ellipse(x, y, 24, 18, 0.3, 0, Math.PI * 2);
    ctx.fillStyle = PAINTS[i];
    ctx.fill();
  });
  ctx.restore();
}

/** The brush, held at hand, pointing along angle; returns where its tip is. */
function brush(ctx: Ctx, hand: V, angle: number, color: string, amount: number): V {
  const a = rad(angle);
  const u: V = [Math.cos(a), Math.sin(a)];
  const at = (k: number): V => [hand[0] + u[0] * k * amount, hand[1] + u[1] * k * amount];
  const line = (p: V, q: V, width: number, c: string) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = width * amount;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  };
  line(at(-150), at(160), 40, INK);
  line(at(-150), at(160), 20, "#c8843e");
  line(at(150), at(200), 44, INK);
  line(at(150), at(200), 24, "#b7bcc6");
  const tip = at(BRUSH_TIP);
  ctx.save();
  ctx.translate(...at(BRUSH_TIP - 27));
  ctx.rotate(a);
  ctx.scale(amount, amount);
  ctx.beginPath();
  ctx.moveTo(-34, -20);
  ctx.quadraticCurveTo(10, -26, 40, 0);
  ctx.quadraticCurveTo(10, 26, -34, 20);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  return tip;
}

// ----- little extras -----

function fxDraw(ctx: Ctx, f: Fx, time: number, mirrored: boolean) {
  const [x, y] = f.at;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Marks that are letters or symbols read the right way round when he is mirrored.
  const upright = () => {
    if (mirrored) {
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      ctx.translate(-x, -y);
    }
  };
  const star = (r: number, points: number, inner: number, rotDeg: number, cx: number, cy: number) => {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rr = i % 2 === 0 ? r : r * inner;
      const a = rad(rotDeg + (i * 180) / points - 90);
      const px = cx + rr * Math.cos(a);
      const py = cy + rr * Math.sin(a);
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  };
  switch (f.kind) {
    case "lines": {
      const n = f.n ?? 3;
      const spread = f.spread ?? 34;
      const pulse = 1 + 0.18 * Math.sin(time * 9);
      ctx.lineWidth = 12;
      for (let i = 0; i < n; i++) {
        const a = rad(f.angle + (i - (n - 1) / 2) * spread);
        ctx.beginPath();
        ctx.moveTo(x + 26 * pulse * Math.cos(a), y + 26 * pulse * Math.sin(a));
        ctx.lineTo(x + (26 + 46) * pulse * Math.cos(a), y + (26 + 46) * pulse * Math.sin(a));
        ctx.stroke();
      }
      break;
    }
    case "sparkle": {
      const s = f.size * (1 + 0.16 * Math.sin(time * 4 + x));
      star(s, 4, 0.32, f.angle + time * 20, x, y);
      ctx.fillStyle = YELLOW;
      ctx.lineWidth = 10;
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "star": {
      star(f.size, 5, 0.45, f.angle + time * 60, x, y);
      ctx.fillStyle = YELLOW;
      ctx.lineWidth = 9;
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "orbit": {
      ctx.lineWidth = 10;
      ctx.setLineDash([26, 22]);
      ctx.lineDashOffset = -time * 80;
      ctx.beginPath();
      ctx.ellipse(x, y, 250, 58, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "bang": {
      upright();
      const bob = Math.sin(time * 6) * 6;
      ctx.translate(x, y + bob);
      ctx.rotate(rad(f.angle));
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(4, f.size * 0.62);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5, f.size * 0.9, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "question": {
      upright();
      ctx.translate(x, y + Math.sin(time * 3) * 8);
      ctx.rotate(rad(f.angle + Math.sin(time * 2) * 6));
      ctx.scale(f.size, f.size);
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(-34, -20);
      ctx.bezierCurveTo(-34, -62, 34, -66, 34, -24);
      ctx.bezierCurveTo(34, 6, 2, 10, 2, 40);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2, 80, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "sweat": {
      const drip = (time * 0.8) % 1;
      ctx.translate(x, y + drip * 30);
      ctx.globalAlpha *= 1 - drip * 0.6;
      ctx.scale(f.size, f.size);
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.bezierCurveTo(18, -14, 30, 4, 30, 20);
      ctx.bezierCurveTo(30, 38, 16, 50, 0, 50);
      ctx.bezierCurveTo(-16, 50, -30, 38, -30, 20);
      ctx.bezierCurveTo(-30, 4, -18, -14, 0, -44);
      ctx.fillStyle = "#8fdcff";
      ctx.lineWidth = 10;
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-12, 18);
      ctx.bezierCurveTo(-12, 8, -6, 0, 0, -6);
      ctx.stroke();
      break;
    }
    case "heart": {
      const rise = (time * 0.35 + x / 1000) % 1;
      ctx.globalAlpha *= rise < 0.8 ? 1 : (1 - rise) / 0.2;
      ctx.translate(x + Math.sin(time * 2 + x) * 10, y - rise * 60);
      ctx.rotate(rad(f.angle));
      ctx.scale(f.size, f.size);
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.bezierCurveTo(-50, -6, -40, -46, -16, -46);
      ctx.bezierCurveTo(-4, -46, 0, -36, 0, -30);
      ctx.bezierCurveTo(0, -36, 4, -46, 16, -46);
      ctx.bezierCurveTo(40, -46, 50, -6, 0, 30);
      ctx.fillStyle = "#ff5eac";
      ctx.lineWidth = 10;
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "zees": {
      upright();
      const float = (time * 0.4) % 1;
      ctx.translate(Math.sin(time) * 8, -float * 30);
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(x, y + 100); ctx.lineTo(x + 60, y + 100); ctx.lineTo(x, y + 160); ctx.lineTo(x + 60, y + 160);
      ctx.moveTo(x + 90, y); ctx.lineTo(x + 130, y); ctx.lineTo(x + 90, y + 40); ctx.lineTo(x + 130, y + 40);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

// ----- one frame -----

export function draw(ctx: Ctx, p: Pose, look: Look, fxAmount: number[] = []) {
  lightBy(look.tone);
  const body: Step[] = [{ a: p.lean, c: HIPS, d: [p.shift, -p.lift] }];
  const head: Step[] = [{ a: p.tilt, c: NECK, d: p.headD }, ...body];
  const mirrored = look.facing < 0;
  ctx.save();
  // Facing: mirrored about his middle (moved with him); mid-turn he is thin.
  const mx = MIRROR_X + p.shift;
  ctx.translate(mx, 0);
  ctx.scale(look.facing, 1);
  ctx.translate(-mx, 0);
  // His voice squashes and stretches him from the feet.
  const gx = MIRROR_X + p.shift;
  ctx.translate(gx, GROUND);
  ctx.scale(1 - look.talk * 0.03, 1 + look.talk * 0.06);
  // Tipping forward, from the feet: wider and shorter as he leans out towards you.
  const pitch = look.pitch ?? 0;
  if (pitch) ctx.scale(1 + pitch * 0.05, 1 - pitch * 0.13);
  ctx.translate(-gx, -GROUND);

  // A soft shadow where he stands, smaller when he is in the air.
  const air = Math.max(0, p.lift) / 200;
  if (look.shadow !== false) {
  ctx.save();
  const shadow = ctx.createRadialGradient(gx, GROUND, 0, gx, GROUND, 300);
  shadow.addColorStop(0, `rgba(23,19,15,${0.28 * (1 - air * 0.6)})`);
  shadow.addColorStop(1, "rgba(23,19,15,0)");
  ctx.fillStyle = shadow;
  ctx.translate(gx, GROUND);
  ctx.scale(1 - air * 0.3, 0.16);
  ctx.translate(-gx, -GROUND);
  ctx.beginPath();
  ctx.arc(gx, GROUND, 300, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  }

  const fxs = p.fx.map((f, i) => ({ ...f, at: [f.at[0] + p.shift, f.at[1]] as V, size: f.size, amount: fxAmount[i] ?? 1 }));
  const drawFx = (f: (typeof fxs)[number]) => {
    if (f.amount <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.amount * 1.4);
    const s = 0.6 + 0.4 * f.amount;
    ctx.translate(f.at[0], f.at[1]);
    ctx.scale(s, s);
    ctx.translate(-f.at[0], -f.at[1]);
    fxDraw(ctx, f, look.time, mirrored);
    ctx.restore();
  };
  fxs.filter(f => f.kind === "orbit").forEach(drawFx);

  // Body-space drawing helper.
  const inBody = (fn: () => void) => {
    ctx.save();
    ctx.translate(HIPS[0] + p.shift, HIPS[1] - p.lift);
    ctx.rotate(rad(p.lean));
    ctx.translate(-HIPS[0], -HIPS[1]);
    fn();
    ctx.restore();
  };

  // Arms behind him.
  for (const [armP, side] of [[p.armL, "L"], [p.armR, "R"]] as [Arm, "L" | "R"][]) {
    if (armP.layer === "back" && armP.morph <= 0.001) inBody(() => group(ctx, armShapes(armP, side)));
  }
  // His body: legs, torso and the arms that grow out of it, as one silhouette.
  const bodyShapes: Shape[] = [...legShapes(p, body)];
  bodyShapes.push({ path: cached("torso", PARTS.torso, true), steps: body, smooth: true });
  for (const [armP, side] of [[p.armL, "L"], [p.armR, "R"]] as [Arm, "L" | "R"][]) {
    if (armP.layer === "merge" || armP.morph > 0.001) {
      bodyShapes.push(...armShapes(armP, side).map(s => ({ ...s, steps: body })));
    }
  }
  group(ctx, bodyShapes);
  // His head, then the neck painted back over the chin line: all of it, however far his head
  // sinks into him (dozing), so no piece of the chin's outline is ever left across his chest.
  group(ctx, [{ path: cached("head", PARTS.head, false), steps: head, smooth: false, miter: true }]);
  inBody(() => {
    ctx.fillStyle = colors.pink;
    ctx.fill(cached("torso", PARTS.torso, true));
  });
  eye(ctx, 0, p, head);
  eye(ctx, 1, p, head);

  // What he holds, in the middle of the hand that holds it (drawn first: the mitten closes over it).
  const held = (armP: Arm): V => apply(handCenter(armP), body);
  const props = p.props;
  if (props.mic > 0.01) {
    const a = props.micHand === "L" ? p.armL : p.armR;
    ctx.save();
    const w = held(a);
    ctx.translate(w[0], w[1]);
    ctx.scale(props.mic, props.mic);
    ctx.translate(-w[0], -w[1]);
    mic(ctx, w, props.micAngle + p.lean);
    ctx.restore();
  }
  if (props.magnifier > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, props.magnifier * 1.5);
    magnifier(ctx, p, held(p.armR), apply([790, 470], head), head, 136 * (0.5 + 0.5 * props.magnifier));
    ctx.restore();
  }
  if (props.palette > 0.01) palette(ctx, held(p.armL), props.palette);
  if (props.brush > 0.01) brush(ctx, held(p.armR), props.brushAngle + p.lean, props.brushColor, props.brush);

  // Arms in front of him, each growing out of him without a seam.
  for (const [armP, side] of [[p.armL, "L"], [p.armR, "R"]] as [Arm, "L" | "R"][]) {
    if (armP.layer === "front" && armP.morph <= 0.001) {
      inBody(() => {
        group(ctx, armShapes(armP, side));
        seam(ctx, armP, side);
      });
    }
  }

  look.extra?.(ctx);
  fxs.filter(f => f.kind !== "orbit").forEach(drawFx);
  ctx.restore();
}

/** Where the brush tip is, for eyes that follow it and paint that trails from it. */
export function brushTip(p: Pose): V {
  const w = apply(handCenter(p.armR), [{ a: p.lean, c: HIPS, d: [p.shift, -p.lift] }]);
  const a = rad(p.props.brushAngle + p.lean);
  return [w[0] + Math.cos(a) * BRUSH_TIP * p.props.brush, w[1] + Math.sin(a) * BRUSH_TIP * p.props.brush];
}

/** Light from the scene, laid only over what was drawn. */
export function tint(ctx: Ctx, tone: string, strength: number) {
  if (!tone) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = strength;
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

export { ANKLE_L, ANKLE_R, NECK, SHOULDER_L, SHOULDER_R };
