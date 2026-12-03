// The buffer that drives the speaker also feeds the lip meter.
const lines = {
  intro: "Hi! Welcome to my portfolio!",
  creation: "Take a look at some of my work!",
  outro: "Thanks for visiting! I hope you enjoyed the journey!",
};
const visitKey = "portrait-heard-v1";

function heardThisVisit() {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(visitKey) || "[]"));
  } catch {
    return new Set();
  }
}

function mouthLayers() {
  const frame = document.querySelector(".portrait");
  const canvas = document.createElement("canvas");
  canvas.width = 618;
  canvas.height = 564;
  canvas.className = "portrait-mouth";
  canvas.setAttribute("aria-hidden", "true");
  frame.append(canvas);
  const ctx = canvas.getContext("2d");
  const images = [];
  let loading;
  function prepare() {
    if (!ctx) return;
    if (!loading) {
      loading = Promise.all(
        ["closed", "half", "open"].map(async (name, i) => {
          const image = new Image();
          image.src = "./assets/images/portrait-mouth/mouth-" + name + ".png";
          await image.decode();
          images[i] = image;
        }),
      )
        .then(() => true)
        .catch(() => {
          loading = null;
          return false;
        });
    }
    return loading;
  }
  function draw(level) {
    ctx.clearRect(0, 0, 618, 564);
    ctx.drawImage(images[level], 0, 0);
    canvas.dataset.level = ["closed", "half", "open"][level];
  }
  return {
    prepare,
    show() {
      draw(0);
      canvas.classList.add("show");
    },
    draw,
    hide() {
      if (canvas.classList.contains("show")) draw(0);
      canvas.classList.remove("show");
    },
  };
}

function followVoice(analyser, mouth) {
  analyser.fftSize = 1024;
  const samples = new Float32Array(analyser.fftSize);
  let level = 0,
    envelope = 0,
    lastChange = -Infinity,
    previous = performance.now(),
    raf;
  function tick(now) {
    analyser.getFloatTimeDomainData(samples);
    let energy = 0;
    for (const sample of samples) energy += sample * sample;
    const rms = Math.sqrt(energy / samples.length);
    const dt = Math.min(now - previous, 100);
    previous = now;
    envelope +=
      (rms - envelope) * (1 - Math.exp(-dt / (rms > envelope ? 22 : 46)));
    const loud = level === 2 ? 0.069 : 0.091;
    const quiet = level === 0 ? 0.022 : 0.014;
    const next = envelope >= loud ? 2 : envelope >= quiet ? 1 : 0;
    if (next !== level && now - lastChange >= 105) {
      mouth.draw(next);
      level = next;
      lastChange = now;
    }
    raf = requestAnimationFrame(tick);
  }
  mouth.show();
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    mouth.hide();
  };
}

