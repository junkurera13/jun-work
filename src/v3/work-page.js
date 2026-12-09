// WORK as a page: once the cards have shrunk into tiles at the top
// (main.js: updateShrink), the selected project's work runs down the page
// under them. The page is a fixed layer the scroll moves (so it can fade
// out under the tiles over the page's own grain, not over a band of flat
// colour), and the body is made tall enough to scroll through all of it.
import { mountGizmo } from "../gizmo/gizmo.js";
import { shaped } from "./shape.js";
import { VOICE_PILLS, startVoicePills } from "./voice-pill.js";
import { mountDreaming } from "./dreaming.js";

// the Gizmo switches itself on only once the cards have landed as tiles and
// the page has sat there this long (scrolling back up before then calls it off)
const BOOT_DELAY_MS = 2200;
// Gizmo switches himself on once a visit: the first time his page is landed on. Back on his page
// later he's left off (his button still works); a reload starts over.
let gizmoBooted = false;
// the scroll after the tiles land over which the page rises into place,
// as a share of the screen's height
const HOLD = 0.6;
// wide enough for the project's name, line and link to sit in a panel on the
// far left, beside the work (otherwise they head the work, at its top)
const wide = matchMedia("(min-width: 1180px)");

// a project's head: its name, link and line (the left panel, on wide screens)
const head = (name, href, link, desc) => `
    <header class="work-head">
      <h2 class="work-name">${name}</h2>
      <a class="work-link" href="${href}" target="_blank" rel="noopener">${link} ↗</a>
      <div class="work-desc">${desc}</div>
    </header>`;
const video = (src, w, h, label, poster = "") =>
  `<video src="${src}"${poster ? ` poster="${poster}"` : ""} width="${w}" height="${h}" autoplay muted loop playsinline preload="metadata" aria-label="${label}"></video>`;
const img = (src, w, h, alt) => `<img src="${src}" width="${w}" height="${h}" alt="${alt}" draggable="false" loading="lazy" />`;

const GIZMO = `
  <article class="work-project" aria-label="Oddware Gizmo 1">
    ${head("Oddware Gizmo 1", "https://gizmo.oddware.xyz/device", "gizmo.oddware.xyz/device", "An AI handheld for kids with no apps. Hold the button and talk, and Gizmo morphs in real time into whatever kids need: a tutor, a game master, a story, a video, a mini app, or a game. No feed deciding what comes next.")}
    <div class="work-device" role="img" aria-label="Oddware Gizmo 1, interactive 3D handheld: drag to turn it, press the pink side button to talk"></div>
    <figure class="work-piece work-piece--wide">
      <img src="/gizmo/work/website.webp" width="1440" height="900" alt="Gizmo 1 launch website: Magic you can hold" draggable="false" loading="lazy" />
    </figure>
    <div class="work-pair">
      <figure class="work-piece">
        <img src="/gizmo/work/magic-hand-clean.webp" width="751" height="953" alt="Gizmo 1 poster: a hand holding Gizmo 1, drawn as a glowing yellow blur" draggable="false" loading="lazy" />
      </figure>
      <figure class="work-piece">
        <img src="/gizmo/work/backseat.webp" width="819" height="1024" alt="Gizmo 1 ad: two kids sharing earbuds with Gizmo 1 in the back seat of a car" draggable="false" loading="lazy" />
      </figure>
    </div>
    <figure class="work-piece work-piece--wide work-gizmo-stories">
      <iframe src="/gizmo-stories/?show=mission" title="Why Gizmo exists: a line-up of Gizmos, from his website"></iframe>
    </figure>
    <figure class="work-piece work-piece--wide work-gizmo-stories">
      <iframe src="/gizmo-stories/" title="Stories that make your kid wonder: Gizmo's stories from his website, playable"></iframe>
    </figure>
    <figure class="work-piece work-piece--wide">
      <video src="/gizmo/work/sky-app.mp4" poster="/gizmo/work/sky-app-poster.webp" width="1440" height="900" autoplay muted loop playsinline preload="metadata" aria-label="Gizmo web app: Gizmo looks up, the camera rises through the clouds to the mini apps he made, floating as portals"></video>
    </figure>
  </article>`;

