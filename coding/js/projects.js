import { works } from "./content.js";
import { media, phase } from "./scenes.js";
import { pinSequence } from "./sequence.js";

export function projectGallery(main, select, reduced) {
  main.innerHTML = `<article class="project" aria-label="Selected work">
    <div class="project-copy"><h1></h1><p></p><div class="project-action"></div></div>
    <img class="project-shot" width="1440" height="749" alt="">
    <div class="project-ground" aria-hidden="true"></div>
  </article>`;
  const stage = main.firstElementChild;
  const copy = stage.querySelector(".project-copy");
  const title = copy.querySelector("h1");
  const description = copy.querySelector("p");
  const action = copy.querySelector(".project-action");
  const shot = stage.querySelector(".project-shot");
  const ground = stage.querySelector(".project-ground");
  const strips = works.map(({ id }) => {
    const img = new Image();
    img.src = media(id + "-under.webp");
    img.alt = "";
    img.hidden = true;
    ground.append(img);
    return img;
  });
  // Decode the next screenshot during the viewing hold, before changing the visible image.
  const prefetched = new Map();
  function prepare(i) {
    if (!works[i] || prefetched.has(i)) return;
    const img = new Image();
    img.src = media(works[i].id + ".webp");
    prefetched.set(i, img);
    img.decode().catch(() => {});
  }
  let active = -1;
  function render(time) {
    const i = Math.floor(time),
      local = time - i;
    if (i !== active) {
      active = i;
      const w = works[i];
      select(i);
      title.textContent = String(i + 1).padStart(2, "0") + " / " + w.title;
      description.textContent = w.description;
      shot.src = media(w.id + ".webp");
      shot.alt = w.title + " homepage";
      const link = document.createElement("a");
      link.className = "project-link";
      link.textContent = w.url ? "View Site" : "View full preview";
      link.setAttribute(
        "aria-label",
        (w.url ? "Visit " : "Open full preview of ") +
          w.title +
          " in a new tab",
      );
      link.href = w.url || shot.src;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      action.replaceChildren(link);
      if (!w.url) {
        const status = document.createElement("small");
        status.textContent = "Live site unavailable";
        action.append(status);
      }
      prepare(i + 1);
      prepare(i - 1);
    }
    const enter = i === 0 || reduced ? 1 : phase(local, 0.035, 0.18);
    const leave =
      i === works.length - 1 || reduced ? 0 : phase(local, 0.81, 0.18);
    copy.style.opacity = shot.style.opacity = enter * (1 - leave);
    copy.style.translate = `0 ${(1 - enter) * 10 - leave * 9}px`;
    shot.style.translate = `0 ${(1 - enter) * 16 - leave * 12}px`;
    const nextBlend =
      !reduced && i < works.length - 1 ? phase(local, 0.83, 0.17) : 0;
    strips.forEach((img, j) => {
      img.hidden = j !== i && !(j === i + 1 && nextBlend > 0);
      if (img.hidden) return;
      const incoming = j !== i;
      img.style.opacity = incoming ? nextBlend : 1 - nextBlend;
      img.style.translate = `${incoming ? (1 - nextBlend) * 1.6 : -nextBlend * 1.6}% 0`;
    });
  }
  const sequence = pinSequence(stage, "work", works.length, 0.91, render);
  return {
    jump(i) {
      sequence.seek(i + 0.34);
    },
    destroy: sequence.destroy,
  };
}
