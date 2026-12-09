import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { chapters, works, creationWorks, contact } from "./content.js";
import { setWorkLink } from "./work-links.js";
import { phase, media, mountScene, storyStage, finalStrokeDuration } from "./scenes.js";
import { createArt } from "./art.js";
import { createCursorFollower } from "./cursor-follower.js";
import { createPortrait } from "./portrait.js";
import { createNarration } from "./voice.js";
import { guideWithSwallow } from "./work-swallow.js";
import { pinSequence } from "./sequence.js";
import { paceStoryInput } from "./story-scroll-input.js";
import { projectGallery } from "./projects.js";
import "../assets/scene/art.css";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
const main = document.querySelector("#main");
const resetFollower = createCursorFollower();
const menu = document.querySelector(".index-menu");
const indexList = menu.querySelector("nav");
const workNav = document.querySelector('.menu a[href="#work"]');
const { select: selectPortrait, finishWith, greet } = createNarration(
  createPortrait({
    onWorkCue(on) {
      workNav.classList.toggle("cue", on);
      if (on) controller?.workCue?.();
    },
    onWorkFrame: (time, cueAt) => controller?.workFrame?.(time, cueAt),
    onWorkReplay: () => controller?.replayWork?.(),
  }),
);
const compact = matchMedia(
  "(prefers-reduced-motion: reduce), (max-height: 510px), (max-width: 700px) and (max-height: 620px), (max-width: 360px) and (max-height: 680px)",
);
const number = (n) => String(n + 1).padStart(2, "0");
// The last Introduction caption spans three independently navigable photographs.
const chapterLengths = chapters.map((c, i) => c.paragraphs.length + (i === 0 ? 2 : 0));
const startTimes = chapterLengths.map((_, i) =>
  chapterLengths.slice(0, i).reduce((sum, length) => sum + length, 0),
);
const total = startTimes.at(-1) + chapterLengths.at(-1);
const routes = ["story", "work", "contact"];
const currentRoute = () =>
  routes.includes(location.hash.slice(1)) ? location.hash.slice(1) : "story";
