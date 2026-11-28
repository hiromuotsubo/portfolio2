import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { chapters, works, creationWorks, contact } from "./content.js";
import { setWorkLink } from "./work-links.js";
import { media, mountScene, storyStage } from "./scenes.js";
import { createArt } from "./art.js";
import { createCursorFollower } from "./cursor-follower.js";
import { createPortrait } from "./portrait.js";
import { createNarration } from "./voice.js";
import { pinSequence } from "./sequence.js";
import { projectGallery } from "./projects.js";
import "../assets/scene/art.css";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
const main = document.querySelector("#main");
const resetFollower = createCursorFollower();
const menu = document.querySelector(".index-menu");
const indexList = menu.querySelector("nav");
const workNav = document.querySelector('.menu a[href="#work"]');
const selectPortrait = createNarration(
  createPortrait((on) => workNav.classList.toggle("cue", on)),
);
const compact = matchMedia(
  "(prefers-reduced-motion: reduce), (max-height: 510px), (max-width: 700px) and (max-height: 620px), (max-width: 360px) and (max-height: 680px)",
);
const number = (n) => String(n + 1).padStart(2, "0");
const startTimes = chapters.map((_, i) =>
  chapters.slice(0, i).reduce((n, c) => n + c.paragraphs.length, 0),
);
const total = startTimes.at(-1) + chapters.at(-1).paragraphs.length;
const routes = ["story", "work", "contact"];
const currentRoute = () =>
  routes.includes(location.hash.slice(1)) ? location.hash.slice(1) : "story";
const positions = new Map();
const entryPositions = new Map();
let currentEntry = history.state?.entry || crypto.randomUUID();
let renderedEntry = currentEntry;
let reading = false;
let mountedCompact = compact.matches;
history.replaceState(
  { ...history.state, entry: currentEntry },
  "",
  location.href,
);
let route,
  controller,
  version = 0,
  transition;
history.scrollRestoration = "manual";

