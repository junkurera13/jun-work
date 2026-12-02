import { mountGizmo } from "../gizmo/gizmo.js";
import { liveGizmo } from "./gizmo-bits.js";
import { VOICE_PILLS, startVoicePills } from "./voice-pill.js";
import { slateWaves } from "./slate-waves.js";
import { mountPanelScroll } from "./panel-scroll.js";
// Slate's Dreaming widget, built from the Slate repo (see the top of dreaming.js)
import { mountDreaming } from "./dreaming.js";
import "./dreaming.css";
// the Slate 1 wordmark's face (round, slab-footed mono)
import "@fontsource/space-mono/400.css";

const CAST_MARK = `<path d="M 392 571 C 393 569, 398 568, 405 567 L 503 559 C 540 557, 590 556, 624 556 C 628 556, 630 555, 631 553 C 632 551, 629 549, 624 547 L 557 510 C 553 508, 551 504, 551 500 L 551 495 L 560 447 C 561 443, 563 440, 568 440 L 697 440 C 702 440, 704 443, 706 451 L 726 546 C 728 551, 731 555, 736 556 L 858 567 C 867 568, 872 572, 873 578 C 874 581, 873 585, 873 590 L 861 690 C 860 696, 856 700, 851 700 L 785 693 C 776 692, 771 693, 768 696 C 765 699, 765 702, 766 706 L 797 823 C 799 831, 796 835, 790 835 L 676 835 C 670 835, 666 831, 664 825 L 636 711 C 635 707, 633 705, 631 705 C 629 705, 628 708, 627 712 L 601 824 C 599 830, 596 833, 590 834 L 474 835 C 469 835, 466 832, 468 823 L 499 702 C 500 698, 498 695, 495 693 C 492 691, 487 692, 481 693 L 415 700 C 409 700, 405 697, 404 691 L 392 593 C 391 584, 390 576, 392 571 Z" />`;

const SLATE_STATES = [
  { strong: "On it.", live: "Comparing nonstop flights to Tokyo…", computer: true },
  { strong: "Built it.", live: "Pinned your calorie tracker to Home.", computer: false },
  { strong: "On it.", live: "Summarizing Josh’s update over X…", computer: true },
  { strong: "Done.", live: "Reminder set for Knicks tomorrow 9:30 AM.", computer: false },
];

// The new panel layout (being redone one panel at a time): in the title
// row, right after the name, a small ? that opens a popover under it with
// a short description of the product (info); under the title row, a strip
// that scrolls sideways (pieces), with its bar along the bottom.
const info = (name, desc) => `<span class="wp-info">
          <button class="wp-info-btn" type="button" aria-expanded="false" aria-label="About ${name}">?</button>
          <span class="wp-info-card" role="region" aria-label="About ${name}"><span class="wp-info-body"><span class="wp-desc-text">${desc}</span></span></span>
        </span>`;
const strip = (name, pieces = "") => `
    <div class="wp-scroll-wrap">
      <div class="wp-scroll" tabindex="0" aria-label="${name}, scroll sideways">
        <div class="wp-strip">${pieces}
        </div>
      </div>
      <i class="wp-edge wp-edge--l" aria-hidden="true"></i>
      <i class="wp-edge wp-edge--r" aria-hidden="true"></i>
    </div>
    <div class="wp-scrollbar" aria-hidden="true"><div class="wp-scrollbar-thumb"></div></div>`;

// The ? and its popover: a dark frosted card under the ?, with a little
// tail pointing up at it. The card sits centred on the ?, slid sideways to
// stay inside the panel (the tail stays on the ?); its outline, tail and
// all, is one clip path, so the frost runs through the tail seamlessly.
// It opens on hover (a tap, on touch); leaving, a tap elsewhere, or Escape
// closes it.
const TAIL = 9; // the tail's height; the card's body starts below it
// The card's left edge runs straight up into the tail: its point is the
// card's top left corner (just rounded off), right under the ?, and it
// sweeps back down into the top edge.
const TIP = 2; // how far in the point's (rounded) tip sits
const popover = (w, h, r = 20) =>
  `M0 ${TIP}C0 ${TIP / 2} ${TIP / 2} 0 ${TIP} 0C${TIP + 8} 0 12 ${TAIL} 24 ${TAIL}` +
  `H${w - r}A${r} ${r} 0 0 1 ${w} ${TAIL + r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}Z`;

