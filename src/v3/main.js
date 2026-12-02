// Entry for the home page (/): a vertical stack of widgets with WORK / PLAY tabs below.
import "@fontsource-variable/figtree";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/roboto-mono";
import { mountMagicChoc } from "../home/magic-choc.js";
import { mountCard } from "../card/card.js";
import { hakataFace } from "../card/hakata.js";
import { mountAnvil } from "../anvil/anvil.js";
import { mountSword } from "../sword/sword.js";
import { mountGizmo } from "../gizmo/gizmo.js";
import { openPanel, closePanel } from "./panel.js";
import { shaped, fitShape, unshaped } from "./shape.js";
import { jelly } from "./jelly.js";
import {
  SLATE_PANEL,
  mountSlatePanel,
  GIZMO_PANEL,
  mountGizmoPanel,
  ODDBOX_PANEL,
  mountOddboxPanel,
  CAST_PANEL,
  mountCastPanel,
} from "./work-panels.js";
import { keysEntry } from "./keys.js";
import { heatDotsEntry } from "./heat-dots.js";
import { agentCardsEntry } from "./agent-cards.js";
import { winErrorEntry } from "./win-error.js";
import { widgetDockEntry } from "./widget-dock.js";
import { bubbleWrapEntry, warmBubbleWrap } from "./bubble-wrap.js";
import { pluckBarEntry } from "./pluck-bar.js";

// On WORK, right under the about card: the live Gizmo 1, with no card
// behind it. The device, PTT bar and all, is exactly the widget's width.
// Its scene fits the device's bounding sphere into a square canvas
// (gizmo.js: MODEL_R, FILL 0.86), which leaves the device only 1/1.487 of
// the canvas's width (measured on screen), so it's zoomed in (fill) until
// the canvas need only be a touch wider than the widget, with a little
// room for the perspective. It sits 2.1% of its own width left of centre
// (the PTT bar sticks out on the left).
const GIZMO_CANVAS = 1.1; // canvas : widget width
const GIZMO_FILL = (0.86 * 1.487) / GIZMO_CANVAS;
const GIZMO_NUDGE = 0.021;
// Rendered at 1.5x the screen's resolution and scaled down by the browser,
// for crisp speaker holes and screen edges.
// No spinning it round: on hover it leans a little toward the pointer.
const GIZMO_TILT = { yaw: 0.22, pitch: 0.16 }; // radians, at the edges
const gizmoPixelRatio = () => {
  const dpr = devicePixelRatio || 1;
  return innerWidth <= 760 ? Math.min(1.35, dpr) : Math.min(2, dpr * 1.15);
};
function gizmoWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--bare";
  li.setAttribute("aria-label", "Oddware Gizmo 1, interactive 3D handheld device");
  li.style.setProperty("--r", 1.02);
  li.style.setProperty("--spill", GIZMO_CANVAS);
  li.style.setProperty("--nudge", GIZMO_NUDGE);
  return li;
}

// A card that opens the panel out of itself when clicked, with the
// pointer cursor to say so. onOpen gets the panel's contents once they're
// in, and may return a cleanup function run when the panel closes.
function opens(li, panel, onOpen) {
  li.classList.add("widget--opens");
  li.addEventListener("click", () => {
    let stop = null;
    openPanel(li, { ...panel, onClose: () => stop?.() });
    stop = onOpen?.(document.querySelector(".panel-body")) ?? null;
  });
}

function openGizmoPanel(li) {
  let stop = null;
  openPanel(li, { content: GIZMO_PANEL, label: "Oddware Gizmo 1", onClose: () => stop?.() });
  stop = mountGizmoPanel(document.querySelector(".panel-body"), gizmoPixelRatio());
}

// On WORK, under the Gizmo: Slate, a dark grey stone card (v3.css).
function slateWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--slate";
  li.style.setProperty("--r", 0.92);
  li.setAttribute("aria-label", "Slate");
  // the wordmark, centred
  li.innerHTML = `<div class="slate-intro">
    <span class="slate-card-wordmark" role="img" aria-label="Slate"></span>
  </div>`;
  opens(li, { content: SLATE_PANEL, label: "Slate" }, (body) => mountSlatePanel(body));
  return li;
}