function fillIndex(labels) {
  indexList.replaceChildren(
    ...labels.map((text, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.index = i;
      button.textContent = number(i) + " / " + text;
      return button;
    }),
  );
  menu.hidden = !labels.length;
  document.querySelector("#index-label").textContent =
    route === "work" ? "Projects" : "Chapters";
}
function markIndex(i) {
  // A resize may refresh the old pin before the media-query change is dispatched.
  if (mountedCompact !== compact.matches) return;
  if (route === "story") document.body.dataset.chapter = number(i);
  indexList.querySelector("[aria-current]")?.removeAttribute("aria-current");
  indexList.children[i]?.setAttribute("aria-current", "true");
}
// The wireframe uses a deliberate line break in each two-line chapter title.
const lineBreakAfter = [
  "",
  "Behind",
  "Walls,",
  "Information,",
  "to",
  "Behind",
  "Curious.",
];
function heading(i) {
  const text = chapters[i].title;
  if (!lineBreakAfter[i]) return text;
  const end = text.indexOf(lineBreakAfter[i]) + lineBreakAfter[i].length;
  return (
    "<span>" +
    text.slice(0, end) +
    "</span> <span>" +
    text.slice(end).trim() +
    "</span>"
  );
}
function chapterLabel(i) {
  return number(i) + " / " + chapters[i].name;
}
function voiceLine(chapter, beat) {
  if (chapter === 0) return "intro";
  if (chapter === 4 && beat === 2) return "creation";
  if (chapter === 6 && beat === 1) return "outro";
  return null;
}
function bodyText(chapter, text) {
  if (chapter.name !== "Creation") return text;
  for (const work of creationWorks) {
    if (!text.includes(work.title)) continue;
    const anchor = document.createElement("a");
    anchor.className = "inline-work";
    anchor.textContent = work.title;
    setWorkLink(anchor, work);
    text = text.replace(work.title, anchor.outerHTML);
  }
  return text.replace(
    "Open Work",
    '<a class="inline-work work-invitation" href="#work">Open Work</a>',
  );
}
function copy(i, paragraphs, titleTag = "h2", staged = false) {
  return (
    `<div class="copy${i === 0 ? " intro-copy" : ""}"${staged ? " inert" : ""}>` +
    '<p class="eyebrow">' +
    chapterLabel(i) +
    "</p><" +
    titleTag +
    ' class="title">' +
    heading(i) +
    "</" +
    titleTag +
    ">" +
    (staged ? '<div class="passages">' : "") +
    paragraphs
      .map((p, j) => {
        const body = '<p class="body-copy">' + bodyText(chapters[i], p) + "</p>";
        if (!staged) return body;
        const last = i === chapters.length - 1 && j === paragraphs.length - 1;
        return (
          '<div class="passage" inert>' +
          body +
          (last ? '<a class="end-link" href="#contact">Contact</a>' : "") +
          "</div>"
        );
      })
      .join("") +
    (staged ? "</div>" : "") +
    "</div>"
  );
}
function story() {
  fillIndex(chapters.map((c) => c.name));
  if (!compact.matches) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.dataset.reading = "";
    toggle.textContent = reading
      ? "Use scroll animation"
      : "Read without animation";
    indexList.append(toggle);
  }
  if (compact.matches || reading) return readingStory();
  main.innerHTML =
    '<section class="viewport"><div class="story-captions">' +
    chapters.map((c, i) => copy(i, c.paragraphs, "h1", true)).join("") +
    '</div><div class="stage-art shared-stage"></div><div class="story-footer"><span class="scroll-hint">Scroll to continue</span>' +
    '<nav class="story-stepper" aria-label="Story passages"><span class="step-count"><span class="sr-only">Passage </span><span class="step-number"></span><span aria-hidden="true"> / </span><span class="sr-only"> of </span>' +
    total +
    "</span>" +
    '<button type="button" aria-label="Previous passage">←</button><button type="button" aria-label="Next passage">→</button></nav></div></section>';
  const viewport = main.firstElementChild;
  const panels = [...viewport.querySelectorAll(".story-captions .copy")];
  const passages = panels.map(
    (panel) => panel.querySelector(".passages").children,
  );
  const stage = storyStage(
      viewport.querySelector(".shared-stage"),
      startTimes,
      chapters.map((c) => c.paragraphs.length),
    ),
    hint = viewport.querySelector(".scroll-hint");
  const stepper = viewport.querySelector(".story-stepper");
  const count = stepper.querySelector(".step-number");
  const [previous, next] = stepper.querySelectorAll("button");
  const phoneLayout = matchMedia("(max-width: 700px)");
  const portrait = document.querySelector(".portrait");
  function placePortrait() {
    if (phoneLayout.matches && chapter === 5 && step > startTimes[5]) {
      activePassage.append(portrait);
    } else if (viewport.contains(portrait)) {
      main.before(portrait);
    }
  }
  phoneLayout.addEventListener("change", placePortrait);
  let chapter = -1,
    step = 0,
    activePassage;
  function render(time) {
    const i = startTimes.findLastIndex((start) => time >= start);
    const local = time - startTimes[i],
      beat = Math.floor(local);
    if (i !== chapter) {
      if (chapter >= 0) panels[chapter].inert = true;
      chapter = i;
      panels[i].inert = false;
      markIndex(i);
    }
    const passage = passages[i][beat];
    if (passage !== activePassage) {
      if (activePassage) activePassage.inert = true;
      activePassage = passage;
      passage.inert = false;
      step = startTimes[i] + beat;
      placePortrait();
      hint.hidden = step === total - 1;
      count.textContent = number(step);
      previous.setAttribute("aria-disabled", String(step === 0));
      next.setAttribute("aria-disabled", String(step === total - 1));
      const line = voiceLine(i, beat);
      selectPortrait(
        chapters[i].portraitByPassage?.[beat] ?? "story",
        i === 4 && beat === 1,
        line,
      );
    }
    stage.update(i, time);
  }
  const sequence = pinSequence(viewport, "story", total, 0.86, render);
  let ridgeTransition;
  function cancelRidge() {
    ridgeTransition?.kill();
  }
  function showRidge() {
    const cursor = { time: sequence.time };
    const events = new AbortController();
    const release = () => {
      events.abort();
      ridgeTransition = null;
    };
    for (const event of ["pointerdown", "touchstart", "wheel", "keydown", "resize", "pagehide"]) {
      window.addEventListener(event, cancelRidge, { passive: true, signal: events.signal });
    }
    ridgeTransition = gsap.timeline({
      onUpdate: () => sequence.seek(cursor.time, "instant"),
      onComplete: release,
      onInterrupt: release,
    });
    // 2.18 sits on the shared-summit plateau of the existing scroll animation.
    ridgeTransition.to(cursor, { time: 2.18, duration: 0.32, ease: "sine.inOut" })
      .to(cursor, { time: 2.78, duration: 0.42, ease: "sine.inOut" }, ">+0.25");
  }
  previous.onclick = () => {
    cancelRidge();
    if (step > 0) sequence.seek(step - 1 + 0.76, "smooth");
  };
  next.onclick = () => {
    cancelRidge();
    if (step === 1 && phoneLayout.matches) showRidge();
    else if (step < total - 1) sequence.seek(step + 1 + 0.76, "smooth");
  };
  return {
    jump(i) {
      cancelRidge();
      sequence.seek(startTimes[i] + 0.16);
    },
    destroy() {
      cancelRidge();
      phoneLayout.removeEventListener("change", placePortrait);
      if (viewport.contains(portrait)) main.before(portrait);
      stage.destroy();
      sequence.destroy();
    },
  };
}
function readingStory() {
  selectPortrait("hidden");
  main.innerHTML = chapters
    .map(
      (c, i) =>
        '<section class="linear-chapter">' +
        copy(i, c.paragraphs, i === 0 ? "h1" : "h2") +
        '<div class="stage-art"><div class="art-slot"></div></div>' +
        (i < chapters.length - 1 ? '<div class="scroll-hint">Scroll to continue</div>' : '') +
        '</section>',
    )
    .join("");
  const sections = [...main.children];
  const landscape = document.createElement("div");
  landscape.className = "reading-landscape";
  landscape.append(createArt("forest").element);
  sections[0].querySelector(".body-copy").after(landscape);
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) markIndex(sections.indexOf(entry.target));
    },
    { rootMargin: "-15% 0px -55% 0px" },
  );
  const scenes = sections.map((section, i) => {
    observer.observe(section);
    const scene = mountScene(section.querySelector(".art-slot"), i, true);
    scene.update([2.8, 1.8, 2.8, 2.8, 1.8, 0.72, 1.8][i]);
    return scene;
  });
  // In the continuous reading layout, keep the controls beside their sentence.
  const visible = new Set();
  let mounted = true;
  const voiceObserver = new IntersectionObserver(
    (entries) => {
      if (!mounted) return;
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
      }
      const active = [...visible].sort(
        (a, b) =>
          Math.abs(a.getBoundingClientRect().top - innerHeight / 2) -
          Math.abs(b.getBoundingClientRect().top - innerHeight / 2),
      )[0];
      selectPortrait("hidden", false, active?.dataset.line, active);
    },
    { rootMargin: "-8% 0px -8% 0px" },
  );
  for (const [chapter, beat] of [
    [0, 0],
    [4, 2],
    [6, 1],
  ]) {
    const anchor = document.createElement("div");
    anchor.className = "voice-slot";
    anchor.dataset.line = voiceLine(chapter, beat);
    sections[chapter].querySelectorAll(".body-copy")[beat].after(anchor);
    voiceObserver.observe(anchor);
  }
  const image = new Image();
  image.src = media("portrait-story.webp");
  image.alt = "Portrait of Hiromu Otsubo";
  image.className = "reading-portrait";
  sections[0].prepend(image);
  // In the continuous reading layout the two 06 passages share a still portrait.
  sections[5].querySelector(".copy").after(image.cloneNode());
  sections
    .at(-1)
    .insertAdjacentHTML(
      "beforeend",
      '<a href="#contact" class="end-link">Contact</a>',
    );
  markIndex(0);
  return {
    jump(i) {
      sections[i].scrollIntoView();
    },
    destroy() {
      mounted = false;
      voiceObserver.disconnect();
      selectPortrait("hidden");
      observer.disconnect();
      scenes.forEach((s) => s.destroy());
    },
  };
}
function work() {
  fillIndex(works.map((w) => w.title));
  selectPortrait("hidden");
  return projectGallery(main, markIndex, compact.matches);
}
function contactPage() {
  fillIndex([]);
  selectPortrait("story");
  main.innerHTML =
    '<section class="contact"><div class="copy"><p class="eyebrow">Contact</p><h1>' +
    contact.title +
    '</h1><p class="contact-copy">' +
    contact.description +
    '</p></div><div class="contact-links"><a href="mailto:' +
    contact.email +
    '"><span>Email</span><span class="link-detail">' +
    contact.email +
    '</span></a><a href="' +
    contact.scholar +
    '" rel="noopener noreferrer" target="_blank"><span>Google Scholar</span><span class="link-detail">Research &amp; Publications</span></a></div><div class="stage-art"><div class="art-slot" data-kind="forest"><div class="scene-item"></div></div></div></section>';
  const art = createArt("forest");
  main.querySelector(".scene-item").append(art.element);
  art.update(1);
  return { destroy() {} };
}
function mount(next, scroll, focus = false) {
  controller?.destroy();
  mountedCompact = compact.matches;
  route = next;
  renderedEntry = currentEntry;
  document.body.dataset.page = route;
  delete document.body.dataset.chapter;
  resetFollower(route !== "story" || !reading);
  document.title = route[0].toUpperCase() + route.slice(1) + " · Hiromu Otsubo";
  for (const a of document.querySelectorAll(".menu a")) {
    if (a.hash === "#" + route) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  controller =
    route === "story" ? story() : route === "work" ? work() : contactPage();
  ScrollTrigger.refresh();
  window.scrollTo(0, scroll);
  ScrollTrigger.update();
  if (focus) main.focus({ preventScroll: true });
}
function go(next, scroll) {
  const id = ++version;
  menu.open = false;
  transition?.skipTransition();
  const change = () => {
    if (id === version) mount(next, scroll, true);
  };
  if (route === next || compact.matches || !document.startViewTransition) {
    change();
    return;
  }
  // The header updates immediately while the full-page snapshots share one wipe.
  const active = document.startViewTransition(change);
  transition = active;
  active.finished.then(() => {
    if (transition === active) transition = null;
  });
}
// Preserve the chapter or project when the viewport changes reading modes.
function remountAtCurrentSection(focus = false) {
  const next = currentRoute();
  const active =
    next === route
      ? Number(indexList.querySelector("[aria-current]")?.dataset.index || 0)
      : 0;
  ++version;
  transition?.skipTransition();
  mount(next, 0, focus);
  if (active > 0) controller.jump?.(active);
}
function remember() {
  if (route) {
    positions.set(route, scrollY);
    entryPositions.set(renderedEntry, scrollY);
  }
}
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target)) menu.open = false;
  if (e.target.closest("[data-reading]")) {
    menu.open = false;
    reading = !reading;
    remountAtCurrentSection(true);
    return;
  }
  const button = e.target.closest(".index-list button[data-index]");
  if (button) {
    menu.open = false;
    menu.querySelector("summary").focus();
    controller.jump(Number(button.dataset.index));
    return;
  }
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0)
    return;
  if (a.hash === "#main") {
    e.preventDefault();
    main.focus({ preventScroll: true });
    return;
  }
  const next = a.hash.slice(1);
  if (!routes.includes(next)) return;
  e.preventDefault();
  if (next === route && currentRoute() === next) {
    window.scrollTo(0, 0);
    return;
  }
  remember();
  if (renderedEntry === currentEntry && currentRoute() === route) {
    history.replaceState(
      { scroll: scrollY, entry: renderedEntry },
      "",
      location.href,
    );
  }
  currentEntry = crypto.randomUUID();
  history.pushState(
    { scroll: positions.get(next) || 0, entry: currentEntry },
    "",
    "#" + next,
  );
  go(next, positions.get(next) || 0);
});
window.addEventListener("popstate", () => {
  remember();
  currentEntry = history.state?.entry || crypto.randomUUID();
  go(
    currentRoute(),
    entryPositions.get(currentEntry) ??
      history.state?.scroll ??
      positions.get(currentRoute()) ??
      0,
  );
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});
window.addEventListener("pagehide", () => {
  if (route === currentRoute())
    history.replaceState(
      { scroll: scrollY, entry: currentEntry },
      "",
      location.href,
    );
});
compact.addEventListener("change", () => remountAtCurrentSection());
mount(currentRoute(), history.state?.scroll || 0);
document.fonts.ready.then(() => ScrollTrigger.refresh());