// Gizmo hopping, Oddbox Kids' loader
const HOP = `
        <svg class="obp-hop" viewBox="-0.65 -0.80 49.70 49.70" aria-hidden="true">
          <polygon points="26.9,0.7 30.6,12.1 39.3,10.6 37.3,19.3 46.5,23.8 37.9,29.2 40.4,37.3 31.9,37.1 29.2,47.4 22.3,39.4 14.5,43.7 13.4,34.9 1.9,34.4 9.5,25.8 4.4,19.0 12.4,16.3 10.6,4.5 20.7,10.9" fill="#f9027b" stroke="#17130f" stroke-width="3" stroke-linejoin="round" />
          <ellipse cx="18.6" cy="25.5" rx="5.8" ry="7.4" fill="#fdf802" stroke="#17130f" stroke-width="2.4" />
          <ellipse cx="30.2" cy="25.5" rx="5.8" ry="7.4" fill="#fdf802" stroke="#17130f" stroke-width="2.4" />
          <g class="obp-pupils">
            <ellipse cx="18.6" cy="25.5" rx="3.1" ry="4.4" fill="#17130f" />
            <ellipse cx="30.2" cy="25.5" rx="3.1" ry="4.4" fill="#17130f" />
          </g>
        </svg>`;

const ODDBOX = `
  <article class="work-project" aria-label="Oddbox Kids">
    ${head("Oddbox Kids", "https://gizmo.oddware.xyz", "gizmo.oddware.xyz", "A streaming service for kids where every show is interactive and made with AI. Think of a Disney or Cartoon Network that never runs out: an endless library of animated shows that listen as they play. Kids can steer an episode as it unfolds, make new episodes of the shows they love, or dream up a brand-new show of their own.")}
    <figure class="work-piece">${video("/oddbox/website-tour.mp4", 1774, 1080, "Oddbox Kids website: landing page scrolling down to the forest footer with Start a story", "/oddbox/website-poster.webp")}</figure>
    <figure class="work-piece">${video("/oddbox/episodes-tour.mp4", 1784, 1080, "The Adventures of Gizmo home: browsing the episode library by Adventures and History", "/oddbox/episodes-poster.webp")}</figure>
    <figure class="work-piece">${video("/oddbox/episode-player.mp4", 1796, 1080, "The Flying Machine playing in the episode player: the Wright brothers' bicycle shop on a snowy night, with narration captions", "/oddbox/episode-poster.webp")}</figure>
    <div class="work-pair work-pair--wide-first">
      <figure class="work-piece">${video("/oddbox/profiles-tour.mp4", 1788, 1080, "Parents-only passcode gate and edit-child avatar picker", "/oddbox/profiles-poster.webp")}</figure>
      <figure class="work-piece work-loader" role="img" aria-label="Oddbox Kids loader: Gizmo hopping on yellow">${HOP}</figure>
    </div>
  </article>`;

const SLATE_DESC = `<p>The most proactive personal agent. Slate works on its own computer, just like you would.</p><p>There is one continuous chat: no threads, no visible subagents. Home is where Slate generates tools you can fully customize, like a workout app that checks Gmail for Uber Eats orders and logs the calories itself.</p><p>Every night, Slate reviews your apps and messages to improve its memory and find useful things to do around your priorities, interests, and goals. Sometimes, it does them for you.</p>`;