// On WORK, above the about card: Oddbox Kids, its app's hero art filling the
// card, with the Oddbox wordmark over the sky.
function oddboxWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--oddbox";
  li.style.setProperty("--r", 1.02);
  li.setAttribute("aria-label", "Oddbox Kids");
  li.innerHTML = `<img class="oddbox-hero" src="/oddbox/episodes/hero.webp" alt="" draggable="false" />
    <span class="oddbox-wordmark" role="img" aria-label="Oddbox"><span>ODD</span><span>BOX</span></span>`;
  opens(li, { content: ODDBOX_PANEL, label: "Oddbox Kids" }, (body) => mountOddboxPanel(body));
  return li;
}

const CAST_MARK = `<path d="M 392 571 C 393 569, 398 568, 405 567 L 503 559 C 540 557, 590 556, 624 556 C 628 556, 630 555, 631 553 C 632 551, 629 549, 624 547 L 557 510 C 553 508, 551 504, 551 500 L 551 495 L 560 447 C 561 443, 563 440, 568 440 L 697 440 C 702 440, 704 443, 706 451 L 726 546 C 728 551, 731 555, 736 556 L 858 567 C 867 568, 872 572, 873 578 C 874 581, 873 585, 873 590 L 861 690 C 860 696, 856 700, 851 700 L 785 693 C 776 692, 771 693, 768 696 C 765 699, 765 702, 766 706 L 797 823 C 799 831, 796 835, 790 835 L 676 835 C 670 835, 666 831, 664 825 L 636 711 C 635 707, 633 705, 631 705 C 629 705, 628 708, 627 712 L 601 824 C 599 830, 596 833, 590 834 L 474 835 C 469 835, 466 832, 468 823 L 499 702 C 500 698, 498 695, 495 693 C 492 691, 487 692, 481 693 L 415 700 C 409 700, 405 697, 404 691 L 392 593 C 391 584, 390 576, 392 571 Z" />`;

// On WORK, under Slate: Cast, the woman in profile from its landing page's
// hero on its teal, with the Cast mark (as on the home page).
function castWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--cast";
  li.style.setProperty("--r", 1.1);
  li.setAttribute("aria-label", "Cast");
  li.innerHTML = `<img class="cast-hero" src="/images/cast/c1.webp" alt="" draggable="false" />
    <svg class="cast-mark" viewBox="390 440 484 395" fill="currentColor" role="img" aria-label="Cast">${CAST_MARK}</svg>`;
  opens(li, { content: CAST_PANEL, label: "Cast" }, (body) => mountCastPanel(body));
  return li;
}

// The PLAY tab: the live 3D pieces from the home page's slideshow, with no
// card behind them, each on a stage scaled (spill, a share of the
// column's width; square, but the wide tea scene's is wider, and its
// widget shorter) so the pieces look about the same size.
const PLAY_H = 1.25;
let face;
let choc; // the Magic Choc is made once and kept: it has no way to stop
const ICECREAM_PANEL = `
  <div class="icp">
    <iframe class="icp-frame" src="/icecream/" title="Magic Choc ice cream" allow="autoplay"></iframe>
    <header class="panel-title panel-float-title">
      <h2 class="panel-title-name">Magic Choc</h2>
      <span class="panel-title-meta">2026</span>
    </header>
  </div>`;

function openIcecreamPanel(li) {
  let frame;
  openPanel(li, {
    content: ICECREAM_PANEL,
    label: "Magic Choc",
    plain: true,
    onClose: () => frame?.remove(),
  });
  frame = document.querySelector(".panel-body .icp-frame");
  frame?.addEventListener(
    "load",
    () => frame.contentWindow?.addEventListener("keydown", (e) => e.key === "Escape" && closePanel()),
    { once: true }
  );
}

