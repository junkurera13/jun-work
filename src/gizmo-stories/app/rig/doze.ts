// Dozing off on his feet, as timed keyframes the rig plays over his standing pose.
// "nod": heavy lids he fights, his head sinking, a slow lean that suddenly tips him
// forward, and he jolts awake with a hop and shakes his head hard. "sleep": the same
// drift, then he settles upright with his eyes shut, exactly his drawn sleeping frame.
// The client times his rest with the same lengths (tell-client.ts).

export type DozeKind = "nod" | "sleep";

/** What the doze adds to his standing pose at one moment. */
export type Doze = {
  /** Eyelids: 0 open, 1 shut. */
  lid: number;
  /** His head moved (world units; +y is down, into his chest) and tilted (degrees). */
  headX: number;
  headY: number;
  tilt: number;
  /** His body leaned (degrees) and lifted (+ up, - sagging). */
  lean: number;
  lift: number;
  /** Tipping forward towards you, 0 .. 1 (negative: springing back). */
  pitch: number;
  /** Where his eyes look, and how big his pupils are (1 as drawn; small when startled). */
  lookX: number;
  pupil: number;
  /** How hard he is shaking his head, 0 .. 1. */
  shake: number;
};

type Key = [seconds: number, values: Partial<Doze>, ease?: "in" | "out" | "linear"];

const REST: Doze = { lid: 0, headX: 0, headY: 0, tilt: 0, lean: 0, lift: 0, pitch: 0, lookX: 0, pupil: 1, shake: 0 };

const NOD: Key[] = [
  [0, {}],
  // Heavy lids, a slow blink, and he fights to keep them open.
  [1.2, { lid: 0.35, headY: 4 }],
  [1.7, { lid: 0.92 }],
  [2.1, { lid: 0.4 }],
  [3.5, { lid: 0.62, headY: 10, tilt: 4, lean: 1.5 }],
  [4.3, { lid: 0.88 }],
  [4.65, { lid: 0.28, headY: 3, tilt: 1 }, "out"],
  // Losing the fight: eyes shut, head sinking, a slow sag. He keeps his size until he tips.
  [6.1, { lid: 0.72, headY: 12, tilt: 5, lean: 2 }],
  [7.3, { lid: 1, headY: 20, tilt: 7, lean: 2.5, lift: -4 }],
  [8.7, { headY: 27, tilt: 8, lift: -8 }],
  [9.3, { headY: 23 }],
  [10.05, { headY: 31, lift: -10 }],
  // He tips forward...
  [10.6, { headY: 46, tilt: 12, lean: 6, lift: -26, pitch: 1 }, "in"],
  // ...and jolts awake: a hop back, eyes wide, pupils small.
  [10.8, { lid: 0, headY: -10, tilt: -4, lean: -2, lift: 34, pitch: -0.18, pupil: 0.55 }, "out"],
  [11.0, { headY: 0, tilt: 0, lean: 0, lift: 0, pitch: 0 }],
  // A quick, hard head shake to wake up.
  [11.05, { shake: 1 }, "out"],
  [11.85, { shake: 0.65 }],
  [12.3, { shake: 0, pupil: 0.8, lookX: -0.15 }],
  // A dazed look round, a blink, and he is himself again.
  [12.8, { lookX: 0.12 }],
  [13.25, { lookX: 0, pupil: 1, lid: 0 }],
  [13.38, { lid: 1 }, "linear"],
  [13.52, { lid: 0 }, "linear"],
  [13.9, {}],
];

const SLEEP: Key[] = [
  [0, {}],
  [1.4, { lid: 0.4, headY: 4 }],
  [2.0, { lid: 0.86 }],
  [2.5, { lid: 0.45 }],
  [4.0, { lid: 0.7, headY: 10, tilt: 4, lean: 1.5 }],
  [5.4, { lid: 0.95, headY: 16, tilt: 6, lift: -4 }],
  [6.2, { lid: 0.6 }],
  // Falling asleep he only droops: never squashed or stretched, so he stays exactly his size.
  [7.4, { lid: 1, headY: 22, tilt: 7, lean: 2, lift: -6 }],
  [8.6, { headY: 27 }],
  [9.4, { headY: 20 }],
  // A deep breath as he settles, upright, fast asleep: exactly his drawn sleeping frame.
  [10.7, { headY: 6, tilt: 2, lean: 0.5, lift: 4 }],
  [12.0, { lid: 1, headY: 0, tilt: 0, lean: 0, lift: 0 }],
];

const KEYS: Record<DozeKind, Key[]> = { nod: NOD, sleep: SLEEP };

/** How long each doze lasts (ms): the client times his rest by these. */
export const NOD_MS = NOD[NOD.length - 1][0] * 1000;
export const SLEEP_MS = SLEEP[SLEEP.length - 1][0] * 1000;

const ease = (k: number, kind: Key[2]) => {
  if (kind === "linear") return k;
  if (kind === "in") return k * k * k;
  if (kind === "out") return 1 - (1 - k) ** 3;
  return k * k * (3 - 2 * k);
};

/** One channel through every key: a value a key leaves out holds until a key changes it. */
function channel(keys: Key[], name: keyof Doze): [number, number, Key[2]][] {
  let value = REST[name];
  return keys.map(([at, values, kind]) => {
    if (values[name] !== undefined) value = values[name] as number;
    return [at, value, kind];
  });
}

const CHANNELS = Object.fromEntries((["nod", "sleep"] as DozeKind[]).map(kind => [
  kind, Object.fromEntries((Object.keys(REST) as (keyof Doze)[]).map(name => [name, channel(KEYS[kind], name)])),
])) as Record<DozeKind, Record<keyof Doze, [number, number, Key[2]][]>>;

/** The doze at this many seconds in; past its end, where it ends. */
export function dozeAt(kind: DozeKind, seconds: number, still = false): Doze {
  const out = { ...REST };
  for (const name of Object.keys(REST) as (keyof Doze)[]) {
    const keys = CHANNELS[kind][name];
    let value = keys[keys.length - 1][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, kind1] = keys[i];
      if (seconds <= t1) {
        const [t0, v0] = keys[i - 1];
        const k = t1 > t0 ? Math.min(1, Math.max(0, (seconds - t0) / (t1 - t0))) : 1;
        value = v0 + (v1 - v0) * ease(k, kind1);
        break;
      }
    }
    out[name] = value;
  }
  if (still) {
    // Reduced motion: only his eyelids move; he never tips, hops or shakes.
    return { ...REST, lid: out.lid };
  }
  return out;
}

/** The head shake itself: a fast side to side, scaled by how hard (shake). */
export function shakeAt(seconds: number, shake: number): { tilt: number; headX: number } {
  if (shake <= 0) return { tilt: 0, headX: 0 };
  const phase = 2 * Math.PI * 7 * seconds;
  return { tilt: 15 * shake * Math.sin(phase), headX: 14 * shake * Math.sin(phase + 0.4) };
}
