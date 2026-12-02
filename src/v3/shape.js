// The widgets' shape and 3D glass bulge, shared by the list and the panel.

// Widgets get a squircle outline: long, smooth corners that ease into the
// straight edges rather than a circle's quarter turn. Each corner is one
// cubic from L along one edge to L along the other, its handles pulled in
// close to the corner (k of L), which is near a superellipse.
const CORNER = 0.24; // of the width (or, for wide shapes, of the height)
const k = 0.12;
function squircle(w, h, short) {
  const L = Math.min((short ? Math.min(w, h) : w) * CORNER, w / 2, h / 2);
  const c = L * k;
  return `M${L} 0H${w - L}C${w - c} 0 ${w} ${c} ${w} ${L}V${h - L}C${w} ${h - c} ${w - c} ${h} ${w - L} ${h}H${L}C${c} ${h} 0 ${h - c} 0 ${h - L}V${L}C0 ${c} ${c} 0 ${L} 0Z`;
}

// The glass bulge: each widget gets an overlay drawn along the same
// outline. The outline clips away the outer half of every stroke, so each
// one lights or shades just inside the edge, where the surface curves away:
//   a dome: a touch lighter high in the middle, darker toward the rim
//   a soft shade hugging the rim, deeper at the bottom
//   a thin bright rim, brightest top left, as light catches the curve
const SVG = "http://www.w3.org/2000/svg";
document.body.insertAdjacentHTML(
  "beforeend",
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <filter id="bulge-soft"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="bulge-sharp"><feGaussianBlur stdDeviation="1"/></filter>
    <radialGradient id="bulge-dome" cx=".5" cy=".3" r=".8">
      <stop offset="0" stop-color="#fff" stop-opacity=".14"/>
      <stop offset=".55" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".12"/>
    </radialGradient>
    <linearGradient id="bulge-shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".06"/>
      <stop offset="1" stop-color="#000" stop-opacity=".32"/>
    </linearGradient>
    <linearGradient id="bulge-rim" x1="0" y1="0" x2=".35" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".95"/>
      <stop offset=".35" stop-color="#fff" stop-opacity=".25"/>
      <stop offset=".75" stop-color="#fff" stop-opacity=".06"/>
      <stop offset="1" stop-color="#fff" stop-opacity=".4"/>
    </linearGradient>
  </svg>`
);
function bulge(el) {
  const svg = document.createElementNS(SVG, "svg");
  svg.classList.add("bulge");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <path fill="url(#bulge-dome)"/>
    <path fill="none" stroke="url(#bulge-shade)" stroke-width="26" filter="url(#bulge-soft)"/>
    <path fill="none" stroke="url(#bulge-rim)" stroke-width="3.5" filter="url(#bulge-sharp)"/>`;
  el.prepend(svg);
}

const shortCorner = new WeakSet();
function fit(el, w, h) {
  const d = squircle(w, h, shortCorner.has(el));
  el.style.clipPath = `path("${d}")`;
  const svg = el.querySelector(":scope > .bulge");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  for (const path of svg.children) path.setAttribute("d", d);
}
const shape = new ResizeObserver((entries) => {
  for (const { target, borderBoxSize: [box] } of entries) fit(target, box.inlineSize, box.blockSize);
});

// Gives el the squircle and bulge, kept fitted as it resizes. short: size
// the corners by the shorter side (for wide shapes, like the panel).
export function shaped(el, { short = false } = {}) {
  if (!el.querySelector(":scope > .bulge")) bulge(el);
  if (short) shortCorner.add(el);
  shape.observe(el);
}
// Fits el's shape right now, rather than on the next resize callback (so
// it's right on its very first frame).
export function fitShape(el) {
  fit(el, el.offsetWidth, el.offsetHeight);
}
export function unshaped(el) {
  shape.unobserve(el);
}
