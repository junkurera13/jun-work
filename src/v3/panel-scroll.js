// A work panel's horizontal scroller and its own scroll bar along the
// bottom: a thin track with a pill thumb, sized to how much of the strip
// is in view. Drag the thumb, click the track to jump there, or scroll:
// a mouse wheel's up/down scrolls sideways too. The native bar is hidden.

export function mountPanelScroll(scroller, bar) {
  const thumb = bar.querySelector(".wp-scrollbar-thumb");
  const edges = [...(scroller.closest(".wp-scroll-wrap")?.querySelectorAll(".wp-edge") ?? [])];
  let raf = 0;

  const sync = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    const { scrollLeft, scrollWidth, clientWidth } = scroller;
    const track = bar.clientWidth;
    const overflow = scrollWidth - clientWidth;
    const scrolling = overflow >= 1;
    bar.hidden = !scrolling;
    edges.forEach((edge) => (edge.hidden = !scrolling));
    if (!scrolling) return;
    const size = Math.max(track * (clientWidth / scrollWidth), 36);
    const at = (scrollLeft / overflow) * (track - size);
    thumb.style.width = `${size}px`;
    thumb.style.transform = `translateX(${at}px)`;
  };
  const queue = () => (raf ||= requestAnimationFrame(sync));

  // the wheel's up/down turns into sideways, unless the strip is at that end
  const onWheel = (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const max = scroller.scrollWidth - scroller.clientWidth;
    const next = scroller.scrollLeft + e.deltaY;
    if ((next <= 0 && scroller.scrollLeft <= 0) || (next >= max && scroller.scrollLeft >= max)) return;
    e.preventDefault();
    scroller.scrollLeft = next;
  };

  // drag the thumb: the strip follows, scaled up from the track
  let drag = null;
  const onThumbDown = (e) => {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    thumb.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, left: scroller.scrollLeft };
    bar.classList.add("is-dragging");
  };
  const onThumbMove = (e) => {
    if (!drag) return;
    const overflow = scroller.scrollWidth - scroller.clientWidth;
    const room = bar.clientWidth - thumb.offsetWidth;
    scroller.scrollLeft = drag.left + ((e.clientX - drag.x) / Math.max(room, 1)) * overflow;
  };
  const onThumbUp = () => {
    drag = null;
    bar.classList.remove("is-dragging");
  };

  // click the track: centre the thumb there
  const onTrackDown = (e) => {
    if (e.button || e.target === thumb) return;
    const r = bar.getBoundingClientRect();
    const room = r.width - thumb.offsetWidth;
    const at = Math.min(Math.max(e.clientX - r.left - thumb.offsetWidth / 2, 0), room);
    const overflow = scroller.scrollWidth - scroller.clientWidth;
    scroller.scrollTo({ left: (at / Math.max(room, 1)) * overflow, behavior: "smooth" });
  };

  const ro = new ResizeObserver(queue);
  ro.observe(scroller);
  ro.observe(bar);
  if (scroller.firstElementChild) ro.observe(scroller.firstElementChild);
  // scroll events already come once a frame, so the thumb follows at once
  scroller.addEventListener("scroll", sync, { passive: true });
  scroller.addEventListener("wheel", onWheel, { passive: false });
  thumb.addEventListener("pointerdown", onThumbDown);
  thumb.addEventListener("pointermove", onThumbMove);
  thumb.addEventListener("pointerup", onThumbUp);
  thumb.addEventListener("pointercancel", onThumbUp);
  bar.addEventListener("pointerdown", onTrackDown);
  sync();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    scroller.removeEventListener("scroll", sync);
    scroller.removeEventListener("wheel", onWheel);
    thumb.removeEventListener("pointerdown", onThumbDown);
    thumb.removeEventListener("pointermove", onThumbMove);
    thumb.removeEventListener("pointerup", onThumbUp);
    thumb.removeEventListener("pointercancel", onThumbUp);
    bar.removeEventListener("pointerdown", onTrackDown);
  };
}
