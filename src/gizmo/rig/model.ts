// Gizmo's rig: his traced parts (rig/data.json, from his source drawing), the
// joints they hang from, and every pose as numbers that can be blended.
// His design lives in the data; poses only move the parts and add props.
import data from "./data.json";
import { type V } from "./geometry";

export const PINK = "#f9027b";
export const INK = "#000000";
export const YELLOW = "#fdf802";
/** His outline, drawn outside every shape. */
export const W = 17;
export const NECK: V = [610, 640];
export const HIPS: V = [632, 878];
export const SHOULDER_L: V = [566, 668];
export const SHOULDER_R: V = [664, 676];
export const HIP_L: V = [602, 885];
export const HIP_R: V = [662, 885];
export const ANKLE_L: V = [560, 1088];
export const ANKLE_R: V = [705, 1070];
export const GROUND = 1240;
/** He is mirrored about his own middle. */
export const MIRROR_X = 632;
/** Posed limbs are his own noodles: thin from the body, a touch wider at the wrist, ending in a big round hand. */
export const ARM_W0 = 34;
export const ARM_W1 = 46;
export const LEG_W0 = 42;
export const LEG_W1 = 58;
export const LOOK: V = [-0.6, -0.22];
export const PUPIL: V = [0.64, 0.74];

type Eye = { interior: number[]; ring: number; pupil_rel: number[] };
export const PARTS = {
  head: data.head as V[],
  torso: data.torso as V[],
  footL: data.footL as V[],
  footR: data.footR as V[],
  eyes: data.eyes as unknown as Eye[],
};

type RestArm = { shoulder: number[]; wrist: number[]; ctrl: number[]; w0: number; w1: number; blob: number[]; traced: number[][]; approx: number[][] };
type RestLeg = { ctrl: number[]; w0: number; w1: number };
const rest = data.rest as unknown as { armL: RestArm; armR: RestArm; legs: { L: RestLeg; R: RestLeg; traced: number[][]; approx: number[][] } };

/** His resting arms and legs, as traced, and as the movable limbs they turn into. */
export const MORPH = {
  armL: { traced: rest.armL.traced as V[], approx: rest.armL.approx as V[] },
  armR: { traced: rest.armR.traced as V[], approx: rest.armR.approx as V[] },
  legs: { traced: rest.legs.traced as V[], approx: rest.legs.approx as V[] },
};

// ----- hands: his round mitten, all numbers, so one hand can become another -----

export type Hand = {
  cx: number; cy: number; rx: number; ry: number;
  tx: number; ty: number; trx: number; try: number; trot: number; thumb: number;
  finger: number;
};

export type HandKind = "mitten" | "fist" | "point" | "open" | "palm";

/**
 * His hands are big round mittens, the size of the ones in his drawing (about a
 * quarter of his head across). Along +x from the wrist; flip mirrors the thumb.
 * Only an open or flat hand shows a thumb, and only a pointing hand a finger.
 */
function handOf(kind: HandKind, flip: boolean): Hand {
  const s = flip ? -1 : 1;
  switch (kind) {
    case "mitten": return { cx: 50, cy: 0, rx: 84, ry: 74, tx: 40, ty: -50 * s, trx: 20, try: 16, trot: 20 * s, thumb: 0, finger: 0 };
    case "fist": return { cx: 46, cy: 0, rx: 76, ry: 70, tx: 36, ty: -46 * s, trx: 18, try: 14, trot: 20 * s, thumb: 0, finger: 0 };
    case "point": return { cx: 42, cy: 4 * s, rx: 70, ry: 62, tx: 36, ty: -44 * s, trx: 18, try: 14, trot: 20 * s, thumb: 0, finger: 1 };
    case "open": return { cx: 54, cy: 0, rx: 84, ry: 78, tx: 40, ty: -70 * s, trx: 30, try: 22, trot: 30 * s, thumb: 1, finger: 0 };
    case "palm": return { cx: 52, cy: 0, rx: 86, ry: 58, tx: 34, ty: -50 * s, trx: 26, try: 18, trot: -15 * s, thumb: 1, finger: 0 };
  }
}

