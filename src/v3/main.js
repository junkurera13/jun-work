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
// (work-panels.js still loads the panels' fonts and styles' assets)
import "./work-panels.js";
import { keysEntry, prepareKeys } from "./keys.js";
import { heatDotsEntry } from "./heat-dots.js";
import { agentCardsEntry } from "./agent-cards.js";
import { winErrorEntry } from "./win-error.js";
import { widgetDockEntry } from "./widget-dock.js";
import { bubbleWrapEntry, warmBubbleWrap } from "./bubble-wrap.js";
import { pluckBarEntry } from "./pluck-bar.js";
import { workPage, mountProject } from "./work-page.js";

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

// A WORK project's card: clicked in the row, it picks that project and
// scrolls WORK down into it (the cards shrink into tiles and its page rises
// in: see openProject, by updateShrink); in the vertical list (a phone's),
// where there's no room for a strip of tiles, it opens a panel out of itself
// with the project's page in it, and an x. The pointer cursor says so.
function project(li) {
  li.classList.add("widget--opens");
  li.addEventListener("click", () => openWork(li));
}
function openWork(li) {
  if (row) return openProject(li);
  let stop = null;
  openPanel(li, { label: li.getAttribute("aria-label") ?? "", onClose: () => stop?.() });
  stop = mountProject(document.querySelector(".panel-body"), li, gizmoPixelRatio());
}

// On WORK, under the Gizmo: Slate, a dark grey stone card (v3.css).
function slateWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--slate";
  li.style.setProperty("--r", 0.92);
  li.setAttribute("aria-label", "Slate");
  // Slate v2's open-bracket wordmark, centred
  li.innerHTML = `<div class="slate-intro">
    <span class="slate-v2-mark" role="img" aria-label="Slate"><span>slate</span></span>
  </div>`;
  project(li);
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
  project(li);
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
  project(li);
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
const phone = matchMedia("(max-width: 760px)");
const inGrid = () => stack.classList.contains("stack--grid");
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
let pendingMounts = new Map(); // widgets waiting to come near the screen before mounting
const stops = new WeakMap(); // each mounted widget's stop
let repeats = []; // copies of the list the row adds when it's too short to loop
const slots = new WeakMap(); // each widget's place in its tab's list, copies included
let stackGap = 0;

// The list runs down the page or across it (the layout button). These
// say which way, so the endless wrap, the lazy mounts and the centring
// all follow it. Down, the window scrolls; across, the list scrolls itself.
// the page starts in whichever layout index.html sets (the row; on a phone,
// the vertical list)
let row = document.documentElement.dataset.layout === "row";
const along = (r) => (row ? { start: r.left, end: r.right, mid: r.left + r.width / 2 } : { start: r.top, end: r.bottom, mid: r.top + r.height / 2 });
const viewLength = () => (row ? innerWidth : innerHeight);
const lengthOf = (el) => {
  if (!row) return el.offsetHeight;
  const style = getComputedStyle(el); // across, PLAY pieces carry side margins for their spill
  return el.offsetWidth + parseFloat(style.marginLeft) + parseFloat(style.marginRight);
};
const scrollAlong = (d) => (row ? stack.scrollBy({ left: d, behavior: "instant" }) : scrollBy({ top: d, behavior: "instant" }));
// (in the row, only sideways: the page's own scroll there shrinks WORK)
const centreOn = (el) => el.scrollIntoView({ block: row ? "nearest" : "center", inline: "center", behavior: "instant" });
// Put a widget in place, let the endless wrap fill in around it, and put it
// in place again. Near the start of a fresh list the first go can't scroll
// far enough back (the scroll stops at 0) and the wrap keeps whatever offset
// that left, so without the second go the widget sits off-centre.
function settle(place) {
  place();
  loop();
  place();
  loop();
}

function syncGap() {
  const style = getComputedStyle(stack);
  stackGap = parseFloat(row ? style.columnGap : style.rowGap) || 0;
}

