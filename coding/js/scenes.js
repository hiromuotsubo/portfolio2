import { createArt } from "./art.js";
import { creationWorks } from "./content.js";
import { setWorkLink } from "./work-links.js";

export const media = (name) => "./assets/media/" + name;
export const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
export const phase = (time, start, duration) => ease((time - start) / duration);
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
  const frame = document.createElement("div");
  frame.className = "ridge-frame";
  strip.append(frame);
  [
    "Forest beneath a blue sky in Nagano",
    "Japanese macaque in the forest",
    "A waterfall framed by autumn leaves in Nagano",
  ].forEach((alt, i) => {
    const image = new Image();
    image.alt = alt;
    image.src = media("nagano-" + (i + 1) + ".webp");
    (i === 0 ? frame : strip).append(image);
  });
  wrapper.append(strip);

  const photo = frame.firstElementChild;
  let dx = 0, dy = 0, zoom = 1, time = 0;
  function update(t) {
    time = t;
    const enter = phase(t, 1.88, .26);
    const finish = phase(t, 2.22, .20);
    const remaining = 1 - phase(t, 2.43, .33);
    item.style.opacity = 1 - finish;
    photo.style.opacity = (enter + finish) / 2;
    photo.style.transform = `translate(${dx * remaining}px, ${dy * remaining}px) scale(${1 + (zoom - 1) * remaining})`;
    strip.style.setProperty("--companions", phase(t, 2.58, .19));
  }
  // Align the two summits in their own image coordinates before settling into the gallery.
  // Measuring the untransformed grid cell also works when the mobile gallery stacks.
  function measure() {
    const ridge = item.getBoundingClientRect();
    const cell = frame.getBoundingClientRect();
    if (!cell.width) return;
    dx = ridge.left + ridge.width * .475 - (cell.left + cell.width * .474);
    dy = ridge.top + ridge.height * .50 - (cell.top + cell.height * .423);
    zoom = ridge.width / cell.width;
    update(time);
  }
  const observer = still ? null : new ResizeObserver(measure);
  observer?.observe(frame);
  observer?.observe(item);
  observer?.observe(wrapper);
  return { update, destroy: () => observer?.disconnect() };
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

function creationPair() {
  const pair = document.createElement("div");
  pair.className = "creation-pair";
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
  const art = kind === "creation" ? null : createArt(kind);
  if (art) item.append(art.element);
  let photos;
  const film =
    kind === "cliffs"
      ? researchFilm(art.element.querySelector("[data-vr]"), still)
      : null;
  const pair = kind === "creation" ? creationPair() : null;
  if (pair) item.replaceWith(pair);
  function update(t) {
    switch (kind) {
      case "forest": {
        art.update(phase(t, 0, 0.76));
        if (t >= 1 && !photos) photos = introPhotos(wrapper, item, still);
        photos?.update(t);
        break;
      }
      case "clock":
        art.update(phase(t, 1, 0.72));
        break;
      case "cliffs": {
        const opening = 0.64 * phase(t, 1, 0.7) + 0.36 * phase(t, 2, 0.7);
        art.update(opening);
        film.update(0.67 * phase(t, 1, 0.7) + 0.33 * phase(t, 2, 0.7));
        break;
      }
      case "chair":
        art.update(0.5 * phase(t, 1, 0.72) + 0.5 * phase(t, 2, 0.72));
        break;
      case "creation": {
        const appear = 0.18 + 0.82 * phase(t, 0, 0.64);
        pair.style.opacity = appear;
        pair.style.transform = `translateY(${(1 - appear) * 16}px)`;
        // The matte retreats down the screen, leaving the fine outline in place.
        const reveal = phase(t, 1, 0.74);
        pair.style.setProperty("--reveal", reveal);
        break;
      }
      case "recap": {
        art.update(phase(t, 0, 0.74));
        const exit = phase(t, 1, 0.28);
        item.style.opacity = 1 - exit;
        item.style.transform = `translateY(${exit * 12}%)`;
        break;
      }
      case "walker":
        art.update(0.54 * phase(t, 0, 0.8) + 0.46 * phase(t, 1, 0.77));
        break;
    }
  }
  update(0);
  return {
    update,
    destroy() {
      film?.destroy();
      photos?.destroy();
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
    const before = local < 0.16 && index > 0;
    const after = length - local <= 0.16 && index < starts.length - 1;
    const left = before ? index - 1 : index;
    const right = after ? index + 1 : index;
    for (const key of live.keys()) if (key < left || key > right) release(key);
    const blend = left === right ? 0 : phase(time, starts[right] - 0.16, 0.32);
    for (let i = left; i <= right; i++) {
      const { slot, scene } = layer(i);
      const incoming = i === right && left !== right;
      const opacity = incoming ? blend : 1 - blend;
      const offset = incoming ? (1 - blend) * 15 : -blend * 15;
      slot.style.opacity = opacity;
      slot.style.transform = `translateY(${offset}px)`;
      slot.setAttribute("aria-hidden", String(i !== index));
      slot.inert = i !== index;
      scene.update(Math.min(lengths[i], Math.max(0, time - starts[i])));
    }
  }
  return {
    update,
    destroy() {
      for (const key of live.keys()) release(key);
    },
  };
}