const SLATE = `
  <article class="work-project" aria-label="Slate">
    ${head("Slate", "https://slate.oddware.xyz", "slate.oddware.xyz", SLATE_DESC)}
    <figure class="work-piece work-slate-video">${video("/slate/slate1.mp4", 3584, 2160, "Slate website: landing page showcase", "/slate/slate1-poster.jpg")}<span class="wp-slate-download" aria-hidden="true">Download<svg viewBox="0 0 10 6" fill="none"><path d="M1 1.25 5 5l4-3.75" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></figure>
    <div class="work-pair work-pair--brand">
      <figure class="work-piece work-slate-icon" aria-label="Slate app icon">${img("/slate/icon.webp", 512, 512, "Slate app icon")}</figure>
      <div class="work-stack">
        <figure class="work-piece wp-slate-logos" aria-label="Slate logos in dark and light mode">
          <div class="wp-slate-logo-modes">
            <span class="wp-slate-logo-variant wp-slate-logo-variant--dark"><span class="wp-slate-logo-mark"></span><span class="wp-slate-logo-word"></span></span>
            <span class="wp-slate-logo-variant wp-slate-logo-variant--light"><span class="wp-slate-logo-mark"></span><span class="wp-slate-logo-word"></span></span>
          </div>
        </figure>
        <figure class="work-piece work-slate-quick">${img("/slate/quick-flight.png", 1024, 192, "Slate quick bar finding the cheapest flight to San Francisco from Seoul")}</figure>
        <figure class="work-piece work-mark"><span class="slate-mark" role="img" aria-label="Slate 1"><span>slate</span><span>1</span></span></figure>
      </div>
    </div>
    <figure class="work-piece">${img("/slate/home.webp", 1920, 1200, "Slate's home screen in dark mode: Slate's widget in the middle, with the widgets it made scattered around it: a daily verse, a book in progress, a flight, the song playing, a dictation recorder, a whiteboard shared with Slate, a ryokan deposit read from email, and a cherry blossom forecast for the trip")}</figure>
    <div class="work-pair">
      <figure class="work-piece">${video("/slate/agent-widget.mp4", 720, 720, "Slate's widget while it works: light rolls off its edges and its computer button glows green", "/slate/agent-widget-poster.webp")}</figure>
      <figure class="work-piece work-slate-dream" role="img" aria-label="Slate's Dreaming widget: each night a liquid-metal glow morphs while Slate reads back over the day, updates its memory, and finds things to do"><div class="wp-dream-tile"></div></figure>
    </div>
    <figure class="work-piece">${img("/slate/agent-chat.webp", 1920, 1200, "Slate's chat booking a restaurant table, with Slate's computer showing the booking page")}</figure>
    <div class="work-pair">
      <figure class="work-piece work-slate-dark" role="img" aria-label="Slate Right Command voice mode pills: listening and speaking"><div class="wp-voice-stack">${VOICE_PILLS}</div></figure>
      <figure class="work-piece work-slate-dark work-slate-form" role="img" aria-label="Slate asking for a card in the chat: a form for the card number, expiry, CVC, name and postcode, with a Pay ¥20,000 button">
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
              <span class="sf-note"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>Secured by <svg class="sf-link" viewBox="0 0 78 26" role="img" aria-label="Link"><circle cx="13" cy="13" r="13" fill="#00d66f"/><path d="M12.462 5.2H8.434c.783 3.26 3.072 6.048 5.936 7.8-2.870 1.753-5.153 4.540-5.936 7.800h4.028c.998-3.016 3.763-5.637 7.16-6.172v-3.26c-3.402-.531-6.167-3.152-7.16-6.168" fill="#011e0f"/><path fill="currentColor" d="M39.321 3.983c0-1.222 1.035-2.215 2.252-2.215 1.218 0 2.253.998 2.253 2.215a2.254 2.254 0 0 1-2.253 2.241 2.234 2.234 0 0 1-2.252-2.241M32.638 2.08h3.919v21.84h-3.92zM43.554 8.32h-3.95v15.6h3.95zM71.954 15.59c2.973-1.82 4.996-4.53 5.795-7.276H73.8c-1.03 2.621-3.392 4.592-5.989 5.43V2.073h-3.950v21.840h3.950V17.42c3.015.748 5.398 3.343 6.213 6.494H78c-.606-3.307-2.880-6.400-6.046-8.325M50.556 10.067c1.035-1.368 3.052-2.163 4.687-2.163 3.052 0 5.576 2.220 5.580 5.574v10.436h-3.950v-9.568c0-1.378-.616-2.969-2.617-2.969-2.352 0-3.705 2.075-3.705 4.503v8.045H46.6V8.33h3.955z"/></svg></span>
              <span class="sf-pay">Pay ¥20,000</span>
            </div>
          </div>
        </div>
      </figure>
    </div>
    <figure class="work-piece">${video("/slate/slate2.mp4", 3564, 2160, "Slate quick bar over Pinterest", "/slate/slate2-poster.jpg")}</figure>
    <figure class="work-piece">${img("/slate/float-chat.webp", 1920, 1200, "Slate's floating chat over a web page, opened with a double tap of right Command")}</figure>
  </article>`;

