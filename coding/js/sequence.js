import { ScrollTrigger } from "gsap/ScrollTrigger";

// The pin and the illustration use the same scroll position, including after
// layout refreshes. There is no second playhead to restore on back or reload.
export function pinSequence(stage, id, units, screensPerUnit, render, limit, fixedLayout) {
  let previous = 0;
  let jumping = false;
  let fixed;
  function draw(self) {
    // Ignore the outgoing layout while the media query switches the stage.
    if (fixed !== fixedLayout?.matches) return;
    const requested = self.progress * units;
    const time = limit && !jumping ? limit(requested, previous) : requested;
    previous = time;
    if (time < requested) self.scroll(Math.floor(self.start + (self.end - self.start) * time / units));
    render(time);
  }
  function restore(top) {
    jumping = true;
    try {
      window.scrollTo({ top, behavior: "instant" });
      ScrollTrigger.update();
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
    trigger.kill();
    if (fixed) {
      visibleScreen?.removeEventListener("resize", syncVisibleHeight);
      stage.style.removeProperty("--story-visible-height");
      track.classList.remove("mobile-story-track");
      track.style.removeProperty("--story-distance");
    }
  }
  function switchLayout() {
    const progress = previous / units;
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
