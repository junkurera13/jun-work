import { mountGizmo } from "../gizmo/gizmo.js";
import { liveGizmo } from "./gizmo-bits.js";
import { VOICE_PILLS, startVoicePills } from "./voice-pill.js";
import { slateWaves } from "./slate-waves.js";

const CAST_MARK = `<path d="M 392 571 C 393 569, 398 568, 405 567 L 503 559 C 540 557, 590 556, 624 556 C 628 556, 630 555, 631 553 C 632 551, 629 549, 624 547 L 557 510 C 553 508, 551 504, 551 500 L 551 495 L 560 447 C 561 443, 563 440, 568 440 L 697 440 C 702 440, 704 443, 706 451 L 726 546 C 728 551, 731 555, 736 556 L 858 567 C 867 568, 872 572, 873 578 C 874 581, 873 585, 873 590 L 861 690 C 860 696, 856 700, 851 700 L 785 693 C 776 692, 771 693, 768 696 C 765 699, 765 702, 766 706 L 797 823 C 799 831, 796 835, 790 835 L 676 835 C 670 835, 666 831, 664 825 L 636 711 C 635 707, 633 705, 631 705 C 629 705, 628 708, 627 712 L 601 824 C 599 830, 596 833, 590 834 L 474 835 C 469 835, 466 832, 468 823 L 499 702 C 500 698, 498 695, 495 693 C 492 691, 487 692, 481 693 L 415 700 C 409 700, 405 697, 404 691 L 392 593 C 391 584, 390 576, 392 571 Z" />`;

const SLATE_STATES = [
  { strong: "On it.", live: "Comparing nonstop flights to Tokyo…", computer: true },
  { strong: "Built it.", live: "Pinned your calorie tracker to Home.", computer: false },
  { strong: "On it.", live: "Summarizing Josh’s update over X…", computer: true },
  { strong: "Done.", live: "Reminder set for Knicks tomorrow 9:30 AM.", computer: false },
];

export const SLATE_PANEL = `
  <div class="panel-project wp-project">
    <header class="wp-head">
      <div class="panel-title">
        <h2 class="panel-title-name">Slate</h2>
        <a class="panel-title-meta" href="https://slate.oddware.xyz" target="_blank" rel="noopener">slate.oddware.xyz ↗</a>
        <span class="panel-title-meta">2026</span>
      </div>
      <p class="wp-sub">A personal desktop agent that does the work by becoming the interface.</p>
    </header>
    <div class="wp-grid wp-slate">
      <div class="wp-slate-main">
        <figure class="wp-card wp-slate-app">
          <video autoplay muted loop playsinline preload="auto" poster="/slate/app-ui-poster.webp" aria-label="Slate desktop app generating custom widgets and running tasks">
            <source src="/slate/app-ui.mp4" type="video/mp4" />
          </video>
          <figcaption class="wp-tag wp-tag--tr">Desktop app</figcaption>
        </figure>
        <div class="wp-slate-pair">
          <figure class="wp-card wp-slate-bar">
            <video autoplay muted loop playsinline preload="auto" poster="/slate/quick-bar-poster.webp" aria-label="Slate floating composer invoked with Right Command over X">
              <source src="/slate/quick-bar.mp4" type="video/mp4" />
            </video>
            <figcaption class="wp-tag wp-tag--tr">Right ⌘ bar</figcaption>
          </figure>
          <figure class="wp-card wp-slate-inst">
            <video autoplay muted loop playsinline preload="auto" poster="/slate/landing-poster.webp" aria-label="Slate landing page widget showcase">
              <source src="/slate/landing-showcase.mp4" type="video/mp4" />
            </video>
            <figcaption class="wp-tag wp-tag--tr">Instruments</figcaption>
          </figure>
        </div>
      </div>
      <div class="wp-slate-side">
        <div class="wp-card wp-slate-live" role="button" tabindex="0" aria-label="Live Slate working tile, click to cycle agent state">
          <div class="slp-floor wp-slate-floor">
            <div class="os slp-os">
              <div class="tile tile-l tile-slate is-working">
                <div class="slate-top">
                  <span class="slate-wordmark"></span>
                  <span class="slate-computer is-active" title="Slate is using its computer"><svg class="icon" xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z"/><path d="M20.054 15.987H3.946"/></svg></span>
                </div>
                <p class="slate-say"><span class="slate-say-strong">On it.</span> <span class="slate-say-live">Comparing nonstop flights to Tokyo…</span></p>
              </div>
            </div>
          </div>
          <span class="wp-tag wp-tag--interactive">Live tile · Click state</span>
        </div>
        <div class="wp-card wp-slate-voice" role="img" aria-label="Slate Right Command voice mode pills: listening and speaking">
          <div class="wp-voice-stack">${VOICE_PILLS}</div>
          <span class="wp-tag">Right ⌘ · Voice mode</span>
        </div>
      </div>
    </div>
  </div>`;

