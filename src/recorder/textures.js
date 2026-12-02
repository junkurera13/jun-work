// High-resolution procedural Canvas2D textures for the JP-01 portable recorder:
// 1. Pad-printed / silk-screened top-face nomenclature (blended directly into
//    the bead-blasted matte ABS plastic albedo in the PBR fragment shader).
// 2. Live matte-satin luminous display canvas (calm periwinkle-violet field
//    echoing the Dieter Rams / Alight reference, with restrained editorial
//    readout, live Seoul clock, and subtle reactive harmonic tape ribbon).

export const DEVICE = {
  HW: 1.08,
  HH: 1.38,
  HD: 0.148,
  FOOT_H: 0.015,
  CY: 0.163, // FOOT_H + HD
  SCR_C: [0.0, -0.22],
  SCR_H: [0.812, 0.64],
  BTN_Z: 1.132,
  BTN_HALF: 0.228,
  BTN_X: [-0.716, -0.238, 0.24],
  CHANNELS: [
    { id: "about", num: "01", label: "ABOUT", glyph: "○", role: "PROFILE · SEOUL" },
    { id: "play",  num: "02", label: "PLAY",  glyph: "▷", role: "EXPERIMENTS · TOYS" },
    { id: "work",  num: "03", label: "WORK",  glyph: "□", role: "SELECTED STUDIO" },
  ],
};

const SANS = '"Figtree Variable", "Figtree", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
const MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';

/**
 * Generates the transparent pad-printed silkscreen texture for the top (+Y) face.
 * Mapped 1:1 over x in [-HW, +HW], z in [-HH, +HH].
 */
export function buildFaceTexture() {
  const W = 1600;
  const H = Math.round(W * (DEVICE.HH / DEVICE.HW)); // 2044
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const px = (x) => ((x + DEVICE.HW) / (2 * DEVICE.HW)) * W;
  const pz = (z) => ((z + DEVICE.HH) / (2 * DEVICE.HH)) * H;

  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "middle";

  // 1. Top-right industrial nomenclature (clean Swiss/Braun alignment)
  ctx.fillStyle = "rgba(44, 45, 42, 0.88)";
  ctx.font = `600 40px ${SANS}`;
  ctx.textAlign = "left";
  ctx.fillText("ODDWARE", px(0.04), pz(-1.202));

  ctx.fillStyle = "rgba(86, 88, 84, 0.78)";
  ctx.font = `400 20px ${MONO}`;
  ctx.fillText("MODEL JP—01", px(0.042), pz(-1.124));

  // Tiny stereo mic markings next to twin pinholes (x = 0.745, 0.790)
  ctx.fillStyle = "rgba(92, 94, 90, 0.65)";
  ctx.font = `500 14px ${MONO}`;
  ctx.textAlign = "center";
  ctx.fillText("L", px(0.745), pz(-1.258));
  ctx.fillText("R", px(0.790), pz(-1.258));

  // 2. Signature chamfered screen-bezel pad-print — tucked into the 45-deg
  //    bottom-left bevel corner just like "[Alight]" in the reference photo.
  ctx.fillStyle = "rgba(248, 248, 245, 0.86)";
  ctx.font = `400 32px ${SANS}`;
  ctx.textAlign = "left";
  ctx.fillText("[Jun Park]", px(-0.775), pz(0.514));

  // 3. Channel index labels centered cleanly above the 3 square concave buttons
  ctx.textAlign = "center";
  for (let i = 0; i < DEVICE.CHANNELS.length; i++) {
    const ch = DEVICE.CHANNELS[i];
    const cx = px(DEVICE.BTN_X[i]);
    const cy = pz(0.744);

    // Subtle hairline guide tick
    ctx.fillStyle = i === 0 ? "rgba(182, 66, 30, 0.85)" : "rgba(68, 70, 66, 0.78)";
    ctx.font = `500 22px ${MONO}`;
    ctx.fillText(`${ch.num} ${ch.label}`, cx, cy);
  }

  // 4. Lower-right chin legend next to Button 3 (echoing ">playback" in ref photo)
  ctx.fillStyle = "rgba(246, 246, 243, 0.74)";
  ctx.font = `400 30px ${SANS}`;
  ctx.textAlign = "left";
  ctx.fillText(">channels", px(0.556), pz(1.276));

  // 5. Minimal Braun registration ticks beside right-edge rotary scroll wheel
  ctx.fillStyle = "rgba(92, 94, 90, 0.56)";
  ctx.font = `500 17px ${MONO}`;
  ctx.textAlign = "center";
  const wheelMarks = [-0.36, -0.29, -0.22, -0.15, -0.08];
  for (let i = 0; i < wheelMarks.length; i++) {
    const wy = pz(wheelMarks[i]);
    const wx = px(1.005);
    const len = i === 2 ? 18 : 10;
    ctx.fillRect(wx - len * 0.5, wy - 1.2, len, 2.4);
  }

  // Tiny left-edge port labels (3.5mm IN / OUT & USB)
  ctx.fillStyle = "rgba(74, 76, 72, 0.68)";
  ctx.font = `500 16px ${MONO}`;
  ctx.textAlign = "left";
  ctx.fillText("IN", px(-1.018), pz(-0.44));
  ctx.fillText("OUT", px(-1.018), pz(-0.18));
  ctx.fillText("USB", px(-1.018), pz(0.28));

  return canvas;
}