function mountInfo(body) {
  const info = body.querySelector(".wp-info");
  const btn = info?.querySelector(".wp-info-btn");
  const card = info?.querySelector(".wp-info-card");
  const panel = body.closest(".panel");
  const close = panel?.querySelector(".panel-close");
  if (!info || !btn || !card || !close) return () => {};

  // between the panel's inner edges: from the x's far edge, mirrored
  const place = () => {
    const b = btn.getBoundingClientRect();
    // the point under the ?'s centre; the card runs right from there, as
    // far as the x's far edge at most
    const left = b.left + b.width / 2 - TIP;
    info.style.setProperty("--info-room", `${close.getBoundingClientRect().right - left}px`);
    card.style.left = `${left - info.getBoundingClientRect().left}px`;
    card.style.setProperty("--tail-x", `${TIP}px`);
    card.style.clipPath = `path("${popover(card.offsetWidth, card.offsetHeight)}")`;
  };
  const ro = new ResizeObserver(place);
  ro.observe(card);
  ro.observe(body);
  place();

  const set = (open) => {
    if (open) place();
    info.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
  };
  // with a mouse it opens on hover, over the ? or the card, and closes a
  // beat after the pointer leaves both (so a quick pass across the gap
  // doesn't shut it); touch taps it open and shut
  let shut = 0;
  const onEnter = (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(shut);
    set(true);
  };
  const onLeave = (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(shut);
    shut = setTimeout(() => set(false), 140);
  };
  let viaMouse = false;
  const onBtnDown = (e) => (viaMouse = e.pointerType === "mouse");
  const onClick = () => {
    if (viaMouse) return set(true); // hover already opened it
    set(!info.classList.contains("is-open"));
  };
  // keyboard: focusing the ? opens it, tabbing away closes it
  const onFocus = () => btn.matches(":focus-visible") && set(true);
  const onBlur = () => set(false);
  const onDown = (e) => {
    if (info.classList.contains("is-open") && !info.contains(e.target)) set(false);
  };
  // Escape closes the card first, and the panel only once it's shut
  const onKey = (e) => {
    if (e.key !== "Escape" || !info.classList.contains("is-open")) return;
    e.stopPropagation();
    set(false);
  };
  btn.addEventListener("click", onClick);
  btn.addEventListener("pointerdown", onBtnDown);
  btn.addEventListener("focus", onFocus);
  btn.addEventListener("blur", onBlur);
  info.addEventListener("pointerenter", onEnter);
  info.addEventListener("pointerleave", onLeave);
  body.addEventListener("pointerdown", onDown);
  addEventListener("keydown", onKey, true);
  return () => {
    ro.disconnect();
    clearTimeout(shut);
    btn.removeEventListener("click", onClick);
    btn.removeEventListener("pointerdown", onBtnDown);
    btn.removeEventListener("focus", onFocus);
    btn.removeEventListener("blur", onBlur);
    info.removeEventListener("pointerenter", onEnter);
    info.removeEventListener("pointerleave", onLeave);
    body.removeEventListener("pointerdown", onDown);
    removeEventListener("keydown", onKey, true);
  };
}

// Starts a panel's new layout: the + card and the strip's bar.
function mountStrip(body) {
  const stopInfo = mountInfo(body);
  const stopScroll = mountPanelScroll(body.querySelector(".wp-scroll"), body.querySelector(".wp-scrollbar"));
  return () => {
    stopInfo();
    stopScroll();
  };
}

// While a panel's old contents are hidden (kept, not deleted), they don't run.
const oldHidden = (body) => body.querySelector(".wp-grid")?.hidden;