const CHEF_OKADA_SVG = `
<svg class="omurice-chef" data-mood="neutral" viewBox="0 0 220 240" aria-hidden="true">
  <g class="om-chef-body">
    <path d="M38 238 C40 196 70 178 110 178 C150 178 180 196 182 238 Z" fill="#fbf6ea" stroke="#17110c" stroke-width="5"/>
    <path d="M110 180 L110 238" stroke="#17110c" stroke-width="3"/>
    <circle cx="96" cy="204" r="4" fill="#17110c"/><circle cx="96" cy="224" r="4" fill="#17110c"/>
    <circle cx="124" cy="204" r="4" fill="#17110c"/><circle cx="124" cy="224" r="4" fill="#17110c"/>
    <path d="M86 178 L110 196 L134 178 L128 172 L110 182 L92 172 Z" fill="#b8322a" stroke="#17110c" stroke-width="4" stroke-linejoin="round"/>
  </g>
  <g class="om-chef-head">
    <path d="M62 86 C40 80 38 46 62 42 C64 18 96 10 108 28 C120 8 156 16 152 42 C178 44 178 82 156 86 Z" fill="#fbf6ea" stroke="#17110c" stroke-width="5" stroke-linejoin="round"/>
    <path d="M64 84 L156 84 L152 102 L68 102 Z" fill="#fbf6ea" stroke="#17110c" stroke-width="5" stroke-linejoin="round"/>
    <path d="M86 50 C88 62 86 72 84 82 M110 40 C112 56 112 70 110 82 M134 50 C134 62 136 72 138 82" stroke="#17110c" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="56" cy="134" rx="11" ry="14" fill="#f2d3b0" stroke="#17110c" stroke-width="5"/>
    <ellipse cx="164" cy="134" rx="11" ry="14" fill="#f2d3b0" stroke="#17110c" stroke-width="5"/>
    <path d="M60 104 C58 150 76 176 110 176 C144 176 162 150 160 104 Z" fill="#f2d3b0" stroke="#17110c" stroke-width="5" stroke-linejoin="round"/>
    <path class="om-brow-l" d="M78 112 C86 106 96 106 102 112" stroke="#17110c" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path class="om-brow-r" d="M118 112 C124 106 134 106 142 112" stroke="#17110c" stroke-width="6" fill="none" stroke-linecap="round"/>
    <g class="om-eyes">
      <ellipse cx="92" cy="128" rx="9" ry="14" fill="#fff" stroke="#17110c" stroke-width="4"/>
      <ellipse cx="128" cy="128" rx="9" ry="14" fill="#fff" stroke="#17110c" stroke-width="4"/>
      <g class="om-pupils">
        <path d="M93 124 m-5 0 a5 9 0 1 0 10 0 a5 9 0 1 0 -10 0 Z" fill="#17110c"/>
        <path d="M129 124 m-5 0 a5 9 0 1 0 10 0 a5 9 0 1 0 -10 0 Z" fill="#17110c"/>
        <path d="M95 118 l3 -2 l-1 5 Z M131 118 l3 -2 l-1 5 Z" fill="#fff"/>
      </g>
      <path class="om-lids" d="M82 124 C86 112 98 112 102 124 Z M118 124 C122 112 134 112 138 124 Z" fill="#f2d3b0" stroke="#17110c" stroke-width="3"/>
    </g>
    <ellipse cx="110" cy="146" rx="12" ry="9" fill="#17110c"/>
    <ellipse cx="106" cy="143" rx="4" ry="2.5" fill="#fff" opacity=".8"/>
    <path class="om-mouth om-m-neutral" d="M98 168 C104 171 116 171 122 168" stroke="#17110c" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path class="om-mouth om-m-happy" d="M90 162 C96 178 124 178 130 162 Z" fill="#7a1d18" stroke="#17110c" stroke-width="4" stroke-linejoin="round"/>
    <path d="M110 154 C100 150 88 152 80 160 C76 164 70 162 70 156 C72 166 86 168 96 162 C102 159 107 158 110 160 C113 158 118 159 124 162 C134 168 148 166 150 156 C150 162 144 164 140 160 C132 152 120 150 110 154 Z" fill="#17110c"/>
    <g class="om-fx-happy"><path d="M40 70 l6 6 m0 -6 l-6 6 M176 60 l6 6 m0 -6 l-6 6" stroke="#b8322a" stroke-width="4" stroke-linecap="round"/></g>
  </g>
</svg>`;

