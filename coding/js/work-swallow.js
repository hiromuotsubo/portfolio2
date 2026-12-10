import { gsap } from "gsap";

// On first entry the approach introduces the film. Replay follows the film's clock.
const handRisesAt = 2.25;
export function guideWithSwallow(frame, destination, { project, onPerched } = {}) {
  const bird = document.createElement("div");
  bird.className = "work-swallow";
  bird.setAttribute("aria-hidden", "true");
  bird.innerHTML = `<svg viewBox="0 0 40 30" focusable="false">
    <g class="flying">
      <path d="M1 12l11 5c4-1 9-2 14-2 3-4 7-4 9-1l5 1-5 2c-3 4-10 6-16 5l-6-2L1 28l7-10z"/>
      <path class="wing" d="M14 20C10 15 6 8 4 1c8 4 15 11 21 17l-3 3z"/>
    </g>
    <path class="perched" d="m3 28 11-15c2-3 6-5 11-5 2-5 8-5 9 0l5 2-6 1c-1 7-6 11-12 12l-1 3h-2l1-4-9 4 3-5z"/>
  </svg>`;
  document.body.append(bird);

  const flight = { amount: 0 };
  const sequence = gsap.timeline({ paused: !project });
  let stage = "inbound";
  let fade;

  function position() {
    const rim = frame.getBoundingClientRect();
    const perch = { x: rim.left + rim.width * .10, y: rim.top + 1 };
    let from = perch, to = perch, cx = perch.x, cy = perch.y;
    const t = flight.amount;
    if (stage === "inbound" && project) {
      const card = project.getBoundingClientRect();
      from = { x: card.right - 12, y: card.top };
      cx = Math.max(from.x, to.x);
      cy = from.y + (to.y - from.y) * .62;
    } else if (stage !== "perched") {
      const work = destination.getBoundingClientRect();
      // Land just below the end of the underline, clear of the project count.
      const underline = { x: work.right, y: work.bottom + bird.offsetWidth * .40 };
      cx = underline.x + 26;
      cy = perch.y + (underline.y - perch.y) * .24;
      if (stage === "inbound") from = underline;
      else to = underline;
    }
    const u = 1 - t;
    const x = u * u * from.x + 2 * u * t * cx + t * t * to.x;
    const y = u * u * from.y + 2 * u * t * cy + t * t * to.y;
    const dx = u * (cx - from.x) + t * (to.x - cx);
    const dy = u * (cy - from.y) + t * (to.y - cy);
    const resting = stage === "perched" || stage === "arrived";
    const tilt = resting ? 0 : gsap.utils.clamp(-55, 55, Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI);
    const facing = stage === "arrived" || dx < 0 ? -1 : 1;
    const size = stage === "inbound" && project ? 1 + .28 * (1 - t) : 1;
    bird.style.transform = `translate(${x}px, ${y}px) translate(-50%, -85%) scale(${facing * size}, ${size}) rotate(${tilt}deg)`;
  }
  function rest(next) {
    stage = next;
    bird.classList.add("at-rest");
    position();
  }
  function destroy() {
    sequence.kill();
    fade?.kill();
    window.removeEventListener("resize", position);
    bird.remove();
  }
  position();
  sequence.to(flight, { amount: 1, duration: .72, ease: "sine.inOut", onUpdate: position })
    .call(() => rest("perched"));
  if (onPerched) sequence.call(onPerched, [], "+=0.20");
  window.addEventListener("resize", position);

  return {
    update(time, cueAt) {
      if (!project && stage === "inbound") sequence.time(time, false);
      if (time < handRisesAt || stage === "arrived") return;
      stage = "outbound";
      bird.classList.remove("at-rest");
      flight.amount = Math.min(1, (time - handRisesAt) / (cueAt - handRisesAt));
      if (flight.amount === 1) rest("arrived");
      else position();
    },
    finish() {
      if (!fade) fade = gsap.to(bird, { opacity: 0, delay: .16, duration: .24, onComplete: destroy });
    },
    destroy,
  };
}
