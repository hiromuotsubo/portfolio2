import { createArt } from "./art.js";
import { creationWorks } from "./content.js";
import { setWorkLink } from "./work-links.js";
import { scrollSettleMs } from "./sequence.js";

export const media = (name) => "./assets/media/" + name;
export const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
export const phase = (time, start, duration) => ease((time - start) / duration);
// The final drawing ends during the second passage, before its reading hold.
export const finalStrokeDuration = 0.77;
const fadeEdge = .16; // Either side of a chapter boundary, in passage units.
const clockTurnDuration = .72;
const clockHoldSeconds = .55;
const gesturePace = { perSecond: 1.5, burst: .18 }; // In scroll-distance units.
const recapWalkEnd = .74;
const kinds = [
  "forest",
  "clock",
  "cliffs",
  "chair",
  "creation",
  "recap",
  "walker",
];

function introPhotos(wrapper, item, still) {
  const strip = document.createElement("div");
  strip.className = "photo-strip";
  for (const [index, alt] of [
    "Forest beneath a blue sky in Nagano",
    "Japanese macaque in the forest",
    "A waterfall framed by autumn leaves in Nagano",
  ].entries()) {
    const image = new Image();
    image.alt = alt;
    image.src = media(`nagano-${index + 1}.webp`);
    strip.append(image);
  }
  wrapper.append(strip);
  const [mountain, macaque, autumn] = strip.children;

  function reveal(image, progress) {
    const opacity = 1 - (1 - progress) ** 2;
    image.style.opacity = opacity;
    image.style.transform = opacity === 1 ? "none" : `translateY(${20 * (1 - opacity)}px)`;
  }
  return (t) => {
    item.style.opacity = still ? 0 : 1 - phase(t, 1.88, .50);
    mountain.style.opacity = still ? 1 : phase(t, 2.04, .50);
    reveal(macaque, still ? 1 : clamp((t - 3) / .44));
    reveal(autumn, still ? 1 : clamp((t - 4) / .44));
  };
}

// Scrub the supplied recording. Keep only the latest requested seek while decoding.
function researchFilm(slot, still) {
  const poster = new Image();
  poster.className = "vr-still";
  poster.src = media("vr-poster.webp");
  poster.alt = "Snow-covered mountains in the VR research environment";
  slot.append(poster);
  if (still) return { update() {}, destroy() {} };
  const video = document.createElement("video");
  video.className = "vr-film";
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.setAttribute("aria-label", "Scroll-controlled VR research recording");
  let target = 0;
  const seek = () => {
    if (video.seeking || !Number.isFinite(video.duration)) return;
    const seconds = Math.min(video.duration - 0.06, target * video.duration);
    if (Math.abs(video.currentTime - seconds) > 0.065)
      video.currentTime = seconds;
  };
  const ready = () => {
    video.style.opacity = "1";
    seek();
  };
  const abort = new AbortController();
  const options = { signal: abort.signal };
  video.addEventListener("loadeddata", ready, options);
  video.addEventListener("seeked", seek, options);
  video.addEventListener(
    "error",
    () => {
      video.style.opacity = "0";
    },
    options,
  );
  video.src = media("vr.mp4");
  slot.append(video);
  return {
    update(progress) {
      target = progress;
      seek();
    },
    destroy() {
      abort.abort();
      video.pause();
      video.removeAttribute("src");
      video.load();
    },
  };
}

function creationPair(still) {
  const pair = document.createElement("div");
  pair.className = "creation-pair";
  if (!still) pair.classList.add("creation-pair--bench");
  for (const work of creationWorks) {
    const frame = document.createElement("a");
    frame.className = "browser-frame";
    setWorkLink(frame, work);
    const img = new Image();
    img.src = media(work.id + ".webp");
    img.alt = work.title + " website";
    frame.append(img);
    pair.append(frame);
  }
  return pair;
}