export function mountSlatePanel(body) {
  startVoicePills(body);
  const tile = body.querySelector(".tile-slate");
  const stopWaves = tile ? slateWaves(tile, { k: 0.9 }) : () => {};

  const stage = body.querySelector(".wp-slate-live");
  const strongEl = body.querySelector(".slate-say-strong");
  const liveEl = body.querySelector(".slate-say-live");
  const compEl = body.querySelector(".slate-computer");
  let idx = 0;

  const advance = () => {
    idx = (idx + 1) % SLATE_STATES.length;
    const st = SLATE_STATES[idx];
    if (strongEl) strongEl.textContent = st.strong;
    if (liveEl) liveEl.textContent = st.live;
    compEl?.classList.toggle("is-active", st.computer);
  };
  const onKey = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      advance();
    }
  };
  stage?.addEventListener("click", advance);
  stage?.addEventListener("keydown", onKey);

  return () => {
    stopWaves?.();
    stage?.removeEventListener("click", advance);
    stage?.removeEventListener("keydown", onKey);
  };
}

export const GIZMO_PANEL = `
  <div class="panel-project wp-project">
    <header class="wp-head">
      <div class="panel-title">
        <h2 class="panel-title-name">Oddware Gizmo 1</h2>
        <a class="panel-title-meta" href="https://gizmo.oddware.xyz/device" target="_blank" rel="noopener">gizmo.oddware.xyz/device ↗</a>
        <span class="panel-title-meta">2026</span>
      </div>
      <p class="wp-sub">A handheld, agent-first computer for kids.</p>
    </header>
    <div class="wp-grid wp-gizmo">
      <div class="wp-gizmo-stage">
        <div class="wp-gizmo-device" role="img" aria-label="Oddware Gizmo 1 interactive 3D handheld: drag to orbit, press pink side button to talk"></div>
        <div class="wp-gizmo-controls">
          <span class="wp-gizmo-hint">Drag to orbit · Press pink PTT</span>
          <button class="wp-gizmo-replay" type="button">Replay boot</button>
        </div>
      </div>
      <div class="wp-gizmo-right">
        <div class="wp-gizmo-top">
          <figure class="wp-card">
            <img src="/gizmo/work/backseat.webp" width="819" height="1024" alt="Two kids sharing earbuds with Gizmo 1 in the back seat of a car" draggable="false" />
          </figure>
          <figure class="wp-card">
            <img src="/gizmo/work/magic-hand.webp" width="751" height="953" alt="Gizmo 1 poster: Magic you can hold" draggable="false" />
          </figure>
        </div>
        <div class="wp-gizmo-bot">
          <figure class="wp-card wp-gizmo-web">
            <img src="/gizmo/work/website.webp" width="1440" height="900" alt="Gizmo 1 launch website: Magic you can hold" draggable="false" />
            <figcaption class="wp-tag wp-tag--dark">Launch site</figcaption>
          </figure>
          <div class="wp-card wp-gizmo-char" role="img" aria-label="Gizmo character sprite, hover or tap to make him listen">
            <div class="wp-char-sprite"></div>
            <span class="wp-tag wp-tag--dark">Hover to listen</span>
          </div>
        </div>
      </div>
    </div>
  </div>`;