const OMURICE_PANEL = `
  <div class="omp">
    <iframe class="omp-frame" src="https://omu-rice.vercel.app" title="Omurice: The Hanjuku-tei Trial" allow="autoplay"></iframe>
    <header class="panel-title panel-float-title">
      <h2 class="panel-title-name">Omurice</h2>
      <a class="panel-title-meta" href="https://omu-rice.vercel.app" target="_blank" rel="noopener">omu-rice.vercel.app</a>
      <span class="panel-title-meta">2026</span>
    </header>
  </div>`;

function omuriceEntry() {
  const li = document.createElement("li");
  li.className = "widget widget--omurice widget--opens";
  li.style.setProperty("--r", 1.0);
  li.setAttribute("aria-label", "Omurice");
  li.innerHTML = `
    <div class="omurice-rays" aria-hidden="true"></div>
    <div class="omurice-stage">
      <div class="omurice-head">
        <span class="omurice-presents">Hanjuku-tei presents</span>
        <span class="omurice-wordmark">OMURICE</span>
      </div>
      <div class="omurice-chef-area">
        <span class="omurice-bubble">Next! You, the new cook?</span>
        ${CHEF_OKADA_SVG}
      </div>
    </div>`;
  li.addEventListener("click", () => {
    let frame;
    openPanel(li, {
      content: OMURICE_PANEL,
      label: "Omurice",
      plain: true,
      onClose: () => frame?.remove(),
    });
    frame = document.querySelector(".panel-body .omp-frame");
  });
  return {
    li,
    mount() {
      const svg = li.querySelector(".omurice-chef");
      const pupils = li.querySelector(".om-pupils");
      const blink = setInterval(() => {
        svg.classList.add("is-blink");
        setTimeout(() => svg.classList.remove("is-blink"), 130);
      }, 3600);
      const onMove = (e) => {
        const r = svg.getBoundingClientRect();
        if (!r.width) return;
        const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 240));
        const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.52)) / 240));
        pupils.setAttribute("transform", `translate(${(dx * 3).toFixed(2)} ${(dy * 2.5).toFixed(2)})`);
      };
      const onEnter = () => (svg.dataset.mood = "happy");
      const onLeave = () => (svg.dataset.mood = "neutral");
      addEventListener("pointermove", onMove, { passive: true });
      li.addEventListener("pointerenter", onEnter);
      li.addEventListener("pointerleave", onLeave);
      return () => {
        clearInterval(blink);
        removeEventListener("pointermove", onMove);
        li.removeEventListener("pointerenter", onEnter);
        li.removeEventListener("pointerleave", onLeave);
      };
    },
  };
}

const PLAY = [
  {
    aria: "Magic Choc ice cream",
    r: 1.32,
    mount(li) {
      if (!choc) {
        choc = document.createElement("a");
        choc.className = "live-choc";
        choc.href = "/icecream/";
        choc.setAttribute("aria-label", "Magic Choc ice cream");
        choc.innerHTML = `<img src="/images/play/magic-choc.webp" width="453" height="1104" alt="" /><canvas aria-hidden="true"></canvas>`;
        choc.addEventListener("click", (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          openIcecreamPanel(choc.closest("li"));
        });
        li.append(choc);
        mountMagicChoc(choc);
      } else li.append(choc);
    },
  },
  { aria: "Slate card, in Hakata-ori", smaller: true, spill: 1.55, aspect: 1.15, r: 0.79, mount: (li) => mountCard(stage(li), { face: (face ??= hakataFace()) }).destroy },
  { aria: "Amplified Anvil, ARC Raiders", smaller: true, spill: 1.4, r: 1.005, y: 0.006, mount: (li) => mountAnvil(stage(li)).destroy },
  { aria: "Demon-Destroyer Sword, Black Clover", smaller: true, spill: 1.3, r: 1.06, y: -0.01, mount: (li) => mountSword(stage(li)).destroy },
];
function stage(li) {
  const el = document.createElement("div");
  el.className = "play-stage";
  li.append(el);
  return el;
}
function playWidget(item) {
  const li = document.createElement("li");
  li.className = `widget widget--bare widget--play${item.smaller ? " widget--smaller" : ""}`;
  li.style.setProperty("--r", item.r ?? PLAY_H);
  li.style.setProperty("--spill", item.spill ?? 1);
  li.style.setProperty("--aspect", item.aspect ?? 1);
  li.style.setProperty("--y", item.y ?? 0);
  li.setAttribute("aria-label", item.aria);
  return li;
}

