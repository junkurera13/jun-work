// A video player's timeline as a guitar string, from the Pluck skin
// (src/pluck/video): pinned at the ends and at every chapter, bent by the
// pointer, plucked on release. Each chapter span rings at its own note.
import "@fontsource/instrument-serif/400-italic.css";
import { getAudioContext, soundOn } from "../sound-setting.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const HARMONICS = 9;
const FREQUENCY = 4.4;
const DECAY = 4.2;
const HOVER_PULL = 11;
const DRAG_PULL = 30;
const KEY_PLUCK = 10;
const STEP = 4;
const OPEN_STRING = 110;
const DURATION = 32;
const SOUND_SEC = 1.6;

const NAMES = ["A", "A♯", "B", "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯"];
const SCALE = [0, 3, 5, 7, 10];

// Five fretted spans whose physical lengths tune to a rising pentatonic run (G4 → C5 → D5 → E5 → G5).
const CHAPTERS = [
  { start: 0, end: 0.27, title: "Tuning up" },
  { start: 0.27, end: 0.49, title: "First verse" },
  { start: 0.49, end: 0.68, title: "Chorus" },
  { start: 0.68, end: 0.85, title: "Second verse" },
  { start: 0.85, end: 1, title: "Last chord" },
];
const PINS = [0, 0.27, 0.49, 0.68, 0.85, 1];

let limiterCtx = null;
let limiterOut = null;
const buffers = new Map();

function noteFor(frequency) {
  const semitones = Math.round(12 * Math.log2(frequency / 440));
  let best = semitones;
  for (let offset = 0; offset < 6; offset++) {
    const up = semitones + offset;
    const down = semitones - offset;
    if (SCALE.includes(((up % 12) + 12) % 12)) {
      best = up;
      break;
    }
    if (SCALE.includes(((down % 12) + 12) % 12)) {
      best = down;
      break;
    }
  }
  const midi = 69 + best;
  return {
    frequency: 440 * 2 ** (best / 12),
    name: `${NAMES[((best % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`,
  };
}

function getLimiter(ac) {
  if (limiterCtx === ac && limiterOut) return limiterOut;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 6;
  comp.ratio.value = 12;
  comp.attack.value = 0.002;
  comp.release.value = 0.12;
  comp.connect(ac.destination);
  limiterCtx = ac;
  limiterOut = comp;
  return comp;
}

function bufferFor(ac, frequency) {
  const key = `${ac.sampleRate}:${Math.round(frequency * 10)}`;
  const cached = buffers.get(key);
  if (cached) return cached;

  const rate = ac.sampleRate;
  const period = Math.max(2, Math.round(rate / frequency));
  const buffer = ac.createBuffer(1, Math.floor(rate * SOUND_SEC), rate);
  const data = buffer.getChannelData(0);
  const line = new Float32Array(period);

  let prev = 0;
  for (let i = 0; i < period; i++) {
    const noise = Math.random() * 2 - 1;
    prev = prev * 0.35 + noise * 0.65;
    line[i] = prev;
  }

  const damping = 0.996 - Math.min(frequency / 40000, 0.012);
  for (let i = 0, cursor = 0; i < data.length; i++) {
    const next = (cursor + 1) % period;
    const value = line[cursor];
    data[i] = value;
    line[cursor] = damping * 0.5 * (value + line[next]);
    cursor = next;
  }

  const fade = Math.floor(rate * 0.05);
  for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade;

  buffers.set(key, buffer);
  return buffer;
}

function pluckSound(frequency, strength, pan = 0) {
  if (!soundOn()) return;
  try {
    const ac = getAudioContext();
    if (!ac) return;
    const dest = getLimiter(ac);
    const now = ac.currentTime;
    const level = 0.45 + 0.55 * Math.min(Math.max(strength, 0), 1);

    const src = ac.createBufferSource();
    src.buffer = bufferFor(ac, frequency);
    const tone = ac.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 900 + level * 5200;
    tone.Q.value = 0.4;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.78 * level, now);

    src.connect(tone);
    tone.connect(gain);

    if (typeof ac.createStereoPanner === "function") {
      const panner = ac.createStereoPanner();
      panner.pan.value = Math.min(Math.max(pan, -1), 1) * 0.6;
      gain.connect(panner).connect(dest);
    } else {
      gain.connect(dest);
    }

    src.start(now);
    src.stop(now + SOUND_SEC);
  } catch {}
}

function makeSvg(tag, cls) {
  const el = document.createElementNS(SVG_NS, tag);
  el.setAttribute("class", cls);
  return el;
}

