// Two living pieces from the Gizmo project for its panel, drawn from the
// same sprite sheets and timings as the device's own screen (gizmo/screen.js):
//   bootScreen: the real power-on flipbook (the ODD/ITY hands), looping,
//     with the boot chime when clicked
//   liveGizmo: Gizmo himself, blinking now and then, and cupping his ear
//     to listen while the pointer is on him
// Each is a sprite sheet shown a frame at a time (background-position), and
// returns a stop().

import {
  BOOT_SLOTS,
  BOOT_PERIOD_MS,
  BOOT_CHIME_AT_MS,
  BLINK_STEPS,
  LISTEN_SLOTS,
  ACTION_PERIOD_MS,
} from "../gizmo/screen.js";
import { playBootChime, preloadBootChime } from "../gizmo/sound.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function sprite(el, src, cols, rows) {
  el.style.backgroundImage = `url("${src}")`;
  el.style.backgroundSize = `${cols * 100}% ${rows * 100}%`;
  return (f) => {
    el.style.backgroundPosition = `${((f % cols) / (cols - 1)) * 100}% ${(Math.floor(f / cols) / (rows - 1)) * 100}%`;
  };
}

const BOOT_HOLD_MS = 2200; // on ODDITY, before it plays again

export function bootScreen(el) {
  const show = sprite(el, "/gizmo/boot-sheet.webp", 5, 3);
  const last = BOOT_SLOTS.at(-1);
  if (reduceMotion) {
    show(last);
    return () => {};
  }
  let timer = 0;
  let chime = 0;
  const play = (step = 0) => {
    show(BOOT_SLOTS[step]);
    timer = step < BOOT_SLOTS.length - 1 ? setTimeout(play, BOOT_PERIOD_MS, step + 1) : setTimeout(play, BOOT_HOLD_MS, 0);
  };
  const restart = () => {
    clearTimeout(timer);
    clearTimeout(chime);
    play(0);
    chime = setTimeout(playBootChime, BOOT_CHIME_AT_MS);
  };
  preloadBootChime();
  const click = () => restart();
  el.addEventListener("click", click);
  play(0);
  return () => {
    clearTimeout(timer);
    clearTimeout(chime);
    el.removeEventListener("click", click);
  };
}

export function liveGizmo(el) {
  const show = sprite(el, "/gizmo/gizmo-sheet.webp", 4, 3);
  show(0);
  if (reduceMotion) return () => {};
  let timer = 0;
  let listening = false;
  const blink = () => {
    for (const [f, at] of BLINK_STEPS) timer = setTimeout(() => !listening && show(f), at);
    timer = setTimeout(blink, 2600 + Math.random() * 3400);
  };
  const listen = (step = 0) => {
    listening = true;
    clearTimeout(timer);
    show(LISTEN_SLOTS[step]);
    if (step < LISTEN_SLOTS.length - 1) timer = setTimeout(listen, ACTION_PERIOD_MS, step + 1);
  };
  const rest = () => {
    listening = false;
    clearTimeout(timer);
    show(0);
    timer = setTimeout(blink, 1200);
  };
  // hover with a mouse; on touch, a tap toggles it
  const enter = (e) => e.pointerType === "mouse" && listen();
  const leave = (e) => e.pointerType === "mouse" && rest();
  const tap = (e) => e.pointerType !== "mouse" && (listening ? rest() : listen());
  el.addEventListener("pointerenter", enter);
  el.addEventListener("pointerleave", leave);
  el.addEventListener("click", tap);
  timer = setTimeout(blink, 1500);
  return () => {
    clearTimeout(timer);
    el.removeEventListener("pointerenter", enter);
    el.removeEventListener("pointerleave", leave);
    el.removeEventListener("click", tap);
  };
}
