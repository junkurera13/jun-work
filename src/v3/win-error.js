import { soundOn } from "../sound-setting.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const TOTAL_BLOCKS = 21;
const MAX_POPUPS = 22;
const AUTO_RESET_MS = 10000;

const WIN98_X = `<svg viewBox="0 0 9 9" aria-hidden="true"><path d="M1 1l7 7M8 1l-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>`;
const XP_ERROR_ICON = `<svg class="we-err-icon" viewBox="0 0 32 32" aria-hidden="true">
  <circle cx="16.8" cy="17.3" r="13.2" fill="rgb(0 0 0 / 0.2)"/>
  <circle cx="15.5" cy="15.5" r="13.2" fill="#e51515" stroke="#8a0404" stroke-width="1.2"/>
  <ellipse cx="13.2" cy="10.2" rx="7.2" ry="4.4" fill="rgb(255 255 255 / 0.22)"/>
  <path d="M10.2 10.2l10.6 10.6M20.8 10.2L10.2 20.8" stroke="#fff" stroke-width="3.6" stroke-linecap="square"/>
</svg>`;

let audioCtx;

function getAudio() {
  audioCtx ??= new AudioContext();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function playErrorChord() {
  if (!soundOn()) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    const detune = 0.985 + Math.random() * 0.03;
    const out = ac.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(0.18, t + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1600, t);
    lp.frequency.exponentialRampToValueAtTime(420, t + 0.22);
    lp.connect(out).connect(ac.destination);

    [196, 246.94, 293.66].forEach((freq, idx) => {
      const osc = ac.createOscillator();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq * detune, t);
      const g = ac.createGain();
      g.gain.value = idx === 0 ? 0.55 : 0.32;
      osc.connect(g).connect(lp);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  } catch {}
}

function playPopDismiss() {
  if (!soundOn()) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.07);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  } catch {}
}

// Staggered positions (relative to stage center) inspired by the overlapping XP error cluster,
// initially leaving the Cancel button reachable while building a chaotic pile.
const CASCADE_OFFSETS = [
  [-54, -46],
  [-24, -68],
  [20, -48],
  [54, -22],
  [-68, -6],
  [-32, -26],
  [12, -16],
  [48, 12],
  [-56, 26],
  [-18, 8],
  [28, -62],
  [-42, -74],
  [64, -44],
  [-74, 18],
  [0, 32],
  [52, 34],
];

