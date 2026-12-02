// A landscape panel in the about card's grey glass (squircle, 3D bulge),
// that grows out of whatever opened it (the Gizmo) and shrinks back into
// it on close. Whoever opens it can fill it (openPanel's content).
//
// Opening: the panel is laid out once, at its final size, and only moved,
// scaled and faded (all on the GPU, nothing redrawn per frame): it starts
// at the widget's size and place, invisible, and springs out to the middle
// of the screen as it fades in, while the widget fades out and the page
// dims. Closing (the x, the backdrop, or Escape) happens in two beats:
// the panel shrinks away into nothing at the widget's centre, fading only
// as it vanishes; once it's quite gone, the widget pops back into place
// with a small spring. While it's open, the widget's contents are
// switched off (so the Gizmo stops rendering behind it).

import { shaped, fitShape, unshaped } from "./shape.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// A damped spring, as a CSS linear() easing: quick, with a slight overshoot.
function spring({ stiffness = 420, damping = 32, mass = 1 } = {}) {
  const dt = 1 / 120;
  const points = [];
  let x = 0;
  let v = 0;
  let t = 0;
  for (;;) {
    points.push(x);
    const a = (-stiffness * (x - 1) - damping * v) / mass;
    v += a * dt;
    x += v * dt;
    t += dt;
    if (t > 0.15 && Math.abs(x - 1) < 0.001 && Math.abs(v) < 0.02) break;
  }
  points.push(1);
  const step = Math.max(1, Math.round(points.length / 50));
  const kept = points.filter((_, i) => i % step === 0 || i === points.length - 1);
  return { easing: `linear(${kept.map((p) => +p.toFixed(4)).join(", ")})`, duration: Math.round(t * 1000) };
}
const SPRING = CSS.supports("animation-timing-function", "linear(0, 1)")
  ? spring()
  : { easing: "cubic-bezier(0.2, 0.9, 0.2, 1)", duration: 380 };
// closing: the shrink into nothing (slow to start, then away), and the
// widget's springy return once the panel has gone
const SHRINK = { easing: "cubic-bezier(0.5, 0, 0.75, 0)", duration: 320 };
const LINEAR = CSS.supports("animation-timing-function", "linear(0, 1)");
const SETTLE = LINEAR ? spring({ stiffness: 340, damping: 17 }) : { easing: "cubic-bezier(0.34, 1.4, 0.64, 1)", duration: 420 };

let backdrop;
let panel;
let source; // the widget it grew out of
let open = false;
let activeCompact = false;
let activePlain = false;
let cleanup = null; // the opener's onClose, run once the panel is gone
let running = []; // the animations under way, so a quick reopen can cut in

function build() {
  backdrop = document.createElement("div");
  backdrop.className = "panel-backdrop";
  panel = document.createElement("div");
  panel.className = "panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.tabIndex = -1;
  panel.innerHTML = `
    <div class="panel-body"></div>
    <button class="panel-close" type="button" aria-label="Close">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>`;
  panel.hidden = backdrop.hidden = true;
  document.body.append(backdrop, panel);
  shaped(panel, { short: true });
  backdrop.addEventListener("click", closePanel);
  panel.querySelector(".panel-close").addEventListener("click", closePanel);
  addEventListener("keydown", (e) => e.key === "Escape" && open && closePanel());
  const onResize = () => {
    if (!open) return;
    layout(activeCompact);
    if (!activePlain) fitShape(panel);
  };
  addEventListener("resize", onResize);
  visualViewport?.addEventListener("resize", onResize);
}

// where the panel settles: centred, landscape (16:10), and as large as
// fits comfortably
const ASPECT = 10 / 16;
function layout(compact = false) {
  const vw = innerWidth;
  const vh = Math.round(visualViewport?.height ?? innerHeight);
  let w;
  let h;
  if (compact) {
    w = Math.min(720, vw - (vw <= 760 ? 20 : 28));
    h = Math.min(vh - (vw <= 760 ? 32 : 40), vw <= 760 ? 680 : Math.round(w * 0.8));
  } else {
    w = Math.min(1400, vw - (vw <= 760 ? 16 : 20));
    if (vw <= 760) {
      h = Math.min(vh - 28, Math.round(vh * 0.9));
    } else {
      h = w * ASPECT;
      if (h > vh * 0.94) {
        h = vh * 0.94;
        w = h / ASPECT;
      }
    }
  }
  Object.assign(panel.style, {
    left: `${(vw - w) / 2}px`,
    top: `${(vh - h) / 2}px`,
    width: `${w}px`,
    height: `${h}px`,
  });
}

