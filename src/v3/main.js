// Entry for the home page (/): a vertical stack of widgets with WORK / PLAY tabs below.
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/roboto-mono";
import { mountMagicChoc } from "../home/magic-choc.js";
import { mountCard } from "../card/card.js";
import { hakataFace } from "../card/hakata.js";
import { mountAnvil } from "../anvil/anvil.js";
import { mountSword } from "../sword/sword.js";
import { mountTea } from "../tea/tea.js";
import { mountGizmo } from "../gizmo/gizmo.js";
import { openPanel, closePanel } from "./panel.js";
import { shaped, unshaped } from "./shape.js";
import { jelly } from "./jelly.js";
import { bootScreen, liveGizmo } from "./gizmo-bits.js";
import { VOICE_PILLS, startVoicePills } from "./voice-pill.js";
import { slateWaves } from "./slate-waves.js";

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
const gizmoPixelRatio = () => Math.min(3, (devicePixelRatio || 1) * 1.5);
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
// in, to start anything live in them.
function opens(li, panel, onOpen) {
  li.classList.add("widget--opens");
  li.addEventListener("click", () => {
    openPanel(li, panel);
    onOpen?.(document.querySelector(".panel-body"));
  });
}

// Slate's panel is a loose canvas, laid out by hand at CANVAS px and
// zoomed as a whole to fit the room under the title. Its working widget is
// its home-screen widget exactly (~/slate: SlateBody in src/slate/tiles.tsx,
// working and using its computer, in dark mode; still, as a picture, so no
// hover), at its own size (352px) on a patch of its dark home floor, zoomed
// down within the canvas (the waves measure the tile in its own, unzoomed
// px, so they draw the same).
const CANVAS = { w: 1100, h: 640 };
function fitCanvas(body) {
  const room = body.querySelector(".slp, .csp, .obp");
  const zoom = Math.min(room.clientWidth / CANVAS.w, room.clientHeight / CANVAS.h);
  room.firstElementChild.style.zoom = zoom;
  // the line's card (.panel-note) keeps to its corner of the canvas
  body.querySelector(".panel-project").style.setProperty("--z", zoom);
}

// Slate's panel: its title top left, in caps (the name, then the site and
// the year), its line bottom left (as on the home page), over its pieces, uncaptioned and scattered loosely: the
// landing page's hero, the onboarding, a screenshot of the floating
// composer (right ⌘, tapped once) over Pinterest, Slate's widget at work on
// its dark floor, and the logo (the app icon, the mark in
// dark and in light, the wordmark in dark and in metallic grey) and the
// voice pills (listening, then
// Slate talking).
const SLATE_PANEL = `
  <div class="panel-project">
    <header class="panel-title">
      <h2 class="panel-title-name">Slate</h2>
      <a class="panel-title-meta" href="https://slate.oddware.xyz" target="_blank" rel="noopener">slate.oddware.xyz</a>
      <span class="panel-title-meta">2026</span>
    </header>
    <div class="slp">
      <div class="slp-canvas">
        <video class="slp-item slp-landing" autoplay muted loop playsinline preload="auto" poster="/slate/landing-poster.webp" aria-label="Slate's landing page">
          <source src="/slate/landing-showcase.mp4" type="video/mp4" />
        </video>
        <video class="slp-item slp-onboarding" autoplay muted loop playsinline preload="auto" poster="/slate/onboarding-poster.webp" aria-label="Slate's onboarding">
          <source src="/slate/onboarding.mp4" type="video/mp4" />
        </video>
        <img class="slp-item slp-composer" src="/slate/quick-composer.jpg" width="1600" height="727" alt="Slate's floating composer over Pinterest, opened with one tap of right Command: “slate make me a collection of 20 retro apple ads”" draggable="false" />
        <div class="slp-working">
          <div class="slp-floor">
            <div class="os slp-os" role="img" aria-label="Slate's widget at work, light rolling out of its edges">
              <div class="tile tile-l tile-slate is-working">
                <div class="slate-top">
                  <span class="slate-wordmark"></span>
                  <span class="slate-computer is-active" title="Slate is using its computer"><svg class="icon" xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z"/><path d="M20.054 15.987H3.946"/></svg></span>
                </div>
                <p class="slate-say"><span class="slate-say-strong">On it.</span> <span class="slate-say-live">Thinking it through…</span></p>
              </div>
            </div>
          </div>
        </div>
        <img class="slp-icon" src="/slate/icon.webp" width="512" height="512" alt="Slate app icon" draggable="false" />
        <span class="slp-mark slp-mark--dark" role="img" aria-label="Slate mark, dark"></span>
        <span class="slp-mark slp-mark--light" role="img" aria-label="Slate mark, light"></span>
        <span class="slp-wordmark" role="img" aria-label="Slate wordmark"></span>
        <span class="slp-metal"><span class="slp-wordmark slp-wordmark--metal" role="img" aria-label="Slate wordmark, metallic grey"></span></span>
        <div class="slp-voice" role="img" aria-label="Slate's voice pills: listening, and talking">${VOICE_PILLS}</div>
      </div>
    </div>
    <p class="panel-note">A personal desktop agent that does the work by becoming the interface.</p>
  </div>`;