function buildEntries(name) {
  if (name === "play") {
    const playItems = PLAY.map((item) => ({ li: playWidget(item), mount: item.mount }));
    const [choc, card, anvil, sword] = playItems;
    // All at once in a grid that fits the screen (no about card), mixed up
    // so 3D pieces and flat toys take turns.
    const entries = [keysEntry(), anvil, heatDotsEntry(), bubbleWrapEntry(), choc, winErrorEntry(), pluckBarEntry(), card, widgetDockEntry(), omuriceEntry(), sword, agentCardsEntry()];
    return entries.map((e) => (e.li ? e : { li: e }));
  }
  return [
    { li: gizmoWidget(), mount: (li) => mountGizmo(stage(li), { fill: GIZMO_FILL, pixelRatio: gizmoPixelRatio(), tilt: GIZMO_TILT, controls: ["ptt"], onDeviceClick: () => openWork(li) }).destroy },
    { li: sharedAbout },
    { li: oddboxWidget() },
    { li: castWidget() },
    { li: slateWidget() },
  ];
}

function mountStaggered(entries, token) {
  lazyObserver?.disconnect();
  lazyObserver = null;

  const near = [];
  const deferred = new Map();
  pendingMounts = deferred;
  const nearCutoff = viewLength() * 1.05;

  for (const e of entries) {
    if (!e.mount) continue;
    const dist = Math.abs(along(e.li.getBoundingClientRect()).mid - viewLength() / 2);
    if (dist <= nearCutoff) near.push({ ...e, dist });
    else deferred.set(e.li, e);
  }
  near.sort((a, b) => a.dist - b.dist);

  const mountOne = (entry) => {
    if (token !== switchToken) return;
    const stop = entry.mount(entry.li);
    if (stop) {
      unmounts.push(stop);
      stops.set(entry.li, stop);
    }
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
      // across, the list clips its own widgets, so it is the root to watch
      row ? { root: stack, rootMargin: "0px 320px" } : { rootMargin: "320px 0px" }
    );
    for (const li of deferred.keys()) lazyObserver.observe(li);
  }
}

async function show(name) {
  if (name === activeTab) return;
  const initial = activeTab === null;
  const order = [...tabs].map((t) => t.dataset.tab);
  const dir = order.indexOf(name) > order.indexOf(activeTab) ? 1 : -1;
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
  const aboutSpan = along(aboutRect);
  // leaving WORK scrolled down (its cards as tiles, a project's page in)
  const shrunk = shrinkP > 0;
  const anchorAbout = !initial && !shrunk && sharedAbout.isConnected && aboutSpan.end > 80 && aboutSpan.start < viewLength() - 80;
  // tabs slide sideways in the column and up and down in the row
  const slide = (px) => (row ? `translateY(${px}px)` : `translateX(${px}px)`);

  if (!initial) {
    const outgoing = [...stack.children].filter((el) => !(anchorAbout && el === sharedAbout));
    // as tiles, the cards hold their place (their transform is what makes
    // them tiles: a slide would put them back in the row for a moment) and
    // fade out with the project's page
    if (shrunk) outgoing.push(document.querySelector(".work-page"));
    const exitFrames =
      reduceMotion || shrunk
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ transform: "none", opacity: 1 }, { transform: `${slide(-dir * 32)} scale(0.97)`, opacity: 0 }];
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
  // PLAY is a grid that fits the screen, except on a phone, where every
  // piece would be too small to play with: there it's a list, like WORK's
  stack.classList.toggle("stack--grid", play && !phone.matches);
  document.documentElement.dataset.tab = name;
  if (shrinkP > 0) clearShrink();
  shrinkP = 0;
  // the next tab starts at the top (WORK's page was scrolled down)
  if (shrunk) scrollTo(0, 0);
  stack.replaceChildren(...entries.map((e) => e.li));
  entries.forEach((e, i) => slots.set(e.li, i));
  sizeGrid();
  repeats = [];
  syncGap();
  for (const { li } of entries) if (!li.classList.contains("widget--bare")) fitShape(li);
  entries.push(...fillRow());

  // PLAY's list has no about card: it opens on its first piece
  const opener = sharedAbout.isConnected ? sharedAbout : stack.firstElementChild;
  settle(() => {
    if (!anchorAbout) return opener && centreOn(opener);
    const d = along(sharedAbout.getBoundingClientRect()).start - aboutSpan.start;
    if (Math.abs(d) > 0.5) scrollAlong(d);
  });

  if (!initial) {
    const entering = [...stack.children].filter((el) => !(anchorAbout && el === sharedAbout));
    const enterFrames = reduceMotion
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ transform: `${slide(dir * 38)} scale(0.96)`, opacity: 0 }, { transform: "none", opacity: 1 }];
    tabAnims = entering.map((el) => {
      const dist = Math.abs(along(el.getBoundingClientRect()).mid - viewLength() / 2);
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
  // the ice cream's still, so it's there the moment PLAY first opens
  new Image().src = "/images/play/magic-choc.webp";
  // and the keys' 3D scene (three.js, its studio light), the slowest to build
  prepareKeys();
});

