// Gizmo, alive: moves between poses with eased timing (eyes lead, the head
// follows, arms overshoot a touch and settle), breathes, blinks, nods with his
// voice, plays each pose's little gesture, walks between sides and paints.
// One canvas, drawn every animation frame, nothing else on the main thread.
import { brushTip, draw } from "./draw";
import { NOD_MS, SLEEP_MS, dozeAt, shakeAt, type Doze, type DozeKind } from "./doze";
import { clamp, easeInOut, easeOut, easeOutBack, lerp, lerpV, type V } from "./geometry";
import {
  GROUND, LEG_W0, LEG_W1, MIRROR_X, POSES, REST_L, REST_R, YELLOW,
  type Arm, type Fx, type Leg, type Pose,
} from "./model";

const TWEEN_S = 0.46;
/** The middle of his face in his drawing, and a circle that frames his head. */
const FACE: V = [690, 470];
const FACE_R = 300;
const TURN_S = 0.24;
const WALK_SPEED = 1100; // world units per second
const PAINTS = ["#ff5eac", YELLOW, "#3fd0ff", "#7be36b"];

function angleLerp(a: number, b: number, k: number) {
  let d = ((b - a + 540) % 360) - 180;
  if (d === -180) d = 180;
  return a + d * k;
}

/** Leaving his resting arm, it turns movable over this much of the move before it moves at all. */
const UNREST = 0.22;
/** Coming to rest, it has arrived by this much of the move, then settles into the traced arm. */
const REST = 0.76;

function mixArm(a: Arm, b: Arm, p: number): Arm {
  let k: number;
  let morph: number;
  let layer: Arm["layer"];
  if (a.morph > b.morph + 0.001) {
    // Leaving his resting arm: it turns movable first, still exactly where it rests, then moves.
    morph = lerp(a.morph, b.morph, clamp(p / UNREST));
    k = easeOutBack(clamp((p - UNREST) / (1 - UNREST)));
    // It is drawn over him from the moment it can move: beside him then, so nothing jumps.
    layer = p < UNREST ? a.layer : b.layer;
  } else if (b.morph > a.morph + 0.001) {
    // Coming to rest: move, then settle into the traced arm.
    k = easeInOut(clamp(p / REST));
    morph = lerp(a.morph, b.morph, clamp((p - REST) / (1 - REST)));
    layer = p < REST ? a.layer : b.layer;
  } else {
    k = easeOutBack(p);
    morph = lerp(a.morph, b.morph, p);
    layer = p < 0.5 ? a.layer : b.layer;
  }
  const h = (key: keyof Arm["hand"]) => lerp(a.hand[key], b.hand[key], clamp(k, 0, 1.08));
  return {
    wrist: lerpV(a.wrist, b.wrist, k),
    ctrl: lerpV(a.ctrl, b.ctrl, k),
    w0: lerp(a.w0, b.w0, clamp(k)),
    w1: lerp(a.w1, b.w1, clamp(k)),
    angle: angleLerp(a.angle, b.angle, k),
    hand: {
      cx: h("cx"), cy: h("cy"), rx: Math.max(8, h("rx")), ry: Math.max(8, h("ry")),
      tx: h("tx"), ty: h("ty"), trx: h("trx"), try: h("try"), trot: h("trot"),
      thumb: clamp(h("thumb")), finger: clamp(h("finger")),
    },
    flip: k < 0.5 ? a.flip : b.flip,
    layer,
    morph,
  };
}

function mixLeg(a: Leg, b: Leg, k: number): Leg {
  return { ankle: lerpV(a.ankle, b.ankle, k), ctrl: lerpV(a.ctrl, b.ctrl, k), w0: lerp(a.w0, b.w0, k), w1: lerp(a.w1, b.w1, k), foot: lerp(a.foot, b.foot, k) };
}

type Mixed = { pose: Pose; fxAmount: number[] };

