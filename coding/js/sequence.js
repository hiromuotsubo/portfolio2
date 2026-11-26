import { gsap } from "gsap";

// The native scroll position is the clock for the entire stage.
export function pinSequence(stage, id, units, screensPerUnit, render) {
  const cursor = { time: 0 };
  render(0);
  const timeline = gsap.timeline({
    scrollTrigger: {
      id,
      trigger: stage,
      start: "top top",
      end: () => "+=" + Math.round(innerHeight * screensPerUnit * units),
      pin: true,
      scrub: true,
      // Refresh may restore a scrubbed timeline silently after a history reload.
      onRefresh: (trigger) =>
        render(Math.min(units - 0.00001, trigger.progress * units)),
    },
  });
  timeline.to(cursor, {
    time: units,
    duration: units,
    ease: "none",
    onUpdate: () => render(Math.min(units - 0.00001, cursor.time)),
  });
  return {
    seek(time) {
      const { start, end } = timeline.scrollTrigger;
      window.scrollTo(0, start + ((end - start) * time) / units);
    },
    destroy() {
      timeline.scrollTrigger.kill();
      timeline.kill();
    },
  };
}