export const SLATE_PANEL = `
  <div class="panel-project wp-project">
    <header class="wp-head">
      <div class="panel-title">
        <h2 class="panel-title-name">Slate</h2>
        ${info("Slate", "<span class='wp-desc-par'>The most proactive personal agent. Slate works on its own computer, just like you would.</span><span class='wp-desc-par'>There is one continuous chat: no threads, no visible subagents. Home is where Slate generates tools you can fully customize, like a workout app that checks Gmail for Uber Eats orders and logs the calories itself.</span><span class='wp-desc-par'>Every night, Slate reviews your apps and messages to improve its memory and find useful things to do around your priorities, interests, and goals. Sometimes, it does them for you.</span>")}
        <a class="panel-title-meta" href="https://slate.oddware.xyz" target="_blank" rel="noopener">slate.oddware.xyz ↗</a>
      </div>
      <p class="wp-sub" hidden><span class='wp-desc-par'>The most proactive personal agent. Slate works on its own computer, just like you would.</span><span class='wp-desc-par'>There is one continuous chat: no threads, no visible subagents. Home is where Slate generates tools you can fully customize, like a workout app that checks Gmail for Uber Eats orders and logs the calories itself.</span><span class='wp-desc-par'>Every night, Slate reviews your apps and messages to improve its memory and find useful things to do around your priorities, interests, and goals. Sometimes, it does them for you.</span></p>
    </header>
    <div class="wp-grid wp-slate" hidden>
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
    ${strip(
      "Slate",
      `<figure class="wp-piece wp-slate-video"><video src="/slate/slate1.mp4" poster="/slate/slate1-poster.jpg" width="3584" height="2160" autoplay muted loop playsinline preload="metadata" aria-label="Slate website: landing page showcase"></video><span class="wp-slate-download" aria-hidden="true">Download<svg viewBox="0 0 10 6" fill="none"><path d="M1 1.25 5 5l4-3.75" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></figure>
        <figure class="wp-piece wp-slate-icon" aria-label="Slate app icon">
          <img src="/slate/icon.webp" width="512" height="512" alt="Slate app icon" draggable="false" />
        </figure>
        <div class="wp-slate-brand-stack">
          <figure class="wp-piece wp-slate-logos" aria-label="Slate logos in dark and light mode">
            <div class="wp-slate-logo-modes">
              <span class="wp-slate-logo-variant wp-slate-logo-variant--dark">
                <span class="wp-slate-logo-mark"></span>
                <span class="wp-slate-logo-word"></span>
              </span>
              <span class="wp-slate-logo-variant wp-slate-logo-variant--light">
                <span class="wp-slate-logo-mark"></span>
                <span class="wp-slate-logo-word"></span>
              </span>
            </div>
          </figure>
          <figure class="wp-piece wp-slate-quick">
            <img class="wp-slate-quick-img" src="/slate/quick-flight.png" width="1024" height="192" alt="Slate quick bar finding the cheapest flight to San Francisco from Seoul" draggable="false" />
          </figure>
        </div>
        <figure class="wp-piece wp-mark-card"><span class="slate-mark" role="img" aria-label="Slate 1"><span>slate</span><span>1</span></span></figure>
        <figure class="wp-piece"><img src="/slate/home.webp" width="1920" height="1200" alt="Slate's home screen: Slate's widget in the middle, with the widgets it made scattered around it: a daily verse, a book in progress, a flight, the song playing, a dictation recorder, a whiteboard shared with Slate, a ryokan deposit read from email, and a cherry blossom forecast for the trip" loading="lazy" draggable="false" /></figure>
        <figure class="wp-piece"><video src="/slate/agent-widget.mp4" poster="/slate/agent-widget-poster.webp" width="720" height="720" autoplay muted loop playsinline preload="metadata" aria-label="Slate's widget while it works: light rolls off its edges and its computer button glows green"></video></figure>
        <figure class="wp-piece wp-slate-dream" role="img" aria-label="Slate's Dreaming widget: each night a liquid-metal glow morphs while Slate reads back over the day, updates its memory, and finds things to do"><div class="wp-dream-tile"></div></figure>
        <figure class="wp-piece wp-slate-voices" role="img" aria-label="Slate Right Command voice mode pills: listening and speaking">
          <div class="wp-voice-stack">${VOICE_PILLS}</div>
        </figure>
        <figure class="wp-piece"><img src="/slate/agent-chat.webp" width="1920" height="1200" alt="Slate's chat booking a restaurant table, with Slate's computer showing the booking page" loading="lazy" draggable="false" /></figure>
        <figure class="wp-piece wp-slate-form" role="img" aria-label="Slate asking for a card in the chat: a form for the card number, expiry, CVC, name and postcode, with a Pay ¥20,000 button">
          <div class="sf-stack" aria-hidden="true">
            <p class="sf-say">To hold the room, I need a card for the ¥20,000 deposit.</p>
            <div class="sf-card">
              <div class="sf-head">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/></svg>
                Card for Ryokan Kaze
                <span class="sf-close"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></span>
              </div>
              <div class="sf-fields">
                <span class="sf-field">4242 4242 4242 4242</span>
                <span class="sf-field is-half">09/29</span>
                <span class="sf-field is-half is-empty is-focus"><i class="sf-caret"></i>CVC</span>
                <span class="sf-field is-empty">Name on card</span>
                <span class="sf-field is-empty">Postcode</span>
              </div>
              <div class="sf-foot">
                <span class="sf-note"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>Secured by <svg class="sf-link" viewBox="0 0 78 26" role="img" aria-label="Link"><circle cx="13" cy="13" r="13" fill="#00d66f"/><path d="M12.462 5.2H8.434c.783 3.26 3.072 6.048 5.936 7.8-2.87 1.753-5.153 4.54-5.936 7.8h4.028c.998-3.016 3.763-5.637 7.16-6.172v-3.26c-3.402-.531-6.167-3.152-7.16-6.168" fill="#011e0f"/><path fill="currentColor" d="M39.321 3.983c0-1.222 1.035-2.215 2.252-2.215 1.218 0 2.253.998 2.253 2.215a2.254 2.254 0 0 1-2.253 2.241 2.234 2.234 0 0 1-2.252-2.241M32.638 2.08h3.919v21.84h-3.92zM43.554 8.32h-3.95v15.6h3.95zM71.954 15.59c2.973-1.82 4.996-4.53 5.795-7.276H73.8c-1.03 2.621-3.392 4.592-5.989 5.43V2.073h-3.95v21.84h3.95V17.42c3.015.748 5.398 3.343 6.213 6.494H78c-.606-3.307-2.88-6.4-6.046-8.325M50.556 10.067c1.035-1.368 3.052-2.163 4.687-2.163 3.052 0 5.576 2.22 5.58 5.574v10.436h-3.95v-9.568c0-1.378-.616-2.969-2.617-2.969-2.352 0-3.705 2.075-3.705 4.503v8.045H46.6V8.33h3.955z"/></svg></span>
                <span class="sf-pay">Pay ¥20,000</span>
              </div>
            </div>
          </div>
        </figure>
        <figure class="wp-piece"><video src="/slate/slate2.mp4" poster="/slate/slate2-poster.jpg" width="3564" height="2160" autoplay muted loop playsinline preload="metadata" aria-label="Slate quick bar over Pinterest"></video></figure>
        <figure class="wp-piece"><img src="/slate/float-chat.webp" width="1920" height="1200" alt="Slate's floating chat over a web page, opened with a double tap of right Command" loading="lazy" draggable="false" /></figure>`
    )}
  </div>`;

