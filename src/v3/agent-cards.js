import { soundOn } from "../sound-setting.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const SUGGESTIONS = [
  {
    id: "calendar",
    tag: "Calendar",
    accent: "#ea580c",
    tint: "rgb(234 88 12 / 0.11)",
    icon: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="14" height="12.5" rx="2.5"/><path d="M6.5 2.75v3M13.5 2.75v3M3 8.5h14"/></svg>`,
    title: "Push design review to 3:30 PM?",
    body: "Overlaps with your dentist appointment. Both Mina and Theo are open at 3:30.",
    meta: "THU · 2:00 → 3:30 PM",
    action: "Reschedule",
    done: "Moved to 3:30",
  },
  {
    id: "inbox",
    tag: "Inbox",
    accent: "#2563eb",
    tint: "rgb(37 99 235 / 0.11)",
    icon: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.75" y="4.5" width="14.5" height="11" rx="2.5"/><path d="m3.75 6.25 6.25 4.5 6.25-4.5"/></svg>`,
    title: "Reply to Hana about studio keys",
    body: "She wrote last night. I drafted a two-line reply confirming Friday at noon.",
    meta: "DRAFT READY · 2 LINES",
    action: "Send draft",
    done: "Reply sent",
  },
  {
    id: "desktop",
    tag: "Desktop",
    accent: "#0d9488",
    tint: "rgb(13 148 136 / 0.11)",
    icon: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.25A2.25 2.25 0 0 1 5.25 4h3.1l1.5 1.75h4.9A2.25 2.25 0 0 1 17 8v6.25A2.25 2.25 0 0 1 14.75 16.5h-9.5A2.25 2.25 0 0 1 3 14.25V6.25Z"/></svg>`,
    title: "Archive 23 screenshots from this week",
    body: "Mostly Figma exports and browser QA captures. Ready to file by date.",
    meta: "~/DESKTOP · 64 MB",
    action: "Tidy up",
    done: "Archived 23 files",
  },
  {
    id: "billing",
    tag: "Renewal",
    accent: "#e11d48",
    tint: "rgb(225 29 72 / 0.11)",
    icon: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.75" y="4.75" width="14.5" height="10.5" rx="2.25"/><path d="M2.75 8.5h14.5M6 12.25h3"/></svg>`,
    title: "Cancel Loom before it renews tomorrow",
    body: "You haven't opened it in 47 days. Cancelling tonight saves $15 a month.",
    meta: "$15.00 / MO · TOMORROW",
    action: "Cancel plan",
    done: "Plan cancelled",
  },
  {
    id: "travel",
    tag: "Flight",
    accent: "#4f46e5",
    tint: "rgb(79 70 229 / 0.11)",
    icon: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16.75 3.25 3.25 9.2l5.2 1.85 1.85 5.2 6.45-13Z"/><path d="m8.45 11.05 4.2-4.2"/></svg>`,
    title: "Check in for KE703 to Tokyo",
    body: "Check-in just opened. Window seat 18A is still free on the left side.",
    meta: "ICN → NRT · SEAT 18A",
    action: "Check in",
    done: "Seat 18A confirmed",
  },
];

const CHECK_ICON = `<svg class="ac-btn-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-6.5"/></svg>`;
const NEXT_ICON = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8h9M8.75 4.25 12.5 8l-3.75 3.75"/></svg>`;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function rubberband(over, dim, c = 0.45) {
  return (over * dim * c) / (dim + c * Math.abs(over));
}

function projectVelocity(v, decel = 0.992) {
  return ((v / 1000) * decel) / (1 - decel);
}

let audioCtx;
let noiseBuf;

function getAudio() {
  audioCtx ??= new AudioContext();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function playCardFlip(speed = 1) {
  if (!soundOn()) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    if (!noiseBuf || noiseBuf.sampleRate !== ac.sampleRate) {
      const len = Math.floor(ac.sampleRate * 0.16);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
    }

    const s = clamp(speed, 0.8, 1.45);
    const out = ac.createGain();
    out.gain.value = 0.2;
    out.connect(ac.destination);

    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.9;
    bp.frequency.setValueAtTime(1150 * s, t);
    bp.frequency.exponentialRampToValueAtTime(2700 * s, t + 0.065);
    bp.frequency.exponentialRampToValueAtTime(780 * s, t + 0.12);
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.8, t + 0.016);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.125);
    src.connect(bp).connect(env).connect(out);
    src.start(t);
    src.stop(t + 0.14);

    const tap = ac.createOscillator();
    tap.type = "triangle";
    tap.frequency.setValueAtTime(240 * s, t + 0.03);
    tap.frequency.exponentialRampToValueAtTime(125 * s, t + 0.085);
    const tapEnv = ac.createGain();
    tapEnv.gain.setValueAtTime(0.0001, t + 0.03);
    tapEnv.gain.linearRampToValueAtTime(0.32, t + 0.036);
    tapEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    tap.connect(tapEnv).connect(out);
    tap.start(t + 0.03);
    tap.stop(t + 0.095);
  } catch {}
}

