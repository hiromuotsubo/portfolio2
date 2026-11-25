import { createArt } from "./art.js";

export const media = (name) => "./assets/media/" + name;
export const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const phase = (time, start, duration) => ease((time - start) / duration);
const kinds = [
  "forest",
  "clock",
  "cliffs",
  "chair",
  "browsers",
  "recap",
  "walker",
];

function photoStrip() {
  const strip = document.createElement("div");
  strip.className = "photo-strip";
  [
    "Forest beneath a blue sky in Nagano",
    "Japanese macaque in the forest",
    "Autumn avenue in Nagano",
  ].forEach((alt, i) => {
    const image = new Image();
    image.alt = alt;
    image.src = media("nagano-" + (i + 1) + ".webp");
    strip.append(image);
  });
  return strip;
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
  for (const [id, name] of [
    ["motpri", "MOTPRI"],
    ["journey", "Journey"],
  ]) {
    const frame = document.createElement("figure");
    frame.className = "browser-frame";
    const img = new Image();
    img.src = media(id + ".webp");
    img.alt = name + " website";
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
  function addArt(type) {
    const art = createArt(type);
    item.replaceChildren(art.element);
    return art;
  }
  let art = addArt(kind === "recap" ? "forest" : kind);
  let strip, pair, film;

  if (index === 2)
    film = researchFilm(art.element.querySelector("[data-vr]"), still);
  if (index === 4) {
    pair = creationPair();
    wrapper.append(pair);
  }
  let previousMotif = 0;
  function update(t) {
    switch (kind) {
      case "forest": {
        const reveal = phase(t, 2, 0.62);
        art.update(0.18 + 0.82 * phase(t, 0, 0.75));
        item.style.opacity = 1 - reveal;
        item.style.transform =
          "translateY(" + (2 * phase(t, 1, 0.68) + 6 * reveal) + "%)";
        if (t >= 1 && !strip) {
          strip = photoStrip();
          wrapper.append(strip);
        }
        if (strip) {
          strip.style.opacity = reveal;
          strip.style.transform = "translateY(" + (1 - reveal) * 8 + "%)";
        }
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
      case "browsers": {
        const mix = phase(t, 0.93, 0.23);
        item.style.opacity = 1 - mix;
        pair.style.opacity = mix;
        pair.querySelectorAll("img").forEach((img, i) => {
          const reveal = phase(t, 1 + i * 0.07, 0.59);
          img.style.clipPath =
            "inset(" +
            (1 - reveal) * 50 +
            "% " +
            (1 - reveal) * 50 +
            "% round 2px)";
        });
        break;
      }
      case "recap": {
        const motifs = ["forest", "clock", "cliffs", "chair"];
        const scaled = Math.min(3.999, Math.max(0, t) * 4.6);
        const motif = Math.floor(scaled);
        if (motif !== previousMotif) {
          art = addArt(motifs[motif]);
          previousMotif = motif;
        }
        art.update(0.78);
        const local = scaled - motif;
        item.style.opacity =
          (motif === 0 ? 1 : phase(local, 0, 0.16)) *
          (motif === 3 ? 1 : 1 - phase(local, 0.83, 0.17)) *
          (1 - phase(t, 0.89, 0.17));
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
    },
  };
}
