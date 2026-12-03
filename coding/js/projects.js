import { works } from "./content.js";
import { setWorkLink } from "./work-links.js";
import { media, phase } from "./scenes.js";
import { pinSequence } from "./sequence.js";

export function projectGallery(main, select, reduced) {
  main.innerHTML = `<article class="project" aria-label="Selected work">
    <div class="project-copy"><span class="project-index"></span><h1></h1><p></p><a class="project-link">View Site</a></div>
    <figure class="project-visual">
      <a class="project-shot"><img width="1440" height="749" alt=""></a>
      <figcaption class="project-award" hidden>
        <a href="https://www.cssdesignawards.com/sites/hiromu-otsubo/49990" target="_blank" rel="noopener noreferrer">
          <img src="${media("cssda-special-kudos-white.svg")}" width="38" height="38" alt="">
          <span>CSS Design Awards · <strong>Special Kudos</strong></span>
          <span class="award-year">2026</span>
        </a>
      </figcaption>
    </figure>
    <div class="project-ground">
      <div class="project-footer">
        <button type="button" class="project-next">
          <span class="project-next-label"></span>
          <span class="project-destination"><span class="project-next-name"></span> <span aria-hidden="true">↓</span></span>
        </button>
        <a class="project-contact" href="#contact" hidden>Get in touch <span aria-hidden="true">→</span></a>
      </div>
    </div>
  </article>`;
  const stage = main.firstElementChild;
  const copy = stage.querySelector(".project-copy");
  const indexLabel = copy.querySelector(".project-index");
  const title = copy.querySelector("h1");
  const description = copy.querySelector("p");
  const link = copy.querySelector(".project-link");
  const shot = stage.querySelector(".project-shot");
  const screenshot = shot.querySelector("img");
  const award = stage.querySelector(".project-award");
  const ground = stage.querySelector(".project-ground");
  const footer = stage.querySelector(".project-footer");
  const nextButton = footer.querySelector(".project-next");
  const nextLabel = nextButton.querySelector(".project-next-label");
  const nextName = nextButton.querySelector(".project-next-name");
  const contactLink = stage.querySelector(".project-contact");
  const lastIndex = works.length - 1;
  const totalLabel = String(works.length).padStart(2, "0");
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
      const hadFooterFocus = footer.contains(document.activeElement);
      nextButton.hidden = i === lastIndex;
      contactLink.hidden = i !== lastIndex;
      if (i < lastIndex) {
        nextLabel.textContent = i === 0 ? "Scroll to" : "Up next";
        nextName.textContent = works[i + 1].title;
        nextButton.setAttribute("aria-label", nextLabel.textContent + " " + nextName.textContent + ", next project");
      }
      if (hadFooterFocus) (i === lastIndex ? contactLink : nextButton).focus({ preventScroll: true });
      select(i);
      indexLabel.textContent = "Project " + String(i + 1).padStart(2, "0") + " of " + totalLabel;
      title.textContent = w.title;
      description.textContent = w.description;
      screenshot.src = media(w.id + ".webp");
      screenshot.alt = w.title + " homepage";
      setWorkLink(link, w);
      setWorkLink(shot, w);
      award.hidden = w.id !== "journey";
      prepare(i + 1);
      prepare(i - 1);
    }
    const nextBlend =
      !reduced && i < works.length - 1 ? phase(local, 0.83, 0.17) : 0;
    nextButton.style.opacity = 1 - 0.42 * nextBlend;
    strips.forEach((img, j) => {
      img.hidden = j !== i && !(j === i + 1 && nextBlend > 0);
      if (img.hidden) return;
      const incoming = j !== i;
      img.style.opacity = incoming ? nextBlend : 1 - nextBlend;
      img.style.translate = `${incoming ? (1 - nextBlend) * 1.6 : -nextBlend * 1.6}% 0`;
    });
  }
  const sequence = pinSequence(stage, "work", lastIndex, 0.91, render);
  function jump(i, behavior = "auto") {
    sequence.seek(Math.min(i + 0.34, lastIndex), behavior);
  }
  nextButton.onclick = () => jump(active + 1, reduced ? "auto" : "smooth");
  return {
    jump,
    destroy() {
      sequence.destroy();
      arrivals.forEach((animation) => animation.cancel());
    },
  };
}
