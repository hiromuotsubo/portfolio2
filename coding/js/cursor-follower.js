const lag = 75;
const fadeStart = 70;
const fadeEnd = 340;
const controls = "a, button, input, textarea, select, label, summary, [role=button], [role=link]";

export function createCursorFollower() {
  const leaf = document.createElement("span");
  leaf.className = "cursor-leaf";
  leaf.setAttribute("aria-hidden", "true");
  document.body.append(leaf);

  const mouse = matchMedia(
    "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)",
  );
  let allowMotion = true;
  let listeners;
  let frame = 0, previous = 0, lastMove = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0;

  function stop() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    leaf.style.opacity = "0";
  }

  function draw(now) {
    const idle = Math.max(0, now - lastMove);
    if (idle >= fadeEnd) {
      stop();
      return;
    }
    const blend = -Math.expm1(-Math.max(0, now - previous) / lag);
    previous = now;
    x += (targetX - x) * blend;
    y += (targetY - y) * blend;
    leaf.style.transform = `translate(${x}px, ${y}px)`;
    leaf.style.opacity = String(Math.min(1, (fadeEnd - idle) / (fadeEnd - fadeStart)));
    frame = requestAnimationFrame(draw);
  }

  function move(event) {
    const target = event.target;
    if (
      event.pointerType !== "mouse" || event.buttons || document.hidden ||
      (target instanceof Element && (target.closest(controls) || target.isContentEditable))
    ) {
      stop();
      return;
    }
    if (frame && targetX === event.clientX && targetY === event.clientY) return;
    targetX = event.clientX;
    targetY = event.clientY;
    lastMove = performance.now();
    if (!frame) {
      x = targetX;
      y = targetY;
      previous = lastMove;
      frame = requestAnimationFrame(draw);
    }
  }

  function syncInput() {
    if (!allowMotion || !mouse.matches) {
      listeners?.abort();
      listeners = undefined;
      stop();
      return;
    }
    if (listeners) return;
    listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true };
    document.addEventListener("pointermove", move, options);
    document.addEventListener("pointerdown", stop, options);
    document.addEventListener("pointercancel", stop, options);
    document.addEventListener("keydown", stop, options);
    document.documentElement.addEventListener("pointerleave", stop, options);
    document.addEventListener("visibilitychange", stop, options);
    window.addEventListener("blur", stop, options);
    window.addEventListener("pagehide", stop, options);
  }
  mouse.addEventListener("change", syncInput);

  // The same node and input handlers survive route changes. Only an explicit
  // reading preference or an input/media change needs to suspend the handlers.
  return function resetForPage(enabled) {
    stop();
    allowMotion = enabled;
    syncInput();
  };
}