const CAST = `
  <article class="work-project" aria-label="Cast">
    ${head("Cast", "https://getcast.xyz", "getcast.xyz", "An AI creative suite for ecommerce brands: campaign-ready assets, generated with real, licensed models. On the other side, models license their likeness through a Cast profile and get paid every time a brand downloads an asset made with it.")}
    <figure class="work-piece">${img("/images/cast/c1.webp", 1920, 998, "Cast website: Real, licensed faces for AI creative")}</figure>
    <figure class="work-piece">${video("/videos/cast/cast1.mp4", 1784, 1080, "Cast app: browsing licensed models and opening a model card")}</figure>
    <figure class="work-piece">${img("/images/cast/c13.png", 1024, 615, "Cast model card: Model 01 multi-angle photo modal")}</figure>
    <figure class="work-piece">${video("/videos/cast/cast2.mp4", 3840, 1140, "Cast workspace navigation: switching between Products, Models, and Discover")}</figure>
    <figure class="work-piece">${video("/videos/cast/cast3.mp4", 2888, 2160, "Cast Studio: generating a product image with a licensed model")}</figure>
    <figure class="work-piece">${img("/images/cast/c14.png", 1024, 620, "Cast Studio workspace: generated editorial image, prompt composer, and layout controls")}</figure>
  </article>`;

// Gizmo's stories are laid out on a desktop screen, the size the site was made for (their sizes
// and spacing all come from the screen's), and shrunk to the frame's width, like a live screenshot
const STORIES_W = 1280;
const STORIES_H = 800;
function fitStories(frame) {
  if (!frame) return () => {};
  const fit = () => frame.style.setProperty("--stories-scale", frame.clientWidth / STORIES_W);
  const watch = new ResizeObserver(fit);
  watch.observe(frame);
  fit();
  return () => watch.disconnect();
}

// a project's page, by its card's class: its markup, and what starts it
// (returning its live parts: live(on) and stop())
const PAGES = {
  "widget--bare": {
    html: GIZMO,
    mount(el, pixelRatio) {
      const device = mountGizmo(el.querySelector(".work-device"), { fill: 0.94, pixelRatio });
      const unfit = [...el.querySelectorAll(".work-gizmo-stories")].map(fitStories);
      let boot = 0;
      return {
        // landed (or not): the switch-on waits, or is called off
        live(on) {
          if (gizmoBooted) return;
          if (on && !boot) boot = setTimeout(() => ((gizmoBooted = true), device.powerOn?.()), BOOT_DELAY_MS);
          if (!on && boot) boot = (clearTimeout(boot), 0);
        },
        stop() {
          clearTimeout(boot);
          for (const undo of unfit) undo();
          device.destroy();
        },
      };
    },
  },
  "widget--oddbox": { html: ODDBOX },
  "widget--slate": {
    html: SLATE,
    mount(el) {
      startVoicePills(el);
      const stopDream = mountDreaming(el.querySelector(".wp-dream-tile"));
      return { live() {}, stop: () => stopDream?.() };
    },
  },
  "widget--cast": { html: CAST },
};

// a project's page (by its card) on its own, in a scrolling sheet in el: what
// a card opens in the vertical list (a phone's), in a panel with an x, rather
// than the tiles and the page rising under them. Its head tops the work, and
// it starts straight away (Gizmo switches on as on his page, once a visit).
// Returns what stops it, once the panel closes.
export function mountProject(el, li, pixelRatio) {
  const key = li && Object.keys(PAGES).find((k) => li.classList.contains(k));
  if (!key) return () => {};
  el.innerHTML = `<div class="work-sheet">${PAGES[key].html}</div>`;
  const running = PAGES[key].mount?.(el.querySelector(".work-project"), pixelRatio) ?? null;
  running?.live(true);
  return () => running?.stop();
}