export function mountSlatePanel(body) {
  const stripOnly = mountStrip(body);
  const dreamEl = body.querySelector(".wp-dream-tile");
  const stopDream = dreamEl ? mountDreaming(dreamEl) : () => {};
  const stopStrip = () => {
    stripOnly();
    stopDream();
  };
  const stripEl = body.querySelector(".wp-strip");
  if (stripEl) startVoicePills(stripEl);
  if (oldHidden(body)) return stopStrip;
  startVoicePills(body.querySelector(".wp-grid") ?? body);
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
    stopStrip();
    stopWaves?.();
    stage?.removeEventListener("click", advance);
    stage?.removeEventListener("keydown", onKey);
  };
}

// Emptied for now (hidden, not deleted) while the layout is redone: only
// the title row and the close button show. Remove the "hidden"s to bring
// the old contents back.
export const GIZMO_PANEL = `
  <div class="panel-project wp-project">
    <header class="wp-head">
      <div class="panel-title">
        <h2 class="panel-title-name">Oddware Gizmo 1</h2>
        ${info("Oddware Gizmo 1", "An AI handheld for kids with no apps. Hold the button and talk, and Gizmo morphs in real time into whatever kids need: a tutor, a game master, a story, a video, a mini app, or a game. No feed deciding what comes next.")}
        <a class="panel-title-meta" href="https://gizmo.oddware.xyz/device" target="_blank" rel="noopener">gizmo.oddware.xyz/device ↗</a>
      </div>
      <p class="wp-sub" hidden>An AI handheld for kids with no apps. Hold the button and talk, and Gizmo morphs in real time into whatever kids need: a tutor, a game master, a story, a video, a mini app, or a game. No feed deciding what comes next.</p>
    </header>
    <div class="wp-grid wp-gizmo" hidden>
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
    ${strip(
      "Oddware Gizmo 1",
      `
        <div class="wp-strip-gizmo" role="img" aria-label="Oddware Gizmo 1, interactive 3D handheld: drag to turn it, press the pink side button to talk"></div>
        <figure class="wp-piece"><img src="/gizmo/work/website.webp" width="1440" height="900" alt="Gizmo 1 launch website: Magic you can hold" draggable="false" /></figure>
        <figure class="wp-piece"><img src="/gizmo/work/magic-hand.webp" width="751" height="953" alt="Gizmo 1 poster: Magic you can hold" draggable="false" /></figure>
        <figure class="wp-piece"><video src="/gizmo/work/sky-app.mp4" poster="/gizmo/work/sky-app-poster.webp" width="1440" height="900" autoplay muted loop playsinline preload="metadata" aria-label="Gizmo web app: Gizmo looks up, the camera rises through the clouds to the mini apps he made, floating as portals"></video></figure>
        <figure class="wp-piece"><img src="/gizmo/work/backseat.webp" width="819" height="1024" alt="Gizmo 1 ad: two kids sharing earbuds with Gizmo 1 in the back seat of a car" draggable="false" /></figure>`
    )}
  </div>`;