export function mountGizmoPanel(body, pixelRatio) {
  const gizmo = mountGizmo(body.querySelector(".wp-gizmo-device"), { fill: 0.94, pixelRatio });
  const stopChar = liveGizmo(body.querySelector(".wp-char-sprite"));
  const replayBtn = body.querySelector(".wp-gizmo-replay");

  let powerTimer = setTimeout(() => gizmo.powerOn?.(), 220);
  const onReplay = () => {
    clearTimeout(powerTimer);
    gizmo.powerOff?.();
    powerTimer = setTimeout(() => gizmo.powerOn?.(), 140);
  };
  replayBtn?.addEventListener("click", onReplay);

  return () => {
    clearTimeout(powerTimer);
    replayBtn?.removeEventListener("click", onReplay);
    gizmo.destroy();
    stopChar();
  };
}

const ODDBOX_BEATS = {
  wind: {
    img: "/oddbox/scenes/wind-gizmo.webp",
    sub: "Should they wait for the wind to get gentler, or fly right now?",
    options: [
      { label: "Wait for gentler wind", next: "wait" },
      { label: "Fly right now", next: "fly" },
    ],
  },
  wait: {
    img: "/oddbox/scenes/wind-brothers.webp",
    sub: "Wilbur pulls his scarf tight. “If we wait any longer, winter will beat us!”",
    options: [
      { label: "Fly right now", next: "fly" },
      { label: "Back to workshop", next: "workshop" },
    ],
  },
  fly: {
    img: "/oddbox/scenes/takeoff.webp",
    sub: "Twelve seconds in the sky! Gizmo holds the tripod steady as the Flyer lifts off.",
    options: [
      { label: "Replay choice", next: "wind" },
      { label: "Peek at workshop", next: "workshop" },
    ],
  },
  workshop: {
    img: "/oddbox/scenes/workshop.webp",
    sub: "“Ooh, little wings. I wonder if you can fly.”",
    options: [
      { label: "Head to Kitty Hawk", next: "wind" },
      { label: "Watch takeoff", next: "fly" },
    ],
  },
};

