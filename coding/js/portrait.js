import { media } from "./scenes.js";

// Coordinates of the supplied painting's inner lip on the 618 × 564 master.
const aperture = [40, 38, 538, 482];
const pointAt = 72 / 24;
const blinkEnd = 34 / 24;

function decoder(file) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.controls = false;
  video.disablePictureInPicture = true;
  video.preload = "auto";
  video.src = media(file);
  return video;
}

function release(video) {
  video.pause();
  video.removeAttribute("src");
  video.load();
}

// Keep the decoder off the page. The canvases retain the last painted pixels
// independently of playback, so releasing a decoder cannot blank a painting.
function playClip(video, paint, finish, endAt = Infinity) {
  const events = new AbortController();
  const options = { signal: events.signal };
  let raf,
    watchdog,
    last = -1,
    attempt = 0,
    paused = true;
  function pause() {
    paused = true;
    cancelAnimationFrame(raf);
    clearTimeout(watchdog);
    video.pause();
  }
  function cancel() {
    if (events.signal.aborted) return;
    events.abort();
    pause();
    release(video);
  }
  function end(ok) {
    if (events.signal.aborted) return;
    cancel();
    finish(ok);
  }
  function armTimeout() {
    clearTimeout(watchdog);
    if (!paused) watchdog = setTimeout(() => end(false), 4500);
  }
  function draw() {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return false;
    const time = video.currentTime;
    if (time !== last) {
      paint(video, time);
      last = time;
    }
    return true;
  }
  function tick() {
    if (paused || events.signal.aborted) return;
    if (draw() && last >= endAt) return end(true);
    raf = requestAnimationFrame(tick);
  }
  function resume() {
    if (!paused || events.signal.aborted || document.hidden) return;
    paused = false;
    const currentAttempt = ++attempt;
    armTimeout();
    video
      .play()
      .then(() => {
        if (paused || currentAttempt !== attempt) return;
        cancelAnimationFrame(raf);
        tick();
      })
      .catch(() => {
        if (!paused && currentAttempt === attempt) end(false);
      });
  }
  video.addEventListener("playing", () => clearTimeout(watchdog), options);
  video.addEventListener("waiting", armTimeout, options);
  video.addEventListener("error", () => end(false), options);
  video.addEventListener(
    "ended",
    () => {
      draw();
      end(last >= 0);
    },
    options,
  );
  resume();
  return { pause, resume, cancel };
}

export function createPortrait(onWorkCue = () => {}) {
  const frame = document.querySelector(".portrait");
  const film = frame.querySelector(".portrait-film");
  const context = film.getContext("2d", { alpha: false });
  const front = frame.querySelector(".portrait-front");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  frame.querySelector(".portrait-base").src = media("portrait-story.webp");
  front.src = media("portrait-front.webp");
  let state,
    guide,
    prepared,
    playing,
    blinkTimer,
    warm = false;

  function scheduleBlink(delay = 5400 + Math.random() * 1800) {
    clearTimeout(blinkTimer);
    const resting = state === "story" || (state === "works" && !guide);
    if (resting && context && !motion.matches && !document.hidden)
      blinkTimer = setTimeout(() => playNormal(true), delay);
  }
  function playNormal(blink) {
    film.dataset.detail = blink ? "eyes" : "face";
    playing = playClip(
      decoder("portrait-smile.mp4"),
      (video) => {
        context.drawImage(video, 0, 0, film.width, film.height);
        film.classList.add("show");
      },
      (ok) => {
        playing = null;
        film.classList.remove("show");
        if (!blink) front.classList.add("show");
        else if (ok) scheduleBlink();
      },
      blink ? blinkEnd : Infinity,
    );
  }

  function retireGuide() {
    if (!guide) return;
    const outgoing = guide;
    guide = null;
    outgoing.classList.remove("show");
    // A rapid re-entry gets its own surface. The retiring pose is never
    // overwritten with frame zero while it is still visible.
    Promise.allSettled(outgoing.getAnimations().map((a) => a.finished)).then(
      () => outgoing.remove(),
    );
  }
  function playGuide() {
    const canvas = document.createElement("canvas");
    canvas.width = film.width;
    canvas.height = film.height;
    canvas.className = "portrait-guide";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (prepared) release(prepared);
      prepared = null;
      scheduleBlink();
      onWorkCue(true);
      return;
    }
    guide = canvas;
    frame.append(canvas);
    // Establish the transparent start even when the prefetched clip is ready.
    canvas.getBoundingClientRect();
    const video = prepared || decoder("portrait-guide.mp4");
    prepared = null;
    let cued = false;
    playing = playClip(
      video,
      (source, time) => {
        ctx.drawImage(source, ...aperture);
        canvas.classList.add("show");
        if (!cued && time >= pointAt) {
          cued = true;
          onWorkCue(true);
        }
      },
      (ok) => {
        playing = null;
        if (!ok) {
          retireGuide();
          scheduleBlink();
        }
        if (!cued) onWorkCue(true);
      },
    );
  }

  function set(next, prepareGuide = false, force = false) {
    warm = prepareGuide;
    if (warm && !motion.matches && !prepared)
      prepared = decoder("portrait-guide.mp4");
    if (prepared && !warm && (next !== "works" || motion.matches)) {
      release(prepared);
      prepared = null;
    }
    if (next === state && !force) return;
    const previous = state;
    state = next;
    clearTimeout(blinkTimer);
    playing?.cancel();
    playing = null;
    retireGuide();
    film.classList.remove("show");
    front.classList.remove("show");
    onWorkCue(false);
    frame.dataset.mode = next;
    frame.hidden = false;
    frame.classList.toggle("away", next === "hidden");
    frame.setAttribute("aria-hidden", String(next === "hidden"));
    if (next === "works") {
      if (motion.matches) onWorkCue(true);
      else playGuide();
    } else if (next === "story") {
      scheduleBlink(previous === "works" ? 900 : undefined);
    } else if (next === "farewell") {
      if (context && !motion.matches) playNormal(false);
      else front.classList.add("show");
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(blinkTimer);
      playing?.pause();
    } else if (playing) playing.resume();
    else scheduleBlink();
  });
  motion.addEventListener("change", () => {
    if (state) set(state, warm, true);
  });
  return set;
}
