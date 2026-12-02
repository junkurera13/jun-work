import { soundOn } from "../sound-setting.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const BASE_SIZE = 168;

const KE_MARK =
  "m2.214 17.892-.096.066C4.074 21.564 7.776 24 12 24c6.282 0 11.37-5.376 11.37-12 0-1.824-.756-3.36-1.65-4.524-1.188-1.548-2.88-2.292-4.566-2.304-1.392-.012-2.832.456-3.846 1.374-1.158 1.05-1.416 2.4-1.716 4.59-.33 2.4-2.262 4.056-4.746 4.056-3.216 0-5.208-1.98-5.076-5.01.012-.21.03-.42.066-.624.606-3.576 4.452-7.266 10.236-7.254 3.882 0 6.798.87 9.714 3.804l.096-.066C19.926 2.436 16.23 0 12 0 5.724 0 .63 5.376.63 12c0 1.824.756 3.36 1.65 4.524a5.766 5.766 0 0 0 4.566 2.304c1.392.018 2.832-.456 3.846-1.374 1.158-1.05 1.416-2.4 1.716-4.59.33-2.4 2.268-4.056 4.746-4.056 3.222 0 5.214 1.98 5.082 5.01-.012.21-.03.42-.066.624-.618 3.576-4.446 7.266-10.242 7.254-3.882 0-6.798-.87-9.714-3.804";

const PLANE_SVG = `<svg class="icon fw-plane" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>`;

const PLUS_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;

const BOOK_PAGE =
  "LAW 1 — Never Outshine the Master. The people above you want to feel sure of their place. Talent shown at the wrong moment can read as a threat, so share the light with care. Let good ideas arrive under their name, keep your own ambitions quiet, and your standing grows while theirs stays untouched. Patience, here, is its own kind of strength.";

const mulberry = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const DICTATE_AMPS = (() => {
  const r = mulberry(97);
  const a = [];
  let loud = true;
  let left = 0;
  for (let i = 0; i < 600; i += 1) {
    if (left <= 0) {
      loud = r() < 0.68;
      left = loud ? 14 + r() * 22 : 4 + r() * 6;
    }
    const env = loud ? 0.5 + r() * 0.5 : 0.1 + r() * 0.15;
    a.push(Math.min(1, Math.max(0.12, env)));
    left -= 1;
  }
  return a;
})();

const fmtMinSec = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const fmtHms = (s) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

let audioCtx;

function playDockTick(pitch = 1) {
  if (!soundOn()) return;
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const ac = audioCtx;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(280 * pitch, t + 0.045);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.075, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.052);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  } catch {}
}

function stepSpring(cur, vel, target, stiffness, damping, dt) {
  const acc = (target - cur) * stiffness - vel * damping;
  const nv = vel + acc * dt;
  return [cur + nv * dt, nv];
}

function buildBibleFace() {
  const el = document.createElement("div");
  el.className = "vw";
  el.innerHTML = `
    <span class="vw-ribbon" aria-hidden="true"></span>
    <div class="vw-frame" aria-hidden="true">
      <span class="vw-line"></span>
      <div class="vw-text">
        <p class="vw-verse">I can do all things through Christ who strengthens me.</p>
        <p class="vw-ref">Philippians 4:13</p>
      </div>
    </div>
  `;
  return { el };
}

function buildBookFace() {
  const el = document.createElement("div");
  el.className = "bw";
  el.innerHTML = `
    <div class="bw-body" aria-hidden="true">
      <div class="bw-title">The 48 Laws<br />of Power</div>
      <div class="bw-page">${BOOK_PAGE}</div>
      <div class="bw-pill">
        <svg class="bw-ring" viewBox="0 0 13 13" width="13" height="13">
          <circle class="bw-ring-track" cx="6.5" cy="6.5" r="5" />
          <circle class="bw-ring-arc" cx="6.5" cy="6.5" r="5" />
        </svg>
        <span>34%</span>
      </div>
    </div>
  `;
  return { el };
}

function buildFlightFace() {
  const el = document.createElement("div");
  el.className = "w w-light-horizon fw";
  el.style.setProperty("--glow", "#2f66ff");
  el.style.setProperty("--ember", "#16b4ff");
  el.style.setProperty("--tint", "#a9c6ff");
  el.style.setProperty("--power", "1");
  el.innerHTML = `
    <span class="w-aura" aria-hidden="true"></span>
    <div class="fw-body" aria-hidden="true">
      <div class="fw-top">
        <span class="fw-label">
          <svg class="fw-logo" viewBox="0 0 24 24" fill="currentColor"><path d="${KE_MARK}" /></svg>
          Korean Air
        </span>
      </div>
      <div class="fw-route">
        <span>Seoul</span>
        <span class="fw-track">
          <i class="fw-hair"></i>
          <i class="fw-mid">${PLANE_SVG}</i>
          <i class="fw-hair"></i>
        </span>
        <span>Bangkok</span>
      </div>
      <div class="fw-board">
        <span class="fw-l">ICN</span>
        <span class="fw-l fw-dim">12 Dec</span>
        <span class="fw-l">09:40</span>
      </div>
    </div>
  `;
  return { el };
}