export function workPage({ pixelRatio }) {
  const layer = document.createElement("section");
  layer.className = "work-page";
  layer.setAttribute("aria-label", "Project");
  const inner = document.createElement("div");
  inner.className = "work-page-inner";
  // the panel on the far left: the project's name, line and link, held
  // still while the work scrolls beside it
  // in the same grey glass squircle as the about card and the panels
  const side = document.createElement("aside");
  side.className = "work-side";
  const sideBody = document.createElement("div");
  sideBody.className = "work-side-body";
  side.append(sideBody);
  // the left column: the panel, and under it whatever of the project's work
  // is kept beside the rest (Gizmo's live device), held still with it
  const col = document.createElement("div");
  col.className = "work-side-col";
  const below = document.createElement("div");
  below.className = "work-side-below";
  col.append(side, below);
  layer.append(inner, col);
  shaped(side);
  document.body.append(layer);

  let key = null; // the project shown
  let running = null; // the shown page's live parts (live, stop)

  // the head goes in the left panel when there's room, and the live device
  // under it; otherwise they top the work, the head first
  function placeHead() {
    const article = inner.firstElementChild;
    const head = layer.querySelector(".work-head");
    const device = layer.querySelector(".work-device");
    if (!article || !head) return;
    if (wide.matches) {
      sideBody.append(head);
      if (device) below.append(device);
    } else {
      article.prepend(head);
      if (device) head.after(device);
    }
  }
  wide.addEventListener("change", placeHead);

  // show a project (by its card): its page goes in and starts
  function select(li) {
    const next = li && Object.keys(PAGES).find((k) => li.classList.contains(k));
    if (next === key) return;
    running?.stop();
    running = null;
    key = next ?? null;
    inner.innerHTML = key ? PAGES[key].html : "";
    sideBody.replaceChildren();
    below.replaceChildren();
    if (key) {
      const el = inner.firstElementChild;
      // started where its markup put it, then its head (and device) moved over
      running = PAGES[key].mount?.(el, pixelRatio()) ?? null;
      placeHead();
      running?.live(layer.classList.contains("is-live"));
      // the new page eases in
      for (const part of [el, col]) part.animate?.([{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }
  }

  // done with it (scrolled back up, or off WORK): stopped and emptied, so
  // nothing runs unseen; the next visit starts it fresh
  function clear() {
    running?.stop();
    running = null;
    key = null;
    inner.innerHTML = "";
    sideBody.replaceChildren();
    below.replaceChildren();
    layer.style.opacity = "0";
    layer.classList.remove("is-live");
    document.documentElement.style.removeProperty("--work-extra");
  }

  // p: how far the cards have shrunk (0 to 1); range: the scroll that takes;
  // top: where the page starts on screen once they're tiles. The page waits
  // for the tiles to land, then rises in from the bottom of the screen over
  // a further stretch of scroll (HOLD, a share of the screen's height); that
  // stretch is also the buffer before scrolling back up undoes the tiles.
  function place({ p, range, top }) {
    const hold = innerHeight * HOLD;
    const into = scrollY - range; // scroll past the landing
    const rise = Math.max(0, Math.min(1, into / hold));
    // from the bottom of the screen to its place under the tiles, easing out
    // as it arrives; past that it scrolls as the page does
    const start = innerHeight - 40;
    const y = into <= hold ? start + (top - start) * (1 - (1 - rise) ** 2) : top - (into - hold);
    inner.style.transform = `translate3d(0, ${y}px, 0)`;
    layer.style.setProperty("--cut", `${top}px`);
    layer.style.opacity = String(Math.max(0, Math.min(1, into / (hold * 0.5))));
    layer.classList.toggle("is-live", p >= 0.999 && into > 0);
    // the device under the panel: as tall as the room left beneath it
    if (below.firstElementChild) {
      // (less the column's gap, and a margin at the bottom of the screen: the
      // device is drawn a little past its square, so this keeps it all in view)
      const room = innerHeight - side.getBoundingClientRect().bottom - 32 - 72;
      below.style.setProperty("--device", `${Math.max(200, room)}px`);
    }
    // the Gizmo's switch-on waits until the page has fully arrived
    // (a little short of all the way: the click's glide stops right on the line,
    // and a browser that rounds its scroll half a pixel short never got there)
    running?.live(rise >= 0.96);
    // room for the rise, then to scroll the whole page up past the tiles
    const extra = hold + Math.max(0, inner.offsetHeight - (innerHeight - top) + 64);
    document.documentElement.style.setProperty("--work-extra", `${extra}px`);
  }

  return { select, clear, place };
}