// the transform that puts the panel (at its final size) over rect: the
// same centre, scaled evenly to its width (or, with fit, to fit inside it)
function over(rect, fit = false) {
  const p = panel.getBoundingClientRect();
  const dx = rect.left + rect.width / 2 - (p.left + p.width / 2);
  const dy = rect.top + rect.height / 2 - (p.top + p.height / 2);
  const k = fit ? Math.min(rect.width / p.width, rect.height / p.height) : rect.width / p.width;
  return `translate(${dx}px, ${dy}px) scale(${k})`;
}

const stop = () => {
  for (const a of running) a.cancel();
  running = [];
};
// the widget's contents off (or back on) while the panel covers it
const sourceContents = (on) => {
  for (const el of source.children) el.style.display = on ? "" : "none";
};

// content: the panel's HTML (empty if none); label: its name for screen
// readers; onClose: called once it has closed and gone (to stop anything
// live the opener started in it)
export function openPanel(from, { content = "", label = "", plain = false, compact = false, onClose } = {}) {
  if (open) return;
  if (!panel) build();
  cleanup?.();
  cleanup = onClose ?? null;
  panel.classList.toggle("panel--plain", plain);
  panel.classList.toggle("panel--compact", compact);
  panel.querySelector(".panel-body").innerHTML = content;
  if (label) panel.setAttribute("aria-label", label);
  else panel.removeAttribute("aria-label");
  stop();
  if (source && source !== from) sourceContents(true);
  open = true;
  activeCompact = compact;
  activePlain = plain;
  source = from;
  panel.hidden = backdrop.hidden = false;
  layout(compact);
  if (plain) {
    unshaped(panel);
    panel.style.clipPath = "";
  } else {
    shaped(panel, { short: true });
    fitShape(panel);
  }
  document.documentElement.classList.add("panel-open");
  // focus the panel itself (not its x, which a stray Enter would press)
  panel.focus({ preventScroll: true });

  const fade = (el, frames, opts) => running.push(el.animate(frames, opts));
  if (reduceMotion) {
    fade(panel, [{ opacity: 0 }, { opacity: 1 }], 160);
    fade(backdrop, [{ opacity: 0 }, { opacity: 1 }], 160);
    sourceContents(false);
    return;
  }
  const start = over(from.getBoundingClientRect());
  fade(panel, [{ transform: start, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: "none", opacity: 1 }], SPRING);
  fade(backdrop, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
  const out = from.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "ease-out", fill: "forwards" });
  running.push(out);
  out.finished.then(() => open && source === from && sourceContents(false), () => {});
}

export function closePanel() {
  if (!open) return;
  open = false;
  stop();
  sourceContents(true);
  const done = () => {
    panel.hidden = backdrop.hidden = true;
    document.documentElement.classList.remove("panel-open");
    cleanup?.();
    cleanup = null;
  };
  const fade = (el, frames, opts) => {
    const a = el.animate(frames, opts);
    running.push(a);
    return a;
  };
  if (reduceMotion) {
    fade(panel, [{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" }).finished.then(done, () => {});
    fade(backdrop, [{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" });
    return;
  }
  // 1. the shrink: away into nothing at the widget's centre, fading only
  // in the last stretch
  const r = source.getBoundingClientRect();
  const point = { left: r.left + r.width / 2, top: r.top + r.height / 2, width: 0.001, height: 0.001 };
  const shrink = fade(
    panel,
    [{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: over(point), opacity: 0 }],
    { ...SHRINK, fill: "forwards" }
  );
  const lift = fade(backdrop, [{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK.duration, easing: "ease-out", fill: "forwards" });
  shrink.finished.then(() => {
    done();
    shrink.cancel();
    lift.cancel();
  }, () => {});
  // 2. once it's gone: the widget pops back in. Until then it waits,
  // invisible (the animation's backwards fill), its Gizmo already drawing
  // again so it's ready the moment it shows.
  fade(source, [{ opacity: 0, transform: "scale(0.9)" }, { opacity: 1, offset: 0.3 }, { opacity: 1, transform: "none" }], {
    ...SETTLE,
    delay: SHRINK.duration,
    fill: "backwards",
  });
}