function mix(a: Pose, b: Pose, p: number, aFx: number[]): Mixed {
  const kBody = easeInOut(p);
  const kHead = easeInOut(clamp((p - 0.06) / 0.94));
  const kEyes = easeOut(clamp(p / 0.6));
  let legK: number;
  let legMorph: number;
  if (a.legMorph > b.legMorph + 0.001) {
    legMorph = lerp(a.legMorph, b.legMorph, clamp(p / 0.2));
    legK = easeInOut(clamp((p - 0.15) / 0.85));
  } else if (b.legMorph > a.legMorph + 0.001) {
    legK = easeInOut(clamp(p / 0.8));
    legMorph = lerp(a.legMorph, b.legMorph, clamp((p - 0.76) / 0.24));
  } else {
    legK = kBody;
    legMorph = lerp(a.legMorph, b.legMorph, p);
  }
  // A change of expression hides inside a quick blink.
  const kindsChange = a.eyes[0] !== b.eyes[0] || a.eyes[1] !== b.eyes[1];
  const blink = kindsChange ? Math.max(0, 1 - Math.abs(p - 0.42) / 0.16) : 0;
  const props = {
    ...(b.props.mic > 0 || b.props.palette > 0 || b.props.brush > 0 ? b.props : a.props),
    mic: lerp(a.props.mic, b.props.mic, easeOut(clamp((p - 0.3) / 0.7))),
    magnifier: lerp(a.props.magnifier, b.props.magnifier, easeOut(clamp((p - 0.3) / 0.7))),
    palette: lerp(a.props.palette, b.props.palette, easeOutBack(clamp((p - 0.25) / 0.75))),
    brush: lerp(a.props.brush, b.props.brush, easeOutBack(clamp((p - 0.3) / 0.7))),
    micHand: b.props.mic > 0 ? b.props.micHand : a.props.micHand,
    micAngle: b.props.mic > 0 ? b.props.micAngle : a.props.micAngle,
  };
  const fxIn = clamp((p - 0.45) / 0.55);
  const fx: Fx[] = [...a.fx, ...b.fx];
  const fxAmount = [...a.fx.map((_, i) => (aFx[i] ?? 1) * (1 - clamp(p / 0.35))), ...b.fx.map(() => easeOutBack(fxIn))];
  return {
    pose: {
      lean: lerp(a.lean, b.lean, kBody), lift: lerp(a.lift, b.lift, kBody), shift: lerp(a.shift, b.shift, kBody),
      tilt: lerp(a.tilt, b.tilt, kHead), headD: lerpV(a.headD, b.headD, kHead),
      armL: mixArm(a.armL, b.armL, p), armR: mixArm(a.armR, b.armR, p),
      legL: mixLeg(a.legL, b.legL, legK), legR: mixLeg(a.legR, b.legR, legK), legMorph,
      look: lerpV(a.look, b.look, kEyes), pupil: lerp(a.pupil, b.pupil, kEyes),
      lid: Math.max(lerp(a.lid, b.lid, kEyes), blink),
      eyes: p < 0.42 ? a.eyes : b.eyes,
      props, fx,
    },
    fxAmount,
  };
}

function clone(p: Pose): Pose {
  return structuredClone(p);
}

const s = Math.sin;
type Loop = (p: Pose, t: number, w: number) => void;
const nudge = (v: V, dx: number, dy: number): V => [v[0] + dx, v[1] + dy];

