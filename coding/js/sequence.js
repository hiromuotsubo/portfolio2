import { ScrollTrigger } from "gsap/ScrollTrigger";

// The pin and the illustration use the same scroll position, including after
// layout refreshes. There is no second playhead to restore on back or reload.
export function pinSequence(stage, id, units, screensPerUnit, render) {
  const draw = (self) =>
    render(Math.min(units - 0.00001, self.progress * units));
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
    get time() {
      return trigger.progress * units;
    },
    seek(time, behavior = "auto") {
      const { start, end } = trigger;
      window.scrollTo({
        top: start + ((end - start) * time) / units,
        behavior,
      });
    },
    destroy: () => trigger.kill(),
  };
}
