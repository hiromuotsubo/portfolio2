const sceneDir = "./assets/scene/";
const clamp = (n) => Math.min(1, Math.max(0, n));

function layer(parent, name, className = "") {
  const image = document.createElement("img");
  image.alt = "";
  image.draggable = false;
  image.decoding = "async";
  image.loading = "lazy";
  image.className = className;
  image.src = sceneDir + name + ".webp";
  parent.append(image);
  return image;
}

function svgElement(tag, attributes = {}, parent) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes))
    element.setAttribute(key, value);
  parent.append(element);
  return element;
}

function forest(element) {
  const mountains = layer(element, "landscape");
  const near = layer(element, "forest");
  return (p) => {
    mountains.style.opacity = String(0.58 + p * 0.42);
    // Reveal distant relief upward within its registration with the tree canopy.
    const top = (1 - p) * 35;
    mountains.style.maskImage = `linear-gradient(to bottom, transparent ${top - 25}%, black ${top + 4}%)`;
    near.style.opacity = String(1 - p);
  };
}

function clock(element) {
  layer(element, "studio");
  const face = svgElement("svg", { viewBox: "0 0 2172 724" }, element);
  const hands = [60, 86].map((length) =>
    svgElement(
      "line",
      {
        x1: 1176,
        y1: 397,
        x2: 1176,
        y2: 397 - length,
        stroke: "#44503e",
        "stroke-width": length === 60 ? 10 : 8,
        "stroke-linecap": "round",
      },
      face,
    ),
  );
  svgElement("circle", { cx: 1176, cy: 397, r: 9, fill: "#44503e" }, face);
  return (p) => {
    hands[0].setAttribute("transform", `rotate(${250 + 55 * p} 1176 397)`);
    hands[1].setAttribute("transform", `rotate(${120 + 660 * p} 1176 397)`);
  };
}

function cliffs(element) {
  const screen = document.createElement("div");
  screen.className = "story-art__vr";
  screen.dataset.vr = "";
  element.append(screen);
  const left = layer(element, "cliff-left", "story-art__cliff");
  const right = layer(
    element,
    "cliff-right",
    "story-art__cliff story-art__cliff--right",
  );
  return (p) => {
    const travel = p * 40;
    left.style.transform = `translateX(-${travel}%)`;
    right.style.transform = `translateX(${travel}%)`;
    screen.style.opacity = String(Math.min(1, p * 3.5));
    screen.style.clipPath = `inset(0 ${(1 - p) * 29}%)`;
  };
}

function chair(element) {
  layer(element, "room-hard");
  const dappled = layer(element, "room-dappled");
  const soft = layer(element, "room-soft");
  return (p) => {
    dappled.style.opacity = String(clamp(p * 2));
    soft.style.opacity = String(clamp(p * 2 - 1));
  };
}

function walker(element) {
  const sheet = svgElement("svg", { viewBox: "0 0 2172 724" }, element);
  function image(parent, name, x = 0, y = 0, width = 540, height = 590) {
    return svgElement(
      "image",
      { href: sceneDir + name + ".webp", x, y, width, height },
      parent,
    );
  }
  image(sheet, "sprig", 0, 537, 190, 123);
  const line = svgElement(
    "path",
    {
      fill: "none",
      stroke: "#394336",
      "stroke-width": 7,
      "stroke-linecap": "round",
      pathLength: 1,
      "stroke-dasharray": "1 1",
    },
    sheet,
  );
  const strideCount = 4.6;
  const nibX = 450,
    nibY = 538,
    x0 = 465,
    x1 = 2072;
  const gait = (p) => {
    const phase = p * strideCount * 2 * Math.PI;
    const swing = Math.cos(phase);
    return {
      backHip: -25 + 21 * swing,
      frontHip: 23 - 21 * swing,
      backKnee: 17 * Math.max(0, Math.sin(phase)),
      frontKnee: 17 * Math.max(0, -Math.sin(phase)),
      swing,
    };
  };
  function rotate([x, y], [px, py], degrees) {
    const a = (degrees * Math.PI) / 180;
    return [
      px + (x - px) * Math.cos(a) - (y - py) * Math.sin(a),
      py + (x - px) * Math.sin(a) + (y - py) * Math.cos(a),
    ];
  }
  // Settle the lowest sole onto the ground in every pose. The nib and the drawn path
  // then use that same vertical motion, including when the reader scrolls backward.
  function height(p) {
    const g = gait(p);
    const backSole = [
      [68, 502],
      [145, 540],
    ].map(
      (point) =>
        rotate(rotate(point, [173, 413], g.backKnee), [214, 329], g.backHip)[1],
    );
    const frontSole = [
      [304, 539],
      [389, 517],
    ].map(
      (point) =>
        rotate(
          rotate(point, [266, 415], g.frontKnee),
          [227, 329],
          g.frontHip,
        )[1],
    );
    return (
      646 +
      7 * Math.sin(p * 3 * Math.PI) -
      Math.max(...backSole, ...frontSole) +
      nibY
    );
  }
  let path = "";
  const lengths = [0];
  let lastY = height(0);
  for (let n = 0; n <= 240; n++) {
    const p = n / 240;
    const y = height(p);
    if (n)
      lengths.push(lengths[n - 1] + Math.hypot((x1 - x0) / 240, y - lastY));
    path +=
      (n ? " L" : "M") + (x0 + (x1 - x0) * p).toFixed(2) + " " + y.toFixed(2);
    lastY = y;
  }
  line.setAttribute("d", path);
  const person = svgElement("g", {}, sheet);
  function leg(side) {
    const joint = svgElement("g", {}, person);
    image(joint, "walker-" + side + "-thigh");
    const lower = image(joint, "walker-" + side + "-calf");
    return { joint, lower };
  }
  const back = leg("back"),
    front = leg("front");
  image(person, "walker-body");
  const arm = image(person, "walker-arm");
  return (p) => {
    const g = gait(p);
    person.setAttribute(
      "transform",
      `translate(${x0 + p * (x1 - x0) - nibX} ${height(p) - nibY})`,
    );
    const t = 240 * p,
      i = Math.min(239, Math.floor(t));
    const drawn = lengths[i] + (lengths[i + 1] - lengths[i]) * (t - i);
    line.setAttribute("stroke-dashoffset", String(1 - drawn / lengths[240]));
    line.style.opacity = p ? "1" : "0";
    back.joint.setAttribute("transform", `rotate(${g.backHip} 214 329)`);
    front.joint.setAttribute("transform", `rotate(${g.frontHip} 227 329)`);
    back.lower.setAttribute("transform", `rotate(${g.backKnee} 173 413)`);
    front.lower.setAttribute("transform", `rotate(${g.frontKnee} 266 415)`);
    arm.setAttribute("transform", `rotate(${-8 - 6 * g.swing} 195 203)`);
  };
}

const scenes = {
  forest,
  clock,
  cliffs,
  chair,
  walker,
  browsers(element) {
    layer(element, "browsers");
    return () => {};
  },
};

/** Progress comes exclusively from the owning chapter, including reverse scroll. */
export function createArt(kind) {
  const element = document.createElement("div");
  element.className = "story-art story-art--" + kind;
  element.setAttribute("aria-hidden", "true");
  const draw = scenes[kind](element);
  const update = (progress) => draw(clamp(progress));
  update(0);
  return { element, update };
}
