// The jelly wobble: as the pointer comes onto a widget, the whole card
// wobbles like a gummy that's been prodded: squashed a touch flatter and
// wider, then taller and narrower, back and forth from its middle, dying
// away. A quick swipe in wobbles harder than a slow drift.
//
// The wobble is a damped spring's response to a tap (it starts from rest,
// peaks fast, rings a few times and dies away), sampled into keyframes.
// It's played on the individual scale property, so it stacks with
// anything animating the card's transform (the panel's open and close).
// Only for a real mouse or trackpad, and not with reduced motion.

const ok =
  matchMedia("(hover: hover) and (pointer: fine)").matches &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches;

const SQUASH = 0.04; // in height, at full strength
const BULGE = 0.025; // in width
const FREQ = 4.2; // Hz
const ZETA = 0.2; // damping ratio
const DURATION = 760; // ms, by when it has all but settled
const STEPS = 48;

// the spring's impulse response, normalised to peak at 1
const WAVE = (() => {
  const w = 2 * Math.PI * FREQ;
  const wd = w * Math.sqrt(1 - ZETA * ZETA);
  const xs = Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = (i / STEPS) * (DURATION / 1000);
    return Math.exp(-ZETA * w * t) * Math.sin(wd * t);
  });
  const peak = Math.max(...xs);
  return xs.map((x, i) => (i === STEPS ? 0 : x / peak));
})();

// how fast the pointer is going (px/ms), from its last few moves
let last = { x: 0, y: 0, t: 0 };
let speed = 0;
if (ok)
  addEventListener(
    "pointermove",
    (e) => {
      const dt = e.timeStamp - last.t;
      if (dt > 0) speed = Math.hypot(e.clientX - last.x, e.clientY - last.y) / dt;
      last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    },
    { passive: true }
  );

const playing = new WeakMap();

function poke(el) {
  if (playing.get(el)?.playState === "running") return;
  const strength = Math.min(1, 0.4 + speed * 0.5);
  const frames = WAVE.map((x) => ({ scale: `${1 + BULGE * strength * x} ${1 - SQUASH * strength * x}` }));
  playing.set(el, el.animate(frames, { duration: DURATION, easing: "linear" }));
}

// stop a widget's wobble (when it opens the panel, say)
export function still(el) {
  playing.get(el)?.cancel();
}

export function jelly(el) {
  if (!ok) return;
  // (not as one of WORK's small tiles: a wobble that size is too much)
  el.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && !el.classList.contains("is-tile") && poke(el));
  el.addEventListener("pointerdown", () => still(el));
}