/** Each pose's own little performance, added on top once he has arrived. */
const LOOPS: Record<string, Loop> = {
  point: (p, t, w) => { p.armR.wrist = nudge(p.armR.wrist, 0, 8 * s(2.2 * t) * w); p.armR.angle += 3 * s(2.2 * t) * w; },
  wave: (p, t, w) => { p.armR.wrist = nudge(p.armR.wrist, 30 * s(7 * t) * w, 0); p.armR.angle += 16 * s(7 * t) * w; },
  reporter: (p, t, w) => { p.armR.wrist = nudge(p.armR.wrist, 0, 10 * s(2 * t) * w); p.armL.wrist = nudge(p.armL.wrist, 0, 6 * s(1.7 * t) * w); },
  interview: (p, t, w) => { p.armR.wrist = nudge(p.armR.wrist, 12 * s(1.8 * t) * w, 4 * s(3.6 * t) * w); },
  tada: (p, t, w) => { const b = Math.abs(s(3 * t)) * w; p.lift += 10 * b; p.armL.wrist = nudge(p.armL.wrist, 0, -14 * b); p.armR.wrist = nudge(p.armR.wrist, 0, -14 * b); },
  funfact: (p, t, w) => { p.armR.angle += 9 * s(5 * t) * w; p.armR.wrist = nudge(p.armR.wrist, 10 * s(5 * t) * w, 0); },
  "point-down": (p, t, w) => { p.armR.wrist = nudge(p.armR.wrist, 0, 12 * s(2.5 * t) * w); },
  think: (p, t, w) => { p.armR.wrist = nudge(p.armR.wrist, 0, 7 * Math.max(0, s(3 * t)) * w); p.tilt += 2 * s(1.2 * t) * w; p.look = nudge(p.look, 0.12 * s(0.8 * t) * w, 0); },
  shrug: (p, t, w) => { const b = Math.max(0, s(2.4 * t)) * w; p.lift += 10 * b; p.armL.wrist = nudge(p.armL.wrist, 0, -16 * b); p.armR.wrist = nudge(p.armR.wrist, 0, -16 * b); },
  whoa: (p, t, w) => { p.lean += 3 * s(1.6 * t) * w; p.lift += 6 * s(3.2 * t) * w; },
  peek: (p, t, w) => { const b = Math.pow(Math.max(0, s(1.3 * t)), 2) * w; p.armL.wrist = nudge(p.armL.wrist, -10 * b, -46 * b); },
  magnify: (p, t, w) => { p.armR.wrist = nudge(p.armR.wrist, 12 * s(1.4 * t) * w, 8 * s(2.8 * t) * w); p.tilt += 2 * s(1.4 * t) * w; },
  lookout: (p, t, w) => { p.tilt += 3 * s(0.9 * t) * w; p.look = nudge(p.look, -0.12 * (1 - s(0.9 * t)) * w, 0); p.lean += 2 * s(0.9 * t) * w; },
  tiptoe: (p, t, w) => {
    const ph = (2 * Math.PI * t) / 1.3;
    p.lift += 8 * Math.abs(s(ph)) * w;
    p.legL.ankle = nudge(p.legL.ankle, 0, -22 * Math.max(0, s(ph)) * w);
    p.legR.ankle = nudge(p.legR.ankle, 0, -22 * Math.max(0, -s(ph)) * w);
  },
  jump: (p, t, w) => { const b = s((2 * Math.PI * t) / 0.9); p.lift += 70 * b * w; p.legL.ankle = nudge(p.legL.ankle, 0, -30 * b * w); p.legR.ankle = nudge(p.legR.ankle, 0, -30 * b * w); },
  sleepy: (p, t, w) => { p.tilt += 2 * s(0.8 * t) * w; p.lift += 4 * s(0.8 * t) * w; },
  yawn: (p, t, w) => { const b = s(0.9 * t) * w; p.armL.wrist = nudge(p.armL.wrist, -10 * b, -30 * b); p.armR.wrist = nudge(p.armR.wrist, 10 * b, -30 * b); p.lift += 8 * b; },
  shush: (p, t, w) => { p.armR.wrist = nudge(p.armR.wrist, 0, 5 * s(2 * t) * w); },
  dizzy: (p, t, w) => { p.tilt += 8 * s(2.3 * t) * w; p.lean += 4 * s(2.3 * t + 1) * w; p.headD = nudge(p.headD, 14 * s(2.3 * t) * w, 0); p.look = nudge(p.look, t * 3, 0); },
  proud: (p, t, w) => { p.lift += 6 * s(1.5 * t) * w; p.tilt += 2 * s(1.5 * t) * w; },
  oops: (p, t, w) => { p.armL.wrist = nudge(p.armL.wrist, 16 * s(9 * t) * w, 0); },
  clap: (p, t, w) => { const b = (0.5 + 0.5 * s(10 * t)) * w; p.armL.wrist = nudge(p.armL.wrist, -34 * b, 0); p.armR.wrist = nudge(p.armR.wrist, 34 * b, 0); },
  aww: (p, t, w) => { p.tilt += 5 * s(1.6 * t) * w; p.lean += 2 * s(1.6 * t) * w; },
  eek: (p, t, w) => { p.shift += 5 * s(31 * t) * w; p.lift += 4 * s(15 * t) * w; },
  walk: (p, t, w) => walkCycle(p, t, w),
};

/** A walk, in place: he travels by moving his shift. */
function walkCycle(p: Pose, t: number, w: number) {
  const ph = (2 * Math.PI * t) / 0.78;
  const step = (phase: number, baseX: number, baseY: number): Leg => {
    const x = baseX + 74 * s(phase);
    const y = baseY - 46 * Math.max(0, Math.cos(phase));
    return { ankle: [x, y], ctrl: [(x + 632) / 2 + 26, (y + 885) / 2], w0: LEG_W0, w1: LEG_W1, foot: 14 * s(phase) };
  };
  const L = step(ph, 560, 1112);
  const R = step(ph + Math.PI, 712, 1100);
  p.legL = { ...p.legL, ...blendLeg(p.legL, L, w) };
  p.legR = { ...p.legR, ...blendLeg(p.legR, R, w) };
  p.lift += 12 * Math.abs(Math.cos(ph)) * w;
  p.armL.wrist = nudge(p.armL.wrist, 70 * s(ph + Math.PI) * w, 0);
  p.armR.wrist = nudge(p.armR.wrist, 70 * s(ph) * w, 0);
}

function blendLeg(a: Leg, b: Leg, w: number): Leg {
  return mixLeg(a, b, w);
}