// The Gizmo's panel: its title top left like Slate's (the name, then the
// site and the year), over the live device on the left (this one spins
// all the way round when dragged) and its pictures from the home page,
// uncaptioned and scattered loosely beside it, each a little askew: the
// website, the kids in the back seat, the "magic you can hold" poster, the
// key art, the real boot animation (gizmo-bits.js), and Gizmo himself,
// alive, standing in front of it all.
const GIZMO_PANEL = `
  <div class="panel-project">
    <header class="panel-title">
      <h2 class="panel-title-name">Oddware Gizmo 1</h2>
      <a class="panel-title-meta" href="https://gizmo.oddware.xyz/device" target="_blank" rel="noopener">gizmo.oddware.xyz/device</a>
      <span class="panel-title-meta">2026</span>
    </header>
    <div class="gzp">
      <div class="gzp-device" role="img" aria-label="Oddware Gizmo 1, interactive 3D: drag to spin it round"></div>
      <div class="gzp-collage">
        <img class="gzp-item gzp-web" src="/gizmo/work/website.webp" width="1440" height="900" alt="Gizmo 1 website: Magic you can hold" draggable="false" />
        <img class="gzp-item gzp-backseat" src="/gizmo/work/backseat.webp" width="819" height="1024" alt="Two kids sharing earbuds with Gizmo 1 in the back seat of a car" draggable="false" />
        <img class="gzp-item gzp-hand" src="/gizmo/work/magic-hand.webp" width="751" height="953" alt="Gizmo poster: Magic you can hold" draggable="false" />
        <div class="gzp-item gzp-boot" role="img" aria-label="Gizmo 1's boot animation: click for the chime"></div>
        <img class="gzp-item gzp-world" src="/gizmo/work/world.webp" width="749" height="1024" alt="Gizmo's world" draggable="false" />
        <div class="gzp-character" role="img" aria-label="Gizmo, blinking; he listens when you point at him"></div>
      </div>
    </div>
    <p class="panel-note">A handheld, agent-first computer for kids.</p>
  </div>`;

// Opens the Gizmo's panel and starts its live pieces (the device, sharp and
// free to spin; the boot screen; Gizmo), stopping them once it has closed.
function openGizmoPanel(li) {
  let stops = [];
  openPanel(li, { content: GIZMO_PANEL, label: "Oddware Gizmo 1", onClose: () => stops.forEach((stop) => stop()) });
  const body = document.querySelector(".panel-body");
  stops = [
    mountGizmo(body.querySelector(".gzp-device"), { fill: 0.96, pixelRatio: gizmoPixelRatio() }).destroy,
    bootScreen(body.querySelector(".gzp-boot")),
    liveGizmo(body.querySelector(".gzp-character")),
  ];
}

