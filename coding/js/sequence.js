import { ScrollTrigger } from "gsap/ScrollTrigger";

// Keep one displayed time for captions, artwork, links and portrait cues.
export function pinSequence(stage, id, units, screensPerUnit, render, { limit, fixedLayout, smooth = true } = {}) {
  let displayed = 0;
  let target = 0;
  let frame = 0;
  let lastFrame = 0;
  let jumping = false;
  let fixed;

  function snap(time) {
    cancelAnimationFrame(frame);
    frame = 0;
    target = displayed = time;
    render(time);
  }
  function advance(now) {
    frame = 0;
    const elapsed = Math.min(.05, Math.max(0, now - lastFrame) / 1000);
    lastFrame = now;
    const gap = target - displayed;
    // A normal flick takes time to cross a scene. Long flings catch up faster
    // so they do not queue a separate animation for every skipped passage.
    const speed = Math.max(1.1, (Math.abs(gap) - .75) * 3);
    const step = speed * elapsed;
    displayed = Math.abs(gap) <= step ? target : displayed + Math.sign(gap) * step;
    render(displayed);
    if (displayed !== target) frame = requestAnimationFrame(advance);
  }
  function draw(self) {
    if (fixed !== fixedLayout?.matches) return;
    const requested = self.progress * units;
    target = limit && !jumping ? limit(requested, displayed) : requested;
    if (target < requested) self.scroll(Math.floor(self.start + (self.end - self.start) * target / units));
    if (jumping || !smooth) snap(target);
    else if (!frame && target !== displayed) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(advance);
    }
  }
  function restore(top) {
    jumping = true;
    try {
      window.scrollTo({ top, behavior: "instant" });
      ScrollTrigger.update();
      // The scroll position can already be correct while the artwork is catching up.
      snap(trigger.progress * units);
    } finally {
      jumping = false;
    }
  }
  render(0);
  const track = stage.parentElement;
  const visibleScreen = window.visualViewport;
  function syncVisibleHeight() {
    if (visibleScreen?.scale === 1) {
      stage.style.setProperty("--story-visible-height", visibleScreen.height + "px");
    }
  }
  function createTrigger() {
    fixed = fixedLayout?.matches;
    // The phone scene follows the toolbar; keep its scroll positions stable.
    const phoneHeight = fixed ? innerHeight : null;
    if (fixed) {
      track.classList.add("mobile-story-track");
      syncVisibleHeight();
      visibleScreen?.addEventListener("resize", syncVisibleHeight);
    }
    return ScrollTrigger.create({
      id,
      trigger: fixed ? track : stage,
      start: "top top",
      end: () => {
        const distance = Math.round((phoneHeight ?? innerHeight) * screensPerUnit * units);
        if (fixed) track.style.setProperty("--story-distance", distance + "px");
        return "+=" + distance;
      },
      pin: !fixed,
      onUpdate: draw,
      onRefresh: draw,
    });
  }
  let trigger = createTrigger();
  function clearTrigger() {
    cancelAnimationFrame(frame);
    frame = 0;
    trigger.kill();
    if (fixed) {
      visibleScreen?.removeEventListener("resize", syncVisibleHeight);
      stage.style.removeProperty("--story-visible-height");
      track.classList.remove("mobile-story-track");
      track.style.removeProperty("--story-distance");
    }
  }
  function switchLayout() {
    const progress = trigger.progress;
    clearTrigger();
    trigger = createTrigger();
    restore(trigger.start + progress * (trigger.end - trigger.start));
  }
  fixedLayout?.addEventListener("change", switchLayout);
  return {
    restore,
    seek(time, behavior = "auto") {
      const { start, end } = trigger;
      const top = start + ((end - start) * time) / units;
      if (behavior === "auto") restore(top);
      else window.scrollTo({ top, behavior });
    },
    destroy() {
      fixedLayout?.removeEventListener("change", switchLayout);
      clearTrigger();
    },
  };
}