/** While he talks, the hand that shows things moves with his words: which arm, how far, how much it turns. */
const GESTURES: Record<string, { arm: "L" | "R"; by: V; turn: number }> = {
  reporter: { arm: "R", by: [26, -30], turn: -8 },
  point: { arm: "R", by: [26, -26], turn: -8 },
  funfact: { arm: "R", by: [0, -34], turn: 0 },
  "point-down": { arm: "R", by: [22, 26], turn: 6 },
  interview: { arm: "R", by: [18, -12], turn: -6 },
  shrug: { arm: "R", by: [10, -26], turn: -6 },
  tada: { arm: "R", by: [10, -24], turn: -6 },
  whoa: { arm: "L", by: [-14, -20], turn: 6 },
  magnify: { arm: "R", by: [10, -12], turn: 0 },
  think: { arm: "R", by: [0, -8], turn: 0 },
};
/** Where his eyes look when he looks out at the kid, and for how long (s). */
const AT_KID: V = [0.12, 0.12];
const GLANCE_S = 1.3;
/** Woken mid-doze: he snaps out of it this fast (seconds). */
const WAKE_S = 0.2;

export type Mode = "presenter" | "home";
type Sticker = { at: V; color: string; born: number };

export class Puppet {
  private ctx: CanvasRenderingContext2D;
  private from: Pose;
  private to: Pose;
  private fromFx: number[] = [];
  private shown: Mixed;
  private name = "stand";
  private start = 0;
  private dur = TWEEN_S;
  private poseStart = 0;
  private clock = 0;
  private last = 0;
  private frameId = 0;
  private running = false;
  private facing = 1;
  private facingFrom = 1;
  private facingTo = 1;
  private turnStart = -10;
  private travel: { from: number; to: number; start: number; dur: number; then: string } | null = null;
  private blinkAt = 0;
  private blinkStart = -10;
  private dots: Sticker[] = [];
  private lastDot = 0;
  private onSettled: (() => void) | null = null;
  /** World rectangle the canvas shows: x0, y0, width, height. */
  private view = { x0: 32.7, y0: 29.9, w: 1191.3, h: 1231.7 };
  talk = 0;
  /** Where his voice level comes from, read every frame. */
  voice: (() => number) | null = null;
  tone = "";
  /** Called once, after the next frame is drawn. */
  onFrame: (() => void) | null = null;
  paused = false;
  reduced = false;
  /** Off for a Gizmo who should hold his eyes open (the home page's story cards). */
  blinks = true;
  private energy = 0;
  private glanceAt = 3;
  private glanceStart = -10;
  /** Dozing on his feet (doze.ts), or snapping out of it. */
  private dozeKind: DozeKind | null = null;
  private dozeStart = 0;
  private wakeFrom: Doze | null = null;
  private wakeStart = 0;
  private onWoken: (() => void) | null = null;
  private pitch = 0;

  constructor(private canvas: HTMLCanvasElement, private mode: Mode) {
    this.ctx = canvas.getContext("2d")!;
    this.from = this.posed("stand");
    this.to = this.posed("stand");
    this.shown = { pose: this.posed("stand"), fxAmount: [] };
    this.scheduleBlink(0);
  }

  /** A pose to strike. In the pictures he always stands on movable legs, so his legs never swap kind mid-move. */
  private posed(name: string): Pose {
    const pose = clone(POSES[name] ?? POSES.stand);
    if (this.mode === "presenter") pose.legMorph = 0;
    return pose;
  }

  get pose() {
    return this.name;
  }

  setView(x0: number, y0: number, w: number, h: number) {
    this.view = { x0, y0, w, h };
  }

  /** Strike a pose, smoothly from wherever he is now. If he is walking, he strikes it on arrival. */
  go(name: string, at?: { shift?: number }) {
    if (this.travel && at?.shift === undefined) {
      this.travel.then = name;
      return;
    }
    this.strike(name, at);
  }

  private strike(name: string, at?: { shift?: number }) {
    const target = this.posed(name);
    target.shift = at?.shift ?? this.shown.pose.shift;
    this.from = clone(this.shown.pose);
    this.fromFx = this.shown.fxAmount.slice();
    // Keep only effects that are still visible, so the list never grows.
    const keep = this.fromFx.map((a, i) => (a > 0.02 ? i : -1)).filter(i => i >= 0);
    this.from.fx = keep.map(i => this.from.fx[i]);
    this.fromFx = keep.map(i => this.fromFx[i]);
    this.to = target;
    this.name = name;
    this.start = this.clock;
    this.poseStart = this.clock;
    this.dur = this.reduced ? 0.16 : TWEEN_S;
    this.travel = null;
  }