// On WORK, under the Gizmo: Slate, a dark grey stone card (v3.css).
function slateWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--slate";
  li.style.setProperty("--r", 0.92);
  li.setAttribute("aria-label", "Slate");
  // the wordmark, centred, with the line from Slate's landing page under it
  li.innerHTML = `<div class="slate-intro">
    <span class="slate-card-wordmark" role="img" aria-label="Slate"></span>
    <p class="slate-line">A personal agent that does the work by becoming the interface.</p>
  </div>`;
  opens(li, { content: SLATE_PANEL, label: "Slate" }, (body) => {
    startVoicePills(body);
    fitCanvas(body);
    slateWaves(body.querySelector(".tile-slate"));
  });
  return li;
}

// Oddbox Kids' panel: its title, its line, and its pieces from the home
// page scattered on a canvas like Slate's and Cast's: the website tour,
// the app's hero with the show's title, four episodes, the add-a-child
// avatar menu, the stacked ODD/BOX logo, the show's logo on its sky blue,
// the hopping Gizmo loader on its yellow, and the palette.
const ODDBOX_PANEL = `
  <div class="panel-project">
    <header class="panel-title">
      <h2 class="panel-title-name">Oddbox Kids</h2>
      <a class="panel-title-meta" href="https://gizmo.oddware.xyz" target="_blank" rel="noopener">gizmo.oddware.xyz</a>
      <span class="panel-title-meta">2026</span>
    </header>
    <div class="obp">
      <div class="obp-canvas">
        <video class="obp-item obp-web" autoplay muted loop playsinline preload="auto" poster="/oddbox/website-poster.webp" aria-label="Oddbox Kids website tour">
          <source src="/oddbox/website-tour.mp4" type="video/mp4" />
        </video>
        <div class="obp-item obp-hero" role="img" aria-label="Oddbox Kids app home: The adventures of Gizmo">
          <img src="/oddbox/episodes/hero.webp" width="1000" height="558" alt="" draggable="false" />
          <p class="obp-show" aria-hidden="true"><span class="obp-show-eyebrow">The adventures of</span><span class="obp-show-main">Gizmo</span></p>
        </div>
        <img class="obp-item obp-ep obp-ep--1" src="/oddbox/episodes/everest.webp" width="420" height="236" alt="Episode: Everest" draggable="false" />
        <img class="obp-item obp-ep obp-ep--2" src="/oddbox/episodes/deep-sea.webp" width="420" height="236" alt="Episode: the deep sea" draggable="false" />
        <img class="obp-item obp-ep obp-ep--3" src="/oddbox/episodes/flying-machine.webp" width="420" height="236" alt="Episode: the flying machine" draggable="false" />
        <img class="obp-item obp-ep obp-ep--4" src="/oddbox/episodes/bees.webp" width="420" height="236" alt="Episode: bees" draggable="false" />
        <img class="obp-item obp-avatar" src="/oddbox/add-child-modal.jpg" width="614" height="996" alt="Oddbox Kids add-a-child avatar menu" draggable="false" />
        <div class="obp-item obp-logo"><span class="obp-logo-stacked" role="img" aria-label="Oddbox"><span>ODD</span><span>BOX</span></span></div>
        <div class="obp-item obp-showcard" aria-hidden="true"><span class="obp-show-eyebrow">The adventures of</span><span class="obp-show-main">Gizmo</span></div>
        <div class="obp-item obp-loader" role="img" aria-label="Oddbox Kids' loader: Gizmo hopping">
          <svg class="obp-hop" viewBox="-0.65 -0.80 49.70 49.70" aria-hidden="true">
            <polygon points="26.9,0.7 30.6,12.1 39.3,10.6 37.3,19.3 46.5,23.8 37.9,29.2 40.4,37.3 31.9,37.1 29.2,47.4 22.3,39.4 14.5,43.7 13.4,34.9 1.9,34.4 9.5,25.8 4.4,19.0 12.4,16.3 10.6,4.5 20.7,10.9" fill="#f9027b" stroke="#17130f" stroke-width="3" stroke-linejoin="round" />
            <ellipse cx="18.6" cy="25.5" rx="5.8" ry="7.4" fill="#fdf802" stroke="#17130f" stroke-width="2.4" />
            <ellipse cx="30.2" cy="25.5" rx="5.8" ry="7.4" fill="#fdf802" stroke="#17130f" stroke-width="2.4" />
            <g class="obp-pupils">
              <ellipse cx="18.6" cy="25.5" rx="3.1" ry="4.4" fill="#17130f" />
              <ellipse cx="30.2" cy="25.5" rx="3.1" ry="4.4" fill="#17130f" />
            </g>
          </svg>
        </div>
        <div class="obp-swatches" role="img" aria-label="Oddbox Kids' palette: Gizmo pink, eye yellow, sky blue, ink black">
          <span style="background:#f9027b"></span><span style="background:#fdf802"></span><span style="background:#1f9cf0"></span><span style="background:#000"></span>
        </div>
      </div>
    </div>
    <p class="panel-note">A software pivot from Gizmo 1: interactive stories kids don't just watch, but step inside.</p>
  </div>`;

