// Plain 2D geometry for Gizmo's rig. Coordinates are his source drawing's
// pixels (glass/character-source/full.png); y points down.

export type V = [number, number];

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerpV = (a: V, b: V, k: number): V => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const rad = (deg: number) => (deg * Math.PI) / 180;

export function rot(p: V, deg: number, c: V = [0, 0]): V {
  const s = Math.sin(rad(deg));
  const k = Math.cos(rad(deg));
  const x = p[0] - c[0];
  const y = p[1] - c[1];
  return [c[0] + x * k - y * s, c[1] + x * s + y * k];
}

/** Quadratic Bezier through ctrl, sampled. */
export function bez(p0: V, c: V, p1: V, n = 24): V[] {
  const out: V[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
  }
  return out;
}

/** A noodle limb's outline: its width runs from w0 to w1, with round ends. Same as rigdata.py. */
export function tube(pts: V[], w0: number, w1: number, cap = 10): V[] {
  const n = pts.length;
  const left: V[] = [];
  const right: V[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    const w = (w0 + ((w1 - w0) * i) / (n - 1)) / 2;
    left.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    right.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  const arc = (c: V, from: V, w: number): V[] => {
    const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    const out: V[] = [];
    for (let k = 1; k < cap; k++) out.push([c[0] + w * Math.cos(a0 - (Math.PI * k) / cap), c[1] + w * Math.sin(a0 - (Math.PI * k) / cap)]);
    return out;
  };
  return [...left, ...arc(pts[n - 1], left[n - 1], w1 / 2), ...right.reverse(), ...arc(pts[0], right[right.length - 1], w0 / 2)];
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, ang = 0, n = 48): V[] {
  const out: V[] = [];
  const a = rad(ang);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    const x = rx * Math.cos(t);
    const y = ry * Math.sin(t);
    out.push([cx + x * ca - y * sa, cy + x * sa + y * ca]);
  }
  return out;
}

/** Points placed at a wrist, pointing along angle (degrees). */
export function place(points: V[], at: V, angle: number): V[] {
  const a = rad(angle);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  return points.map(([x, y]) => [at[0] + x * ca - y * sa, at[1] + x * sa + y * ca]);
}

/** A closed or open Catmull-Rom curve through the points. */
export function smooth(path: CanvasPath, pts: V[], closed = true) {
  const n = pts.length;
  if (n < 3) {
    poly(path, pts, closed);
    return;
  }
  path.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    path.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6,
      p2[0], p2[1],
    );
  }
  if (closed) path.closePath();
}

export function poly(path: CanvasPath, pts: V[], closed = true) {
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  if (closed) path.closePath();
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** A little overshoot, then settle: arms arrive with life. */
export const easeOutBack = (t: number) => {
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