export function mountScene(host, index, still = false) {
  const kind = kinds[index];
  host.dataset.kind = kind;
  const wrapper = document.createElement("div");
  wrapper.className = "scene-wrap";
  host.replaceChildren(wrapper);
  const item = document.createElement("div");
  item.className = "scene-item";
  wrapper.append(item);
  const art = kind === "creation" ? null : createArt(kind, !still);
  if (art) item.append(art.element);
  let updatePhotos;
  const film =
    kind === "cliffs"
      ? researchFilm(art.element.querySelector("[data-vr]"), still)
      : null;
  const pair = kind === "creation" ? creationPair(still) : null;
  if (pair) item.replaceWith(pair);
  function update(t) {
    switch (kind) {
      case "forest": {
        art.update(phase(t, .16, .78));
        if (!still) {
          const opening = .10 * phase(t, 0, .8) + .22 * phase(t, 1.05, 1.24);
          art.element.style.setProperty("--wings", opening);
        }
        if (t >= 1 && !updatePhotos) updatePhotos = introPhotos(wrapper, item, still);
        updatePhotos?.(t);
        break;
      }
      case "clock":
        art.update(phase(t, 1, clockTurnDuration), phase(t, fadeEdge, .74));
        break;
      case "cliffs": {
        const opening = 0.64 * phase(t, 1, 0.7) + 0.36 * phase(t, 2, 0.7);
        art.update(opening);
        film.update(0.67 * phase(t, 1, 0.7) + 0.33 * phase(t, 2, 0.7));
        break;
      }
      case "chair":
        art.update(0.5 * phase(t, 1, 0.72) + 0.5 * phase(t, 2, 0.72), phase(t, fadeEdge, .74));
        break;
      case "creation": {
        const appear = 0.18 + 0.82 * phase(t, 0, 0.64);
        pair.style.opacity = appear;
        pair.style.transform = `translateY(${(1 - appear) * 16}px)`;
        if (!still) pair.style.setProperty("--bench-entry", phase(t, fadeEdge, .70));
        // The matte retreats down the screen, leaving the fine outline in place.
        const reveal = phase(t, 1, 0.74);
        pair.style.setProperty("--reveal", reveal);
        break;
      }
      case "recap": {
        art.update(phase(t, fadeEdge, recapWalkEnd - fadeEdge));
        const exit = phase(t, .78, .22);
        item.style.opacity = 1 - exit;
        break;
      }
      case "walker":
        art.update(0.54 * phase(t, 0, 0.8) + 0.46 * phase(t, 1, finalStrokeDuration));
        break;
    }
  }
  update(0);
  return {
    update,
    destroy() {
      film?.destroy();
    },
  };
}

// Only adjacent chapters coexist during a handoff; backwards travel uses the same layers.
export function storyStage(host, starts, lengths) {
  const live = new Map();
  function layer(index) {
    if (!live.has(index)) {
      const slot = document.createElement("div");
      slot.className = "art-slot";
      slot.style.zIndex = index;
      host.append(slot);
      live.set(index, { slot, scene: mountScene(slot, index) });
    }
    return live.get(index);
  }
  function release(index) {
    const { slot, scene } = live.get(index);
    scene.destroy();
    slot.remove();
    live.delete(index);
  }
  function update(index, time) {
    const boundary = starts[index];
    const local = time - boundary;
    const length = lengths[index];
    // Chapter-menu jumps land at +.16, after the incoming set has settled.
    const before = local < fadeEdge && index > 0;
    const after = length - local <= fadeEdge && index < starts.length - 1;
    const left = before ? index - 1 : index;
    const right = after ? index + 1 : index;
    for (const key of live.keys()) if (key < left || key > right) release(key);
    const blend = left === right ? 0 : (time - starts[right] + fadeEdge) / (2 * fadeEdge);
    for (let i = left; i <= right; i++) {
      const { slot, scene } = layer(i);
      const incoming = i === right && left !== right;
      slot.style.opacity = incoming ? phase(blend, .18, .82) : 1 - phase(blend, 0, .84);
      slot.setAttribute("aria-hidden", String(i !== index));
      slot.inert = i !== index;
      scene.update(Math.min(lengths[i], Math.max(0, time - starts[i])));
    }
  }
  const clock = kinds.indexOf("clock");
  const recap = kinds.indexOf("recap");
  const clockSettled = 1 + clockTurnDuration;
  const clockHoldSpan = lengths[clock] - fadeEdge - clockSettled;
  function paceAt(time) {
    const index = starts.findLastIndex(start => time >= start);
    const local = time - starts[index];
    if ((index > 0 && local < fadeEdge) ||
        (index < starts.length - 1 && lengths[index] - local <= fadeEdge)) return .36;
    if (index === clock && local >= 1) {
      return local < clockSettled ? .55 : clockHoldSpan / clockHoldSeconds;
    }
    if (index === recap && local < 1) return .24;
    return .88;
  }
  // Allow the hands to catch up to the scrollbar before counting the viewing time.
  const clockHoldDistance = gesturePace.burst + gesturePace.perSecond * (clockHoldSeconds + scrollSettleMs / 1000);
  // Give these two intervals more physical scroll, keeping artwork, captions
  // and portrait cues on their original chapter timeline.
  const scrollWeights = [
    [starts[clock] + clockSettled, clockHoldDistance / clockHoldSpan],
    [starts[clock] + lengths[clock] - fadeEdge, 1],
    [starts[recap] + fadeEdge, 2.5],
    [starts[recap] + recapWalkEnd, 1],
  ];
  return {
    update, paceAt, scrollWeights, gesturePace,
    destroy() {
      for (const key of live.keys()) release(key);
    },
  };
}
