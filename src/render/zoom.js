// How much an element is shrunk or grown by CSS zoom on it and its
// ancestors (PLAY's grid zooms each piece down to fit a cell). A canvas
// sizes its pixels from its own unzoomed CSS size, so without this a piece
// shown at half size still draws every pixel of the full one.
export function cssZoom(el) {
  const z = el?.currentCSSZoom;
  return typeof z === "number" && z > 0 ? z : 1;
}

// Canvas pixels per (unzoomed) CSS pixel: the screen's density times the
// zoom, so the piece is exactly as sharp as it is drawn, capped as before.
export function pixelRatioFor(el, cap) {
  return Math.min(cap, (devicePixelRatio || 1) * cssZoom(el));
}