/** The pointing finger, a little round-ended noodle out of the mitten along +x, flipped like the thumb. */
export function fingerShape(flip: number): V[] {
  const s = flip < 0 ? -1 : 1;
  return [[50, -16 * s], [150, -19 * s], [170, -9 * s], [172, 4 * s], [158, 17 * s], [50, 18 * s]];
}

/** Where the middle of a hand is, in body space: what it holds is held there. */
export function handCenter(arm: Arm): V {
  const a = (arm.angle * Math.PI) / 180;
  const { cx, cy } = arm.hand;
  return [arm.wrist[0] + cx * Math.cos(a) - cy * Math.sin(a), arm.wrist[1] + cx * Math.sin(a) + cy * Math.cos(a)];
}

// ----- the pose, as numbers -----

export type Layer = "merge" | "front" | "back";
export type Arm = {
  wrist: V; ctrl: V; w0: number; w1: number; angle: number; hand: Hand; flip: number; layer: Layer;
  /** 1: his traced resting arm; 0: the movable arm. */
  morph: number;
};
export type Leg = { ankle: V; ctrl: V; w0: number; w1: number; foot: number };
export type EyeKind = "open" | "closed" | "happy" | "squint" | "spiral";
export type Props = {
  mic: number; micHand: "L" | "R"; micAngle: number;
  magnifier: number;
  palette: number; brush: number; brushColor: string; brushAngle: number;
};
export type FxKind = "lines" | "sparkle" | "star" | "bang" | "question" | "sweat" | "heart" | "zees" | "orbit";
export type Fx = { kind: FxKind; at: V; size: number; angle: number; spread?: number; n?: number };

export type Pose = {
  lean: number; lift: number; shift: number; tilt: number; headD: V;
  armL: Arm; armR: Arm;
  legL: Leg; legR: Leg;
  /** 1: his traced standing legs; 0: movable legs. */
  legMorph: number;
  look: V; pupil: number; lid: number; eyes: [EyeKind, EyeKind];
  props: Props;
  fx: Fx[];
};

function restArm(side: "L" | "R"): Arm {
  const r = side === "L" ? rest.armL : rest.armR;
  const wrist = r.wrist as V;
  const ctrl = r.ctrl as V;
  const angle = (Math.atan2(wrist[1] - ctrl[1], wrist[0] - ctrl[0]) * 180) / Math.PI;
  // The fitted resting hand, in the wrist's own frame.
  const [hx, hy, rx, ry, ang] = r.blob;
  const a = (-angle * Math.PI) / 180;
  const dx = hx - wrist[0];
  const dy = hy - wrist[1];
  const cx = dx * Math.cos(a) - dy * Math.sin(a);
  const cy = dx * Math.sin(a) + dy * Math.cos(a);
  return {
    wrist, ctrl, w0: r.w0, w1: r.w1, angle, layer: "merge", flip: 1, morph: 1,
    hand: { cx, cy, rx, ry, tx: cx - 20, ty: cy - 30, trx: 14, try: 10, trot: ang - angle, thumb: 0, finger: 0 },
  };
}

export const REST_L = restArm("L");
export const REST_R = restArm("R");
/**
 * His standing legs as movable noodles, fitted over the traced ones: the presenter
 * always stands on these, so walking and jumping never swap one kind of leg for
 * another mid-move (the traced legs have no movable twin that matches them).
 */
export const REST_LEG_L: Leg = { ankle: ANKLE_L, ctrl: [552, 996], w0: 40, w1: 66, foot: 0 };
export const REST_LEG_R: Leg = { ankle: ANKLE_R, ctrl: [652, 978], w0: 34, w1: 58, foot: 0 };

/** An arm: where the wrist goes and the bend it takes on the way (a curve through ctrl). The hand follows the arm unless angle says. */
type ArmSpec = { wrist: V; ctrl: V; hand: HandKind; angle?: number; flip?: boolean };
type LegSpec = { ankle: V; knee: V; foot?: number };
type Spec = {
  lean?: number; lift?: number; tilt?: number; headD?: V;
  armL?: ArmSpec; armR?: ArmSpec; legs?: { L: LegSpec; R: LegSpec };
  look?: V; eyes?: EyeKind | [EyeKind, EyeKind]; wide?: boolean; half?: boolean;
  props?: Partial<Props>; fx?: Fx[];
};

