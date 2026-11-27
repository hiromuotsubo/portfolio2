import { media } from "./scenes.js";

// Coordinates of the supplied painting's inner lip on the 618 × 564 master.
const aperture = [40, 38, 538, 482];
const gestures = {
  works: { file: "portrait-guide.mp4", cueAt: 72 / 24 },
  departure: { file: "portrait-departure.mp4" },
  clouds: { file: "portrait-clouds.mp4" },
};
const passageDelay = 600;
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
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  frame.querySelector(".portrait-base").src = media("portrait-story.webp");
  let state, overlay, prepared, playing, timer;
  let warm = false;

  function prepare(clip) {
    if (prepared?.clip === clip) return;
    if (prepared) release(prepared.video);
    prepared = clip ? { clip, video: decoder(clip.file) } : null;
  }

  function scheduleBlink(delay = 5400 + Math.random() * 1800) {
    clearTimeout(timer);
    if (state !== "hidden" && !overlay && !playing && context && !motion.matches && !document.hidden)
      timer = setTimeout(playBlink, delay);
  }
  function playBlink() {
    playing = playClip(
      decoder("portrait-smile.mp4"),
      (video) => {
        context.drawImage(video, 0, 0, film.width, film.height);
        film.classList.add("show");
      },
      (ok) => {
        playing = null;
        film.classList.remove("show");
        if (ok) scheduleBlink();
      },
      blinkEnd,
    );
  }

  function retireOverlay() {
    if (!overlay) return;
    const outgoing = overlay;
    overlay = null;
    outgoing.classList.remove("show");
    // Keep the last drawn frame during the dissolve, independently of its decoder.
    Promise.allSettled(outgoing.getAnimations().map((a) => a.finished)).then(
      () => outgoing.remove(),
    );
  }

  function playGesture() {
    const { clip, video } = prepared;
    prepared = null;
    const canvas = document.createElement("canvas");
    canvas.width = film.width;
    canvas.height = film.height;
    canvas.className = "portrait-gesture";
    canvas.dataset.gesture = state;
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    const pointsToWork = clip === gestures.works;
    if (!ctx) {
      release(video);
      if (pointsToWork) onWorkCue(true);
      scheduleBlink();
      return;
    }
    overlay = canvas;
    frame.append(canvas);
    canvas.getBoundingClientRect();
    let cued = false;
    playing = playClip(
      video,
      (source, time) => {
        ctx.drawImage(source, ...aperture);
        canvas.classList.add("show");
        if (pointsToWork && !cued && time >= clip.cueAt) {
          cued = true;
          onWorkCue(true);
        }
      },
      (ok) => {
        playing = null;
        if (!pointsToWork || !ok) retireOverlay();
        if (pointsToWork && !cued) onWorkCue(true);
        scheduleBlink();
      },
    );
  }

  function startOrWait(blinkDelay) {
    clearTimeout(timer);
    if (motion.matches || document.hidden || state === "hidden") return;
    if (prepared && prepared.clip === gestures[state]) {
      if (state === "works") playGesture();
      else timer = setTimeout(playGesture, passageDelay);
    } else {
      scheduleBlink(blinkDelay);
    }
  }

  function set(next, prepareGuide = false, force = false) {
    warm = prepareGuide;
    const clip = gestures[next];
    if (next === state && !force) {
      // Warm up Work during the preceding sentence or its spoken invitation.
      // A completed 06 gesture stays consumed until the actual passage changes.
      if (!clip) prepare(warm && !motion.matches ? gestures.works : undefined);
      return;
    }
    const previous = state;
    state = next;
    clearTimeout(timer);
    playing?.cancel();
    playing = null;
    retireOverlay();
    film.classList.remove("show");
    onWorkCue(false);
    prepare(motion.matches ? undefined : clip ?? (warm ? gestures.works : undefined));
    frame.dataset.mode = next;
    frame.hidden = false;
    frame.classList.toggle("away", next === "hidden");
    frame.setAttribute("aria-hidden", String(next === "hidden"));
    if (next === "works" && motion.matches) onWorkCue(true);
    else startOrWait(previous === "works" ? 900 : undefined);
  }

  function suspend() {
    clearTimeout(timer);
    playing?.pause();
  }
  function resume() {
    if (!state || document.hidden) return;
    if (playing) playing.resume();
    else startOrWait();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else resume();
  });
  window.addEventListener("pagehide", suspend);
  window.addEventListener("pageshow", (event) => { if (event.persisted) resume(); });
  motion.addEventListener("change", () => {
    if (state) set(state, warm, true);
  });
  return set;
}