  /** Jump straight to a pose (first appearance, reduced motion). */
  set(name: string, shift = 0) {
    const p = this.posed(name);
    p.shift = shift;
    this.from = clone(p);
    this.to = p;
    this.fromFx = [];
    this.shown = { pose: clone(p), fxAmount: p.fx.map(() => 1) };
    this.name = name;
    this.start = this.clock - 10;
    this.poseStart = this.clock;
    this.travel = null;
  }

  /** Walk to a spot (world shift), then strike a pose there. */
  /** Moves him to another spot at once, carrying on with whatever he's doing (his stage was resized). */
  place(shift: number) {
    // CSS can finish resizing before a slow phone finishes the walk. Keep its destination
    // in the resized world, otherwise he arrives at the old centre (off the screen).
    if (this.travel) {
      this.travel.to = shift;
      return;
    }
    this.from.shift = shift;
    this.to.shift = shift;
    this.shown.pose.shift = shift;
  }
  walkTo(shift: number, then: string, faceAfter: number) {
    const now = this.shown.pose.shift;
    const distance = Math.abs(shift - now);
    if (this.reduced || distance < 40) {
      this.strike(then, { shift });
      this.face(faceAfter);
      return;
    }
    this.face(shift > now ? 1 : -1);
    this.strike("walk", { shift: now });
    // Never a long trek: across a wide screen he simply walks a little faster.
    const speed = Math.max(WALK_SPEED, distance / 1.3);
    this.travel = { from: now, to: shift, start: this.clock, dur: distance / speed + 0.15, then };
    this.afterTravel = faceAfter;
  }

  private afterTravel = 1;

  /** Turn to face a way: with his little hop, or at once (`instant`, for a first appearance). */
  face(direction: number, instant = false) {
    if (instant) {
      this.facing = this.facingFrom = this.facingTo = direction;
      return;
    }
    if (direction === this.facingTo) return;
    this.facingFrom = this.facing;
    this.facingTo = direction;
    this.turnStart = this.clock;
  }

  get facingNow() {
    return this.facingTo;
  }

  get shift() {
    return this.shown.pose.shift;
  }

  /** Doze off on his feet (he must be standing). */
  doze(kind: DozeKind) {
    this.dozeKind = kind;
    this.dozeStart = this.clock;
    this.wakeFrom = null;
    this.onWoken = null;
  }

  /** The doze has played to its end (and holds its last moment). */
  get dozeDone(): boolean {
    if (!this.dozeKind) return !this.wakeFrom;
    return (this.clock - this.dozeStart) * 1000 >= (this.dozeKind === "nod" ? NOD_MS : SLEEP_MS);
  }

  /**
   * The doze's own end has come (the client's clock says so): he holds its last moment at once,
   * even if this canvas's frames fell a little behind. Never a wake: falling asleep ends with
   * his eyes shut, and nothing in between may open them.
   */
  finishDoze() {
    if (!this.dozeKind) return;
    this.dozeStart = this.clock - (this.dozeKind === "nod" ? NOD_MS : SLEEP_MS) / 1000;
  }

  /** Woken mid-doze: he snaps back to standing, then calls back. */
  wake(then?: () => void) {
    if (!this.dozeKind) {
      if (this.wakeFrom) this.onWoken = then ?? null;
      else then?.();
      return;
    }
    this.wakeFrom = this.dozing(this.clock - this.dozeStart);
    this.wakeStart = this.clock;
    this.dozeKind = null;
    this.onWoken = then ?? null;
  }

  private dozing(seconds: number): Doze {
    const d = dozeAt(this.dozeKind ?? "nod", seconds, this.reduced);
    const shake = shakeAt(seconds, d.shake);
    return { ...d, tilt: d.tilt + shake.tilt, headX: d.headX + shake.headX };
  }

  /** Called once the current move has finished. */
  whenSettled(fn: () => void) {
    this.onSettled = fn;
  }

  run() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const gap = now - this.last;
      const dt = Math.min(0.05, gap / 1000);
      this.last = now;
      // How far apart frames really come (the canvas's own drawing included); a pause is not slowness.
      if (gap > 0 && gap < 200) this.frameGap = this.frameGap * 0.9 + gap * 0.1;
      if (!this.paused) this.clock += dt;
      this.render();
      this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  private scheduleBlink(now: number) {
    this.blinkAt = now + 2.4 + Math.random() * 3.6;
  }

