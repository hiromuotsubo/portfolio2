import { media } from "./scenes.js";

// Configure an additional film by filename when a Work-directed glance is available.
export const portraitFilms = { works: null, farewell: "portrait-smile.mp4" };

export function createPortrait() {
  const frame = document.querySelector(".portrait");
  const base = frame.querySelector(".portrait-base");
  const overlay = frame.querySelector(".portrait-overlay");
  const film = frame.querySelector("video");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let state,
    generation = 0,
    timer;
  base.src = media("portrait-story.webp");
  const hideFilm = () => film.classList.remove("show");
  film.addEventListener("playing", () => {
    if (portraitFilms[state] && !motion.matches && !document.hidden)
      film.classList.add("show");
  });
  function finishFilm() {
    hideFilm();
    if (state === "farewell") showStill("front", generation);
  }
  film.addEventListener("ended", finishFilm);
  film.addEventListener("error", finishFilm);
  async function showStill(name, token) {
    if (name === "story") {
      overlay.classList.remove("show");
      return;
    }
    overlay.src = media("portrait-" + name + ".webp");
    try {
      await overlay.decode();
    } catch {
      return;
    }
    if (generation === token) overlay.classList.add("show");
  }
  function blink(token) {
    timer = setTimeout(
      async () => {
        if (state !== "story" || generation !== token) return;
        await showStill("blink", token);
        if (generation !== token) return;
        timer = setTimeout(() => {
          overlay.classList.remove("show");
          blink(token);
        }, 105);
      },
      5300 + Math.random() * 1900,
    );
  }
  function set(next, force = false) {
    if (!force && next === state) return;
    state = next;
    frame.dataset.mode = next;
    const token = ++generation;
    clearTimeout(timer);
    hideFilm();
    film.pause();
    frame.hidden = false;
    frame.classList.toggle("away", next === "hidden");
    frame.setAttribute("aria-hidden", String(next === "hidden"));
    overlay.classList.remove("show");
    if (next === "hidden") return;
    showStill(
      next === "farewell"
        ? motion.matches || document.hidden
          ? "front"
          : "story"
        : next,
      token,
    );
    if (motion.matches || document.hidden) return;
    if (next === "story") blink(token);
    if (portraitFilms[next]) {
      film.src = media(portraitFilms[next]);
      film.play().catch(() => {
        if (generation === token) finishFilm();
      });
    }
  }
  document.addEventListener("visibilitychange", () => set(state, true));
  motion.addEventListener("change", () => set(state, true));
  return set;
}