// A short about, in the middle of the list on both tabs; the page opens
// centred on it.
const ABOUT = `
  <div class="about">
    <span class="about-label">About</span>
    <p class="about-text">Jun Park is a generalist product designer from a small town in Sri Lanka, now in Seoul, building ODDWARE.</p>
    <button class="glass-btn" type="button">More</button>
  </div>`;

// MORE (or a click anywhere on the card) opens the panel out of it, with
// the full about from the home page, and where to find me.
const ABOUT_FULL = `
  <div class="panel-about">
    <span class="about-label">About</span>
    <div class="panel-about-text">
      <p>Hi, I'm Jun, a generalist product designer.</p>
      <p>I grew up in a small town in Sri Lanka and now live in Seoul.</p>
      <p>In 2023, I came to Seoul with just $210. I skipped classes and nearly got kicked out of uni to work at a pizzeria, all to fund ads for my dropshipping stores. My 5th store took off and that introduced me to a role leading growth at a consumer app, which we grew to over a million downloads and seven figures a year. Along the way, I realized what I loved most was designing and building products.</p>
      <p>Now I'm building <a href="https://oddware.xyz" target="_blank" rel="noopener">ODDWARE</a>, a product studio designing technology for a more playful, more human world.</p>
    </div>
    <nav class="panel-links" aria-label="Contact">
      <a class="glass-btn" href="mailto:parkjundk@gmail.com">Email</a>
      <a class="glass-btn" href="https://x.com/junpk13" target="_blank" rel="noopener">X</a>
      <a class="glass-btn" href="https://www.linkedin.com/in/junpk" target="_blank" rel="noopener">LinkedIn</a>
    </nav>
  </div>`;

function aboutWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--glass";
  li.style.setProperty("--r", 1.12);
  li.innerHTML = ABOUT;
  opens(li, { content: ABOUT_FULL, label: "About", compact: true });
  return li;
}

const stack = document.querySelector(".stack");
const tabs = document.querySelectorAll(".tab");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

const sharedAbout = aboutWidget();
shaped(sharedAbout);
jelly(sharedAbout);

let activeTab = null;
let mountedTab = null;
let switchToken = 0;
let tabAnims = [];
let unmounts = []; // stops the live pieces when the tab changes
let lazyObserver = null;
let stackGap = 0;

function syncGap() {
  stackGap = parseFloat(getComputedStyle(stack).rowGap) || 0;
}

function buildEntries(name) {
  if (name === "play") {
    const playItems = PLAY.map((item) => ({ li: playWidget(item), mount: item.mount }));
    const [choc, card, anvil, sword] = playItems;
    // Mixed up so 3D pieces and flat toys take turns. The about card stays
    // fourth, where it sits when switching over from WORK.
    const entries = [keysEntry(), anvil, heatDotsEntry(), sharedAbout, bubbleWrapEntry(), choc, winErrorEntry(), pluckBarEntry(), card, widgetDockEntry(), omuriceEntry(), sword, agentCardsEntry()];
    return entries.map((e) => (e.li ? e : { li: e }));
  }
  return [
    { li: oddboxWidget() },
    { li: sharedAbout },
    { li: gizmoWidget(), mount: (li) => mountGizmo(stage(li), { fill: GIZMO_FILL, pixelRatio: gizmoPixelRatio(), tilt: GIZMO_TILT, controls: ["ptt"], onDeviceClick: () => openGizmoPanel(li) }).destroy },
    { li: slateWidget() },
    { li: castWidget() },
  ];
}