// On WORK, above the about card: Oddbox Kids, its app's hero art filling the
// card, with the Oddbox wordmark over the sky.
function oddboxWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--oddbox";
  li.style.setProperty("--r", 1.02);
  li.setAttribute("aria-label", "Oddbox Kids");
  li.innerHTML = `<img class="oddbox-hero" src="/oddbox/episodes/hero.webp" alt="" draggable="false" />
    <span class="oddbox-wordmark" role="img" aria-label="Oddbox"><span>ODD</span><span>BOX</span></span>`;
  opens(li, { content: ODDBOX_PANEL, label: "Oddbox Kids" }, (body) => fitCanvas(body));
  return li;
}

const CAST_MARK = `<path d="M 392 571 C 393 569, 398 568, 405 567 L 503 559 C 540 557, 590 556, 624 556 C 628 556, 630 555, 631 553 C 632 551, 629 549, 624 547 L 557 510 C 553 508, 551 504, 551 500 L 551 495 L 560 447 C 561 443, 563 440, 568 440 L 697 440 C 702 440, 704 443, 706 451 L 726 546 C 728 551, 731 555, 736 556 L 858 567 C 867 568, 872 572, 873 578 C 874 581, 873 585, 873 590 L 861 690 C 860 696, 856 700, 851 700 L 785 693 C 776 692, 771 693, 768 696 C 765 699, 765 702, 766 706 L 797 823 C 799 831, 796 835, 790 835 L 676 835 C 670 835, 666 831, 664 825 L 636 711 C 635 707, 633 705, 631 705 C 629 705, 628 708, 627 712 L 601 824 C 599 830, 596 833, 590 834 L 474 835 C 469 835, 466 832, 468 823 L 499 702 C 500 698, 498 695, 495 693 C 492 691, 487 692, 481 693 L 415 700 C 409 700, 405 697, 404 691 L 392 593 C 391 584, 390 576, 392 571 Z" />`;