export const ODDBOX_PANEL = `
  <div class="panel-project wp-project">
    <header class="wp-head">
      <div class="panel-title">
        <h2 class="panel-title-name">Oddbox Kids</h2>
        <a class="panel-title-meta" href="https://gizmo.oddware.xyz" target="_blank" rel="noopener">gizmo.oddware.xyz ↗</a>
        <span class="panel-title-meta">2026</span>
      </div>
      <p class="wp-sub">A software pivot from Gizmo 1: interactive stories kids don’t just watch, but step inside.</p>
    </header>
    <div class="wp-grid wp-oddbox">
      <div class="wp-oddbox-main">
        <div class="wp-card wp-story" aria-label="Interactive story player preview from The Flying Machine">
          <img class="wp-story-img" src="/oddbox/scenes/wind-gizmo.webp" alt="Gizmo perched on a Kitty Hawk beach post in The Flying Machine" draggable="false" />
          <div class="wp-story-scrim" aria-hidden="true"></div>
          <span class="wp-tag wp-tag--interactive">Ep. 01 · The Flying Machine · Try a choice</span>
          <div class="wp-story-hud">
            <p class="wp-story-sub"><span>Should they wait for the wind to get gentler, or fly right now?</span></p>
            <div class="wp-story-choices">
              <button class="wp-story-pill" type="button" data-next="wait">Wait for gentler wind</button>
              <button class="wp-story-pill" type="button" data-next="fly">Fly right now</button>
            </div>
          </div>
        </div>
        <div class="wp-episodes" aria-label="Oddbox Kids episode library">
          <div class="wp-ep">
            <img src="/oddbox/episodes/flying-machine.webp" width="420" height="236" alt="The Flying Machine" draggable="false" />
            <span class="wp-ep-cap"><b>The Flying Machine</b><i>8m</i></span>
          </div>
          <div class="wp-ep">
            <img src="/oddbox/episodes/deep-sea.webp" width="420" height="236" alt="The Deep Sea" draggable="false" />
            <span class="wp-ep-cap"><b>The Deep Sea</b><i>5m</i></span>
          </div>
          <div class="wp-ep">
            <img src="/oddbox/episodes/everest.webp" width="420" height="236" alt="Everest" draggable="false" />
            <span class="wp-ep-cap"><b>Everest</b><i>6m</i></span>
          </div>
          <div class="wp-ep">
            <img src="/oddbox/episodes/bees.webp" width="420" height="236" alt="The Hive" draggable="false" />
            <span class="wp-ep-cap"><b>The Hive</b><i>5m</i></span>
          </div>
        </div>
      </div>
      <div class="wp-oddbox-side">
        <figure class="wp-card wp-oddbox-tour">
          <video autoplay muted loop playsinline preload="auto" poster="/oddbox/website-poster.webp" aria-label="Oddbox Kids landing page and episode browser tour">
            <source src="/oddbox/website-tour.mp4" type="video/mp4" />
          </video>
          <figcaption class="wp-tag">Web experience</figcaption>
        </figure>
        <div class="wp-oddbox-bot">
          <figure class="wp-card wp-oddbox-profile">
            <img src="/oddbox/add-child-modal.jpg" width="614" height="996" alt="Oddbox Kids add-a-child avatar menu" draggable="false" />
          </figure>
          <div class="wp-card wp-oddbox-loader-card" role="img" aria-label="Oddbox Kids animated hopping Gizmo loader">
            <svg class="obp-hop" viewBox="-0.65 -0.80 49.70 49.70" aria-hidden="true">
              <polygon points="26.9,0.7 30.6,12.1 39.3,10.6 37.3,19.3 46.5,23.8 37.9,29.2 40.4,37.3 31.9,37.1 29.2,47.4 22.3,39.4 14.5,43.7 13.4,34.9 1.9,34.4 9.5,25.8 4.4,19.0 12.4,16.3 10.6,4.5 20.7,10.9" fill="#f9027b" stroke="#17130f" stroke-width="3" stroke-linejoin="round" />
              <ellipse cx="18.6" cy="25.5" rx="5.8" ry="7.4" fill="#fdf802" stroke="#17130f" stroke-width="2.4" />
              <ellipse cx="30.2" cy="25.5" rx="5.8" ry="7.4" fill="#fdf802" stroke="#17130f" stroke-width="2.4" />
              <g class="obp-pupils">
                <ellipse cx="18.6" cy="25.5" rx="3.1" ry="4.4" fill="#17130f" />
                <ellipse cx="30.2" cy="25.5" rx="3.1" ry="4.4" fill="#17130f" />
              </g>
            </svg>
            <span class="wp-tag wp-tag--dark">Loader</span>
          </div>
        </div>
      </div>
    </div>
  </div>`;

export function mountOddboxPanel(body) {
  const img = body.querySelector(".wp-story-img");
  const subSpan = body.querySelector(".wp-story-sub span");
  const choicesEl = body.querySelector(".wp-story-choices");

  const renderBeat = (key) => {
    const beat = ODDBOX_BEATS[key];
    if (!beat || !img || !subSpan || !choicesEl) return;
    img.src = beat.img;
    subSpan.textContent = beat.sub;
    choicesEl.innerHTML = beat.options
      .map((o) => `<button class="wp-story-pill" type="button" data-next="${o.next}">${o.label}</button>`)
      .join("");
  };

  const onClick = (e) => {
    const btn = e.target.closest(".wp-story-pill");
    if (!btn) return;
    renderBeat(btn.dataset.next);
  };
  choicesEl?.addEventListener("click", onClick);

  return () => {
    choicesEl?.removeEventListener("click", onClick);
  };
}

