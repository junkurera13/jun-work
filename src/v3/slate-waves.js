// Slate's widget at work, as on its home screen (~/slate:
// src/slate/tiles.tsx, SlateWaves): light rolls out of the widget's edges
// in waves, one set of eight crests travelling clockwise and a softer set
// of five going the other way, so the edge never quite repeats. The light
// fades out to the crests outside and a few px in over the face, and the
// edge itself glows brighter where a wave leaves it. Its colour and
// strength come from the tile's --wave-rgb and --wave-alpha. k scales it
// for a smaller widget (1: the app's own).

const POINTS = 260; // points around the edge

export function slateWaves(tile, { k = 1 } = {}) {
  const PAD = 70 * k; // room around the widget for the light
  const INSET = 6 * k; // where the face is carved back out
  const canvas = document.createElement("canvas");
  canvas.className = "slate-waves";
  canvas.setAttribute("aria-hidden", "true");
  tile.prepend(canvas);
  tile.dataset.lit = ""; // lets the light spill out of the tile
  const ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const style = getComputedStyle(tile);
  const rgb = style.getPropertyValue("--wave-rgb").trim() || "70 72 82";
  const alpha = Number(style.getPropertyValue("--wave-alpha")) || 0.11;
  let w = 0, h = 0, radius = 0, edge = [];

  // the edge of the rounded rectangle at equal steps: x, y and the outward direction
  const size = () => {
    w = tile.offsetWidth;
    h = tile.offsetHeight;
    const r = (radius = Math.min(parseFloat(getComputedStyle(tile).borderTopLeftRadius) || 0, w / 2, h / 2));
    Object.assign(canvas.style, { left: `${-PAD}px`, top: `${-PAD}px`, width: `${w + 2 * PAD}px`, height: `${h + 2 * PAD}px` });
    canvas.width = Math.round(w + 2 * PAD);
    canvas.height = Math.round(h + 2 * PAD);
    ctx.setTransform(1, 0, 0, 1, PAD, PAD);
    const sx = w - 2 * r, sy = h - 2 * r, arc = (Math.PI / 2) * r;
    const corner = (cx, cy, from) => (d) => {
      const a = from + (r ? d / r : 0);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)];
    };
    const parts = [
      [sx, (d) => [r + d, 0, 0, -1]],
      [arc, corner(w - r, r, -Math.PI / 2)],
      [sy, (d) => [w, r + d, 1, 0]],
      [arc, corner(w - r, h - r, 0)],
      [sx, (d) => [w - r - d, h, 0, 1]],
      [arc, corner(r, h - r, Math.PI / 2)],
      [sy, (d) => [0, h - r - d, -1, 0]],
      [arc, corner(r, r, Math.PI)],
    ];
    const total = 2 * sx + 2 * sy + 4 * arc;
    edge = Array.from({ length: POINTS }, (_, i) => {
      let d = (i / POINTS) * total;
      for (const [len, at] of parts) {
        if (d <= len) return at(d);
        d -= len;
      }
      return parts[0][1](0);
    });
  };
  size();
  const watch = new ResizeObserver(size);
  watch.observe(tile);

  let t = 0, last = performance.now(), frame = 0;
  const draw = (now) => {
    if (!tile.isConnected) return watch.disconnect();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still.matches) t += dt;
    ctx.clearRect(-PAD, -PAD, w + 2 * PAD, h + 2 * PAD);
    const reach = edge.map((_, i) => {
      const u = i / POINTS;
      const wave = 0.62 * Math.sin(2 * Math.PI * 8 * u - t * 2.1) + 0.38 * Math.sin(2 * Math.PI * 5 * u + t * 1.05 + 1);
      return Math.max(1, 13 + 15 * wave) * k;
    });
    // stacked fills, each reaching further: brightest at the edge, fading out to the crests
    ctx.save();
    ctx.filter = `blur(${9 * k}px)`;
    [0.3, 0.55, 0.8, 1].forEach((part, layer) => {
      ctx.beginPath();
      edge.forEach(([x, y, nx, ny], i) => {
        const d = reach[i] * part;
        if (i) ctx.lineTo(x + nx * d, y + ny * d);
        else ctx.moveTo(x + nx * d, y + ny * d);
      });
      ctx.closePath();
      ctx.fillStyle = `rgb(${rgb} / ${Math.min(1, alpha * (layer === 0 ? 1.3 : 1))})`;
      ctx.fill();
    });
    // carve the face back out, softly, so the light fades a few px in from the edge
    ctx.globalCompositeOperation = "destination-out";
    ctx.filter = `blur(${5 * k}px)`;
    ctx.beginPath();
    ctx.roundRect(INSET, INSET, w - 2 * INSET, h - 2 * INSET, Math.max(0, radius - INSET));
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.restore();
    // the edge itself, brighter where a wave leaves it
    ctx.lineWidth = 1.5;
    for (let i = 0; i < POINTS; i++) {
      const [x, y] = edge[i], [x2, y2] = edge[(i + 1) % POINTS];
      ctx.strokeStyle = `rgb(${rgb} / ${Math.min(1, alpha * 1.6 * (0.3 + 0.7 * Math.min(1, reach[i] / (28 * k))))})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    canvas.remove();
    delete tile.dataset.lit;
  };
}