const CAST_PANEL = `
  <div class="panel-project">
    <header class="panel-title">
      <h2 class="panel-title-name">Cast</h2>
      <a class="panel-title-meta" href="https://getcast.xyz" target="_blank" rel="noopener">getcast.xyz</a>
      <span class="panel-title-meta">2026</span>
    </header>
    <div class="csp">
      <div class="csp-canvas">
        <img class="csp-item csp-landing" src="/images/cast/c1.webp" width="1920" height="998" alt="Cast landing page: Real, licensed faces for AI creative" draggable="false" />
        <video class="csp-item csp-models" autoplay muted loop playsinline preload="auto" poster="/images/cast/c4.webp" aria-label="Cast Models and Products app walkthrough">
          <source src="/videos/cast/c11.mp4" type="video/mp4" />
        </video>
        <img class="csp-item csp-discover" src="/images/cast/c6.webp" width="3420" height="2058" alt="Cast Discover gallery of editorial fashion and product assets" draggable="false" />
        <video class="csp-item csp-studio" autoplay muted loop playsinline preload="auto" poster="/images/cast/c7.webp" aria-label="Cast Studio creation walkthrough">
          <source src="/videos/cast/cast.mp4" type="video/mp4" />
        </video>
        <img class="csp-item csp-modal" src="/images/cast/c12.webp" width="1340" height="1644" alt="Cast Model 03 multi-angle model card modal" draggable="false" />
        <div class="csp-brand" aria-label="Cast mark">
          <svg class="csp-brand-svg" viewBox="390 440 484 395" fill="currentColor" aria-hidden="true">${CAST_MARK}</svg>
        </div>
        <svg class="csp-mark csp-mark--dark" viewBox="390 440 484 395" fill="currentColor" role="img" aria-label="Cast mark, dark">${CAST_MARK}</svg>
        <svg class="csp-mark csp-mark--lime" viewBox="390 440 484 395" fill="currentColor" role="img" aria-label="Cast mark, lime">${CAST_MARK}</svg>
        <img class="csp-item csp-pill" src="/images/cast/c10.webp" width="788" height="214" alt="Cast navigation bar: Products, Models, Discover" draggable="false" />
      </div>
    </div>
    <p class="panel-note">Generate campaign-ready creative assets with real, licensed models.</p>
  </div>`;

// On WORK, under Slate: Cast, the woman in profile from its landing page's
// hero on its teal, with the Cast mark (as on the home page).
function castWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--cast";
  li.style.setProperty("--r", 1.1);
  li.setAttribute("aria-label", "Cast");
  li.innerHTML = `<img class="cast-hero" src="/images/cast/c1.webp" alt="" draggable="false" />
    <svg class="cast-mark" viewBox="390 440 484 395" fill="currentColor" role="img" aria-label="Cast">${CAST_MARK}</svg>`;
  opens(li, { content: CAST_PANEL, label: "Cast" }, (body) => fitCanvas(body));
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
  <div class="panel-project">
    <header class="panel-title">
      <h2 class="panel-title-name">Magic Choc</h2>
      <span class="panel-title-meta">2026</span>
    </header>
    <div class="icp">
      <iframe class="icp-frame" src="/icecream/" title="Magic Choc ice cream" allow="autoplay"></iframe>
    </div>
  </div>`;

function openIcecreamPanel(li) {
  let frame;
  openPanel(li, {
    content: ICECREAM_PANEL,
    label: "Magic Choc",
    onClose: () => frame?.remove(),
  });
  frame = document.querySelector(".panel-body .icp-frame");
  frame?.addEventListener(
    "load",
    () => frame.contentWindow?.addEventListener("keydown", (e) => e.key === "Escape" && closePanel()),
    { once: true }
  );
}

const PLAY = [
  {
    aria: "Magic Choc ice cream",
    r: 1.1,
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
  { aria: "Slate card, in Hakata-ori", spill: 1.55, aspect: 1.15, r: 0.79, mount: (li) => mountCard(stage(li), { face: (face ??= hakataFace()) }).destroy },
  { aria: "Amplified Anvil, ARC Raiders", spill: 1.4, r: 1.06, mount: (li) => mountAnvil(stage(li)).destroy },
  { aria: "Demon-Destroyer Sword, Black Clover", spill: 1.3, r: 1.07, y: -0.018, mount: (li) => mountSword(stage(li)).destroy },
  { aria: "Sri Lankan green tea", spill: 1.4, aspect: 1.4, r: 0.63, y: 0.036, mount: (li) => mountTea(stage(li)).destroy },
];
function stage(li) {
  const el = document.createElement("div");
  el.className = "play-stage";
  li.append(el);
  return el;
}
function playWidget(item) {
  const li = document.createElement("li");
  li.className = "widget widget--bare widget--play";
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
    <p class="about-text">Jun Park is a generalist product designer from a small town in Sri Lanka, now in Seoul, building Oddware: oddly useful and delightful consumer technology.</p>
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
      <p>In 2023, I came to Seoul with just $240. I skipped classes and nearly got kicked out of uni to work at a pizzeria, all to fund ads for my dropshipping stores. That got me a role leading growth at a consumer app, which hit over a million downloads and seven figures a year. Along the way, I realised what I loved most was designing and building products.</p>
      <p>Now I'm building <a href="https://oddware.xyz" target="_blank" rel="noopener">Oddware</a>, a product studio making oddly useful and delightful consumer technology.</p>
    </div>
    <nav class="panel-links" aria-label="Contact">
      <a class="glass-btn" href="mailto:parkjundk@gmail.com">Email</a>
      <a class="glass-btn" href="https://x.com/junpk13" target="_blank" rel="noopener">X</a>
      <a class="glass-btn" href="https://www.linkedin.com/in/junpk" target="_blank" rel="noopener">LinkedIn</a>
      <a class="glass-btn" href="https://oddware.xyz" target="_blank" rel="noopener">Oddware</a>
    </nav>
  </div>`;

