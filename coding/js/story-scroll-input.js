// Reserve a little distance for the first movement, then replenish it in real
// time. Excess input is discarded here, before it can move the scrollbar.
export function paceStoryInput(pace, pixelsPerPassage) {
  const events = new AbortController();
  const options = { passive: false, signal: events.signal };
  let available = pace.burst;
  let lastTime = 0;
  let direction = 0;
  let subpixel = 0;
  let drag = null;

  function move(pixels) {
    const now = performance.now();
    const sign = Math.sign(pixels);
    if (sign !== direction) {
      available = pace.burst;
      subpixel = 0;
    }
    available = Math.min(pace.burst, available + (now - lastTime) * pace.perSecond / 1000);
    lastTime = now;
    direction = sign;
    const unit = pixelsPerPassage();
    const accepted = Math.min(Math.abs(pixels), available * unit);
    available = Math.max(0, available - accepted / unit);
    const distance = subpixel + accepted;
    const wholePixels = Math.floor(distance);
    subpixel = distance - wholePixels;
    if (wholePixels) window.scrollBy({ top: sign * wholePixels, behavior: "instant" });
  }

  function nativeArea(event) {
    return event.defaultPrevented || event.target.closest?.("dialog, .index-list") ||
      (window.visualViewport?.scale ?? 1) > 1;
  }

  window.addEventListener("wheel", event => {
    if (!event.cancelable || nativeArea(event) || event.ctrlKey || event.metaKey ||
        event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
      event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? innerHeight : 1;
    event.preventDefault();
    move(event.deltaY * scale);
  }, options);

  window.addEventListener("touchstart", event => {
    const first = event.touches[0];
    drag = event.touches.length === 1 && !nativeArea(event)
      ? { x: first.clientX, y: first.clientY, vertical: false } : null;
  }, { passive: true, signal: events.signal });
  window.addEventListener("touchmove", event => {
    if (!drag) return;
    const next = event.touches[0];
    const dy = drag.y - next.clientY;
    if (!event.cancelable || event.touches.length !== 1 || nativeArea(event) ||
        (!drag.vertical && Math.abs(drag.x - next.clientX) > Math.abs(dy))) {
      drag = null;
      return;
    }
    drag.y = next.clientY;
    drag.vertical = true;
    event.preventDefault();
    if (dy) move(dy);
  }, options);

  return () => events.abort();
}