const BOOT_DELAY_MS = 1200;

export function mountGizmoPanel(body, pixelRatio) {
  const stopScroll = mountStrip(body);
  // on the strip: the live Gizmo 1, switching itself on as it opens and
  // then staying home on his little hill
  const device = mountGizmo(body.querySelector(".wp-strip-gizmo"), {
    fill: 0.94,
    pixelRatio,
  });
  // let the panel settle first, then press the pink button to switch him on
  const bootTimer = setTimeout(() => device.powerOn?.(), BOOT_DELAY_MS);
  const stopStrip = () => {
    clearTimeout(bootTimer);
    device.destroy();
    stopScroll();
  };
  if (oldHidden(body)) return stopStrip;
  const gizmo = mountGizmo(body.querySelector(".wp-gizmo-device"), { fill: 0.94, pixelRatio });
  const stopChar = liveGizmo(body.querySelector(".wp-char-sprite"));
  const replayBtn = body.querySelector(".wp-gizmo-replay");

  let powerTimer = setTimeout(() => gizmo.powerOn?.(), BOOT_DELAY_MS);
  const onReplay = () => {
    clearTimeout(powerTimer);
    gizmo.powerOff?.();
    powerTimer = setTimeout(() => gizmo.powerOn?.(), 600);
  };
  replayBtn?.addEventListener("click", onReplay);

  return () => {
    stopStrip();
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
        ${info("Oddbox Kids", "An interactive TV show for kids, generated by AI. Steer an episode in real time as it plays, or make a new one of your own.")}
        <a class="panel-title-meta" href="https://gizmo.oddware.xyz" target="_blank" rel="noopener">gizmo.oddware.xyz ↗</a>
      </div>
      <p class="wp-sub" hidden>An interactive TV show for kids, generated by AI. Steer an episode in real time as it plays, or make a new one of your own.</p>
    </header>
    <div class="wp-grid wp-oddbox" hidden>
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
    ${strip(
      "Oddbox Kids",
      `<figure class="wp-piece"><video src="/oddbox/website-tour.mp4" poster="/oddbox/website-poster.webp" width="1774" height="1080" autoplay muted loop playsinline preload="metadata" aria-label="Oddbox Kids website: landing page scrolling down to the forest footer with Start a story"></video></figure>
        <figure class="wp-piece"><video src="/oddbox/episodes-tour.mp4" poster="/oddbox/episodes-poster.webp" width="1784" height="1080" autoplay muted loop playsinline preload="metadata" aria-label="The Adventures of Gizmo home: browsing the episode library by Adventures and History"></video></figure>
        <figure class="wp-piece"><video src="/oddbox/episode-player.mp4" poster="/oddbox/episode-poster.webp" width="1796" height="1080" autoplay muted loop playsinline preload="metadata" aria-label="The Flying Machine playing in the episode player: the Wright brothers' bicycle shop on a snowy night, with narration captions"></video></figure>
        <figure class="wp-piece"><video src="/oddbox/profiles-tour.mp4" poster="/oddbox/profiles-poster.webp" width="1788" height="1080" autoplay muted loop playsinline preload="metadata" aria-label="Parents-only passcode gate and edit-child avatar picker"></video></figure>
        <figure class="wp-piece wp-piece--loader" role="img" aria-label="Oddbox Kids loader: Gizmo hopping on yellow">
          <svg class="obp-hop" viewBox="-0.65 -0.80 49.70 49.70" aria-hidden="true">
            <polygon points="26.9,0.7 30.6,12.1 39.3,10.6 37.3,19.3 46.5,23.8 37.9,29.2 40.4,37.3 31.9,37.1 29.2,47.4 22.3,39.4 14.5,43.7 13.4,34.9 1.9,34.4 9.5,25.8 4.4,19.0 12.4,16.3 10.6,4.5 20.7,10.9" fill="#f9027b" stroke="#17130f" stroke-width="3" stroke-linejoin="round" />
            <ellipse cx="18.6" cy="25.5" rx="5.8" ry="7.4" fill="#fdf802" stroke="#17130f" stroke-width="2.4" />
            <ellipse cx="30.2" cy="25.5" rx="5.8" ry="7.4" fill="#fdf802" stroke="#17130f" stroke-width="2.4" />
            <g class="obp-pupils">
              <ellipse cx="18.6" cy="25.5" rx="3.1" ry="4.4" fill="#17130f" />
              <ellipse cx="30.2" cy="25.5" rx="3.1" ry="4.4" fill="#17130f" />
            </g>
          </svg>
        </figure>`
    )}
  </div>`;

export function mountOddboxPanel(body) {
  const stopStrip = mountStrip(body);
  if (oldHidden(body)) return stopStrip;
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
    stopStrip();
    choicesEl?.removeEventListener("click", onClick);
  };
}

const castApp = (cls = "wp-card") => `
        <div class="${cls} wp-cast-app" data-surface="models">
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
        </div>`;

export const CAST_PANEL = `
  <div class="panel-project wp-project">
    <header class="wp-head">
      <div class="panel-title">
        <h2 class="panel-title-name">Cast</h2>
        ${info("Cast", "An AI creative suite for ecommerce brands: campaign-ready assets, generated with real, licensed models. On the other side, models license their likeness through a Cast profile and get paid every time a brand downloads an asset made with it.")}
        <a class="panel-title-meta" href="https://getcast.xyz" target="_blank" rel="noopener">getcast.xyz ↗</a>
      </div>
      <p class="wp-sub" hidden>An AI creative suite for ecommerce brands: campaign-ready assets, generated with real, licensed models. On the other side, models license their likeness through a Cast profile and get paid every time a brand downloads an asset made with it.</p>
    </header>
    <div class="wp-grid wp-cast" hidden>
      <div class="wp-cast-main">
${castApp()}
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
    ${strip(
      "Cast",
      `<figure class="wp-piece"><img src="/images/cast/c1.webp" width="1920" height="998" alt="Cast website: Real, licensed faces for AI creative" draggable="false" /></figure>
        <figure class="wp-piece"><video src="/videos/cast/cast1.mp4" width="1784" height="1080" autoplay muted loop playsinline preload="metadata" aria-label="Cast app: browsing licensed models and opening a model card"></video></figure>
        <figure class="wp-piece"><img src="/images/cast/c13.png" width="1024" height="615" alt="Cast model card: Model 01 multi-angle photo modal" draggable="false" /></figure>
        <figure class="wp-piece wp-piece--wide-detail"><video src="/videos/cast/cast2.mp4" width="3840" height="1140" autoplay muted loop playsinline preload="metadata" aria-label="Cast workspace navigation: switching between Products, Models, and Discover"></video></figure>
        <figure class="wp-piece"><video src="/videos/cast/cast3.mp4" width="2888" height="2160" autoplay muted loop playsinline preload="metadata" aria-label="Cast Studio: generating a product image with a licensed model"></video></figure>
        <figure class="wp-piece"><img src="/images/cast/c14.png" width="1024" height="620" alt="Cast Studio workspace: generated editorial image, prompt composer, and layout controls" draggable="false" /></figure>`
    )}
  </div>`;

export function mountCastPanel(body) {
  const stopStrip = mountStrip(body);

  const select = (app, name) => {
    app.dataset.surface = name;
    app.querySelectorAll(".wp-cast-tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
    app.querySelectorAll(".wp-cast-view").forEach((v) => v.classList.toggle("is-active", v.dataset.view === name));
  };

  const onClick = (e) => {
    const btn = e.target.closest(".wp-cast-tab");
    const app = btn?.closest(".wp-cast-app");
    if (app) select(app, btn.dataset.tab);
  };
  body.addEventListener("click", onClick);

  return () => {
    stopStrip();
    body.removeEventListener("click", onClick);
  };
}