const NO_PROPS: Props = { mic: 0, micHand: "L", micAngle: -70, magnifier: 0, palette: 0, brush: 0, brushColor: "#ff5eac", brushAngle: -100 };

function arm(spec: ArmSpec | undefined, side: "L" | "R"): Arm {
  if (!spec) return side === "L" ? REST_L : REST_R;
  // The hand carries on the way the arm is going, so the two read as one noodle.
  const along = (Math.atan2(spec.wrist[1] - spec.ctrl[1], spec.wrist[0] - spec.ctrl[0]) * 180) / Math.PI;
  return {
    wrist: spec.wrist, ctrl: spec.ctrl, w0: ARM_W0, w1: ARM_W1, angle: spec.angle ?? along, flip: spec.flip ? -1 : 1,
    // A posed arm is drawn over him with its own outline, so it never vanishes into his body.
    layer: "front", morph: 0, hand: handOf(spec.hand, Boolean(spec.flip)),
  };
}

function leg(spec: LegSpec | undefined, side: "L" | "R"): Leg {
  if (!spec) return side === "L" ? REST_LEG_L : REST_LEG_R;
  return { ankle: spec.ankle, ctrl: spec.knee, w0: LEG_W0, w1: LEG_W1, foot: spec.foot ?? 0 };
}

export function pose(spec: Spec): Pose {
  const kinds: [EyeKind, EyeKind] = Array.isArray(spec.eyes) ? spec.eyes : [spec.eyes ?? "open", spec.eyes ?? "open"];
  return {
    lean: spec.lean ?? 0, lift: spec.lift ?? 0, shift: 0, tilt: spec.tilt ?? 0, headD: spec.headD ?? [0, 0],
    armL: arm(spec.armL, "L"), armR: arm(spec.armR, "R"),
    legL: leg(spec.legs?.L, "L"), legR: leg(spec.legs?.R, "R"), legMorph: spec.legs ? 0 : 1,
    look: spec.look ?? LOOK, pupil: spec.wide ? 0.6 : 1, lid: spec.half ? 0.5 : 0, eyes: kinds,
    props: { ...NO_PROPS, ...spec.props }, fx: spec.fx ?? [],
  };
}

const fx = (kind: FxKind, at: V, size = 1, angle = 0, extra: Partial<Fx> = {}): Fx => ({ kind, at, size, angle, ...extra });

/**
 * Every pose he can strike: the same 27 the scene writer chooses from, plus painting.
 * He faces into the picture (+x). Each pose is one clear shape: arms out from his
 * body rather than tangled across it, hands big enough to read, eyes on what matters.
 */