  /** Work out this frame's pose. */
  private step(): Mixed {
    const t = this.clock;
    // Travelling: shift moves along; at the end he turns and strikes his pose.
    if (this.travel) {
      const k = clamp((t - this.travel.start) / this.travel.dur);
      this.to.shift = lerp(this.travel.from, this.travel.to, easeInOut(k));
      if (k >= 1) {
        const then = this.travel.then;
        const shift = this.travel.to;
        this.travel = null;
        this.face(this.afterTravel);
        this.strike(then, { shift });
      }
    }
    const p = clamp((t - this.start) / this.dur);
    const mixed = mix(this.from, this.to, p, this.fromFx);
    if (this.travel) mixed.pose.shift = this.to.shift;
    if (p >= 1 && this.onSettled && !this.travel) {
      const fn = this.onSettled;
      this.onSettled = null;
      fn();
    }
    const pose = mixed.pose;
    const since = t - this.poseStart;
    if (this.voice) this.talk += (this.voice() - this.talk) * 0.35;
    // How much he is talking lately (slower than his voice): what his gestures follow.
    this.energy += (this.talk - this.energy) * 0.05;
    const home = this.mode === "home";
    if (!this.reduced) {
      // Breathing and a slow sway (on the home screen his body already breathes).
      if (!home) {
        pose.lift += 5 * s((2 * Math.PI * t) / 3.8);
        pose.tilt += 1.2 * s((2 * Math.PI * t) / 5.3);
        // Into each new pose with a little hop, out of bed or not.
        if (p < 1 && !this.travel) pose.lift += 18 * s(Math.PI * p);
      }
      // The pose's own performance, eased in after he arrives.
      const w = clamp((since - this.dur * 0.7) / 0.5);
      const loop = this.name === "paint" || this.travel ? null : LOOPS[this.name];
      if (loop && w > 0) loop(pose, since, w);
      if (this.travel) LOOPS.walk(pose, since, 1);
      if (!home) {
        // His voice: a small nod, and the hand that is showing things gets behind his words.
        pose.tilt += this.talk * 3 * s(t * 11);
        const gesture = GESTURES[this.name];
        if (gesture && !this.travel && w > 0) {
          const arm = gesture.arm === "L" ? pose.armL : pose.armR;
          const beat = this.energy * w * (0.75 + 0.25 * s(t * 5.5));
          arm.wrist = nudge(arm.wrist, gesture.by[0] * beat, gesture.by[1] * beat);
          arm.angle += gesture.turn * beat;
        }
        // Now and then, while he talks, he looks out at the kid, the way a presenter does.
        if (this.energy > 0.06 && t >= this.glanceAt) {
          this.glanceStart = t;
          this.glanceAt = t + 4.5 + Math.random() * 3.5;
        }
        const g = t - this.glanceStart;
        const glance = g < 0 || g > GLANCE_S ? 0 : Math.min(1, g / 0.18, (GLANCE_S - g) / 0.3);
        if (glance > 0 && pose.eyes[0] === "open" && pose.eyes[1] === "open") pose.look = lerpV(pose.look, AT_KID, glance);
      }
    }
    if (this.name === "paint") this.paint(pose, since, clamp((since - this.dur * 0.6) / 0.4));
    // The hop he turns round in.
    const turning = (t - this.turnStart) / TURN_S;
    if (!this.reduced && turning >= 0 && turning < 1) pose.lift += 26 * s(Math.PI * turning);
    // Dozing: drooping lids, a sinking head, the tip forward, the jolt and the shake.
    let doze: Doze | null = null;
    if (this.dozeKind) {
      doze = this.dozing(t - this.dozeStart);
    } else if (this.wakeFrom) {
      const k = easeOut(clamp((t - this.wakeStart) / WAKE_S));
      const from = this.wakeFrom;
      doze = {
        lid: from.lid * (1 - k), headX: from.headX * (1 - k), headY: from.headY * (1 - k), tilt: from.tilt * (1 - k),
        lean: from.lean * (1 - k), lift: from.lift * (1 - k), pitch: from.pitch * (1 - k), lookX: from.lookX * (1 - k),
        pupil: from.pupil + (1 - from.pupil) * k, shake: 0,
      };
      if (k >= 1) {
        this.wakeFrom = null;
        const fn = this.onWoken;
        this.onWoken = null;
        fn?.();
      }
    }
    this.pitch = doze ? doze.pitch : 0;
    if (doze) {
      pose.lid = Math.max(pose.lid, doze.lid);
      pose.headD = nudge(pose.headD, doze.headX, doze.headY);
      pose.tilt += doze.tilt;
      pose.lean += doze.lean;
      pose.lift += doze.lift;
      pose.look = nudge(pose.look, doze.lookX, 0);
      pose.pupil *= doze.pupil;
    }
    // Blinks, only with open eyes (a doze minds his eyelids itself).
    if (this.blinks && t >= this.blinkAt) {
      this.blinkStart = t;
      this.scheduleBlink(t);
    }
    const b = (t - this.blinkStart) / 0.16;
    if (!doze && b >= 0 && b <= 1 && pose.eyes[0] === "open" && pose.eyes[1] === "open") {
      pose.lid = Math.max(pose.lid, Math.sin(Math.PI * b));
    }
    this.shown = { pose: mixed.pose, fxAmount: mixed.fxAmount };
    return mixed;
  }