// The list scrolls forever, both ways: as you near one end, widgets from
// the far end are moved over to it, and the page scrolls by just as much,
// so nothing on screen moves. (Moving a widget keeps its 3D piece running.)
const BUFFER = 160; // px kept past each edge of the screen
// PLAY's grid: as many across as fit the screen's shape, and one zoom
// for every widget so the tallest fits its cell. Widgets are measured at
// their own size (--col wide, --r of that tall); the 3D pieces' stages
// spill past that, but mostly as empty canvas.
// the 3D pieces' boxes are 1.25 tall (PLAY_H), but what's drawn in them is
// shorter, so a row is fitted to a little over a square
const TALLEST = 1.05;
function sizeGrid() {
  if (!inGrid()) return;
  const n = stack.children.length;
  const portrait = innerHeight > innerWidth;
  const cols = portrait ? 3 : Math.min(4, n);
  const rows = Math.ceil(n / cols);
  // shifted up a little into the room the hidden note buttons leave; the
  // rows keep the same height, so nothing changes size
  const padTop = portrait ? 96 : 112;
  const padBottom = portrait ? 104 : 104;
  const padX = portrait ? 12 : 48;
  const col = Math.min(380, innerWidth - 32); // --col (v3.css), unzoomed
  const cellW = (innerWidth - 2 * padX) / cols;
  const cellH = (innerHeight - padTop - padBottom) / rows;
  const zoom = Math.min((cellW / col) * 0.92, cellH / (col * TALLEST));
  const vars = { "--grid-cols": cols, "--grid-rows": rows, "--grid-zoom": zoom.toFixed(3), "--grid-pad-top": `${padTop}px`, "--grid-pad-bottom": `${padBottom}px`, "--grid-pad-x": `${padX}px` };
  for (const [k, v] of Object.entries(vars)) stack.style.setProperty(k, v);
}

function canLoop() {
  if (inGrid()) return false; // the grid fits the screen: nothing to wrap
  const kids = [...stack.children];
  if (kids.length < 2) return false;
  const total = along(kids.at(-1).getBoundingClientRect()).end - along(kids[0].getBoundingClientRect()).start;
  return total >= viewLength() + 2 * BUFFER + Math.max(...kids.map(lengthOf));
}

// Across, WORK's few cards don't reach past both sides of a wide screen,
// so they couldn't loop: the row adds whole copies of the list (with its
// own about card) until they do. Returns the new entries, to be mounted.
function fillRow() {
  const added = [];
  for (let sets = 0; row && activeTab && !inGrid() && !canLoop() && sets < 4; sets++) {
    const fresh = buildEntries(activeTab).map((e) => (e.li === sharedAbout ? { li: aboutWidget() } : e));
    fresh.forEach((e, i) => slots.set(e.li, i));
    // the endless wrap has usually turned the list round by now, so the
    // copy starts where the list does: the order runs on unbroken across
    // the join, with no widget twice in a row
    const turn = slots.get(stack.firstElementChild) ?? 0;
    const copy = [...fresh.slice(turn), ...fresh.slice(0, turn)];
    for (const { li } of copy) {
      if (!li.classList.contains("widget--bare")) {
        shaped(li);
        jelly(li);
      }
    }
    stack.append(...copy.map((e) => e.li));
    for (const { li } of copy) if (!li.classList.contains("widget--bare")) fitShape(li);
    repeats.push(...copy.map((e) => e.li));
    added.push(...copy);
  }
  return added;
}

function dropRepeats() {
  for (const li of repeats) {
    stops.get(li)?.();
    pendingMounts.delete(li);
    lazyObserver?.unobserve(li);
    unshaped(li);
    li.remove();
  }
  repeats = [];
}