function buildDictateFace() {
  const el = document.createElement("div");
  el.className = "dct";
  el.innerHTML = `
    <div class="dct-wave" aria-hidden="true">
      <span class="dct-guide" style="top:22%"></span>
      <span class="dct-guide" style="top:78%"></span>
      <canvas class="dct-canvas"></canvas>
      <div class="dct-play"><span class="dct-dot"></span></div>
    </div>
    <div class="dct-panel" aria-hidden="true">
      <span class="dct-time">00:02:48</span>
      <span class="dct-div"></span>
      <span class="dct-stop"><span class="dct-stop-ic"></span></span>
    </div>
  `;

  const canvas = el.querySelector(".dct-canvas");
  const timeEl = el.querySelector(".dct-time");
  const stopIc = el.querySelector(".dct-stop-ic");
  const ctx = canvas.getContext("2d");
  const CW = 152;
  const CH = 88;
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = CW * dpr;
  canvas.height = CH * dpr;
  ctx.scale(dpr, dpr);

  const START_S = 168;
  const PITCH = 4;
  const BARS_PER_S = 10;
  const WINDOW = 42;
  const P0 = CW * 0.74;
  let waveMs = 12480;
  let paused = false;
  let lastSec = -1;

  function drawWave() {
    ctx.clearRect(0, 0, CW, CH);
    const born = Math.floor((waveMs / 1000) * BARS_PER_S);
    ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
    for (let i = Math.max(0, born - WINDOW); i < born; i += 1) {
      const x = P0 - PITCH - (waveMs - i * 100) * ((BARS_PER_S * PITCH) / 1000);
      if (x < -4 || x > P0 - 2) continue;
      const amp = DICTATE_AMPS[i % DICTATE_AMPS.length];
      const bh = Math.max(3, amp * CH);
      const y = (CH - bh) / 2;
      ctx.beginPath();
      ctx.roundRect(x, y, 2, bh, 1);
      ctx.fill();
    }
    const sec = START_S + Math.floor((waveMs - 12480) / 1000);
    if (sec !== lastSec) {
      lastSec = sec;
      timeEl.textContent = fmtHms(Math.max(START_S, sec));
    }
  }

  drawWave();

  return {
    el,
    tick(dt) {
      if (paused || reduceMotion) return;
      waveMs += dt * 1000;
      drawWave();
    },
    toggle() {
      paused = !paused;
      stopIc.classList.toggle("is-paused", paused);
      playDockTick(paused ? 0.85 : 1.15);
    },
  };
}

function buildMusicFace() {
  const el = document.createElement("div");
  el.className = "mw";
  el.innerHTML = `
    <div class="mw-disc">
      <img class="mw-disc-art" src="/slate/bully.jpg" alt="BULLY album art" draggable="false" />
      <span class="mw-disc-vinyl" aria-hidden="true"></span>
    </div>
    <div class="mw-bottom">
      <div class="mw-artist">Kanye West</div>
      <div class="mw-title">ALL THE LOVE</div>
      <div class="mw-time">
        <span class="mw-el">1:16</span>
        <span class="mw-total"> / 3:49</span>
      </div>
    </div>
  `;

  const artEl = el.querySelector(".mw-disc-art");
  const elTime = el.querySelector(".mw-el");
  const TOTAL = 229;
  let elapsed = 76;
  let paused = false;
  let lastShown = 76;

  return {
    el,
    tick(dt) {
      if (paused) return;
      elapsed += dt;
      if (elapsed >= TOTAL) elapsed = 0;
      const s = Math.floor(elapsed);
      if (s !== lastShown) {
        lastShown = s;
        elTime.textContent = fmtMinSec(s);
      }
    },
    toggle() {
      paused = !paused;
      artEl.style.animationPlayState = paused ? "paused" : "running";
      playDockTick(paused ? 0.85 : 1.15);
    },
  };
}