export const POSES: Record<string, Pose> = {
  stand: pose({}),
  // Live from the scene: microphone up by his face, the other hand pointing in.
  reporter: pose({
    lean: 3, tilt: 2, look: [0.5, -0.1],
    armL: { wrist: [512, 850], ctrl: [390, 900], hand: "fist", angle: -62 },
    armR: { wrist: [1052, 556], ctrl: [880, 650], hand: "point" },
    props: { mic: 1, micHand: "L", micAngle: -68 },
  }),
  // The microphone held out to the kid: their turn.
  interview: pose({
    lean: 5, tilt: -4, look: [0.18, 0.12],
    armR: { wrist: [930, 772], ctrl: [820, 880], hand: "fist", angle: -36 },
    props: { mic: 1, micHand: "R", micAngle: -40 },
  }),
  point: pose({
    lean: 4, tilt: 4, look: [0.58, -0.08],
    armL: { wrist: [470, 868], ctrl: [400, 740], hand: "fist", angle: 40 },
    armR: { wrist: [1070, 596], ctrl: [880, 690], hand: "point" },
  }),
  // A surprising fact: one finger up, eyes on it.
  funfact: pose({
    lift: 6, tilt: -6, look: [0.42, -0.6],
    armL: { wrist: [470, 868], ctrl: [400, 740], hand: "fist", angle: 40 },
    armR: { wrist: [936, 450], ctrl: [930, 640], hand: "point", angle: -84 },
    fx: [fx("sparkle", [1010, 200], 36, 12), fx("sparkle", [1080, 290], 22)],
  }),
  "point-down": pose({
    lean: 9, tilt: 10, look: [0.45, 0.6],
    armL: { wrist: [440, 846], ctrl: [450, 720], hand: "mitten", angle: 70 },
    armR: { wrist: [990, 990], ctrl: [880, 760], hand: "point" },
  }),
  tada: pose({
    lift: 12, tilt: -3, eyes: "happy",
    armL: { wrist: [300, 470], ctrl: [450, 600], hand: "open", flip: true },
    armR: { wrist: [990, 440], ctrl: [840, 580], hand: "open" },
    fx: [fx("sparkle", [190, 330], 44, 10), fx("sparkle", [1110, 300], 40, -8), fx("sparkle", [1170, 470], 24)],
  }),
  wave: pose({
    tilt: -4, look: [0.12, 0.05],
    armR: { wrist: [960, 400], ctrl: [900, 640], hand: "open", angle: -80 },
    fx: [fx("lines", [1050, 250], 1, -40, { spread: 30 })],
  }),
  think: pose({
    tilt: 7, look: [0.45, -0.62],
    armR: { wrist: [800, 740], ctrl: [920, 900], hand: "fist", angle: -120 },
    fx: [fx("question", [1030, 150], 1, 12)],
  }),
  shrug: pose({
    tilt: -9, lift: 8, half: true, look: [-0.15, 0],
    armL: { wrist: [370, 780], ctrl: [480, 900], hand: "palm", angle: -160, flip: true },
    armR: { wrist: [920, 790], ctrl: [800, 910], hand: "palm", angle: -20 },
  }),
  // Amazed: leaning back, hands up and open.
  whoa: pose({
    lean: -6, lift: 22, tilt: -6, wide: true, look: [0.3, -0.1],
    armL: { wrist: [330, 560], ctrl: [450, 720], hand: "open", angle: -130, flip: true },
    armR: { wrist: [1000, 520], ctrl: [870, 700], hand: "open", angle: -50 },
    fx: [fx("bang", [1060, 40], 120, 12), fx("lines", [250, 330], 1, -150, { spread: 26 })],
  }),
  // Big or loud, scary in a fun way: hands to his cheeks.
  eek: pose({
    lean: -8, lift: 24, tilt: -8, wide: true, look: [0.4, -0.02],
    armL: { wrist: [356, 560], ctrl: [400, 780], hand: "mitten", angle: -64, flip: true },
    armR: { wrist: [1010, 560], ctrl: [960, 790], hand: "mitten", angle: -116 },
    fx: [fx("sweat", [300, 200], 0.8), fx("lines", [1120, 290], 1, -30, { spread: 30 })],
  }),
  // Peeking through his hand.
  peek: pose({
    lean: -4, tilt: -6, look: [0.35, 0.05],
    armL: { wrist: [560, 520], ctrl: [400, 760], hand: "mitten", angle: -20 },
    fx: [fx("sweat", [940, 230], 1)],
  }),
  magnify: pose({
    lean: 4, tilt: 4, look: [0.1, -0.1],
    armR: { wrist: [930, 720], ctrl: [880, 880], hand: "fist", angle: -110 },
    props: { magnifier: 1 },
  }),
  // Looking up at the sky, easy and curious, not craning.
  skyward: pose({
    lean: -1.5, lift: 3, tilt: -2, look: [0.04, -0.62],
  }),
  // Looking far off, a hand shading his eyes.
  lookout: pose({
    lean: 6, tilt: 8, look: [0.62, -0.08],
    armR: { wrist: [880, 318], ctrl: [1000, 540], hand: "palm", angle: 180, flip: true },
  }),
  // Oops: a hand on his head.
  oops: pose({
    tilt: -8, eyes: ["squint", "open"], look: [-0.1, 0],
    armL: { wrist: [400, 330], ctrl: [330, 620], hand: "mitten", angle: -40 },
    fx: [fx("sweat", [940, 220], 0.9), fx("lines", [300, 230], 1, -130, { spread: 26 })],
  }),
  // Hands on hips, chest out.
  proud: pose({
    lean: -3, lift: 6, tilt: -7, eyes: "happy",
    armL: { wrist: [500, 866], ctrl: [400, 740], hand: "fist", angle: 30 },
    armR: { wrist: [770, 872], ctrl: [880, 740], hand: "fist", angle: 150 },
    fx: [fx("sparkle", [1000, 210], 30)],
  }),
  clap: pose({
    lift: 14, eyes: "happy",
    armL: { wrist: [600, 800], ctrl: [440, 880], hand: "mitten", angle: -10 },
    armR: { wrist: [840, 796], ctrl: [940, 900], hand: "mitten", angle: -170, flip: true },
    fx: [fx("lines", [560, 790], 1, 180, { spread: 34 }), fx("lines", [890, 790], 1, 0, { spread: 34 })],
  }),
  // Something sweet: hands clasped by his cheek.
  aww: pose({
    tilt: -12, eyes: "happy",
    armL: { wrist: [800, 690], ctrl: [560, 860], hand: "mitten", angle: -40 },
    armR: { wrist: [880, 700], ctrl: [940, 870], hand: "mitten", angle: -100 },
    fx: [fx("heart", [990, 210], 1, 12), fx("heart", [1070, 330], 0.7, -10)],
  }),
  jump: pose({
    lift: 150, tilt: -4, eyes: "happy",
    legs: { L: { ankle: [520, 1050], knee: [470, 950], foot: -12 }, R: { ankle: [760, 1030], knee: [800, 930], foot: 14 } },
    armL: { wrist: [330, 360], ctrl: [450, 590], hand: "fist" },
    armR: { wrist: [960, 330], ctrl: [840, 570], hand: "fist" },
    fx: [fx("sparkle", [250, 170], 34), fx("sparkle", [1060, 140], 40, 10)],
  }),
  walk: pose({
    lean: 4, lift: 6, look: [0.55, -0.1],
    legs: { L: { ankle: [470, 1110], knee: [560, 1010], foot: -14 }, R: { ankle: [800, 1090], knee: [760, 990], foot: 10 } },
    armL: { wrist: [470, 930], ctrl: [500, 800], hand: "mitten" },
    armR: { wrist: [830, 930], ctrl: [760, 810], hand: "mitten" },
  }),
  // Sneaking on tiptoe, hands up like paws.
  tiptoe: pose({
    lean: 10, lift: 10, tilt: -6, look: [0.6, 0],
    legs: { L: { ankle: [560, 1128], knee: [520, 1015], foot: -26 }, R: { ankle: [830, 1040], knee: [820, 930], foot: 12 } },
    armL: { wrist: [740, 760], ctrl: [600, 880], hand: "mitten", angle: 60 },
    armR: { wrist: [930, 740], ctrl: [820, 870], hand: "mitten", angle: 60 },
  }),
  yawn: pose({
    lift: 14, tilt: -6, eyes: "squint",
    armL: { wrist: [400, 230], ctrl: [460, 500], hand: "fist" },
    armR: { wrist: [900, 210], ctrl: [840, 480], hand: "fist" },
  }),
  // Sleepy: head on his hands.
  sleepy: pose({
    tilt: -14, headD: [-6, 6], eyes: "closed",
    armL: { wrist: [400, 650], ctrl: [450, 860], hand: "mitten", angle: -100 },
    armR: { wrist: [460, 700], ctrl: [600, 900], hand: "mitten", angle: -130 },
    fx: [fx("zees", [880, 90], 1)],
  }),
  // Shh: a finger up in front of his face.
  shush: pose({
    tilt: 5, half: true, look: [0.05, 0.05],
    armR: { wrist: [730, 690], ctrl: [900, 860], hand: "point", angle: -96 },
    fx: [fx("lines", [880, 520], 1, -10, { spread: 28 })],
  }),
  dizzy: pose({
    lean: 6, tilt: 14, headD: [10, 0], eyes: "spiral",
    fx: [fx("orbit", [660, 150], 1), fx("star", [420, 160], 30, 10), fx("star", [900, 120], 26, -12), fx("star", [700, 215], 22, 20)],
  }),
  // Making pictures: the palette held out at his side, the brush in his other hand (moved by its loop).
  paint: pose({
    lean: 2, tilt: 3, look: [0.5, -0.2],
    armL: { wrist: [430, 836], ctrl: [480, 960], hand: "fist", angle: -150 },
    armR: { wrist: [900, 680], ctrl: [810, 840], hand: "fist" },
    props: { palette: 1, brush: 1 },
  }),
};

export const POSE_NAMES = Object.keys(POSES).filter(name => name !== "paint");