const positions = new Map();
const entryPositions = new Map();
let currentEntry = history.state?.entry || crypto.randomUUID();
let renderedEntry = currentEntry;
let reading = false;
let openingCueFinished = false;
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
function chapterLabel(i, staged) {
  const position = "Chapter " + number(i) + " of " + String(chapters.length).padStart(2, "0");
  const name = chapters[i].name;
  return '<p class="eyebrow chapter-label"><span>' + position + '</span> ' +
    '<span class="chapter-name">' + name + '</span>' +
    (staged ? '<progress class="chapter-progress" aria-label="Progress through ' + name + '" max="1" value="0"></progress>' : '') +
    '</p>';
}
function voiceLine(chapter, beat) {
  if (chapter === 0) return "intro";
  if (chapter === 4 && beat === 2) return "creation";
  if (chapter === 6 && beat === 1) return "outro";
  return null;
}
function bodyText(chapter, text, gesture) {
  const keyword = { departure: "living portraits", clouds: "small interactions" }[gesture];
  if (keyword) return text.replace(keyword, `<span data-portrait-look="${gesture}">${keyword}</span>`);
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
const storyEnding = `<div class="story-ending">
  <a class="end-link" href="#contact">Contact</a>
  <a class="nominee-link" href="https://www.csswinner.com/details/hiromu-otsubo-a-story-in-shadows/19614" target="_blank" rel="noopener noreferrer">CSS Winner Nominee</a>
</div>`;
function copy(i, paragraphs, titleTag = "h2", staged = false) {
  return (
    `<div class="copy${i === 0 ? " intro-copy" : ""}"${staged ? " inert" : ""}>` +
    (staged ? '<div class="story-heading">' + chapterLabel(i, true) + "</div>" : chapterLabel(i, false)) +
    "<" +
    titleTag +
    ' class="title">' +
    heading(i) +
    "</" +
    titleTag +
    ">" +
    (staged ? '<div class="passages">' : "") +
    paragraphs
      .map((p, j) => {
        const body = '<p class="body-copy">' + bodyText(chapters[i], p, staged && chapters[i].portraitByPassage?.[j]) + "</p>";
        if (!staged) return body;
        const last = i === chapters.length - 1 && j === paragraphs.length - 1;
        return (
          '<div class="passage" inert>' +
          body +
          (last ? storyEnding : "") +
          "</div>"
        );
      })
      .join("") +
    (staged ? "</div>" : "") +
    "</div>"
  );
}
function createForestCue() {
  const cue = document.createElement("span");
  cue.className = "forest-cue";
  cue.innerHTML = "<span><strong>Scroll</strong> to begin</span>";
  return cue;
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
    '</div><div class="stage-art shared-stage"></div><div class="story-footer">' +
    '<nav class="story-stepper" aria-label="Story passages"><span class="step-count"><span class="sr-only">Passage </span><span class="step-number"></span><span aria-hidden="true"> / </span><span class="sr-only"> of </span>' +
    total +
    "</span>" +
    '<button type="button" aria-label="Previous passage">←</button><button type="button" aria-label="Next passage">→</button></nav></div></section>';
  const viewport = main.firstElementChild;
  const panels = [...viewport.querySelectorAll(".story-captions .copy")];
  // The common caption grid reserves room for the longest chapter. Awe can use
  // the spare height above its stage while keeping the original panorama width.
  const aweCopy = panels[chapters.findIndex(chapter => chapter.name === "Awe")];
  const captions = aweCopy.parentElement;
  const panoramaSpace = new ResizeObserver(() => {
    const clearance = Math.max(0, captions.offsetHeight - aweCopy.offsetHeight - 12);
    viewport.style.setProperty("--awe-headroom", clearance + "px");
  });
  panoramaSpace.observe(captions);
  panoramaSpace.observe(aweCopy);
  const progressBars = panels.map(panel => panel.querySelector(".chapter-progress"));
  const lastChapter = chapters.length - 1;
  const ending = panels[lastChapter].querySelector(".story-ending");
  const passages = panels.map(
    (panel) => panel.querySelector(".passages").children,
  );
  const stage = storyStage(viewport.querySelector(".shared-stage"), startTimes, chapterLengths);
  const stepper = viewport.querySelector(".story-stepper");
  let cue = openingCueFinished ? null : createForestCue();
  const count = stepper.querySelector(".step-number");
  const [previous, next] = stepper.querySelectorAll("button");
  const phoneLayout = matchMedia("(max-width: 700px)");
  const portrait = document.querySelector(".portrait");
  const replay = portrait.querySelector(".portrait-replay");
  const voicePanel = document.querySelector(".voice-panel");
  const voiceControls = voicePanel.querySelector(".voice-controls");
  const headings = panels.map(panel => panel.querySelector(".story-heading"));
  function voiceSlot() {
    return phoneLayout.matches ? headings[chapter] : null;
  }
  function placePortrait() {
    const inline = phoneLayout.matches && chapter === 5 && step > startTimes[5];
    if (inline) activePassage.append(portrait);
    else if (viewport.contains(portrait)) main.before(portrait);
    const slot = voiceSlot();
    if (slot && voicePanel.parentElement !== slot) slot.append(voicePanel);
    if (!slot && viewport.contains(voicePanel)) main.before(voicePanel);
    const replayParent = slot && !inline ? voiceControls : portrait;
    if (replay.parentElement !== replayParent) replayParent.append(replay);
  }
  phoneLayout.addEventListener("change", placePortrait);
  let chapter = -1,
    step = 0,
    activePassage;
  const creation = chapters.findIndex(c => c.name === "Creation");
  const invitation = startTimes[creation] + 2;
  let bird, holding = false, deadline;
  function releaseHold() {
    if (!holding) return;
    clearTimeout(deadline);
    holding = false;
    next.setAttribute("aria-disabled", String(step === total - 1));
  }
  function clearGuide() {
    releaseHold();
    bird?.destroy();
    bird = null;
  }
  function limitScroll(time, prior) {
    const entering = prior < invitation && time >= invitation;
    if (time > prior && (entering || holding)) {
      return Math.min(time, Math.max(prior, invitation + .14));
    }
    return time;
  }
  function render(time) {
    const i = startTimes.findLastIndex((start) => time >= start);
    const local = time - startTimes[i],
      beat = Math.min(Math.floor(local), chapterLengths[i] - 1);
    if (i !== chapter) {
      if (chapter >= 0) panels[chapter].inert = true;
      chapter = i;
      panels[i].inert = false;
      markIndex(i);
    }
    // Keep the finished line visible for the hold before the next chapter.
    const completion = i === lastChapter ? 1 + finalStrokeDuration : chapterLengths[i] - 0.16;
    const fraction = Math.min(1, local / completion);
    progressBars[i].value = fraction;
    ending.hidden = i !== lastChapter || fraction < 1;
    const passage = passages[i][Math.min(beat, passages[i].length - 1)];
    const nextStep = startTimes[i] + beat;
    if (nextStep !== step || !activePassage) {
      step = nextStep;
      count.textContent = number(step);
      previous.setAttribute("aria-disabled", String(step === 0));
      next.setAttribute("aria-disabled", String(step === total - 1));
    }
    stage.update(i, time);
    if (passage !== activePassage) {
      clearGuide();
      if (activePassage) activePassage.inert = true;
      activePassage = passage;
      passage.inert = false;
      placePortrait();
      const line = voiceLine(i, beat);
      const mode = chapters[i].portraitByPassage?.[beat] ?? "story";
      if (mode === "works") {
        selectPortrait("story", true, null, voiceSlot());
        holding = true;
        next.setAttribute("aria-disabled", "true");
        bird = guideWithSwallow(portrait, workNav, {
          project: viewport.querySelector(".creation-pair .browser-frame:last-child"),
          onPerched: () => selectPortrait(mode, false, line, voiceSlot()),
        });
        // A broken or stalled media device must never strand the visitor.
        deadline = setTimeout(clearGuide, 8500);
      } else {
        selectPortrait(mode, i === creation && beat === 1, line, voiceSlot());
      }
    }
    if (i === lastChapter && !ending.hidden) finishWith("farewell");
    if (cue) {
      if (time >= 0.34) {
        cue.remove();
        cue = null;
        openingCueFinished = true;
      } else {
        if (!cue.isConnected) viewport.querySelector('[data-kind="forest"] .scene-item').append(cue);
        cue.style.setProperty("--fall", phase(time, 0, 0.34));
        cue.style.opacity = 1 - phase(time, 0.10, 0.24);
      }
    }
  }
  const sequence = pinSequence(viewport, "story", total, .86, render, {
    limit: limitScroll, fixedLayout: phoneLayout, paceAt: stage.paceAt, scrollWeights: stage.scrollWeights,
  });
  const stopPacing = paceStoryInput(stage.gesturePace, sequence.pixelsPerUnit);
  previous.onclick = () => {
    if (step > 0) sequence.seek(step - 1 + 0.76, "smooth");
  };
  next.onclick = () => {
    if (!holding && step < total - 1) sequence.seek(step === total - 2 ? total : step + 1 + 0.76, "smooth");
  };
  return {
    restore: sequence.restore,
    replayWork() {
      clearGuide();
      bird = guideWithSwallow(portrait, workNav);
    },
    workFrame(time, cueAt) {
      if (!bird) return;
      if (time >= .35) releaseHold();
      bird.update(time, cueAt);
    },
    workCue() {
      // A failed clip uses the same cue, fading the perched bird in place.
      bird?.finish();
      releaseHold();
    },
    jump(i) {
      sequence.seek(startTimes[i] + 0.16);
    },
    destroy() {
      stopPacing();
      clearGuide();
      panoramaSpace.disconnect();
      phoneLayout.removeEventListener("change", placePortrait);
      if (viewport.contains(portrait)) main.before(portrait);
      if (replay.parentElement !== portrait) portrait.append(replay);
      if (viewport.contains(voicePanel)) main.before(voicePanel);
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
        copy(i, c.readingIntro ? [c.readingIntro, ...c.paragraphs.slice(1)] : c.paragraphs, i === 0 ? "h1" : "h2") +
        '<div class="stage-art"><div class="art-slot"></div></div></section>',
    )
    .join("");
  const sections = [...main.children];
  const landscape = document.createElement("div");
  landscape.className = "reading-landscape";
  const forest = createArt("forest").element;
  if (!reading) forest.append(createForestCue());
  landscape.append(forest);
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
    scene.update([chapterLengths[0], 1.8, 2.8, 2.8, 1.8, 0.72, 1.8][i]);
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
  const farewell = image.cloneNode();
  farewell.src = media("portrait-farewell.webp");
  farewell.alt = "Hiromu facing the viewer after waving goodbye";
  farewell.loading = "lazy";
  sections.at(-1).querySelector(".copy").after(farewell);
  sections.at(-1).insertAdjacentHTML("beforeend", storyEnding);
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
    '" rel="noopener noreferrer" target="_blank"><span>Google Scholar</span><span class="link-detail">Research &amp; Publications</span></a>' +
    '<footer class="contact-credit">© 2026 Hiromu Otsubo</footer></div><div class="stage-art"><div class="art-slot" data-kind="forest"><div class="scene-item"></div></div></div></section>';
  const art = createArt("forest", !compact.matches);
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
  if (controller.restore) controller.restore(scroll);
  else {
    window.scrollTo(0, scroll);
    ScrollTrigger.update();
  }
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
if (route === "story" && !history.state?.scroll) showWelcome();
document.fonts.ready.then(() => ScrollTrigger.refresh());

function showWelcome() {
  const dialog = document.querySelector(".welcome");
  const key = "portfolio-welcome-seen";
  try {
    if (sessionStorage.getItem(key)) return;
  } catch {}

  const root = document.documentElement;
  function finish(withSound) {
    if (!dialog.open || root.dataset.welcome !== "open") return;
    try {
      sessionStorage.setItem(key, "1");
    } catch {}
    if (withSound && route === "story") {
      // A quick tap can precede the reading layout's first observer callback.
      const slot = main.querySelector('.voice-slot[data-line="intro"]');
      if (slot) selectPortrait("hidden", false, "intro", slot);
      greet();
    }
    root.dataset.welcome = "entering";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      dialog.close();
      delete root.dataset.welcome;
      main.focus({ preventScroll: true });
    }, reduced ? 0 : 460);
  }

  root.dataset.welcome = "open";
  dialog.showModal();
  dialog.querySelector("[data-welcome-sound]").onclick = () => finish(true);
  dialog.querySelector("[data-welcome-quiet]").onclick = () => finish(false);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    finish(false);
  });
  const onNavigate = () => finish(false);
  window.addEventListener("popstate", onNavigate);
  dialog.addEventListener("close", () => window.removeEventListener("popstate", onNavigate), { once: true });
}