export function createNarration(setPortrait) {
  const panel = document.querySelector(".voice-panel");
  const main = document.querySelector("#main");
  const sound = document.querySelector(".sound-toggle");
  const play = panel.querySelector(".voice-play");
  const cc = panel.querySelector(".voice-cc");
  const caption = panel.querySelector(".voice-caption");
  const status = panel.querySelector(".voice-status");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const mouth = mouthLayers();
  const heard = heardThisVisit();
  const buffers = new Map();
  let context,
    run,
    line,
    slot,
    mode,
    warm,
    transcript = null,
    enabled = false,
    unavailable = false;

  function updateUI() {
    panel.hidden = !line;
    play.hidden = !enabled;
    const expanded = !!line && (transcript ?? !!run?.started);
    cc.setAttribute("aria-expanded", String(expanded));
    cc.setAttribute(
      "aria-label",
      expanded ? "Hide transcript" : "Show transcript",
    );
    caption.hidden = !expanded;
    caption.textContent = lines[line] || "";
    play.dataset.active = String(!!run);
    const label = run
      ? "Stop voice"
      : unavailable
        ? "Retry voice"
        : heard.has(line)
          ? "Replay voice"
          : "Play voice";
    play.classList.toggle("needs-retry", unavailable);
    play.setAttribute("aria-label", label);
    play.querySelector(".voice-action").textContent = label;
  }
  function cancel() {
    if (!run) return;
    const task = run;
    run = null;
    clearTimeout(task.timer);
    task.aborter.abort();
    if (task.source) {
      task.source.onended = null;
      if (task.started) task.source.stop();
      task.source.disconnect();
      task.analyser.disconnect();
    }
    task.stopMeter?.();
  }
  function settle() {
    cancel();
    setPortrait(mode, warm);
    updateUI();
  }
  function failed(task) {
    if (task !== run) return;
    transcript = true;
    unavailable = true;
    status.textContent = "Audio unavailable. Press Play voice to try again.";
    settle();
  }
  function getContext(gesture) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!context) {
      context = new Audio();
      context.onstatechange = () => {
        if (run?.started && context.state !== "running") failed(run);
      };
    }
    if (context.state === "running") return Promise.resolve();
    if (gesture) return context.resume();
    return Promise.reject(new Error("User gesture needed"));
  }
  async function bufferFor(key, signal) {
    if (buffers.has(key)) return buffers.get(key);
    const response = await fetch("./assets/audio/" + key + ".mp3", { signal });
    if (!response.ok) throw new Error("Voice unavailable");
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    if (signal.aborted)
      throw new DOMException("Playback cancelled", "AbortError");
    buffers.set(key, buffer);
    return buffer;
  }
  async function start(gesture) {
    if (!line || !enabled || document.hidden) return;
    cancel();
    const key = line;
    const task = { aborter: new AbortController() };
    run = task;
    unavailable = false;
    status.textContent = "";
    const signal = task.aborter.signal;
    task.timer = setTimeout(() => failed(task), 5000);
    // Rest on the registered Story face before speaking. Eye blinks can carry on.
    const showSpeaker = mode !== "hidden";
    setPortrait(showSpeaker ? "story" : "hidden", mode === "works" || warm);
    updateUI();
    try {
      const unlock = getContext(gesture); // resume synchronously from the button
      const animate = showSpeaker && !motion.matches;
      const fades = [...document.querySelectorAll(".portrait-gesture")].flatMap(
        (el) => el.getAnimations().map((a) => a.finished),
      );
      const [, buffer, ready] = await Promise.all([
        unlock,
        bufferFor(key, signal),
        animate && mouth.prepare(),
        Promise.allSettled(fades),
      ]);
      if (task !== run) return;
      if (context.state !== "running") throw new Error("Audio interrupted");
      const source = context.createBufferSource();
      const analyser = context.createAnalyser();
      source.buffer = buffer;
      source.connect(analyser);
      analyser.connect(context.destination);
      source.onended = () => {
        if (run === task) settle();
      };
      task.source = source;
      task.analyser = analyser;
      source.start();
      clearTimeout(task.timer);
      task.started = true;
      if (ready) task.stopMeter = followVoice(analyser, mouth);
      heard.add(key);
      try {
        sessionStorage.setItem(visitKey, JSON.stringify([...heard]));
      } catch {}
      updateUI();
    } catch {
      failed(task);
    }
  }
  function setSound(on, greet = false) {
    enabled = on;
    sound.setAttribute("aria-pressed", String(enabled));
    sound.querySelector(".sound-state").textContent = enabled ? "On" : "Off";
    if (!enabled) {
      if (run) settle();
      status.textContent = "";
      updateUI();
    } else if (line && (greet || !heard.has(line))) {
      start(true);
    } else {
      // Also unlock when the visitor enables sound on Work or Contact.
      try {
        getContext(true).catch(() => {});
      } catch {}
      updateUI();
    }
  }
  sound.addEventListener("click", () => setSound(!enabled));
  play.addEventListener("click", () => {
    if (run) settle();
    else start(true);
  });
  cc.addEventListener("click", () => {
    transcript = caption.hidden;
    updateUI();
  });
  function interrupt() {
    if (run) settle();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) interrupt();
  });
  window.addEventListener("pagehide", interrupt);

  function select(
    next,
    prepareGuide = false,
    key = null,
    parent = null,
  ) {
    if (
      mode === next &&
      line === key &&
      slot === parent &&
      warm === prepareGuide
    )
      return;
    cancel();
    mode = next;
    warm = prepareGuide;
    line = key;
    slot = parent;
    transcript = null;
    unavailable = false;
    status.textContent = "";
    if (parent) parent.append(panel);
    else if (panel.parentNode !== document.body) main.before(panel);
    if (enabled && key && !heard.has(key) && !document.hidden) start(false);
    else {
      setPortrait(next, warm);
      updateUI();
    }
  }
  // If a line is playing, settle() applies the gesture after its last word.
  function finishWith(gesture) {
    if (mode === gesture) return;
    mode = gesture;
    if (!run) setPortrait(mode, warm);
  }
  return { select, finishWith, greet: () => setSound(true, true) };
}
