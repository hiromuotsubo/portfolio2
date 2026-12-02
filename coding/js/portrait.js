import { createPortraitLook } from "./portrait-look.js";
import { media } from "./scenes.js";

// Coordinates of the supplied painting's inner lip on the 618 × 564 master.
const aperture = [40, 38, 538, 482];
const gestures = {
  works: { file: "portrait-guide.mp4", cueAt: 72 / 24, holdLastFrame: true, label: "Replay the portrait pointing to Work" },
  departure: { file: "portrait-departure.mp4", motionAt: 15 / 24, label: "Replay the portrait stepping out of the frame" },
  clouds: { file: "portrait-clouds.mp4", motionAt: 10 / 24, label: "Replay the portrait moving the clouds" },
  farewell: { file: "portrait-farewell.mp4", still: "portrait-farewell.webp", holdLastFrame: true, label: "Replay the farewell wave" },
};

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

export function createPortrait({ onWorkCue, onWorkFrame, onWorkReplay }) {
  const frame = document.querySelector(".portrait");
  const film = frame.querySelector(".portrait-film");
  const replay = frame.querySelector(".portrait-replay");
  const reflection = frame.querySelector(".portrait-reflection");
  const context = film.getContext("2d", { alpha: false });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const base = frame.querySelector(".portrait-base");
  base.src = media("portrait-story.webp");
  let state, overlay, prepared, playing, timer, light, look;
  let warm = false;

  function prepare(clip) {
    if (prepared?.clip === clip) return;
    if (prepared) release(prepared.video);
    prepared = clip ? { clip, video: decoder(clip.file) } : null;
  }

  function scheduleBlink(delay = 5400 + Math.random() * 1800) {
    clearTimeout(timer);
    if (state !== "hidden" && !gestures[state]?.still && !overlay && !playing && context && !motion.matches && !document.hidden)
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

  function clearLook() {
    look?.destroy();
    look = null;
  }
  function shine(strength) {
    light = reflection.animate([
      { opacity: 0, backgroundPosition: "100% 0" },
      { opacity: strength, offset: 0.45 },
      { opacity: 0, backgroundPosition: "0% 0" },
    ], { duration: 560, easing: "ease-in-out" });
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
    let cued = false;
    function finish(ok) {
      playing = null;
      clearLook();
      if (!ok && clip.still) base.src = media(clip.still);
      if (!ok || !clip.holdLastFrame) retireOverlay();
      if (pointsToWork && !cued) onWorkCue(true);
      if (ok) replay.hidden = false;
      replay.removeAttribute("aria-disabled");
      scheduleBlink();
    }
    if (!ctx) {
      release(video);
      finish(false);
      return;
    }
    overlay = canvas;
    frame.append(canvas);
    canvas.getBoundingClientRect();
    playing = playClip(
      video,
      (source, time) => {
        ctx.drawImage(source, ...aperture);
        canvas.classList.add("show");
        if (look && !cued && time >= clip.motionAt) {
          cued = true;
          look.dismiss(clearLook);
          shine(0.14);
        }
        if (pointsToWork && !cued) onWorkFrame(time, clip.cueAt);
        if (pointsToWork && !cued && time >= clip.cueAt) {
          cued = true;
          onWorkCue(true);
        }
      },
      finish,
    );
  }

  function startOrWait(blinkDelay) {
    clearTimeout(timer);
    if (motion.matches || document.hidden || state === "hidden") return;
    if (prepared && prepared.clip === gestures[state]) {
      if (prepared.clip.motionAt && replay.hidden) {
        const anchor = document.querySelector(`.passage:not([inert]) [data-portrait-look="${state}"]`);
        if (anchor) {
          look ??= createPortraitLook(anchor, frame, prepared.clip.motionAt, playGesture);
          return;
        }
      }
      const wait = replay.hidden ? 100 : 220;
      if (!light) shine(0.42);
      timer = setTimeout(playGesture, Math.max(0, wait - (light.currentTime || 0)));
    } else {
      scheduleBlink(blinkDelay);
    }
  }

  function set(next, prepareGuide = false, restart = "") {
    warm = prepareGuide;
    const clip = gestures[next];
    if (next === state && !restart) {
      // Warm up Work during the preceding sentence or its spoken invitation.
      // A completed 06 gesture stays consumed until the actual passage changes.
      if (!clip) prepare(warm && !motion.matches ? gestures.works : undefined);
      return;
    }
    const previous = state;
    state = next;
    if (gestures[previous]?.still) base.src = media("portrait-story.webp");
    clearLook();
    clearTimeout(timer);
    light?.cancel();
    light = null;
    replay.hidden = restart !== "replay" || motion.matches;
    if (clip) replay.setAttribute("aria-label", clip.label);
    replay.setAttribute("aria-disabled", "true");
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
    look?.pause();
    clearTimeout(timer);
    if (light?.playState === "running") light.pause();
    playing?.pause();
  }
  function resume() {
    if (!state || document.hidden) return;
    look?.resume();
    if (light?.playState === "paused") light.play();
    if (playing) playing.resume();
    else startOrWait();
  }
  replay.addEventListener("click", () => {
    if (replay.hidden || replay.getAttribute("aria-disabled") === "true" || !gestures[state] || motion.matches) return;
    set(state, warm, "replay");
    if (state === "works") onWorkReplay();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else resume();
  });
  window.addEventListener("pagehide", suspend);
  window.addEventListener("pageshow", (event) => { if (event.persisted) resume(); });
  motion.addEventListener("change", () => {
    if (state) set(state, warm, "motion");
  });
  return set;
}
