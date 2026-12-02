// One sound on/off switch for the whole site: the home pages' blips and the
// ice cream page's cracks and weather all follow it. It's kept in
// localStorage, so it survives reloads and reaches the ice cream when that's
// open in a frame on the home page (other documents of the site get a "storage"
// event when it changes; this one gets "soundchange").
const KEY = "sound";

export function soundOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // storage blocked: the switch still works for this page
  }
  dispatchEvent(new CustomEvent("soundchange", { detail: on }));
}

// Calls fn(on) whenever the switch changes, here or in another page or frame
// of the site.
export function onSoundChange(fn) {
  addEventListener("soundchange", (e) => fn(e.detail));
  addEventListener("storage", (e) => {
    if (e.key === KEY) fn(soundOn());
  });
}

// Shared Web Audio context + mobile Safari / iOS audio-session unlock.
// Sharing one AudioContext avoids hitting mobile Safari's concurrent context
// limit and guarantees that once unlocked by any touch/click anywhere on the
// page, every widget's sound (including pointermove / rAF / async audio) works
// reliably—even when an iPhone's hardware Silent switch is on.
const SILENT_WAV =
  "data:audio/wav;base64,UklGRkQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

let sharedCtx = null;
let silentEl = null;
let sessionPrimed = false;
let unlockArmed = false;

const UNLOCK_EVENTS = ["touchstart", "touchend", "pointerdown", "pointerup", "click", "keydown"];

function setPlaybackSession() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== "playback") {
      navigator.audioSession.type = "playback";
    }
  } catch {}
}

function primeHtmlAudio() {
  if (sessionPrimed) return;
  try {
    if (!silentEl) {
      silentEl = new Audio(SILENT_WAV);
      silentEl.playsInline = true;
      silentEl.setAttribute("playsinline", "");
      silentEl.preload = "auto";
    }
    const p = silentEl.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        sessionPrimed = true;
      }).catch(() => {});
    } else {
      sessionPrimed = true;
    }
  } catch {}
}

export function getAudioContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  setPlaybackSession();
  if (!sharedCtx) {
    sharedCtx = new AC();
    sharedCtx.addEventListener?.("statechange", () => {
      if (sharedCtx.state !== "running") armUnlock();
    });
  }
  if (sharedCtx.state !== "running") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function onUnlockGesture() {
  if (!soundOn()) return;
  setPlaybackSession();
  primeHtmlAudio();
  const ac = getAudioContext();
  if (!ac) return;
  try {
    const buf = ac.createBuffer(1, 1, ac.sampleRate || 22050);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(ac.destination);
    src.start(0);
  } catch {}
  const checkDone = () => {
    if (ac.state === "running" && sessionPrimed) disarmUnlock();
  };
  const p = ac.resume();
  if (p && typeof p.then === "function") p.then(checkDone).catch(() => {});
  else checkDone();
}

function armUnlock() {
  if (unlockArmed) return;
  unlockArmed = true;
  for (const ev of UNLOCK_EVENTS) {
    addEventListener(ev, onUnlockGesture, { capture: true, passive: true });
  }
}

function disarmUnlock() {
  if (!unlockArmed) return;
  unlockArmed = false;
  for (const ev of UNLOCK_EVENTS) {
    removeEventListener(ev, onUnlockGesture, { capture: true });
  }
}

if (typeof window !== "undefined") {
  armUnlock();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      sessionPrimed = false;
      armUnlock();
    } else if (sharedCtx && sharedCtx.state !== "running") {
      if (soundOn()) {
        setPlaybackSession();
        sharedCtx.resume().catch(() => {});
      }
      armUnlock();
    }
  });
}