function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function spanIndexAt(at) {
  for (let i = 0; i < CHAPTERS.length; i++) {
    if (at <= CHAPTERS[i].end) return i;
  }
  return CHAPTERS.length - 1;
}

function spanAt(at) {
  const ch = CHAPTERS[spanIndexAt(at)];
  return [ch.start, ch.end];
}

function noteAt(at) {
  const [from, to] = spanAt(at);
  return noteFor(Math.min(OPEN_STRING / Math.max(to - from, 0.05), OPEN_STRING * 16));
}

function ringSpeed(from, to) {
  return FREQUENCY * Math.min(Math.sqrt(1 / Math.max(to - from, 0.05)), 3);
}

const PLAY_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.25L18.5 12L7.5 18.75V5.25Z" fill="currentColor"/></svg>`;
const PAUSE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>`;

export function mountPluckBar(stageEl) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const shell = document.createElement("div");
  shell.className = "pb-shell";

  const track = document.createElement("div");
  track.className = "pb-track";
  track.tabIndex = 0;
  track.setAttribute("role", "slider");
  track.setAttribute("aria-label", "Pluck string progress bar");
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", String(DURATION));

  const preview = document.createElement("div");
  preview.className = "pb-preview";
  preview.setAttribute("aria-hidden", "true");
  preview.innerHTML = `<span class="pb-prev-time">0:11</span><span class="pb-prev-chapter">First verse</span><span class="pb-prev-note">C5</span>`;
  const prevTime = preview.querySelector(".pb-prev-time");
  const prevChapter = preview.querySelector(".pb-prev-chapter");
  const prevNote = preview.querySelector(".pb-prev-note");

  const svg = makeSvg("svg", "pb-svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const restPath = makeSvg("path", "pb-rest");
  const playedPath = makeSvg("path", "pb-played");
  const windingPath = makeSvg("path", "pb-winding");
  const fretsGroup = makeSvg("g", "pb-frets");
  const slideRect = makeSvg("rect", "pb-slide");
  svg.append(restPath, playedPath, windingPath, fretsGroup, slideRect);
  track.append(preview, svg);

  const meta = document.createElement("div");
  meta.className = "pb-meta";

  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "pb-play";
  playBtn.setAttribute("aria-label", "Play");
  playBtn.innerHTML = PLAY_ICON;

  const chapterLabel = document.createElement("span");
  chapterLabel.className = "pb-chapter";

  const timeEl = document.createElement("span");
  timeEl.className = "pb-time";

  meta.append(playBtn, chapterLabel, timeEl);
  shell.append(track, meta);
  stageEl.append(shell);

  let width = 0;
  let height = 0;
  let fill = 0.36;
  let playing = false;
  let pointing = false;
  let dragging = false;
  let pointerId = null;
  let pointerPos = fill;
  let offsetY = 0;
  let pull = 0;
  let pullAt = fill;
  let held = false;
  let dragged = false;
  let lastSpanIdx = -1;
  let rings = [];
  let raf = 0;
  let lastNow = 0;
  let inView = true;
  let alive = true;

  function syncMeta(pos) {
    const ch = CHAPTERS[spanIndexAt(pos)];
    const sec = pos * DURATION;
    chapterLabel.textContent = ch.title;
    timeEl.textContent = `${fmtTime(sec)} / ${fmtTime(DURATION)}`;
    track.setAttribute("aria-valuenow", String(Math.round(sec)));
    track.setAttribute("aria-valuetext", `${fmtTime(sec)}, ${ch.title}`);
  }

  function syncPreview(pos) {
    const ch = CHAPTERS[spanIndexAt(pos)];
    const n = noteAt(pos);
    prevTime.textContent = fmtTime(pos * DURATION);
    prevChapter.textContent = ch.title;
    prevNote.textContent = n.name;
    const clamped = Math.min(Math.max(pos, 0.14), 0.86);
    preview.style.left = `${(clamped * 100).toFixed(2)}%`;
  }

  function drawFrets() {
    if (!width || !height) return;
    const half = Math.min(height / 2 - 2, 8);
    const mid = height / 2;
    fretsGroup.replaceChildren(
      ...PINS.map((pin, idx) => {
        const end = idx === 0 || idx === PINS.length - 1;
        const line = makeSvg("line", end ? "pb-fret pb-fret--end" : "pb-fret");
        const reach = end ? half * 0.78 : half;
        const x = (pin * width).toFixed(1);
        line.setAttribute("x1", x);
        line.setAttribute("y1", (mid - reach).toFixed(1));
        line.setAttribute("x2", x);
        line.setAttribute("y2", (mid + reach).toFixed(1));
        return line;
      })
    );
  }

  function measure() {
    width = track.clientWidth;
    height = track.clientHeight;
    if (!width || !height) return;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    drawFrets();
    draw(performance.now());
  }

  function pluck(at, amp, strength) {
    const note = noteAt(at);
    pluckSound(note.frequency, strength, at * 2 - 1);
    if (calm.matches || Math.abs(amp) < 0.4) return;
    const [from, to] = spanAt(at);
    rings.push({ start: performance.now(), from, to, at, height: amp, speed: ringSpeed(from, to) });
    if (rings.length > 5) rings.shift();
    wake();
  }

  function displacement(x, now, pullFrom, pullTo) {
    let y = 0;
    if (pull && x > pullFrom && x < pullTo) {
      y +=
        x <= pullAt
          ? (pull * (x - pullFrom)) / Math.max(pullAt - pullFrom, 1e-4)
          : (pull * (pullTo - x)) / Math.max(pullTo - pullAt, 1e-4);
    }
    for (const ring of rings) {
      if (x <= ring.from || x >= ring.to) continue;
      const len = ring.to - ring.from;
      const u = (x - ring.from) / len;
      const p = Math.min(Math.max((ring.at - ring.from) / len, 0.06), 0.94);
      const t = (now - ring.start) / 1000;
      const scale = (2 * ring.height) / (Math.PI * Math.PI * p * (1 - p));
      for (let n = 1; n <= HARMONICS; n++) {
        y +=
          (scale / (n * n)) *
          Math.sin(n * Math.PI * p) *
          Math.sin(n * Math.PI * u) *
          Math.cos(2 * Math.PI * ring.speed * n * t) *
          Math.exp(-DECAY * n * t);
      }
    }
    const lim = DRAG_PULL + 6;
    return Math.min(Math.max(y, -lim), lim);
  }

  function draw(now) {
    if (!width || !height) return;
    const activeFill = dragging ? pointerPos : fill;
    const [pullFrom, pullTo] = spanAt(pullAt);
    const mid = height / 2;

    const xs = [];
    for (let px = 0; px < width; px += STEP) xs.push(px / width);
    xs.push(activeFill, 1, ...PINS);
    xs.sort((a, b) => a - b);

    const pt = (x) => `${(x * width).toFixed(2)} ${(mid + displacement(x, now, pullFrom, pullTo)).toFixed(2)}`;
    const seg = (from, to) => {
      const pts = xs.filter((x) => x >= from && x <= to).map(pt);
      return pts.length > 1 ? `M${pts.join("L")}` : "";
    };

    const playedD = seg(0, activeFill);
    restPath.setAttribute("d", seg(activeFill, 1));
    playedPath.setAttribute("d", playedD);
    windingPath.setAttribute("d", playedD);

    const sx = activeFill * width;
    const sy = mid + displacement(activeFill, now, pullFrom, pullTo);
    const sw = 7;
    const sh = 16;
    slideRect.setAttribute("x", (sx - sw / 2).toFixed(2));
    slideRect.setAttribute("y", (sy - sh / 2).toFixed(2));
    slideRect.setAttribute("width", String(sw));
    slideRect.setAttribute("height", String(sh));
    slideRect.setAttribute("rx", String(sw / 2));
  }

  function wake() {
    if (!alive || !inView || raf) return;
    lastNow = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function tick(now) {
    raf = 0;
    if (!alive || !inView) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;

    if (playing && !dragging) {
      fill = (fill + dt / DURATION) % 1;
      syncMeta(fill);
    }

    if (pointing || dragging) {
      const lim = calm.matches ? 0 : dragging ? DRAG_PULL : HOVER_PULL;
      const target = Math.min(Math.max(offsetY, -lim), lim);
      pull += (target - pull) * 0.35;
      pullAt = pointerPos;
      held = true;
      dragged ||= dragging;
    } else if (held) {
      const amp = dragged && Math.abs(pull) < 7 ? (offsetY < 0 ? -12 : 12) : pull;
      const strength = dragged ? Math.max(Math.abs(amp) / DRAG_PULL, 0.5) : Math.abs(amp) / DRAG_PULL;
      if (dragged || Math.abs(pull) > 3) pluck(pullAt, amp, strength);
      pull = 0;
      held = false;
      dragged = false;
    }

    rings = rings.filter((r) => now - r.start < 1600);
    draw(now);

    const active = playing || pointing || dragging || held || rings.length > 0 || Math.abs(pull) > 0.05;
    if (active) raf = requestAnimationFrame(tick);
  }

  function readPointer(e) {
    const r = track.getBoundingClientRect();
    pointerPos = Math.min(Math.max((e.clientX - r.left) / Math.max(r.width, 1), 0), 1);
    offsetY = e.clientY - (r.top + r.height / 2);
  }

  const onEnter = (e) => {
    if (e.pointerType === "touch") return;
    pointing = true;
    readPointer(e);
    lastSpanIdx = spanIndexAt(pointerPos);
    track.setAttribute("data-pointing", "");
    syncPreview(pointerPos);
    wake();
  };

  const onDown = (e) => {
    if (e.button && e.button !== 0) return;
    pointerId = e.pointerId;
    dragging = true;
    pointing = true;
    readPointer(e);
    fill = pointerPos;
    lastSpanIdx = spanIndexAt(pointerPos);
    track.setAttribute("data-dragging", "");
    track.setAttribute("data-pointing", "");
    track.setPointerCapture?.(e.pointerId);
    syncMeta(fill);
    syncPreview(pointerPos);
    wake();
  };

  const onMove = (e) => {
    if (!pointing && !dragging) return;
    if (dragging && e.pointerId !== pointerId) return;
    readPointer(e);
    const idx = spanIndexAt(pointerPos);
    if (dragging) {
      fill = pointerPos;
      syncMeta(fill);
      if (lastSpanIdx !== -1 && idx !== lastSpanIdx) {
        const prevCh = CHAPTERS[lastSpanIdx];
        const midAt = (prevCh.start + prevCh.end) / 2;
        const amp = Math.abs(pull) > 5 ? pull : offsetY < 0 ? -13 : 13;
        pluck(midAt, amp, Math.max(Math.abs(amp) / DRAG_PULL, 0.45));
      }
      lastSpanIdx = idx;
    }
    syncPreview(pointerPos);
    wake();
  };

  const onUp = (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    readPointer(e);
    fill = pointerPos;
    dragging = false;
    pointerId = null;
    track.removeAttribute("data-dragging");
    if (e.pointerType === "touch") {
      pointing = false;
      track.removeAttribute("data-pointing");
    } else {
      // Pluck immediately on mouse release while staying hovered
      const amp = Math.abs(pull) < 7 ? (offsetY < 0 ? -12 : 12) : pull;
      pluck(pullAt, amp, Math.max(Math.abs(amp) / DRAG_PULL, 0.5));
      pull = 0;
      dragged = false;
      held = false;
    }
    syncMeta(fill);
    wake();
  };

  const onLeave = () => {
    if (dragging) return;
    pointing = false;
    lastSpanIdx = -1;
    track.removeAttribute("data-pointing");
    wake();
  };

  const togglePlay = () => {
    playing = !playing;
    playBtn.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
    playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
    shell.classList.toggle("is-playing", playing);
    pluck(fill, -KEY_PLUCK, 0.36);
    wake();
  };

  const onKeyDown = (e) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      togglePlay();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? 0.06 : -0.06;
      fill = Math.min(Math.max(fill + delta, 0), 1);
      syncMeta(fill);
      pluck(fill, -KEY_PLUCK, 0.42);
      wake();
    }
  };

  playBtn.addEventListener("click", togglePlay);
  track.addEventListener("pointerenter", onEnter);
  track.addEventListener("pointerdown", onDown);
  track.addEventListener("pointermove", onMove);
  track.addEventListener("pointerup", onUp);
  track.addEventListener("pointercancel", onUp);
  track.addEventListener("pointerleave", onLeave);
  track.addEventListener("keydown", onKeyDown);

  const ro = new ResizeObserver(measure);
  ro.observe(track);

  const io = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      if (inView) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    { rootMargin: "120px 0px" }
  );
  io.observe(shell);

  syncMeta(fill);
  syncPreview(fill);
  measure();
  stageEl.classList.add("is-live");

  return {
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      playBtn.removeEventListener("click", togglePlay);
      track.removeEventListener("pointerenter", onEnter);
      track.removeEventListener("pointerdown", onDown);
      track.removeEventListener("pointermove", onMove);
      track.removeEventListener("pointerup", onUp);
      track.removeEventListener("pointercancel", onUp);
      track.removeEventListener("pointerleave", onLeave);
      track.removeEventListener("keydown", onKeyDown);
      shell.remove();
      stageEl.classList.remove("is-live");
    },
  };
}

export function pluckBarEntry() {
  const li = document.createElement("li");
  li.className = "widget widget--bare widget--play widget--pluck";
  li.style.setProperty("--r", 0.36);
  li.style.setProperty("--spill", 1.5);
  li.style.setProperty("--aspect", 4.2);
  li.style.setProperty("--y", 0);
  li.setAttribute("aria-label", "Pluck string progress bar");
  const stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  li.append(stageEl);
  return {
    li,
    mount: () => mountPluckBar(stageEl).destroy,
  };
}