const DEFS = [
  { id: "bible", label: "Bible — Philippians 4:13", build: buildBibleFace },
  { id: "book", label: "The 48 Laws of Power — 34%", build: buildBookFace },
  { id: "flight", label: "Korean Air — Seoul to Bangkok", build: buildFlightFace },
  { id: "music", label: "Kanye West — ALL THE LOVE", build: buildMusicFace },
  { id: "dictate", label: "Murmur Dictation", build: buildDictateFace },
];

export function mountWidgetDock(stageEl) {
  const wrap = document.createElement("div");
  wrap.className = "wd-wrap";

  const dock = document.createElement("div");
  dock.className = "wd-dock";
  dock.setAttribute("role", "region");
  dock.setAttribute("aria-label", "Slate widget dock. Hover to fan open, click a widget to bring it forward, press plus to cycle");

  const runway = document.createElement("div");
  runway.className = "wd-runway";

  const well = document.createElement("div");
  well.className = "wd-well";
  well.innerHTML = `<button class="wd-add" type="button" aria-label="Add or cycle widget">${PLUS_SVG}</button>`;
  const addBtn = well.querySelector(".wd-add");

  dock.append(runway, well);
  wrap.append(dock);
  stageEl.append(wrap);

  let geom = { tile: 148, pad: 12, runwayW: 512 };
  let hoveredId = null;
  let raf = 0;
  let lastNow = 0;
  let destroyed = false;
  let inView = true;

  const items = DEFS.map((def) => {
    const face = def.build();
    const btn = document.createElement("div");
    btn.className = "wd-item";
    btn.dataset.id = def.id;
    btn.tabIndex = 0;
    btn.setAttribute("role", "button");
    btn.setAttribute("aria-label", def.label);

    const inner = document.createElement("div");
    inner.className = "wd-face";
    inner.append(face.el);
    btn.append(inner);
    runway.append(btn);

    return {
      id: def.id,
      btn,
      inner,
      face,
      x: 0,
      vx: 0,
      y: 0,
      vy: 0,
      scale: 1,
      vscale: 0,
      opacity: 1,
      vop: 0,
      docked: true,
    };
  });

  // Active order left-to-right in the dock, plus queue of popped-out items
  const docked = [...items];
  const removed = [];

  const drag = {
    item: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    dy: 0,
    moved: false,
    draggingUp: false,
  };

  function measure() {
    const dw = dock.clientWidth || 600;
    const compact = innerWidth <= 512;
    const pad = compact ? 8 : 12;
    const gap = compact ? 10 : 14;
    const liH = stageEl.parentElement?.clientHeight || (compact ? 114 : 180);
    const tile = Math.max(84, Math.round(liH - pad * 2));
    const runwayW = Math.max(tile, dw - pad * 2 - tile - gap);
    geom = { tile, pad, runwayW };

    dock.style.setProperty("--wd-tile", `${tile}px`);
    dock.style.setProperty("--wd-pad", `${pad}px`);
    dock.style.setProperty("--wd-r", `${Math.round(tile * 0.19)}px`);
    dock.style.setProperty("--wd-zoom", `${(tile / BASE_SIZE).toFixed(4)}`);
  }

  function computeTargets() {
    const K = docked.length;
    const { tile, runwayW } = geom;
    const targets = new Map();
    if (!K) return targets;

    const maxEnd = Math.max(0, runwayW - tile);
    const baseStep = K > 1 ? Math.min(tile * 0.3, maxEnd / (K - 1)) : 0;
    const h = hoveredId ? docked.findIndex((it) => it.id === hoveredId) : -1;

    if (h === -1) {
      docked.forEach((it, i) => {
        targets.set(it.id, { x: i * baseStep, y: 0, scale: 1 });
      });
      return targets;
    }

    if (h === K - 1) {
      const fanStep = K > 1 ? Math.min(tile * 0.36, maxEnd / (K - 1)) : 0;
      docked.forEach((it, i) => {
        const isH = i === h;
        targets.set(it.id, {
          x: i * fanStep,
          y: isH ? -3 : 0,
          scale: isH ? 1.02 : 1,
        });
      });
      return targets;
    }

    const revealGap = Math.min(tile + 10, maxEnd);
    const otherCount = Math.max(1, K - 2);
    const otherStep = K > 2 ? Math.min(baseStep, Math.max(14, (maxEnd - revealGap) / otherCount)) : 0;

    let cursor = 0;
    for (let i = 0; i < K; i++) {
      const isH = i === h;
      targets.set(docked[i].id, {
        x: cursor,
        y: isH ? -3 : 0,
        scale: isH ? 1.02 : 1,
      });
      cursor += i === h ? revealGap : otherStep;
    }
    return targets;
  }

  function snapToTargets() {
    const targets = computeTargets();
    docked.forEach((it, i) => {
      const t = targets.get(it.id);
      it.x = t.x;
      it.y = t.y;
      it.scale = t.scale;
      it.opacity = 1;
      it.vx = it.vy = it.vscale = it.vop = 0;
      it.btn.style.zIndex = String(10 + i);
    });
    render();
  }

  function render() {
    for (const it of items) {
      const active = it.docked || it.opacity > 0.01;
      it.btn.style.visibility = active ? "visible" : "hidden";
      it.btn.style.pointerEvents = it.docked ? "auto" : "none";
      it.btn.style.opacity = it.opacity.toFixed(3);
      it.btn.style.transform = `translate3d(${it.x.toFixed(2)}px, ${it.y.toFixed(2)}px, 0) scale(${it.scale.toFixed(4)})`;
    }
  }

  function bringToFront(item) {
    const idx = docked.indexOf(item);
    if (idx === -1) return;
    if (idx === docked.length - 1) {
      item.face.toggle?.();
      return;
    }
    docked.splice(idx, 1);
    docked.push(item);
    hoveredId = item.id;
    playDockTick(1.08);
  }

  function popOut(item) {
    const idx = docked.indexOf(item);
    if (idx === -1 || docked.length <= 1) return;
    docked.splice(idx, 1);
    item.docked = false;
    removed.push(item);
    if (hoveredId === item.id) hoveredId = null;
    playDockTick(0.8);
  }

  function addOrCycle() {
    const { runwayW, tile } = geom;
    const spawnX = runwayW + 18;
    let targetItem;

    if (removed.length > 0) {
      targetItem = removed.shift();
      targetItem.docked = true;
      targetItem.x = spawnX;
      targetItem.y = 0;
      targetItem.scale = 0.52;
      targetItem.opacity = 0;
      targetItem.vx = -220;
      targetItem.vy = 0;
      targetItem.vscale = 2.4;
      docked.push(targetItem);
    } else if (docked.length > 1) {
      targetItem = docked.shift();
      targetItem.x = spawnX;
      targetItem.y = 0;
      targetItem.scale = 0.56;
      targetItem.opacity = 0.05;
      targetItem.vx = -260;
      targetItem.vy = 0;
      targetItem.vscale = 2.2;
      docked.push(targetItem);
    }
    if (targetItem) {
      hoveredId = null;
      playDockTick(1.22);
      if (reduceMotion) snapToTargets();
    }
  }

  let lastTickAt = 0;

  function step(dt, now) {
    const targets = computeTargets();
    let springsMoving = false;
    for (let i = 0; i < docked.length; i++) {
      const it = docked[i];
      const t = targets.get(it.id);
      const isDragged = drag.item === it && drag.draggingUp;
      const nextZ = String(isDragged ? 40 : 10 + i);
      if (it.btn.style.zIndex !== nextZ) it.btn.style.zIndex = nextZ;

      if (isDragged) {
        it.x += (t.x - it.x) * Math.min(1, dt * 16);
        it.y = drag.dy;
        const pull = Math.min(1, Math.max(0, -drag.dy / 90));
        it.scale = 1.02 - pull * 0.12;
        it.opacity = 1 - pull * 0.4;
        it.vx = it.vy = it.vscale = 0;
        springsMoving = true;
        continue;
      }

      if (reduceMotion) {
        if (it.x !== t.x || it.y !== t.y || it.scale !== t.scale || it.opacity !== 1) springsMoving = true;
        it.x = t.x;
        it.y = t.y;
        it.scale = t.scale;
        it.opacity = 1;
        continue;
      }

      const settled =
        Math.abs(it.x - t.x) < 0.15 &&
        Math.abs(it.vx) < 1.5 &&
        Math.abs(it.y - t.y) < 0.15 &&
        Math.abs(it.vy) < 1.5 &&
        Math.abs(it.scale - t.scale) < 0.001 &&
        Math.abs(it.vscale) < 0.01 &&
        it.opacity >= 0.995;
      if (settled) {
        if (it.x !== t.x || it.y !== t.y || it.scale !== t.scale || it.opacity !== 1) {
          it.x = t.x;
          it.y = t.y;
          it.scale = t.scale;
          it.opacity = 1;
          it.vx = it.vy = it.vscale = 0;
          springsMoving = true;
        }
        continue;
      }

      springsMoving = true;
      [it.x, it.vx] = stepSpring(it.x, it.vx, t.x, 300, 29, dt);
      [it.y, it.vy] = stepSpring(it.y, it.vy, t.y, 320, 28, dt);
      [it.scale, it.vscale] = stepSpring(it.scale, it.vscale, t.scale, 320, 28, dt);
      it.opacity += (1 - it.opacity) * Math.min(1, dt * 16);
      if (Math.abs(1 - it.opacity) < 0.005) it.opacity = 1;
    }

    for (const it of removed) {
      if (it.opacity <= 0.005) {
        it.opacity = 0;
        continue;
      }
      springsMoving = true;
      if (reduceMotion) {
        it.opacity = 0;
        continue;
      }
      [it.y, it.vy] = stepSpring(it.y, it.vy, -geom.tile * 0.85, 220, 24, dt);
      [it.scale, it.vscale] = stepSpring(it.scale, it.vscale, 0.72, 240, 24, dt);
      it.opacity += (0 - it.opacity) * Math.min(1, dt * 14);
      if (it.opacity < 0.01) it.opacity = 0;
    }

    if (inView && !document.hidden) {
      // Full rate while animating, ~24fps when only ticking waveform/clock at rest
      if (springsMoving || now - lastTickAt >= 41) {
        const tickDt = lastTickAt ? Math.min(0.1, (now - lastTickAt) / 1000) : dt;
        lastTickAt = now;
        for (const it of items) {
          if (it.docked) it.face.tick?.(tickDt);
        }
      }
    }

    return springsMoving;
  }

  function syncRun() {
    if (destroyed) return;
    const active = inView && !document.hidden;
    dock.classList.toggle("is-paused", !active);
    if (active && !raf) {
      lastNow = performance.now();
      lastTickAt = lastNow;
      raf = requestAnimationFrame(frame);
    } else if (!active && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function frame(now) {
    raf = 0;
    if (destroyed || !inView || document.hidden) return;
    const dt = Math.min(0.04, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    if (step(dt, now)) render();
    raf = requestAnimationFrame(frame);
  }

  for (const it of items) {
    it.btn.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch" || drag.draggingUp) return;
      hoveredId = it.id;
    });

    it.btn.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      drag.item = it;
      drag.pointerId = e.pointerId;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.dy = 0;
      drag.moved = false;
      drag.draggingUp = false;
      if (e.pointerType === "mouse") {
        try {
          it.btn.setPointerCapture(e.pointerId);
        } catch {}
      }
    });

    it.btn.addEventListener("pointermove", (e) => {
      if (drag.pointerId !== e.pointerId || drag.item !== it) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      if (e.pointerType === "mouse" && dy < -10 && Math.abs(dy) > Math.abs(dx) * 1.1) {
        drag.draggingUp = true;
        drag.dy = dy;
      } else if (drag.draggingUp) {
        drag.dy = Math.min(12, dy);
      }
    });

    const endItemPointer = (e) => {
      if (drag.pointerId !== e.pointerId || drag.item !== it) return;
      const wasDragUp = drag.draggingUp;
      const finalDy = drag.dy;
      const moved = drag.moved;
      drag.item = null;
      drag.pointerId = null;
      drag.draggingUp = false;
      drag.dy = 0;

      if (wasDragUp && finalDy < -64 && docked.length > 1) {
        popOut(it);
      } else if (!moved && e.type === "pointerup") {
        bringToFront(it);
      }
    };

    it.btn.addEventListener("pointerup", endItemPointer);
    it.btn.addEventListener("pointercancel", endItemPointer);
    it.btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        bringToFront(it);
      }
    });
  }

  const onRunwayLeave = () => {
    hoveredId = null;
  };
  runway.addEventListener("pointerleave", onRunwayLeave);
  addBtn.addEventListener("click", addOrCycle);

  const ro = new ResizeObserver(() => {
    measure();
    if (!hoveredId) snapToTargets();
  });
  ro.observe(dock);

  const io = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      syncRun();
    },
    { rootMargin: "160px" }
  );
  io.observe(dock);
  document.addEventListener("visibilitychange", syncRun);

  measure();
  snapToTargets();
  stageEl.classList.add("is-live");
  syncRun();

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", syncRun);
      runway.removeEventListener("pointerleave", onRunwayLeave);
      addBtn.removeEventListener("click", addOrCycle);
      wrap.remove();
      stageEl.classList.remove("is-live");
    },
  };
}

export function widgetDockEntry() {
  const li = document.createElement("li");
  li.className = "widget widget--bare widget--play widget--dock";
  li.style.setProperty("--r", 0.56);
  li.style.setProperty("--spill", 1.85);
  li.style.setProperty("--aspect", 3.6);
  li.style.setProperty("--y", 0);
  li.setAttribute("aria-label", "Slate widget dock");
  const stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  li.append(stageEl);
  return {
    li,
    mount: () => mountWidgetDock(stageEl).destroy,
  };
}
