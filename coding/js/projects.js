import { works } from "./content.js";
import { setWorkLink } from "./work-links.js";
import { media, phase } from "./scenes.js";
import { pinSequence } from "./sequence.js";

export function projectGallery(main, select, reduced) {
  main.innerHTML = `<article class="project" aria-label="Selected work">
    <div class="project-copy"><span class="project-index"></span><h1></h1><p></p><a class="project-link">View Site</a></div>
    <figure class="project-visual">
      <figcaption class="project-award" hidden>
        <a href="https://www.cssdesignawards.com/sites/hiromu-otsubo/49990" target="_blank" rel="noopener noreferrer">
          <img src="${media("cssda-special-kudos-white.svg")}" width="38" height="38" alt="">
          <span>CSS Design Awards · <strong>Special Kudos</strong></span>
          <span class="award-year">2026</span>
        </a>
      </figcaption>
    </figure>
    <div class="project-ground">
      <div class="project-landscapes" aria-hidden="true"></div>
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
  const award = stage.querySelector(".project-award");
  const landscapes = stage.querySelector(".project-landscapes");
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
    landscapes.append(img);
    return img;
  });
  stage.toggleAttribute("data-staged", !reduced);
  const shots = works.map((work) => {
    const anchor = document.createElement("a");
    anchor.className = "project-shot";
    setWorkLink(anchor, work);
    const image = new Image(1440, 749);
    image.alt = work.title + " homepage";
    anchor.append(image);
    anchor.hidden = true;
    award.before(anchor);
    return anchor;
  });
  let active = -1;
  function render(time) {
    const current = Math.min(Math.floor(time), lastIndex);
    const local = time - current;
    const next = current < lastIndex && !reduced;
    const groundTravel = next ? phase(local, .44, .53) : 0;
    const screenTravel = next ? phase(local, .55, .45) : 0;
    const i = screenTravel >= .5 ? current + 1 : current;
    if (i !== active) {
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
      setWorkLink(link, w);
      award.hidden = w.id !== "journey";
    }
    nextButton.style.opacity = 1 - .35 * Math.sin(Math.PI * groundTravel);
    strips.forEach((img, j) => {
      const incoming = j === current + 1;
      img.hidden = j !== current && !(incoming && groundTravel > 0);
      if (img.hidden) return;
      img.style.translate = `${100 * (incoming ? 1 - groundTravel : -groundTravel)}% 0`;
    });
    shots.forEach((shot, j) => {
      const image = shot.firstElementChild;
      if (Math.abs(current - j) <= 1 && !image.hasAttribute("src")) {
        image.src = media(works[j].id + ".webp");
      }
      const incoming = j === current + 1;
      shot.hidden = j !== current && !(incoming && screenTravel > 0);
      shot.tabIndex = j === i ? 0 : -1;
      if (shot.hidden) return;
      // Both visible portions keep their own destination, including in reverse.
      const cut = 100 * (1 - screenTravel);
      shot.style.clipPath = screenTravel > 0
        ? `inset(0 ${incoming ? 0 : 100 - cut}% 0 ${incoming ? cut : 0}%)`
        : "none";
      image.style.translate = `${incoming ? (1 - screenTravel) * 10 : -screenTravel * 10}% 0`;
    });
  }
  const sequence = pinSequence(stage, "work", lastIndex, 0.91, render, { smooth: !reduced });
  function jump(i, behavior = "auto") {
    sequence.seek(Math.min(i + 0.34, lastIndex), behavior);
  }
  nextButton.onclick = () => jump(active + 1, reduced ? "auto" : "smooth");
  return {
    jump,
    restore: sequence.restore,
    destroy() {
      sequence.destroy();
    },
  };
}