function loop() {
  const gap = stackGap;
  // too few widgets to fill the screen, both buffers and one more widget:
  // it can't wrap without showing the seam (or juggling the same widget
  // back and forth), so it just scrolls normally
  if (shrinkP > 0 || !canLoop()) return;
  const view = viewLength();
  for (let moves = 0; moves < stack.children.length; moves++) {
    const first = stack.firstElementChild;
    const last = stack.lastElementChild;
    if (!first || first === last) return;
    if (along(last.getBoundingClientRect()).end < view + BUFFER) {
      const h = lengthOf(first) + gap;
      stack.append(first);
      scrollAlong(-h);
    } else if (along(first.getBoundingClientRect()).start > -BUFFER) {
      const h = lengthOf(last) + gap;
      stack.prepend(last);
      scrollAlong(h);
    } else return;
  }
}
addEventListener("scroll", loop, { passive: true });
stack.addEventListener("scroll", loop, { passive: true });
// across, a mouse wheel's up and down turns into left and right
stack.addEventListener(
  "wheel",
  (e) => {
    // on WORK, up and down scroll the page (it shrinks the cards into tiles)
    if (!row || activeTab === "work" || e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerWidth : 1;
    stack.scrollBy({ left: e.deltaY * unit, behavior: "instant" });
  },
  { passive: false }
);
// turning a tablet or resizing past a phone's width: PLAY is built again,
// as a grid or a list to suit
phone.addEventListener("change", () => {
  if (activeTab !== "play") return;
  activeTab = mountedTab = null;
  show("play");
});
addEventListener("resize", () => {
  syncGap();
  sizeGrid();
  const added = fillRow();
  if (added.length) mountStaggered([...pendingMounts.values(), ...added], switchToken);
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

// The layout button: the list down the page (column) or across it (row).
// The widget nearest the middle stays in the middle as it turns.
const LAYOUTS = [
  { id: "column", label: "Vertical list" },
  { id: "row", label: "Horizontal row" },
];
const layoutBtn = document.querySelector(".note-layout");
let layoutIndex = row ? 1 : 0;
let layoutAnim = null;

function labelLayout() {
  const next = LAYOUTS[(layoutIndex + 1) % LAYOUTS.length];
  layoutBtn?.setAttribute("aria-label", `Layout: ${LAYOUTS[layoutIndex].label}. Switch to ${next.label}`);
}

function middleWidget() {
  let best = sharedAbout;
  let bestDist = Infinity;
  for (const li of stack.children) {
    const dist = Math.abs(along(li.getBoundingClientRect()).mid - viewLength() / 2);
    if (dist < bestDist) [best, bestDist] = [li, dist];
  }
  return best;
}

// Turning, the about card holds still and the rest glide into place around
// it: the cards above it come down to its left, the ones below come up to
// its right (and back again). Each card is measured where it is, the layout
// switches, and it's drawn moving from the old spot to the new one.
const GLIDE = "cubic-bezier(0.32, 0.72, 0, 1)";
let layoutAnims = [];

function onScreen(r, margin = 40) {
  return r.right > -margin && r.left < innerWidth + margin && r.bottom > -margin && r.top < innerHeight + margin;
}

async function applyLayout(index) {
  const aboutVisible = sharedAbout.isConnected && onScreen(sharedAbout.getBoundingClientRect(), -40);
  const focus = aboutVisible ? sharedAbout : middleWidget();
  layoutIndex = index % LAYOUTS.length;
  labelLayout();
  const token = {};
  layoutAnim = token;
  for (const a of layoutAnims) a.cancel();
  layoutAnims = [];
  const toRow = LAYOUTS[layoutIndex].id === "row";

  // the copies only exist to fill the row: back to the column, they fade
  // out first, then the rest regroup
  if (!toRow && !reduceMotion) {
    const fades = repeats
      .filter((li) => onScreen(li.getBoundingClientRect()))
      .map((li) => li.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(0.94)" }], { duration: 160, easing: EASE_OUT, fill: "forwards" }));
    if (fades.length) {
      layoutAnims = fades;
      await Promise.all(fades.map((a) => a.finished.catch(() => {})));
      if (layoutAnim !== token) return;
      layoutAnims = [];
    }
  }

  const before = new Map();
  for (const li of stack.children) before.set(li, li.getBoundingClientRect());

  row = toRow;
  if (row) document.documentElement.dataset.layout = "row";
  else document.documentElement.removeAttribute("data-layout");
  syncGap();
  // copies made to fill the row go when it turns back into the column
  const added = row ? fillRow() : (dropRepeats(), []);
  const anchor = repeats.includes(focus) ? sharedAbout : focus;
  settle(() => centreOn(anchor));
  // the lazy widgets still waiting are watched again, against the new scroller
  if (pendingMounts.size || added.length) mountStaggered([...pendingMounts.values(), ...added], switchToken);

  if (reduceMotion) return;
  // a card from far off the screen starts just past its edge, not miles away
  const reachX = innerWidth * 0.75;
  const reachY = innerHeight * 0.75;
  const kids = [...stack.children];
  const at = kids.indexOf(anchor);
  kids.forEach((li, i) => {
    const now = li.getBoundingClientRect();
    const was = before.get(li);
    if (!was) {
      // a copy new to the row: it settles in as the others arrive
      if (onScreen(now)) {
        layoutAnims.push(li.animate([{ opacity: 0, transform: "scale(0.92)" }, { opacity: 1, transform: "none" }], { duration: 520, delay: 180, easing: GLIDE, fill: "backwards" }));
      }
      return;
    }
    if (!onScreen(now) && !onScreen(was)) return;
    const clamp = (v, m) => Math.max(-m, Math.min(m, v));
    const dx = clamp(was.left + was.width / 2 - (now.left + now.width / 2), reachX);
    const dy = clamp(was.top + was.height / 2 - (now.top + now.height / 2), reachY);
    if (Math.hypot(dx, dy) < 1) return;
    // the anchor's neighbours lead, the ones further out follow a beat behind
    const delay = Math.min(3, Math.abs(i - at)) * 30;
    layoutAnims.push(
      li.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], {
        duration: 680,
        delay,
        easing: GLIDE,
        fill: "backwards",
        composite: "add", // on top of the card's own wobble (jelly)
      })
    );
  });
}

labelLayout();
layoutBtn?.addEventListener("click", () => applyLayout(layoutIndex + 1));

for (const tab of tabs) tab.addEventListener("click", () => show(tab.dataset.tab));
// WORK as a page: scrolling down, the row of cards shrinks into a strip of
// small tiles under the note, one per card, in order; scrolling back up,
// they fly back. Tied to the scroll, not a clock, so it follows the finger.
// Each card sets off a beat after the one before, and arcs up and tips a
// little on the way. The copies that fill the endless row fade out.
const TILE = 60; // a tile's width
const TILE_GAP = 10;
const STAGGER = 0.07; // share of the scroll between one card leaving and the next
const noteText = document.querySelector(".note-text");
const noteControls = document.querySelector(".note-controls");
let shrinkP = 0;
let tiles = null; // the cards that become tiles, one per slot, while shrinking
let activeSlot = null; // the selected tile's project (its slot in the list)
const bumps = new Map(); // a tile's extra scale while it pops (picked)

// Picking a tile, it dips, overshoots a touch, and settles, around its own
// middle (worked into the tile's transform: its origin is far off, where
// the card sat in the row).
function popTile(li) {
  if (reduceMotion) return;
  const start = performance.now();
  const D = 420;
  const keys = [[0, 1], [0.22, 0.9], [0.58, 1.08], [1, 1]];
  const step = (now) => {
    const t = clamp01((now - start) / D);
    let i = 1;
    while (keys[i][0] < t) i++;
    const [t0, v0] = keys[i - 1];
    const [t1, v1] = keys[i];
    const k = (t - t0) / (t1 - t0 || 1);
    bumps.set(li, v0 + (v1 - v0) * (1 - (1 - k) ** 2));
    updateShrink();
    if (t < 1) requestAnimationFrame(step);
    else {
      bumps.delete(li);
      updateShrink();
    }
  };
  requestAnimationFrame(step);
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// one of each project (not the about card: once the cards go up, it's the
// work only): the copy nearest the middle of the screen
function pickTiles() {
  const best = new Map();
  let nearest = null;
  for (const li of stack.children) {
    const d = Math.abs(li.offsetLeft - stack.scrollLeft + li.offsetWidth / 2 - innerWidth / 2);
    if (!nearest || d < nearest.d) nearest = { li, d };
    if (li.classList.contains("widget--glass")) continue;
    const slot = slots.get(li);
    if (!best.has(slot) || d < best.get(slot).d) best.set(slot, { li, d });
  }
  const picked = [...best.entries()].sort((a, b) => a[0] - b[0]);
  // the one you were looking at when the cards went up starts selected; the
  // about card counts as Gizmo's (the first project, beside it), however far
  // the row has been nudged while it's still the one in the middle
  if (!best.has(activeSlot)) {
    activeSlot = nearest?.li.classList.contains("widget--glass")
      ? picked[0]?.[0] ?? null
      : [...best.entries()].sort((a, b) => a[1].d - b[1].d)[0]?.[0] ?? null;
  }
  return picked.map(([, v]) => v.li);
}

// the selected project's work, down the page under the tiles (work-page.js)
const page = workPage({ pixelRatio: gizmoPixelRatio });
// the scroll it takes the cards to shrink into tiles (the CSS gives WORK
// this much room, 70dvh, plus the page's own length)
const shrinkRange = () => innerHeight * 0.7;

// a project's card, clicked in the row: that project, picked, and WORK
// scrolled down to where its page has risen into place under the tiles
function openProject(li) {
  if (!row || activeTab !== "work" || shrinkP > 0) return;
  activeSlot = slots.get(li) ?? activeSlot;
  // room to scroll that far now (the page's own length is only measured once
  // it's in, partway down)
  document.documentElement.style.setProperty("--work-extra", `${innerHeight * 1.6}px`);
  glideTo(Math.ceil(shrinkRange() + innerHeight * 0.6));
}

// The page scrolled down to y, slowly enough to watch the cards gather into
// tiles and the project's page rise in (the browser's smooth scroll is far
// quicker, and can't be slowed): eased in and out. Scrolling on the way (a
// wheel, a finger dragging, a key) lets go of it, leaving the page where it
// is; a click or tap doesn't (one more on a card stopped it half-shrunk).
const GLIDE_MS = 2600;
let glide = 0;
function glideTo(y) {
  cancelAnimationFrame(glide);
  if (reduceMotion) return scrollTo(0, y);
  const from = scrollY;
  const start = performance.now();
  const stop = () => {
    cancelAnimationFrame(glide);
    for (const type of ["wheel", "touchmove", "keydown"]) removeEventListener(type, stop, true);
  };
  for (const type of ["wheel", "touchmove", "keydown"]) addEventListener(type, stop, { capture: true, passive: true });
  const step = (now) => {
    const t = Math.min(1, (now - start) / GLIDE_MS);
    // a gentle ease in and out (a sine's: an even pace through the middle,
    // where the cards shrink, rather than a rush)
    const k = (1 - Math.cos(Math.PI * t)) / 2;
    scrollTo(0, from + (y - from) * k);
    if (t < 1) glide = requestAnimationFrame(step);
    else stop();
  };
  glide = requestAnimationFrame(step);
}

function clearShrink() {
  page.clear();
  for (const li of stack.children) {
    li.style.transform = "";
    li.style.transformOrigin = "";
    li.style.opacity = "";
    li.style.visibility = "";
    li.classList.remove("is-tile", "is-active");
  }
  tiles = null;
  // back in the row: the next time the cards go up, they pick again from
  // whatever is in the middle then
  activeSlot = null;
  stack.classList.remove("is-shrinking", "is-tiles");
  document.documentElement.style.removeProperty("--shrink");
}

function updateShrink() {
  // switching away from WORK: its tiles stay as they are while they fade
  if (activeTab !== "work" && mountedTab === "work" && shrinkP > 0) return;
  const range = shrinkRange();
  const p = row && activeTab === "work" ? clamp01(scrollY / range) : 0;
  if (p === 0) {
    if (shrinkP > 0) clearShrink();
    shrinkP = 0;
    return;
  }
  shrinkP = p;
  document.documentElement.style.setProperty("--shrink", p.toFixed(3));
  stack.classList.add("is-shrinking");
  tiles ??= pickTiles();
  // landed: the tiles answer hover and clicks
  stack.classList.toggle("is-tiles", p >= 0.999);

  // the strip: centred across the screen, up level with the note's text
  // when the note sits clear of it (wide screens: the note's to the left),
  // or else just under the note and its button (a phone)
  const text = noteText.getBoundingClientRect();
  const controls = noteControls.getBoundingClientRect();
  const below = Math.max(text.bottom, controls.bottom);
  const stripW = tiles.length * TILE + (tiles.length - 1) * TILE_GAP;
  const x0 = (innerWidth - stripW) / 2;
  const clear = Math.max(text.right, controls.right) + 24 < x0;
  const midline = clear ? text.top + TILE / 2 : below + 18 + TILE / 2;
  const span = 1 - STAGGER * (tiles.length - 1);

  tiles.forEach((li, i) => {
    const w = li.offsetWidth;
    const h = li.offsetHeight;
    const s = TILE / w;
    const fromX = li.offsetLeft - stack.scrollLeft;
    const fromY = li.offsetTop;
    const toX = x0 + i * (TILE + TILE_GAP);
    const toY = midline - (h * s) / 2;
    const q = easeInOut(clamp01((p - i * STAGGER) / span));
    const arc = Math.sin(Math.PI * q);
    const tx = (toX - fromX) * q;
    const ty = (toY - fromY) * q - arc * 40;
    const tilt = arc * (i - (tiles.length - 1) / 2) * 5;
    const scale = 1 + (s - 1) * q;
    const b = bumps.get(li) ?? 1;
    const bx = ((1 - b) * w * scale) / 2;
    const by = ((1 - b) * h * scale) / 2;
    li.style.transformOrigin = "0 0";
    li.style.transform = `translate(${tx + bx}px, ${ty + by}px) rotate(${tilt}deg) scale(${scale * b})`;
    // the cards travel at full strength; only once they're landing do the
    // unpicked ones dim, leaving the selected tile bright
    const active = slots.get(li) === activeSlot;
    li.classList.add("is-tile");
    li.classList.toggle("is-active", active);
    li.style.opacity = active ? "" : String(1 - 0.55 * clamp01((p - 0.85) / 0.15));
  });
  // the page starts a little under the tallest tile
  const tileBottom = Math.max(...tiles.map((li) => midline + (li.offsetHeight * (TILE / li.offsetWidth)) / 2));
  page.select(tiles.find((li) => slots.get(li) === activeSlot));
  page.place({ p, range, top: tileBottom + 48 });

  const fade = String(1 - clamp01(p * 3));
  for (const li of stack.children) {
    if (tiles.includes(li)) continue;
    li.style.transformOrigin = "50% 50%";
    li.style.transform = `scale(${1 - 0.12 * clamp01(p * 3)})`;
    li.style.opacity = fade;
    // gone once faded out: nothing left to catch a click meant for the page
    li.style.visibility = p * 3 >= 1 ? "hidden" : "";
  }
}
addEventListener("scroll", updateShrink, { passive: true });
// once they've landed, a click on a tile selects it (instead of opening the
// card's panel, which listens further down)
stack.addEventListener(
  "click",
  (e) => {
    if (!stack.classList.contains("is-tiles")) return;
    const li = e.target.closest(".stack > li");
    if (!li || !tiles?.includes(li)) return;
    e.stopPropagation();
    e.preventDefault();
    if (slots.get(li) === activeSlot) return;
    activeSlot = slots.get(li);
    popTile(li);
    updateShrink();
    // the new project's page from its top (where it has just risen in under the tiles), not
    // wherever the last one was scrolled to
    cancelAnimationFrame(glide);
    const top = Math.ceil(shrinkRange() + innerHeight * 0.6);
    if (scrollY > top) scrollTo({ top, behavior: "instant" });
  },
  true
);
addEventListener("resize", () => {
  tiles = null;
  updateShrink();
});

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
  const visible = row ? innerWidth : (visualViewport?.height ?? innerHeight);
  const d = along(sharedAbout.getBoundingClientRect()).mid - visible / 2;
  if (Math.abs(d) > 1) scrollAlong(d);
}
requestAnimationFrame(() => requestAnimationFrame(centreAbout));
addEventListener("load", centreAbout);
document.fonts?.ready.then(centreAbout);
visualViewport?.addEventListener("resize", centreAbout);
for (const ms of [300, 800, 1600]) setTimeout(centreAbout, ms);
setTimeout(arrive, 4000);