function mountStaggered(entries, token) {
  lazyObserver?.disconnect();
  lazyObserver = null;

  const near = [];
  const deferred = new Map();
  const nearCutoff = innerHeight * 1.05;

  for (const e of entries) {
    if (!e.mount) continue;
    const r = e.li.getBoundingClientRect();
    const dist = Math.abs(r.top + r.height / 2 - innerHeight / 2);
    if (dist <= nearCutoff) near.push({ ...e, dist });
    else deferred.set(e.li, e);
  }
  near.sort((a, b) => a.dist - b.dist);

  const mountOne = (entry) => {
    if (token !== switchToken) return;
    const stop = entry.mount(entry.li);
    if (stop) unmounts.push(stop);
  };

  const next = () => {
    if (token !== switchToken || !near.length) return;
    mountOne(near.shift());
    if (near.length) requestAnimationFrame(next);
  };
  if (near.length) requestAnimationFrame(next);

  if (deferred.size) {
    lazyObserver = new IntersectionObserver(
      (hits) => {
        if (token !== switchToken) return;
        for (const hit of hits) {
          if (!hit.isIntersecting) continue;
          const entry = deferred.get(hit.target);
          if (!entry) continue;
          deferred.delete(hit.target);
          lazyObserver.unobserve(hit.target);
          mountOne(entry);
        }
        if (!deferred.size) {
          lazyObserver?.disconnect();
          lazyObserver = null;
        }
      },
      { rootMargin: "320px 0px" }
    );
    for (const li of deferred.keys()) lazyObserver.observe(li);
  }
}

async function show(name) {
  if (name === activeTab) return;
  const initial = activeTab === null;
  const dir = name === "play" ? 1 : -1;
  activeTab = name;
  const token = ++switchToken;

  for (const tab of tabs) tab.setAttribute("aria-selected", String(tab.dataset.tab === name));

  for (const a of tabAnims) a.cancel();
  tabAnims = [];

  if (mountedTab === name) {
    // reversed mid-exit before the DOM swapped: keep everything mounted
    return;
  }

  const aboutRect = sharedAbout.getBoundingClientRect();
  const anchorAbout = !initial && sharedAbout.isConnected && aboutRect.bottom > 80 && aboutRect.top < innerHeight - 80;

  if (!initial) {
    const outgoing = [...stack.children].filter((el) => !(anchorAbout && el === sharedAbout));
    const exitFrames = reduceMotion
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ transform: "none", opacity: 1 }, { transform: `translateX(${-dir * 32}px) scale(0.97)`, opacity: 0 }];
    const exitOpts = { duration: reduceMotion ? 110 : 140, easing: EASE_OUT, fill: "forwards" };
    tabAnims = outgoing.map((el) => el.animate(exitFrames, exitOpts));
    await Promise.all(tabAnims.map((a) => a.finished.catch(() => {})));
    if (token !== switchToken) return;
    for (const a of tabAnims) a.cancel();
    tabAnims = [];
  }

  lazyObserver?.disconnect();
  lazyObserver = null;
  for (const stop of unmounts) stop?.();
  unmounts = [];
  for (const li of stack.children) if (li !== sharedAbout) unshaped(li);

  const play = name === "play";
  mountedTab = name;
  const entries = buildEntries(name);
  for (const { li } of entries) {
    if (li !== sharedAbout && !li.classList.contains("widget--bare")) {
      shaped(li);
      jelly(li);
    }
  }
  stack.classList.toggle("stack--play", play);
  stack.replaceChildren(...entries.map((e) => e.li));
  syncGap();
  for (const { li } of entries) if (!li.classList.contains("widget--bare")) fitShape(li);

  if (anchorAbout) {
    const dy = sharedAbout.getBoundingClientRect().top - aboutRect.top;
    if (Math.abs(dy) > 0.5) scrollBy(0, dy);
  } else {
    sharedAbout.scrollIntoView({ block: "center" });
  }
  loop();

  if (!initial) {
    const entering = [...stack.children].filter((el) => !(anchorAbout && el === sharedAbout));
    const enterFrames = reduceMotion
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ transform: `translateX(${dir * 38}px) scale(0.96)`, opacity: 0 }, { transform: "none", opacity: 1 }];
    tabAnims = entering.map((el) => {
      const r = el.getBoundingClientRect();
      const dist = Math.abs(r.top + r.height / 2 - innerHeight / 2);
      const delay = reduceMotion ? 0 : Math.min(105, Math.round(dist / 260) * 35);
      return el.animate(enterFrames, {
        duration: reduceMotion ? 150 : 280,
        delay,
        easing: EASE_OUT,
        fill: "backwards",
      });
    });
  }

  mountStaggered(entries, token);
}

