// Synthesized tactile mechanical acoustics for the JP-01 portable recorder:
// crisp dual-phase Braun dome-switch press ("thock") & release ("tick")
// plus delicate metallic ratchet detents for the knurled side rotary wheel.
// Honors the global sound switch in src/sound-setting.js.

import { soundOn } from "../sound-setting.js";

let ctx = null;
let noiseBuf = null;

function getCtx() {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function getNoise(ac) {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const len = Math.floor(ac.sampleRate * 0.12);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  return buf;
}

/**
 * Tactile ABS plastic square keycap switch click.
 * @param {number} index 0 (ABOUT/orange), 1 (PLAY), 2 (WORK)
 * @param {"down"|"up"} phase
 */
export function playKeySwitch(index = 0, phase = "down") {
  if (!soundOn()) return;
  const ac = getCtx();
  const t = ac.currentTime;

  // Subtle physical pitch spacing across the 3 keycaps along the chassis
  const pitchMul = [0.96, 1.0, 1.045][index] ?? 1.0;
  const isDown = phase === "down";

  const clickFreq = (isDown ? 2350 : 3150) * pitchMul;
  const bodyFreq = (isDown ? 380 : 540) * pitchMul;
  const dur = isDown ? 0.024 : 0.015;
  const gain = isDown ? 0.14 : 0.085;

  // 1. High-frequency switch leaf snap transient
  const n = ac.createBufferSource();
  n.buffer = getNoise(ac);
  const bp = ac.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(clickFreq, t);
  bp.Q.value = isDown ? 2.4 : 3.2;

  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.linearRampToValueAtTime(gain, t + 0.0012);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(bp).connect(ng).connect(ac.destination);
  n.start(t, Math.random() * 0.04, dur + 0.01);

  // 2. Warm hollow ABS housing resonance ("thock" on bottom-out)
  const osc = ac.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(bodyFreq, t);
  osc.frequency.exponentialRampToValueAtTime(bodyFreq * 0.42, t + dur * 1.15);

  const og = ac.createGain();
  og.gain.setValueAtTime(gain * (isDown ? 0.72 : 0.34), t);
  og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.2);
  osc.connect(og).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur * 1.3);
}

/** Crisp micro-detent click for the knurled side rotary wheel. */
export function playWheelTick() {
  if (!soundOn()) return;
  const ac = getCtx();
  const t = ac.currentTime;

  const n = ac.createBufferSource();
  n.buffer = getNoise(ac);
  const bp = ac.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(4200, t);
  bp.Q.value = 4.5;

  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.055, t + 0.0008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.009);
  n.connect(bp).connect(g).connect(ac.destination);
  n.start(t, Math.random() * 0.05, 0.014);
}