function playAcceptChime() {
  if (!soundOn()) return;
  try {
    const ac = getAudio();
    const t = ac.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const start = t + idx * 0.055;
      const osc = ac.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(gain).connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  } catch {}
}

function makeRestPose(side) {
  return {
    side,
    jitterX: (Math.random() - 0.5) * 6,
    y: (Math.random() - 0.5) * 6,
    rzMag: 1.4 + Math.random() * 1.5,
  };
}

function restSlot(slot, pose) {
  if (slot === 0) return { x: 0, y: 0, z: 0, ry: 0, rz: 0, scale: 1, opacity: 1, shade: 0 };
  const side = pose?.side ?? (slot % 2 === 1 ? 1 : -1);
  const jx = pose?.jitterX ?? 0;
  const py = pose?.y ?? 0;
  const rz = side * (pose?.rzMag ?? 2);
  if (slot === 1) return { x: side * 14 + jx * 0.5, y: py * 0.6, z: -20, ry: 0, rz: rz * 0.85, scale: 0.968, opacity: 1, shade: 0.042 };
  if (slot === 2) return { x: side * 24 + jx * 0.7, y: py * 0.85, z: -40, ry: 0, rz: rz * 1.15, scale: 0.94, opacity: 0.96, shade: 0.08 };
  if (slot === 3) return { x: side * 30 + jx, y: py, z: -60, ry: 0, rz: rz * 1.35, scale: 0.914, opacity: 0.68, shade: 0.11 };
  return { x: side * 28, y: py, z: -76, ry: 0, rz: rz * 1.35, scale: 0.89, opacity: 0, shade: 0.13 };
}

function stepSpring(cur, vel, target, stiffness, damping, dt) {
  const acc = (target - cur) * stiffness - vel * damping;
  const nv = vel + acc * dt;
  const nx = cur + nv * dt;
  return [nx, nv];
}