// warm up the woven card texture and bubble wrap sprites while idle so the first switch to PLAY is smooth
(window.requestIdleCallback ?? ((f) => setTimeout(f, innerWidth <= 760 ? 1600 : 400)))(() => {
  face ??= hakataFace();
  warmBubbleWrap();
});

// The list scrolls forever, both ways: as you near one end, widgets from
// the far end are moved over to it, and the page scrolls by just as much,
// so nothing on screen moves. (Moving a widget keeps its 3D piece running.)
const BUFFER = 160; // px kept past each edge of the screen
function loop() {
  const gap = stackGap;
  // too few widgets to fill the screen, both buffers and one more widget:
  // it can't wrap without showing the seam (or juggling the same widget
  // back and forth), so it just scrolls normally
  const kids = [...stack.children];
  if (kids.length < 2) return;
  const total = kids.at(-1).getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top;
  if (total < innerHeight + 2 * BUFFER + Math.max(...kids.map((k) => k.offsetHeight))) return;
  for (let moves = 0; moves < stack.children.length; moves++) {
    const first = stack.firstElementChild;
    const last = stack.lastElementChild;
    if (!first || first === last) return;
    if (last.getBoundingClientRect().bottom < innerHeight + BUFFER) {
      const h = first.offsetHeight + gap;
      stack.append(first);
      scrollBy(0, -h);
    } else if (first.getBoundingClientRect().top > -BUFFER) {
      const h = last.offsetHeight + gap;
      stack.prepend(last);
      scrollBy(0, h);
    } else return;
  }
}
addEventListener("scroll", loop, { passive: true });
addEventListener("resize", () => {
  syncGap();
  loop();
});

// always start on the about card on load, rather than where the last visit
// left off
history.scrollRestoration = "manual";

const BACKGROUNDS = [
  { id: "default", label: "Grey", theme: "#f1f1f1" },
  { id: "grid", label: "Drafting", theme: "#efeae0" },
  { id: "dark", label: "Obsidian", theme: "#121315" },
];
const bgBtn = document.querySelector(".note-dot");
const themeMeta = document.querySelector('meta[name="theme-color"]');
let bgIndex = 0;

function applyBackground(index) {
  bgIndex = ((index % BACKGROUNDS.length) + BACKGROUNDS.length) % BACKGROUNDS.length;
  const bg = BACKGROUNDS[bgIndex];
  if (bg.id === "default") document.documentElement.removeAttribute("data-bg");
  else document.documentElement.dataset.bg = bg.id;
  if (themeMeta) themeMeta.content = bg.theme;
  if (bgBtn) {
    const next = BACKGROUNDS[(bgIndex + 1) % BACKGROUNDS.length];
    bgBtn.setAttribute("aria-label", `Background: ${bg.label}. Switch to ${next.label}`);
  }
}

applyBackground(0);
bgBtn?.addEventListener("click", () => applyBackground(bgIndex + 1));

for (const tab of tabs) tab.addEventListener("click", () => show(tab.dataset.tab));
show("work");

// Arriving, the about card sits in the middle of the screen. One scroll at
// start isn't enough on phones: images and fonts land late, Safari's bars
// change the screen's height and Safari can move the page while it loads. So
// it's centred again as those settle, until the first touch, wheel or key.
let arrived = false;
const arrive = () => (arrived = true);
for (const type of ["touchstart", "pointerdown", "wheel", "keydown"]) addEventListener(type, arrive, { capture: true, passive: true, once: true });
function centreAbout() {
  if (arrived || activeTab !== "work" || !sharedAbout.isConnected) return;
  const box = sharedAbout.getBoundingClientRect();
  const visible = visualViewport?.height ?? innerHeight;
  const dy = box.top + box.height / 2 - visible / 2;
  if (Math.abs(dy) > 1) scrollBy(0, dy);
}
requestAnimationFrame(() => requestAnimationFrame(centreAbout));
addEventListener("load", centreAbout);
document.fonts?.ready.then(centreAbout);
visualViewport?.addEventListener("resize", centreAbout);
for (const ms of [300, 800, 1600]) setTimeout(centreAbout, ms);
setTimeout(arrive, 4000);
