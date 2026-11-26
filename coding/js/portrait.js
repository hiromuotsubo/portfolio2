import { media } from "./scenes.js";

const films = {
  // At frame 30 the eyes have finished turning up and left (24 fps).
  works: { file: "portrait-glance.mp4", still: "glance", cueAt: 30 / 24 },
  farewell: { file: "portrait-smile.mp4", still: "front" },
};

export function createPortrait(onWorkCue = () => {}) {
  const frame = document.querySelector(".portrait");
  const overlay = frame.querySelector(".portrait-overlay");
  const canvas = frame.querySelector(".portrait-film");
  const context = canvas.getContext("2d", { alpha: false });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let state,
    version = 0,
    blinkTimer,
    stopFilm;
  let cue = false;
  frame.querySelector(".portrait-base").src = media("portrait-story.webp");

  function setCue(active) {
    if (active === cue) return;
    cue = active;
    onWorkCue(active);
  }

  async function showStill(name, token) {
    overlay.src = media("portrait-" + name + ".webp");
    try {
      await overlay.decode();
    } catch {
      return;
    }
    if (token === version) overlay.classList.add("show");
  }

  function scheduleBlink(token) {
    blinkTimer = setTimeout(
      async () => {
        await showStill("blink", token);
        if (token !== version) return;
        blinkTimer = setTimeout(() => {
          overlay.classList.remove("show");
          scheduleBlink(token);
        }, 105);
      },
      5300 + Math.random() * 1900,
    );
  }

  function playFilm(clip, token) {
    // Decode off-DOM so the artwork has no player chrome or speed-control UI.
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    let animation,
      timeout,
      previousTime = -1;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const close = () => {
      listeners.abort();
      cancelAnimationFrame(animation);
      clearTimeout(timeout);
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
    stopFilm = close;

    async function finish() {
      if (token !== version || listeners.signal.aborted) return;
      close();
      stopFilm = undefined;
      setCue(state === "works");
      await showStill(clip.still, token);
      if (token === version) canvas.classList.remove("show");
    }
    function waitForPlayback() {
      clearTimeout(timeout);
      timeout = setTimeout(finish, 4000);
    }
    function paint() {
      if (listeners.signal.aborted) return;
      if (
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.currentTime !== previousTime
      ) {
        previousTime = video.currentTime;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.classList.add("show");
        if (state === "works" && previousTime >= clip.cueAt) setCue(true);
      }
      animation = requestAnimationFrame(paint);
    }
    video.addEventListener("ended", finish, options);
    video.addEventListener("error", finish, options);
    video.addEventListener("waiting", waitForPlayback, options);
    video.addEventListener("playing", () => clearTimeout(timeout), options);
    video.src = media(clip.file);
    waitForPlayback();
    video
      .play()
      .then(() => {
        if (!listeners.signal.aborted) paint();
      })
      .catch(finish);
  }

  function set(next, force = false) {
    if (!force && next === state) return;
    state = next;
    const token = ++version;
    clearTimeout(blinkTimer);
    stopFilm?.();
    stopFilm = undefined;
    setCue(false);
    canvas.classList.remove("show");
    overlay.classList.remove("show");
    frame.dataset.mode = next;
    frame.hidden = false;
    frame.classList.toggle("away", next === "hidden");
    frame.setAttribute("aria-hidden", String(next === "hidden"));
    if (next === "hidden") return;

    const clip = films[next];
    const animate = !motion.matches && !document.hidden;
    if (clip && animate && context) {
      playFilm(clip, token);
    } else if (next === "story") {
      if (animate) scheduleBlink(token);
    } else {
      showStill(clip?.still ?? next, token);
      setCue(next === "works");
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (state && (document.hidden || state === "story")) set(state, true);
  });
  motion.addEventListener("change", () => state && set(state, true));
  return set;
}