export const CAST_PANEL = `
  <div class="panel-project wp-project">
    <header class="wp-head">
      <div class="panel-title">
        <h2 class="panel-title-name">Cast</h2>
        <a class="panel-title-meta" href="https://getcast.xyz" target="_blank" rel="noopener">getcast.xyz ↗</a>
        <span class="panel-title-meta">2026</span>
      </div>
      <p class="wp-sub">Generate campaign-ready creative assets with real, licensed models.</p>
    </header>
    <div class="wp-grid wp-cast">
      <div class="wp-cast-main">
        <div class="wp-card wp-cast-app" data-surface="models">
          <div class="wp-cast-bar">
            <svg class="wp-cast-mark" viewBox="390 440 484 395" fill="currentColor" aria-hidden="true">${CAST_MARK}</svg>
            <div class="wp-cast-groove" role="tablist" aria-label="Cast workspace views">
              <span class="wp-cast-thumb" aria-hidden="true"></span>
              <button class="wp-cast-tab" type="button" role="tab" data-tab="products" aria-selected="false">PRODUCTS</button>
              <button class="wp-cast-tab" type="button" role="tab" data-tab="models" aria-selected="true">MODELS</button>
              <button class="wp-cast-tab" type="button" role="tab" data-tab="discover" aria-selected="false">DISCOVER</button>
            </div>
            <span class="wp-cast-dot" aria-hidden="true"></span>
          </div>
          <div class="wp-cast-views">
            <div class="wp-cast-view" data-view="products">
              <img src="/images/cast/c5.webp" alt="Cast Products catalog grid" draggable="false" />
            </div>
            <div class="wp-cast-view is-active" data-view="models">
              <video autoplay muted loop playsinline preload="auto" poster="/images/cast/c4.webp" aria-label="Cast licensed models gallery walkthrough">
                <source src="/videos/cast/c11.mp4" type="video/mp4" />
              </video>
            </div>
            <div class="wp-cast-view" data-view="discover">
              <img src="/images/cast/c6.webp" alt="Cast Discover editorial campaign gallery" draggable="false" />
            </div>
          </div>
        </div>
        <div class="wp-cast-pair">
          <figure class="wp-card wp-cast-landing">
            <img src="/images/cast/c1.webp" width="1920" height="998" alt="Cast landing page: Real, licensed faces for AI creative" draggable="false" />
            <figcaption class="wp-tag wp-tag--dark">Brand landing</figcaption>
          </figure>
          <figure class="wp-card wp-cast-output">
            <img src="/images/cast/c8.webp" alt="Editorial campaign asset generated in Cast Studio" draggable="false" />
            <figcaption class="wp-tag">Studio output</figcaption>
          </figure>
        </div>
      </div>
      <figure class="wp-card wp-cast-modal">
        <img src="/images/cast/c12.webp" width="1340" height="1644" alt="Cast Model 03 multi-angle model card modal" draggable="false" />
        <figcaption class="wp-tag">Multi-angle model card</figcaption>
      </figure>
    </div>
  </div>`;

export function mountCastPanel(body) {
  const app = body.querySelector(".wp-cast-app");
  const tabs = [...body.querySelectorAll(".wp-cast-tab")];
  const views = [...body.querySelectorAll(".wp-cast-view")];

  const select = (name) => {
    if (!app) return;
    app.dataset.surface = name;
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
    views.forEach((v) => v.classList.toggle("is-active", v.dataset.view === name));
  };

  const onClick = (e) => {
    const btn = e.target.closest(".wp-cast-tab");
    if (btn) select(btn.dataset.tab);
  };
  app?.addEventListener("click", onClick);

  return () => {
    app?.removeEventListener("click", onClick);
  };
}