  /**
   * Painting in the air at his side: big strokes out to the side he faces, a dab or
   * two, then the brush held up proudly while it turns a new colour. The palette
   * stays in his other hand, out at his other side: nothing crosses his face.
   */
  private paint(pose: Pose, t: number, w: number) {
    const keys: [number, V, V, number][] = [
      // time, wrist, elbow, brush angle (body space), for the brush arm: always out at his side, never over his face
      [0.0, [900, 680], [810, 840], -60],
      [0.45, [990, 480], [870, 650], -40],
      [0.95, [1090, 560], [910, 700], 10],
      [1.35, [1000, 700], [870, 810], -10],
      [1.8, [1080, 470], [900, 640], -70],
      [2.15, [1040, 520], [880, 670], -50],
      [2.45, [1080, 470], [900, 640], -70],
      [2.95, [1070, 330], [940, 560], -80],
      [3.45, [1070, 330], [940, 560], -80],
      [3.8, [1090, 520], [930, 680], -40],
      [4.1, [900, 680], [810, 840], -60],
    ];
    const period = 4.1;
    const tt = t % period;
    const cycle = Math.floor(t / period);
    let i = 0;
    while (i < keys.length - 2 && tt > keys[i + 1][0]) i++;
    const [t0, w0, c0, a0] = keys[i];
    const [t1, w1, c1, a1] = keys[i + 1];
    const k = easeInOut(clamp((tt - t0) / (t1 - t0)));
    // Catmull-Rom through the wrist keys keeps the stroke curved, never jerky.
    const prev = keys[Math.max(0, i - 1)][1];
    const next = keys[Math.min(keys.length - 1, i + 2)][1];
    const cr = (p0: number, p1: number, p2: number, p3: number) =>
      0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (-p0 + 3 * p1 - 3 * p2 + p3) * k * k * k);
    const wrist: V = [cr(prev[0], w0[0], w1[0], next[0]), cr(prev[1], w0[1], w1[1], next[1])];
    const elbow = lerpV(c0, c1, k);
    const angle = angleLerp(a0, a1, k);
    pose.armR.wrist = lerpV(pose.armR.wrist, wrist, w);
    pose.armR.ctrl = lerpV(pose.armR.ctrl, elbow, w);
    pose.armR.angle = angleLerp(pose.armR.angle, Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]) * 57.3, w);
    pose.props.brushAngle = angleLerp(pose.props.brushAngle, angle, w);
    pose.props.brushColor = PAINTS[cycle % PAINTS.length];
    // The palette hand moves a little with the strokes.
    pose.armL.wrist = nudge(pose.armL.wrist, 0, 6 * s(t * 3.2) * w);
    // His eyes follow the brush tip; his head leans after it a little.
    const tip = brushTip(pose);
    const eyesAt: V = [708 + pose.shift, 470 - pose.lift];
    const look: V = [clamp((tip[0] - eyesAt[0]) / 420, -0.62, 0.62), clamp((tip[1] - eyesAt[1]) / 380, -0.6, 0.6)];
    pose.look = lerpV(pose.look, look, w);
    pose.tilt += ((tip[0] - 700) / 120) * w;
    pose.lift += 6 * s(t * 4) * w;
    // Paint in the air, fading.
    if (w > 0.9 && tt > 0.5 && tt < 2.6 && this.clock - this.lastDot > 0.05) {
      this.lastDot = this.clock;
      this.dots.push({ at: tip, color: pose.props.brushColor, born: this.clock });
    }
    // Ta-da marks while he holds the brush up, and a sparkle as it turns its new colour.
    pose.fx = tt > 3.0 && tt < 3.55
      ? [{ kind: "lines", at: [tip[0], tip[1] - 30], size: 1, angle: -90, spread: 36 }]
      : tt < 0.4 && cycle > 0 ? [{ kind: "sparkle", at: [tip[0] + 10, tip[1] - 10], size: 30, angle: 0 }] : [];
  }

  /** Fit the canvas to its box on screen (and, for the picture band, how wide his world is). */
  measure() {
    const canvas = this.canvas;
    // Its laid-out size, not its size on screen: a turned or growing card (the home page's fan) would
    // otherwise change his world's width mid-turn, and him with it, standing on the right.
    const rect = canvas.clientWidth && canvas.clientHeight
      ? { width: canvas.clientWidth, height: canvas.clientHeight }
      : canvas.getBoundingClientRect();
    // Crisp at 2x; a device that cannot keep up draws at a lower resolution instead of stuttering.
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.quality;
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (this.mode === "presenter") {
      // A band along the bottom of the picture: fixed height in his units, as wide as the screen.
      this.view = { x0: 0, y0: -260, h: 1560, w: (1560 * width) / height };
    }
    return { width, height };
  }

  /** 1 at full resolution; lowered if drawing a frame takes too long on this device. */
  private quality = 1;
  private drawCost = 0;
  private frameGap = 1000 / 60;
  private slowFrames = 0;

  private render() {
    const started = performance.now();
    const { width, height } = this.measure();
    const mixed = this.step();
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const { scale, dx, dy } = this.fit(width, height);
    ctx.setTransform(scale, 0, 0, scale, dx - this.view.x0 * scale, dy - this.view.y0 * scale);
    // Turning round, the cartoon way: he squashes, flips at the top of a little hop, and springs back out.
    // Never paper-thin: a sliver of him for a frame reads as a glitch.
    const turn = clamp((this.clock - this.turnStart) / (this.reduced ? 0.01 : TURN_S));
    this.facing = lerp(this.facingFrom, this.facingTo, easeInOut(turn));
    const facing = Math.sign(this.facing || 1) * Math.max(0.58, Math.abs(this.facing));
    const now = this.clock;
    this.dots = this.dots.filter(d => now - d.born < 0.9);
    const dots = this.dots;
    draw(ctx, mixed.pose, {
      facing, talk: this.mode === "home" ? 0 : this.talk, time: now, tone: this.tone, shadow: false, pitch: this.pitch,
      extra: dots.length ? c => {
        for (const d of dots) {
          const age = (now - d.born) / 0.9;
          c.globalAlpha = 1 - age;
          c.fillStyle = d.color;
          c.strokeStyle = "#000";
          c.lineWidth = 6;
          c.beginPath();
          c.arc(d.at[0], d.at[1] - age * 30, 16 * (1 - age * 0.5), 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
        c.globalAlpha = 1;
      } : undefined,
    }, mixed.fxAmount);
    if (this.onFrame) {
      const fn = this.onFrame;
      this.onFrame = null;
      fn();
    }
    // Keep 60 frames a second: if his drawing takes more than a third of a frame, or frames
    // come late (the canvas itself is slow to draw on this device), draw smaller.
    this.drawCost = this.drawCost * 0.9 + (performance.now() - started) * 0.1;
    this.slowFrames = this.drawCost > 5.5 || this.frameGap > 21 ? this.slowFrames + 1 : 0;
    if (this.slowFrames > 20 && this.quality > 0.55) {
      this.quality = Math.max(0.55, this.quality * 0.72);
      this.slowFrames = 0;
    }
  }

  /**
   * His world in a box this size, centred the way his drawn frames are (object-fit: contain): a
   * box not in his frame's shape (a narrow phone) leaves equal room each side, so the rig lies
   * exactly on his drawing and never jumps when it takes over from it or hands back.
   */
  private fit(width: number, height: number): { scale: number; dx: number; dy: number } {
    const scale = Math.min(width / this.view.w, height / this.view.h);
    return { scale, dx: (width - this.view.w * scale) / 2, dy: (height - this.view.h * scale) / 2 };
  }

  /** Where he stands (world x of his middle). */
  middle() {
    return MIRROR_X + this.shown.pose.shift;
  }

  /** Where his face is on the canvas, in CSS pixels, and how big: what the ending's iris closes onto. */
  faceOnScreen(): { x: number; y: number; r: number } {
    const rect = this.canvas.getBoundingClientRect();
    const { scale, dx, dy } = this.fit(rect.width, rect.height);
    const pose = this.shown.pose;
    const middle = MIRROR_X + pose.shift;
    // Between his eyes, moved with him, and mirrored when he faces the other way.
    const x = middle + (FACE[0] + pose.shift - middle) * Math.sign(this.facing || 1);
    const y = FACE[1] - pose.lift;
    return { x: dx + (x - this.view.x0) * scale, y: dy + (y - this.view.y0) * scale, r: FACE_R * scale };
  }

  /** His spot on a side of the picture, or just off it. */
  spot(side: "left" | "right", off = false) {
    const half = 460;
    if (side === "left") return (off ? -half - 80 : half) - MIRROR_X;
    return (off ? this.view.w + half + 80 : this.view.w - half) - MIRROR_X;
  }
}

export { GROUND, MIRROR_X, REST_L, REST_R };
