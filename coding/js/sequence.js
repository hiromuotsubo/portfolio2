import { ScrollTrigger } from "gsap/ScrollTrigger";

// The pin and the illustration use the same scroll position, including after
// layout refreshes. There is no second playhead to restore on back or reload.
export function pinSequence(stage, id, units, screensPerUnit, render, limit) {
  let previous = 0;
  let jumping = false;
  function draw(self) {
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
  const trigger = ScrollTrigger.create({
    id,
    trigger: stage,
    start: "top top",
    end: () => "+=" + Math.round(innerHeight * screensPerUnit * units),
    pin: true,
    onUpdate: draw,
    onRefresh: draw,
  });
  return {
    restore,
    seek(time, behavior = "auto") {
      const { start, end } = trigger;
      const top = start + ((end - start) * time) / units;
      if (behavior === "auto") restore(top);
      else window.scrollTo({ top, behavior });
    },
    destroy: () => trigger.kill(),
  };
}
