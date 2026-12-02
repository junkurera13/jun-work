// Slate's voice pills, as in the app's Right ⌘ bar (~/slate:
// src/slate/quick/Quick.tsx, quick.css): the listening pill (an X to drop
// what you said, then the wave in white) and Slate talking (its mark, then
// its voice in amber to coral, softly glowing). Same sizes, same 28 bars.
// Outside the app there's no mic or voice to follow, so they move the way
// the app's do then: listening sways on its own (CSS), and talking scrolls
// a made-up rhythm of syllables.

const WAVE = Array.from({ length: 28 }, (_, i) => ({ delay: (i * 97) % 600, duration: 460 + ((i * 53) % 300) }));
const warm = (i) => {
  const t = i / (WAVE.length - 1);
  return `rgb(255 ${Math.round(184 - 92 * t)} ${Math.round(77 + 35 * t)})`;
};
const bars = (speaking) =>
  WAVE.map(
    ({ delay, duration }, i) =>
      `<i style="animation-delay:${delay}ms;animation-duration:${duration}ms${speaking ? `;background:${warm(i)}` : ""}"></i>`
  ).join("");

export const VOICE_PILLS = `
  <div class="vp">
    <span class="vp-button" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </span>
    <span class="vp-wave is-idle" aria-hidden="true">${bars(false)}</span>
  </div>
  <div class="vp">
    <span class="vp-button" aria-hidden="true"><span class="vp-mark"></span></span>
    <span class="vp-wave is-speaking" aria-hidden="true">${bars(true)}</span>
  </div>`;

// Starts the talking pills in root; they stop once they're off the page.
export function startVoicePills(root) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const wave of root.querySelectorAll(".vp-wave.is-speaking")) {
    const els = [...wave.children];
    const levels = new Array(els.length).fill(0);
    let smooth = 0;
    let t = Math.random() * 10;
    const timer = setInterval(() => {
      if (!wave.isConnected) return clearInterval(timer);
      t += 0.09;
      const syllable = Math.max(0, Math.sin(t * 7.3) * 0.6 + Math.sin(t * 2.1) * 0.5 + Math.sin(t * 13.7) * 0.15);
      const level = Math.sin(t * 0.9) > 0.75 ? syllable * 0.15 : syllable;
      // rise at once, fall back gently
      smooth = Math.min(1, Math.max(level, smooth * 0.8));
      levels.shift();
      levels.push(smooth);
      levels.forEach((v, i) => (els[i].style.transform = `scaleY(${Math.min(1, 0.12 + v * (0.75 + ((i * 37) % 25) / 100))})`));
    }, 45);
  }
}
