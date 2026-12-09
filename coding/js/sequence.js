import { ScrollTrigger } from "gsap/ScrollTrigger";

export const scrollSettleMs = 140;

// Both directions use the same intervals so chapter links, the scrollbar and
// the mobile buttons all land on the same illustration.
function scrollScale(weights) {
  const points = [{ time: 0, distance: 0, weight: 1 }];
  for (const [time, weight] of weights) {
    const last = points.at(-1);
    points.push({ time, weight, distance: last.distance + (time - last.time) * last.weight });
  }
  return {
    distanceAt(time) {
      const point = points.findLast(p => time >= p.time) ?? points[0];
      return point.distance + (time - point.time) * point.weight;
    },
    timeAt(distance) {
      const point = points.findLast(p => distance >= p.distance) ?? points[0];
      return point.time + (distance - point.distance) / point.weight;
    },
  };
}

// Keep one displayed time for captions, artwork, links and portrait cues.
export function pinSequence(stage, id, units, screensPerUnit, render, { limit, fixedLayout, smooth = true, paceAt, scrollWeights = [] } = {}) {
  const { distanceAt, timeAt } = scrollScale(scrollWeights);
  const totalDistance = distanceAt(units);
  let settleBy = 0;
  let buttonScroll = null;
  let displayed = 0;
  let target = 0;
  let frame = 0;
  let lastFrame = 0;
  let jumping = false;
  let fixed;

  function snap(time) {
    buttonScroll = null;
    cancelAnimationFrame(frame);
    frame = 0;
    target = displayed = time;
    render(time);
  }
  function advance(now) {
    frame = 0;
    const elapsed = Math.min(.05, Math.max(0, now - lastFrame) / 1000);
    const remaining = Math.max(1, settleBy - lastFrame);
    lastFrame = now;
    const gap = target - displayed;
    const distance = Math.abs(gap);
    const speed = paceAt ? paceAt(displayed) : Math.max(1.1, (distance - .75) * 3);
    let step = speed * elapsed;
    if (paceAt && buttonScroll === null) {
      // Follow the latest native scroll position. Even a large fling settles
      // within this short window after the last scroll update.
      step = now >= settleBy ? distance : Math.max(step, distance * elapsed * 1000 / remaining);
    }
    displayed = distance <= step ? target : displayed + Math.sign(gap) * step;
    if (buttonScroll !== null) {
      buttonScroll = Math.round(scrollAt(displayed));
      trigger.scroll(buttonScroll);
    }
    render(displayed);
    if (displayed !== target) frame = requestAnimationFrame(advance);
    else buttonScroll = null;
  }
  function play() {
    if (!frame && target !== displayed) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(advance);
    }
  }
  function scrollAt(time, self = trigger) {
    return self.start + (self.end - self.start) * distanceAt(time) / totalDistance;
  }
  function draw(self) {
    if (fixed !== fixedLayout?.matches) return;
    if (!jumping && buttonScroll !== null && Math.abs(self.scroll() - buttonScroll) < 1) return;
    buttonScroll = null;
    const requested = timeAt(self.progress * totalDistance);
    const next = limit && !jumping ? limit(requested, displayed) : requested;
    if (next !== target) settleBy = performance.now() + scrollSettleMs;
    target = next;
    if (target < requested) self.scroll(Math.floor(scrollAt(target, self)));
    if (jumping || !smooth) snap(target);
    else play();
  }
  function restore(top) {
    jumping = true;
    try {
      window.scrollTo({ top, behavior: "instant" });
      ScrollTrigger.update();
      // The scroll position can already be correct while the artwork is catching up.
      snap(timeAt(trigger.progress * totalDistance));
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
        const distance = Math.round((phoneHeight ?? innerHeight) * screensPerUnit * totalDistance);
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
    pixelsPerUnit: () => (trigger.end - trigger.start) / totalDistance,
    seek(time, behavior = "auto") {
      if (behavior === "auto") restore(scrollAt(time));
      else if (paceAt && smooth) {
        // An explicit passage button plays one scene. A real scroll interrupts
        // it immediately, from the current visible position.
        target = limit ? limit(time, displayed) : time;
        if (target === displayed) return;
        buttonScroll = trigger.scroll();
        play();
      } else window.scrollTo({ top: scrollAt(time), behavior });
    },
    destroy() {
      fixedLayout?.removeEventListener("change", switchLayout);
      clearTrigger();
    },
  };
}