export function mountWinError(stageEl) {
  const root = document.createElement("div");
  root.className = "we-wrap";

  const loadingWin = document.createElement("div");
  loadingWin.className = "we-loading";
  loadingWin.innerHTML = `
    <div class="we-titlebar">
      <button class="we-close98" type="button" aria-label="Close">${WIN98_X}</button>
    </div>
    <div class="we-body">
      <p class="we-label">Loading...</p>
      <div class="we-progress" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="38"></div>
      <div class="we-btns">
        <button class="we-btn98 we-btn98--disabled" type="button" disabled>Done</button>
        <button class="we-btn98 we-btn98--cancel" type="button">Cancel</button>
      </div>
    </div>
  `;

  const layer = document.createElement("div");
  layer.className = "we-layer";

  const clearBtn = document.createElement("button");
  clearBtn.className = "we-clear";
  clearBtn.type = "button";
  clearBtn.textContent = "clear";

  root.append(loadingWin, layer, clearBtn);
  stageEl.append(root);

  const progressEl = loadingWin.querySelector(".we-progress");
  const cancelBtn = loadingWin.querySelector(".we-btn98--cancel");
  const close98Btn = loadingWin.querySelector(".we-close98");

  const blocks = [];
  for (let i = 0; i < TOTAL_BLOCKS; i++) {
    const b = document.createElement("span");
    b.className = "we-block";
    progressEl.append(b);
    blocks.push(b);
  }

  let filled = 8;
  let spawnCount = 0;
  let topZ = 10;
  let resetTimer = 0;
  let destroyed = false;
  const popups = [];
  const timers = new Set();

  function later(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!destroyed) fn();
    }, ms);
    timers.add(id);
    return id;
  }

  function scheduleAutoReset() {
    clearTimeout(resetTimer);
    if (!popups.length || destroyed) return;
    resetTimer = setTimeout(() => {
      resetTimer = 0;
      if (!destroyed && popups.length) onClear();
    }, AUTO_RESET_MS);
  }

  function paintProgress() {
    blocks.forEach((b, i) => b.classList.toggle("is-on", i < filled));
    progressEl.setAttribute("aria-valuenow", String(Math.round((filled / TOTAL_BLOCKS) * 100)));
  }

  function scheduleTick() {
    if (destroyed) return;
    const delay = filled >= TOTAL_BLOCKS - 3 ? 1900 + Math.random() * 1400 : 850 + Math.random() * 900;
    later(() => {
      if (filled < TOTAL_BLOCKS - 2) {
        filled++;
      } else if (Math.random() < 0.45) {
        filled = Math.max(7, filled - (2 + Math.floor(Math.random() * 4)));
      }
      paintProgress();
      scheduleTick();
    }, delay);
  }

  function updateClearVisibility() {
    clearBtn.classList.toggle("is-shown", popups.length >= 3);
    if (popups.length >= 3) clearBtn.textContent = `clear (${popups.length})`;
  }

  function clampOffset(ox, oy) {
    const vw = innerWidth;
    const maxX = Math.max(18, Math.min(96, vw / 2 - 122));
    const maxY = 82;
    return [Math.max(-maxX, Math.min(maxX, ox)), Math.max(-maxY, Math.min(maxY, oy))];
  }

  function spawnPopup(anchor) {
    if (destroyed) return;

    if (popups.length >= MAX_POPUPS) {
      const oldest = popups.shift();
      oldest?.remove();
    }

    let ox;
    let oy;
    if (anchor) {
      const step = 18 + (spawnCount % 3) * 8;
      const dirX = anchor.ox > 52 ? -1 : anchor.ox < -52 ? 1 : spawnCount % 2 === 0 ? 1 : -1;
      const dirY = anchor.oy > 42 ? -1 : anchor.oy < -48 ? 1 : spawnCount % 3 === 0 ? -1 : 1;
      ox = anchor.ox + dirX * step + (Math.random() - 0.5) * 14;
      oy = anchor.oy + dirY * (14 + Math.random() * 10);
    } else {
      const preset = CASCADE_OFFSETS[spawnCount % CASCADE_OFFSETS.length];
      const jitter = spawnCount >= CASCADE_OFFSETS.length ? 22 : 10;
      ox = preset[0] + (Math.random() - 0.5) * jitter;
      oy = preset[1] + (Math.random() - 0.5) * jitter;
    }
    [ox, oy] = clampOffset(ox, oy);
    spawnCount++;

    const pop = document.createElement("div");
    pop.className = "we-error";
    pop.style.setProperty("--ox", `${ox.toFixed(1)}px`);
    pop.style.setProperty("--oy", `${oy.toFixed(1)}px`);
    pop.style.zIndex = String(++topZ);
    pop.innerHTML = `
      <div class="we-err-bar">
        <span class="we-err-title">Error</span>
        <button class="we-err-x" type="button" aria-label="Close">${WIN98_X}</button>
      </div>
      <div class="we-err-body">
        <div class="we-err-row">
          ${XP_ERROR_ICON}
          <p class="we-err-msg">Click "Fix" to fix error.</p>
        </div>
        <button class="we-err-fix" type="button">Fix</button>
      </div>
    `;

    const state = { ox, oy };
    const bar = pop.querySelector(".we-err-bar");
    const fixBtn = pop.querySelector(".we-err-fix");
    const closeXpBtn = pop.querySelector(".we-err-x");

    const bringFront = () => {
      pop.style.zIndex = String(++topZ);
      scheduleAutoReset();
    };

    pop.addEventListener("pointerdown", bringFront);

    // Draggable XP titlebar
    let dragId = null;
    let startX = 0;
    let startY = 0;
    let baseOx = 0;
    let baseOy = 0;

    bar.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest("button")) return;
      e.preventDefault();
      bringFront();
      dragId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      baseOx = state.ox;
      baseOy = state.oy;
      bar.setPointerCapture?.(e.pointerId);
    });
    bar.addEventListener("pointermove", (e) => {
      if (dragId !== e.pointerId) return;
      const [nx, ny] = clampOffset(baseOx + (e.clientX - startX), baseOy + (e.clientY - startY));
      state.ox = nx;
      state.oy = ny;
      pop.style.setProperty("--ox", `${nx.toFixed(1)}px`);
      pop.style.setProperty("--oy", `${ny.toFixed(1)}px`);
    });
    const stopDrag = (e) => {
      if (dragId === e.pointerId) {
        dragId = null;
        scheduleAutoReset();
      }
    };
    bar.addEventListener("pointerup", stopDrag);
    bar.addEventListener("pointercancel", stopDrag);

    fixBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      bringFront();
      spawnPopup(state);
      later(() => spawnPopup({ ox: state.ox + 20, oy: state.oy + 14 }), reduceMotion ? 0 : 105);
    });

    closeXpBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      bringFront();
      spawnPopup(state);
    });

    layer.append(pop);
    popups.push(pop);
    playErrorChord();
    updateClearVisibility();
    scheduleAutoReset();
  }

  function nudgeLoading() {
    if (filled > 8) {
      filled = Math.max(7, filled - 1);
      paintProgress();
    }
    if (!reduceMotion) {
      loadingWin.classList.remove("is-nudge");
      void loadingWin.offsetWidth;
      loadingWin.classList.add("is-nudge");
    }
  }

  const onCancel = () => {
    nudgeLoading();
    spawnPopup(null);
  };

  const onClear = () => {
    clearTimeout(resetTimer);
    resetTimer = 0;
    const list = popups.splice(0);
    spawnCount = 0;
    updateClearVisibility();
    if (reduceMotion) {
      list.forEach((el) => el.remove());
      return;
    }
    list.reverse().forEach((el, idx) => {
      later(() => {
        el.remove();
        if (idx % 3 === 0) playPopDismiss();
      }, idx * 24);
    });
  };

  cancelBtn.addEventListener("click", onCancel);
  close98Btn.addEventListener("click", onCancel);
  clearBtn.addEventListener("click", onClear);

  paintProgress();
  scheduleTick();
  stageEl.classList.add("is-live");

  return {
    destroy() {
      destroyed = true;
      clearTimeout(resetTimer);
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
      cancelBtn.removeEventListener("click", onCancel);
      close98Btn.removeEventListener("click", onCancel);
      clearBtn.removeEventListener("click", onClear);
      root.remove();
      stageEl.classList.remove("is-live");
    },
  };
}

export function winErrorEntry() {
  const li = document.createElement("li");
  li.className = "widget widget--bare widget--play widget--win-error";
  li.style.setProperty("--r", 0.72);
  li.style.setProperty("--spill", 1.0);
  li.style.setProperty("--aspect", 1.38);
  li.style.setProperty("--y", 0);
  li.setAttribute("aria-label", "Retro Windows loading dialog with error popups");
  const stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  li.append(stageEl);
  return {
    li,
    mount: () => mountWinError(stageEl).destroy,
  };
}