function aboutWidget() {
  const li = document.createElement("li");
  li.className = "widget widget--glass";
  li.style.setProperty("--r", 1.12);
  li.innerHTML = ABOUT;
  opens(li, { content: ABOUT_FULL, label: "About" });
  return li;
}

const stack = document.querySelector(".stack");
const tabs = document.querySelectorAll(".tab");

let unmounts = []; // stops the PLAY pieces when the tab changes

function show(name) {
  for (const stop of unmounts) stop?.();
  unmounts = [];
  const play = name === "play";
  // each entry: its widget, and (for the 3D ones) how to start it. WORK:
  // Oddbox Kids, the about card, the Gizmo, Slate and Cast. PLAY: its 3D
  // pieces with the about card in the middle.
  const about = aboutWidget();
  let entries;
  if (play) {
    entries = PLAY.map((item) => ({ li: playWidget(item), mount: item.mount }));
    entries.splice(Math.floor(entries.length / 2), 0, { li: about });
  } else {
    entries = [
      { li: oddboxWidget() },
      { li: about },
      { li: gizmoWidget(), mount: (li) => mountGizmo(stage(li), { fill: GIZMO_FILL, pixelRatio: gizmoPixelRatio(), tilt: GIZMO_TILT, controls: ["ptt"], onDeviceClick: () => openGizmoPanel(li) }).destroy },
      { li: slateWidget() },
      { li: castWidget() },
    ];
  }
  for (const li of stack.children) unshaped(li);
  // every card but the Gizmo (which leans toward the pointer itself) gets
  // its shape, and wobbles when the pointer pokes in
  for (const { li } of entries)
    if (!li.classList.contains("widget--bare")) {
      shaped(li);
      jelly(li);
    }
  stack.classList.toggle("stack--play", play);
  stack.replaceChildren(...entries.map((e) => e.li));
  // the 3D pieces measure their widget, so they mount once it's on the page
  for (const { li, mount } of entries) if (mount) unmounts.push(mount(li));
  about.scrollIntoView({ block: "center" });
  loop();
  for (const tab of tabs) tab.setAttribute("aria-selected", String(tab.dataset.tab === name));
}

// The list scrolls forever, both ways: as you near one end, widgets from
// the far end are moved over to it, and the page scrolls by just as much,
// so nothing on screen moves. (Moving a widget keeps its 3D piece running.)
const BUFFER = 160; // px kept past each edge of the screen
function loop() {
  const gap = parseFloat(getComputedStyle(stack).rowGap) || 0;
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
addEventListener("resize", loop);

// always start on the about card on load, rather than where the last visit
// left off
history.scrollRestoration = "manual";

for (const tab of tabs) tab.addEventListener("click", () => show(tab.dataset.tab));
show("work");
