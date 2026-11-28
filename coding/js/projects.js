import { works } from "./content.js";
import { setWorkLink } from "./work-links.js";
import { media, phase } from "./scenes.js";
import { pinSequence } from "./sequence.js";

export function projectGallery(main, select, reduced) {
  main.innerHTML = `<article class="project" aria-label="Selected work">
    <div class="project-copy"><h1></h1><p></p><a class="project-link">View Site</a></div>
    <a class="project-shot"><img width="1440" height="749" alt=""></a>
    <div class="project-ground" aria-hidden="true"></div>
    <span class="scroll-hint">Scroll for next project</span>
  </article>`;
  const stage = main.firstElementChild;
  const copy = stage.querySelector(".project-copy");
  const title = copy.querySelector("h1");
  const description = copy.querySelector("p");
  const link = copy.querySelector(".project-link");
  const shot = stage.querySelector(".project-shot");
  const screenshot = shot.querySelector("img");
  const ground = stage.querySelector(".project-ground");
  const hint = stage.querySelector(".scroll-hint");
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
  let arrivals = [];
  function render(time) {
    const i = Math.floor(time),
      local = time - i;
    if (i !== active) {
      if (active >= 0 && !reduced) {
        arrivals.forEach((animation) => animation.cancel());
        arrivals = [copy, shot].map((element) =>
          element.animate([{ opacity: 0.78 }, { opacity: 1 }], {
            duration: 180,
            easing: "ease-out",
          }),
        );
      }
      active = i;
      const w = works[i];
      hint.hidden = i === works.length - 1;
      select(i);
      title.textContent = String(i + 1).padStart(2, "0") + " / " + w.title;
      description.textContent = w.description;
      screenshot.src = media(w.id + ".webp");
      screenshot.alt = w.title + " homepage";
      setWorkLink(link, w);
      setWorkLink(shot, w);
      prepare(i + 1);
      prepare(i - 1);
    }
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
    destroy() {
      sequence.destroy();
      arrivals.forEach((animation) => animation.cancel());
    },
  };
}
