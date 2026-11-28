import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function createPortraitLook(anchor, frame, motionAt, play) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("portrait-look");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.innerHTML = '<text>Look.</text><path pathLength="1"/><path pathLength="1"/>';
  const [label, shaft, tip] = svg.children;
  document.body.append(svg);

  function layout() {
    const fragments = Array.from(anchor.getClientRects());
    if (!fragments.length) return;
    const paragraph = anchor.parentElement.getBoundingClientRect();
    const portrait = frame.getBoundingClientRect();
    const word = fragments[0];
    const below = portrait.top >= paragraph.bottom;
    let startX, startY, endX, endY, controlX, controlY, path;
    let labelX, labelY;
    if (below) {
      // The mobile portrait sits below the sentence. Use its open side margin.
      const side = word.left + word.width / 2 < portrait.left + portrait.width / 2 ? 1 : -1;
      endX = side > 0 ? portrait.left - 9 : portrait.right + 9;
      endY = portrait.top + portrait.height * .24;
      startX = endX - side * Math.min(53, side > 0 ? endX - 14 : innerWidth - endX - 14);
      startY = portrait.top + 3;
      labelX = side > 0 ? startX : startX - 29;
      labelY = startY - 7;
      controlX = endX - side * 17;
      controlY = endY + 1;
      path = `M${startX} ${startY} Q${controlX} ${controlY} ${endX} ${endY}`;
    } else {
      endX = portrait.left - 12;
      endY = portrait.bottom - Math.min(32, portrait.height * .16);
      // A wrapped phrase ending at the right margin can lead straight into the gutter.
      const narrowGutter = endX - paragraph.right < 46;
      if (narrowGutter) {
        endX = portrait.left + portrait.width * .24;
        endY = portrait.bottom + 10;
      }
      const beside = paragraph.right - word.right < 38 && !narrowGutter && endX - paragraph.right > 52;
      startX = beside ? paragraph.right + 5 : Math.min(fragments.at(-1).right, endX - 86);
      startY = beside ? word.top + word.height * .6 : paragraph.bottom + 17;
      labelX = startX;
      labelY = beside ? startY - 9 : startY + 5;
      if (beside) {
        endY = Math.min(endY, startY - 26);
        controlX = endX - 16;
        controlY = startY + 6;
        path = `M${startX} ${startY} Q${controlX} ${controlY} ${endX} ${endY}`;
      } else {
        startX += 44;
        const bendX = narrowGutter ? paragraph.right + 4
          : Math.max(startX + 8, Math.min(paragraph.right - 62, endX - 42));
        const handle = Math.min((bendX - startX) / 3, (endX - bendX) / 3, 64);
        controlX = endX - 18;
        controlY = endY + 18;
        path = `M${startX} ${startY} C${startX + handle} ${startY + 6} ${bendX - handle} ${startY + 10} ${bendX} ${startY + 10} S${controlX} ${controlY} ${endX} ${endY}`;
      }
    }
    label.setAttribute("x", labelX);
    label.setAttribute("y", labelY);
    shaft.setAttribute("d", path);
    const angle = Math.atan2(endY - controlY, endX - controlX) * 180 / Math.PI;
    tip.setAttribute("d", "M-8 -3.5 L0 0 L-7 4");
    tip.setAttribute("transform", `translate(${endX} ${endY}) rotate(${angle})`);
  }
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(anchor.parentElement);
  observer.observe(frame);
  window.addEventListener("resize", layout);
  ScrollTrigger.addEventListener("refresh", layout);

  const timeline = gsap.timeline()
    .fromTo(label, { opacity: 0 }, { opacity: 1, duration: .20 }, .20)
    .fromTo(shaft, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .58, ease: "sine.inOut" }, .20)
    .fromTo(tip, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .10 }, .76)
    .call(play, [], 1.10 - motionAt);

  let fade;
  function destroy() {
    timeline.kill();
    fade?.kill();
    observer.disconnect();
    window.removeEventListener("resize", layout);
    ScrollTrigger.removeEventListener("refresh", layout);
    svg.remove();
  }
  return {
    dismiss(onComplete) {
      // Give the viewer half a second with the finished arrow once motion is visible.
      if (!fade) fade = gsap.to(svg, { opacity: 0, delay: .50, duration: .60, ease: "sine.inOut", onComplete });
    },
    pause() { timeline.pause(); fade?.pause(); },
    resume() { timeline.resume(); fade?.resume(); },
    destroy,
  };
}