export function mountAgentCards(stageEl) {
  const root = document.createElement("div");
  root.className = "ac-wrap";
  root.tabIndex = 0;
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "AI agent suggestions. Drag left or right to swipe through cards");

  const deck = document.createElement("div");
  deck.className = "ac-deck";

  const dotsWrap = document.createElement("div");
  dotsWrap.className = "ac-dots";
  dotsWrap.setAttribute("aria-hidden", "true");

  root.append(deck, dotsWrap);
  stageEl.append(root);

  const N = SUGGESTIONS.length;
  let tuckSeq = 0;
  let raf = 0;
  let lastNow = 0;
  let destroyed = false;
  let autoTimer = 0;

  const hover = {
    tx: 0,
    ty: 0,
    x: 0,
    y: 0,
    active: false,
  };

  const drag = {
    active: false,
    locked: false,
    moved: false,
    downTime: 0,
    pointerId: null,
    card: null,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
    dx: 0,
    dy: 0,
    samples: [],
  };

  const dots = SUGGESTIONS.map((_, idx) => {
    const d = document.createElement("i");
    d.className = idx === 0 ? "is-active" : "";
    dotsWrap.append(d);
    return d;
  });

  const firstSide = Math.random() < 0.5 ? -1 : 1;
  const cards = SUGGESTIONS.map((item, idx) => {
    const el = document.createElement("article");
    el.className = "ac-card";
    el.dataset.id = item.id;
    el.style.setProperty("--ac-accent", item.accent);
    el.style.setProperty("--ac-tint", item.tint);
    el.innerHTML = `
      <div class="ac-shade" aria-hidden="true"></div>
      <div class="ac-top">
        <div class="ac-badge">
          <span class="ac-icon" aria-hidden="true">${item.icon}</span>
          <span class="ac-tag">${item.tag}</span>
        </div>
        <span class="ac-num">${String(idx + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}</span>
      </div>
      <div class="ac-mid">
        <h3 class="ac-title">${item.title}</h3>
        <p class="ac-body">${item.body}</p>
      </div>
      <div class="ac-foot">
        <span class="ac-meta">${item.meta}</span>
        <div class="ac-actions">
          <button class="ac-btn ac-btn--primary" type="button">
            <span class="ac-btn-label">${item.action}</span>
          </button>
          <button class="ac-btn ac-btn--skip" type="button" aria-label="Next suggestion">${NEXT_ICON}</button>
        </div>
      </div>
    `;

    const shadeEl = el.querySelector(".ac-shade");
    const primaryBtn = el.querySelector(".ac-btn--primary");
    const skipBtn = el.querySelector(".ac-btn--skip");

    const pose = makeRestPose(idx % 2 === 1 ? firstSide : -firstSide);
    const r0 = restSlot(idx, pose);
    const card = {
      idx,
      item,
      el,
      shadeEl,
      primaryBtn,
      pose,
      slot: idx,
      phase: "rest",
      dir: 0,
      tuckOrder: 0,
      done: false,
      x: r0.x,
      vx: 0,
      y: r0.y,
      vy: 0,
      z: r0.z,
      vz: 0,
      rx: 0,
      vrx: 0,
      ry: r0.ry,
      vry: 0,
      rz: r0.rz,
      vrz: 0,
      scale: r0.scale,
      vscale: 0,
      opacity: r0.opacity,
      shade: r0.shade,
      zIndex: 50 - idx * 10,
    };

    primaryBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (card.slot !== 0 || card.done) return;
      card.done = true;
      primaryBtn.classList.add("is-done");
      primaryBtn.innerHTML = `${CHECK_ICON}<span class="ac-btn-label">${item.done}</span>`;
      playAcceptChime();
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => {
        if (!destroyed && card.slot === 0 && !drag.active) commitSwipe(card, 1, 520);
      }, 560);
    });

    skipBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (card.slot !== 0) return;
      clearTimeout(autoTimer);
      commitSwipe(card, Math.random() < 0.5 ? -1 : 1, 680);
    });

    deck.append(el);
    return card;
  });

  function resetCardAction(card) {
    if (!card.done) return;
    card.done = false;
    card.primaryBtn.classList.remove("is-done");
    card.primaryBtn.innerHTML = `<span class="ac-btn-label">${card.item.action}</span>`;
  }

  function updateDots() {
    const front = cards.find((c) => c.slot === 0);
    if (!front) return;
    dots.forEach((d, i) => d.classList.toggle("is-active", i === front.idx));
  }

  function cardWidth() {
    return deck.clientWidth || 296;
  }

  function frontCard() {
    return cards.find((c) => c.slot === 0);
  }

  function swapToBack(outCard) {
    const dir = outCard.dir || (outCard.x >= 0 ? 1 : -1);
    playCardFlip(1 + Math.min(0.4, Math.abs(outCard.vx) / 2200));

    const prevBack = cards.find((c) => c !== outCard && c.slot === N - 1);
    outCard.pose = makeRestPose(prevBack ? -prevBack.pose.side : Math.random() < 0.5 ? -1 : 1);

    for (const c of cards) {
      if (c === outCard) {
        c.slot = N - 1;
        c.phase = "tuck";
        c.dir = dir;
        c.tuckOrder = ++tuckSeq;
        c.zIndex = 5 + (c.tuckOrder % 12);
        c.vx = -dir * Math.min(260, Math.max(90, Math.abs(c.vx) * 0.2));
      } else {
        c.slot = Math.max(0, c.slot - 1);
        if (c.slot === 0) resetCardAction(c);
        if (c.phase !== "tuck") {
          c.zIndex = 50 - c.slot * 10;
        }
      }
    }
    updateDots();
    startLoop();
  }

  function commitSwipe(card, dir, boostVx = 0) {
    if (!card || card.slot !== 0) return;
    clearTimeout(autoTimer);
    if (reduceMotion) {
      card.dir = dir;
      swapToBack(card);
      for (const c of cards) {
        const r = restSlot(c.slot, c.pose);
        c.phase = "rest";
        c.x = r.x;
        c.y = r.y;
        c.z = r.z;
        c.rx = 0;
        c.ry = r.ry;
        c.rz = r.rz;
        c.scale = r.scale;
        c.opacity = r.opacity;
        c.shade = r.shade;
        c.zIndex = 50 - c.slot * 10;
        c.vx = c.vy = c.vz = c.vrx = c.vry = c.vrz = c.vscale = 0;
      }
      render();
      return;
    }

    const w = cardWidth();
    card.phase = "out";
    card.dir = dir;
    card.zIndex = 60;
    const minVel = dir * Math.max(Math.abs(boostVx), 780);
    if (Math.sign(card.vx) !== dir || Math.abs(card.vx) < Math.abs(minVel)) {
      card.vx = minVel;
    }
    if (Math.abs(card.x) >= w * 0.46 && Math.sign(card.x) === dir) {
      swapToBack(card);
      return;
    }
    startLoop();
  }

  function render() {
    const w = cardWidth();
    for (const c of cards) {
      const lift = clamp(Math.abs(c.x) / (w * 0.5), 0, 1);
      const isTop = c.slot === 0 || c.phase === "out";
      const shadowAlpha = isTop ? 0.14 + lift * 0.08 : Math.max(0.04, 0.1 - c.slot * 0.02);
      const shadowBlur = isTop ? 32 + lift * 14 : 20;
      const shadowY = isTop ? 14 + lift * 6 + c.rx * 0.55 : 8;
      const shadowX = isTop ? -c.ry * 0.52 : 0;

      c.el.style.zIndex = String(c.zIndex);
      c.el.style.opacity = c.opacity.toFixed(3);
      c.el.style.pointerEvents = c.slot === 0 && c.phase !== "out" ? "auto" : "none";
      c.el.style.transform = `perspective(920px) translate3d(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px, ${c.z.toFixed(2)}px) rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg) rotateZ(${c.rz.toFixed(2)}deg) scale(${c.scale.toFixed(4)})`;
      c.el.style.boxShadow = `inset 0 1px 0 rgb(255 255 255 / 0.92), ${shadowX.toFixed(1)}px ${shadowY.toFixed(1)}px ${shadowBlur.toFixed(1)}px -12px rgb(15 18 24 / ${shadowAlpha.toFixed(3)}), 0 2px 6px rgb(15 18 24 / ${(shadowAlpha * 0.35).toFixed(3)})`;

      const tiltShade = clamp((Math.abs(c.ry) + Math.abs(c.rx) * 0.6) / 36, 0, 0.09);
      const shadeVal = clamp(c.shade + tiltShade * 0.35, 0, 0.16);
      c.shadeEl.style.opacity = shadeVal.toFixed(3);
      c.shadeEl.style.background =
        c.ry >= 0
          ? "linear-gradient(90deg, rgb(255 255 255 / 0.18), rgb(0 0 0 / 0.72))"
          : "linear-gradient(270deg, rgb(255 255 255 / 0.18), rgb(0 0 0 / 0.72))";
    }
  }

  function step(dt) {
    const w = cardWidth();
    const lead = cards.find((c) => c.phase === "out") || frontCard();
    const leadActive = lead && (drag.active && drag.card === lead || lead.phase === "out");
    const uLead = leadActive ? clamp(lead.x / w, -1.25, 1.25) : 0;
    const pLead = Math.min(1, Math.abs(uLead) / 0.5);
    const dirLead = Math.sign(lead?.x || lead?.dir || 1);
    const leadRy = leadActive ? lead.ry : 0;

    const hk = 1 - Math.exp(-6.5 * dt);
    const htx = reduceMotion || leadActive ? 0 : hover.tx;
    const hty = reduceMotion || leadActive ? 0 : hover.ty;
    hover.x += (htx - hover.x) * hk;
    hover.y += (hty - hover.y) * hk;
    if (Math.abs(htx - hover.x) < 1e-4) hover.x = htx;
    if (Math.abs(hty - hover.y) < 1e-4) hover.y = hty;
    const hoverMoving = Math.abs(htx - hover.x) > 1e-4 || Math.abs(hty - hover.y) > 1e-4;

    let moving = drag.active || hoverMoving;

    for (const c of cards) {
      if (drag.active && drag.card === c) {
        const lim = w * 0.6;
        const rawX = drag.baseX + drag.dx;
        const x =
          Math.abs(rawX) <= lim
            ? rawX
            : Math.sign(rawX) * (lim + rubberband(Math.abs(rawX) - lim, w * 0.45, 0.45));
        const y = clamp(drag.baseY + drag.dy * 0.1, -22, 22);
        const u = clamp(x / w, -1.25, 1.25);
        const p = Math.min(1, Math.abs(u) / 0.55);

        c.x = x;
        c.y = y;
        c.z = p * 20;
        c.rx += (0 - c.rx) * Math.min(1, dt * 14);
        c.ry = clamp(u * 46, -26, 26);
        c.rz = clamp(u * 2.1, -2.2, 2.2);
        c.scale = 1 + p * 0.012;
        c.opacity = 1;
        c.shade = 0;
        c.zIndex = 60;
        continue;
      }

      if (c.phase === "out") {
        const peakX = c.dir * w * 0.56;
        const targetRy = c.dir * 25;
        [c.x, c.vx] = stepSpring(c.x, c.vx, peakX, 340, 26, dt);
        [c.y, c.vy] = stepSpring(c.y, c.vy, 0, 260, 24, dt);
        [c.z, c.vz] = stepSpring(c.z, c.vz, 20, 280, 26, dt);
        [c.rx, c.vrx] = stepSpring(c.rx, c.vrx, 0, 260, 24, dt);
        [c.ry, c.vry] = stepSpring(c.ry, c.vry, targetRy, 300, 25, dt);
        [c.rz, c.vrz] = stepSpring(c.rz, c.vrz, c.dir * 1.8, 260, 24, dt);
        [c.scale, c.vscale] = stepSpring(c.scale, c.vscale, 1.01, 260, 24, dt);
        c.opacity = 1;
        c.shade = 0;
        moving = true;

        if (Math.abs(c.x) >= w * 0.46 && Math.sign(c.x) === c.dir) {
          swapToBack(c);
        }
        continue;
      }

      if (c.phase === "tuck") {
        const back = restSlot(Math.min(N - 1, c.slot), c.pose);
        [c.x, c.vx] = stepSpring(c.x, c.vx, back.x, 155, 21.5, dt);
        [c.y, c.vy] = stepSpring(c.y, c.vy, back.y, 170, 22, dt);
        [c.z, c.vz] = stepSpring(c.z, c.vz, back.z, 160, 22, dt);
        [c.rx, c.vrx] = stepSpring(c.rx, c.vrx, 0, 160, 22, dt);
        [c.ry, c.vry] = stepSpring(c.ry, c.vry, 0, 150, 21, dt);
        [c.rz, c.vrz] = stepSpring(c.rz, c.vrz, back.rz, 170, 22, dt);
        [c.scale, c.vscale] = stepSpring(c.scale, c.vscale, back.scale, 165, 22, dt);

        const tuckedIn = Math.abs(c.x - back.x) < 18 && Math.abs(c.vx) < 90;
        const targetOp = tuckedIn ? back.opacity : 1;
        c.opacity += (targetOp - c.opacity) * Math.min(1, dt * (tuckedIn ? 14 : 24));
        c.shade += (back.shade - c.shade) * Math.min(1, dt * 10);

        const settled =
          Math.abs(c.x - back.x) < 0.6 &&
          Math.abs(c.vx) < 4 &&
          Math.abs(c.rx) < 0.25 &&
          Math.abs(c.ry) < 0.25 &&
          Math.abs(c.opacity - back.opacity) < 0.02;
        if (settled) {
          c.phase = "rest";
          c.x = back.x;
          c.y = back.y;
          c.z = back.z;
          c.rx = 0;
          c.ry = 0;
          c.rz = back.rz;
          c.scale = back.scale;
          c.opacity = back.opacity;
          c.shade = back.shade;
          c.zIndex = 50 - c.slot * 10;
          c.vx = c.vy = c.vz = c.vrx = c.vry = c.vrz = c.vscale = 0;
        } else {
          moving = true;
        }
        continue;
      }

      const r = restSlot(c.slot, c.pose);
      let tx = r.x;
      let ty = r.y;
      let tz = r.z;
      let trxDeg = 0;
      let tryDeg = r.ry;
      let trzDeg = r.rz;
      let tscale = r.scale;
      let top = r.opacity;
      let tshade = r.shade;

      if (leadActive && c.slot > 0) {
        const depth = c.slot;
        const fan = (32 + (depth - 1) * 14) * pLead;
        tx = r.x * (1 - pLead) + -dirLead * fan;
        ty = r.y * (1 - pLead);
        tryDeg = leadRy * Math.max(0.45, 0.86 - (depth - 1) * 0.14);
        trzDeg = r.rz * (1 - pLead);
        const prev = restSlot(depth - 1, c.pose);
        tz = r.z + (prev.z - r.z) * pLead * 0.62;
        tscale = r.scale + (prev.scale - r.scale) * pLead * 0.58;
        top = r.opacity + (prev.opacity - r.opacity) * pLead * 0.7;
        tshade = r.shade + (prev.shade - r.shade) * pLead * 0.65;
      } else if (!leadActive && (Math.abs(hover.x) > 1e-4 || Math.abs(hover.y) > 1e-4)) {
        const depth = c.slot;
        const lean = Math.max(0.55, 1 - depth * 0.12);
        trxDeg = -hover.y * 8.5 * lean;
        tryDeg = hover.x * 11 * lean;
        if (depth === 0) {
          tx += hover.x * 5;
          ty += hover.y * 3.5;
          tz += 6 * Math.hypot(hover.x, hover.y);
        } else {
          tx += -hover.x * depth * 6.5;
          ty += -hover.y * depth * 4;
          trzDeg += hover.x * depth * 0.75;
        }
      }

      const isFront = c.slot === 0;
      const kPos = isFront ? 255 : 220;
      const dPos = isFront ? 22.5 : 25;
      const kRot = isFront ? 235 : 210;
      const dRot = isFront ? 20.5 : 24;

      [c.x, c.vx] = stepSpring(c.x, c.vx, tx, kPos, dPos, dt);
      [c.y, c.vy] = stepSpring(c.y, c.vy, ty, kPos, dPos, dt);
      [c.z, c.vz] = stepSpring(c.z, c.vz, tz, kPos, dPos, dt);
      [c.rx, c.vrx] = stepSpring(c.rx, c.vrx, trxDeg, kRot, dRot, dt);
      [c.ry, c.vry] = stepSpring(c.ry, c.vry, tryDeg, kRot, dRot, dt);
      [c.rz, c.vrz] = stepSpring(c.rz, c.vrz, trzDeg, kRot, dRot, dt);
      [c.scale, c.vscale] = stepSpring(c.scale, c.vscale, tscale, kPos, dPos, dt);
      c.opacity += (top - c.opacity) * Math.min(1, dt * 16);
      c.shade += (tshade - c.shade) * Math.min(1, dt * 14);
      c.zIndex = 50 - c.slot * 10;

      const still =
        Math.abs(c.x - tx) < 0.25 &&
        Math.abs(c.vx) < 2 &&
        Math.abs(c.y - ty) < 0.25 &&
        Math.abs(c.rx - trxDeg) < 0.15 &&
        Math.abs(c.vrx) < 1 &&
        Math.abs(c.ry - tryDeg) < 0.15 &&
        Math.abs(c.vry) < 1 &&
        Math.abs(c.scale - tscale) < 0.001 &&
        Math.abs(c.opacity - top) < 0.01;
      if (still) {
        c.x = tx;
        c.y = ty;
        c.z = tz;
        c.rx = trxDeg;
        c.ry = tryDeg;
        c.rz = trzDeg;
        c.scale = tscale;
        c.opacity = top;
        c.shade = tshade;
        c.vx = c.vy = c.vz = c.vrx = c.vry = c.vrz = c.vscale = 0;
      } else {
        moving = true;
      }
    }

    return moving;
  }

  function frame(now) {
    if (destroyed) return;
    const dt = Math.min(0.032, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    const moving = step(dt);
    render();
    raf = moving ? requestAnimationFrame(frame) : 0;
  }

  function startLoop() {
    if (raf || destroyed) return;
    lastNow = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function computeReleaseVelocity() {
    const s = drag.samples;
    if (s.length < 2) return 0;
    const last = s[s.length - 1];
    let first = s[0];
    for (let i = s.length - 2; i >= 0; i--) {
      first = s[i];
      if (last.t - first.t >= 35) break;
    }
    const dt = (last.t - first.t) / 1000;
    if (dt < 0.004) return 0;
    return clamp((last.x - first.x) / dt, -2600, 2600);
  }

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest("button")) return;
    const top = frontCard();
    if (!top) return;

    clearTimeout(autoTimer);
    if (top.phase === "out") {
      top.phase = "rest";
    }

    drag.active = false;
    drag.locked = false;
    drag.moved = false;
    drag.downTime = performance.now();
    drag.pointerId = e.pointerId;
    drag.card = top;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.baseX = top.x;
    drag.baseY = top.y;
    drag.dx = 0;
    drag.dy = 0;
    drag.samples = [{ x: e.clientX, t: drag.downTime }];

    if (e.pointerType === "mouse") {
      drag.active = true;
      drag.locked = true;
      deck.classList.add("is-dragging");
      try {
        deck.setPointerCapture(e.pointerId);
      } catch {}
      startLoop();
    }
  };

  const onPointerMove = (e) => {
    if (drag.pointerId !== e.pointerId || !drag.card) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 8) drag.moved = true;

    if (!drag.locked) {
      const adx = Math.abs(dx);
      const ady = Math.abs(dy);
      if (adx < 6 && ady < 6) return;
      if (ady > adx * 1.15) {
        drag.pointerId = null;
        drag.card = null;
        return;
      }
      drag.locked = true;
      drag.active = true;
      deck.classList.add("is-dragging");
      try {
        deck.setPointerCapture(e.pointerId);
      } catch {}
    }

    drag.dx = dx;
    drag.dy = dy;
    const now = performance.now();
    drag.samples.push({ x: e.clientX, t: now });
    if (drag.samples.length > 8) drag.samples.shift();
    startLoop();
  };

  const endDrag = (e) => {
    if (drag.pointerId !== e.pointerId) return;
    const card = drag.card;
    const wasActive = drag.active;
    const moved = drag.moved;
    const heldMs = performance.now() - drag.downTime;
    const vx = wasActive ? computeReleaseVelocity() : 0;

    drag.active = false;
    drag.locked = false;
    drag.moved = false;
    drag.pointerId = null;
    drag.card = null;
    deck.classList.remove("is-dragging");

    if (!card) return;

    if (e.type === "pointerup" && !moved && heldMs < 350 && card.slot === 0) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      commitSwipe(card, dir, 740);
      return;
    }

    if (!wasActive) return;

    const w = cardWidth();
    const projected = card.x + projectVelocity(vx);
    const shouldCommit = Math.abs(card.x) > w * 0.25 || Math.abs(projected) > w * 0.42;

    if (shouldCommit) {
      const dir = Math.sign(projected || card.x || vx || -1);
      card.vx = vx;
      commitSwipe(card, dir, vx);
    } else {
      card.vx = vx * 0.55;
      startLoop();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      commitSwipe(frontCard(), -1, 680);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      commitSwipe(frontCard(), 1, 680);
    }
  };

  const onHoverMove = (e) => {
    if (reduceMotion || e.pointerType === "touch") return;
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    hover.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    hover.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    hover.active = true;
    startLoop();
  };

  const onHoverLeave = () => {
    hover.tx = 0;
    hover.ty = 0;
    hover.active = false;
    startLoop();
  };

  deck.addEventListener("pointerdown", onPointerDown);
  deck.addEventListener("pointermove", onPointerMove);
  deck.addEventListener("pointerup", endDrag);
  deck.addEventListener("pointercancel", endDrag);
  root.addEventListener("pointermove", onHoverMove);
  root.addEventListener("pointerleave", onHoverLeave);
  root.addEventListener("keydown", onKeyDown);

  render();
  stageEl.classList.add("is-live");

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      clearTimeout(autoTimer);
      deck.removeEventListener("pointerdown", onPointerDown);
      deck.removeEventListener("pointermove", onPointerMove);
      deck.removeEventListener("pointerup", endDrag);
      deck.removeEventListener("pointercancel", endDrag);
      root.removeEventListener("pointermove", onHoverMove);
      root.removeEventListener("pointerleave", onHoverLeave);
      root.removeEventListener("keydown", onKeyDown);
      root.remove();
      stageEl.classList.remove("is-live");
    },
  };
}

export function agentCardsEntry() {
  const li = document.createElement("li");
  li.className = "widget widget--bare widget--play widget--agent-cards";
  li.style.setProperty("--r", 0.94);
  li.style.setProperty("--spill", 1.0);
  li.style.setProperty("--aspect", 1);
  li.style.setProperty("--y", 0);
  li.setAttribute("aria-label", "AI agent suggestions card deck");
  const stageEl = document.createElement("div");
  stageEl.className = "play-stage";
  li.append(stageEl);
  return {
    li,
    mount: () => mountAgentCards(stageEl).destroy,
  };
}