/**
 * Live 1024x808 matte-satin screen display for the JP-01 recorder.
 * Calm luminous periwinkle-violet field with crisp Dieter Rams restraint,
 * live Seoul timecode, and reactive harmonic tape ribbon.
 */
export class RecorderScreen {
  constructor() {
    this.width = 1024;
    this.height = 808;
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext("2d");

    this.activeChannel = 1; // 0: ABOUT, 1: PLAY, 2: WORK
    this.hoverChannel = -1;
    this.wheelPhase = 0;
    this.impulse = 0;
    this.lastSec = -1;
    this.clockText = "";
    this.dateText = "";
    this._timeFmt = null;
    this._dateFmt = null;
    try {
      this._timeFmt = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Seoul",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
      this._dateFmt = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Seoul",
        month: "short",
        day: "2-digit",
      });
    } catch {
      // Fallback handled below
    }
    this.draw(0);
  }

  setChannel(idx) {
    this.activeChannel = idx;
    this.impulse = Math.min(1.6, this.impulse + 1.0);
  }

  setHover(idx) {
    this.hoverChannel = idx;
  }

  nudgeWheel(delta) {
    this.wheelPhase += delta;
    this.impulse = Math.min(1.4, this.impulse + Math.min(0.45, Math.abs(delta) * 0.25));
  }

  _updateClock() {
    const now = new Date();
    const sec = now.getSeconds();
    if (sec === this.lastSec) return;
    this.lastSec = sec;
    if (this._timeFmt && this._dateFmt) {
      this.clockText = this._timeFmt.format(now);
      this.dateText = this._dateFmt.format(now).toUpperCase();
    } else {
      this.clockText = now.toTimeString().slice(0, 8);
      this.dateText = "SEOUL";
    }
  }

  draw(tSec, dt = 0.016) {
    this._updateClock();
    this.impulse *= Math.exp(-3.4 * dt);

    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;

    // 1. Rich velvety matte periwinkle-violet field (honoring reference photo)
    const bg = ctx.createRadialGradient(W * 0.44, H * 0.36, 40, W * 0.5, H * 0.5, W * 0.78);
    bg.addColorStop(0, "#8668cf");
    bg.addColorStop(0.56, "#785bc2");
    bg.addColorStop(1, "#694db0");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle precision coordinate grid (whisper-quiet architectural feel)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
    ctx.lineWidth = 1;
    const padX = 64;
    const padY = 56;
    ctx.beginPath();
    ctx.moveTo(padX, 118);
    ctx.lineTo(W - padX, 118);
    ctx.moveTo(padX, H - 134);
    ctx.lineTo(W - padX, H - 134);
    ctx.stroke();

    // 2. Top status strip
    const ch = DEVICE.CHANNELS[this.activeChannel];
    const blink = 0.55 + 0.45 * Math.sin(tSec * 2.4);

    // Live indicator dot
    ctx.beginPath();
    ctx.arc(padX + 7, padY + 14, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 245, 236, ${0.55 + 0.45 * blink})`;
    ctx.fill();

    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
    ctx.font = `500 22px ${MONO}`;
    ctx.fillText(`CH ${ch.num} · ${ch.label}`, padX + 26, padY + 15);

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 255, 255, 0.76)";
    ctx.font = `400 22px ${MONO}`;
    ctx.fillText(`SEOUL  ${this.clockText}`, W - padX, padY + 15);

    // 3. Calm hero editorial identity (brand unmistakable at first glance)
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.font = `500 78px ${SANS}`;
    ctx.fillText("Jun Park", padX, 244);

    ctx.fillStyle = "rgba(255, 255, 255, 0.74)";
    ctx.font = `400 28px ${SANS}`;
    ctx.fillText("Generalist product designer building Oddware.", padX, 310);

    // 4. Precision Braun ruler & live harmonic tape waveform
    const waveY = 486;
    const waveW = W - padX * 2;

    // Fine millimeter graduation ticks along baseline
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    const ticks = 48;
    for (let i = 0; i <= ticks; i++) {
      const tx = padX + (i / ticks) * waveW;
      const major = i % 6 === 0;
      const th = major ? 16 : 7;
      ctx.moveTo(tx, waveY + 62);
      ctx.lineTo(tx, waveY + 62 - th);
    }
    ctx.stroke();

    // Subtle harmonic tape ribbon (two phase-offset silk curves)
    const amp = 18 + this.impulse * 26;
    const freqBase = 0.0115 + this.activeChannel * 0.0022;
    const phase = tSec * 1.15 + this.wheelPhase * 1.6;

    // Secondary echo curve
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const f = i / 140;
      const x = padX + f * waveW;
      const env = Math.sin(f * Math.PI);
      const env2 = env * env;
      const y =
        waveY +
        (Math.sin(x * freqBase * 1.45 - phase * 0.82) * 0.55 +
          Math.sin(x * freqBase * 2.8 + phase * 1.15) * 0.25) *
          amp *
          0.62 *
          env2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Primary crisp tape waveform
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const f = i / 160;
      const x = padX + f * waveW;
      const env = Math.sin(f * Math.PI);
      const env2 = env * env;
      const y =
        waveY +
        (Math.sin(x * freqBase + phase) * 0.65 +
          Math.sin(x * freqBase * 2.35 - phase * 1.45) * 0.28 +
          Math.cos(x * freqBase * 4.1 + phase * 0.7) * 0.12) *
          amp *
          env2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Small crisp dial readout above ruler right edge
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
    ctx.font = `400 18px ${MONO}`;
    const dbVal = (-12.4 + this.impulse * 6.8 + Math.sin(tSec * 1.7) * 0.9).toFixed(1);
    ctx.fillText(`${dbVal} dB  ·  ${this.dateText}`, W - padX, waveY + 94);

    ctx.textAlign = "left";
    ctx.fillText(ch.role, padX, waveY + 94);

    // 5. Bottom channel strip — balanced inner padding aligned neatly with the 3 channels
    const footerY = H - 70;
    const footerCols = [padX + 54, W * 0.36, W * 0.64];

    for (let i = 0; i < DEVICE.CHANNELS.length; i++) {
      const item = DEVICE.CHANNELS[i];
      const cx = footerCols[i];
      const active = i === this.activeChannel;
      const hovered = i === this.hoverChannel;

      ctx.textAlign = "center";
      ctx.fillStyle = active
        ? "rgba(255, 255, 255, 0.98)"
        : hovered
          ? "rgba(255, 255, 255, 0.78)"
          : "rgba(255, 255, 255, 0.46)";
      ctx.font = `${active ? 600 : 400} 22px ${MONO}`;
      ctx.fillText(`${item.glyph} ${item.label}`, cx, footerY);

      if (active) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
        ctx.fillRect(cx - 48, footerY + 26, 96, 3.5);
      } else if (hovered) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.38)";
        ctx.fillRect(cx - 32, footerY + 26, 64, 2);
      }
    }

    // Subtle quiet hint on bottom right inside screen
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
    ctx.font = `400 17px ${MONO}`;
    ctx.fillText("JP—01", W - padX, footerY);
  }
}
