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
    const foreground = clamp(p / 0.33);
    const distance = clamp((p - 0.18) / 0.72);
    near.style.opacity = String((0.72 + 0.28 * foreground) * (1 - distance));
    near.style.transform = `translateY(${5 * (1 - foreground)}%)`;
    mountains.style.opacity = String(0.04 + 0.96 * distance);
    mountains.style.transform = `translateY(${2.3 * (1 - distance)}%)`;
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

function sprite(parent, name, x = 0, y = 0, width = 540, height = 590) {
  return svgElement(
    "image",
    { href: sceneDir + name + ".webp", x, y, width, height },
    parent,
  );
}

const rigs = {
  walker: {
    back: {
      hip: [214, 329],
      knee: [173, 413],
      waist: [[187, 310], [187, 330], [242, 335], [239, 313]],
      kneeEdge: [[152.6, 396], [193.4, 430]],
      heel: [68, 502],
      toe: [145, 540],
    },
    front: {
      hip: [227, 329],
      knee: [277, 415],
      waist: [[199, 311], [199, 334], [268, 333], [263, 316]],
      kneeEdge: [[252.7, 426.2], [301.3, 403.8]],
      heel: [304, 539],
      toe: [389, 517],
    },
  },
  recap: {
    back: {
      hip: [214, 315],
      knee: [181, 399],
      heel: [95, 467],
      toe: [171, 504],
    },
    front: {
      hip: [229, 315],
      knee: [273, 401],
      heel: [295, 505],
      toe: [372, 486],
    },
  },
};

function rotate(point, pivot, angle) {
  const a = (angle * Math.PI) / 180,
    dx = point[0] - pivot[0],
    dy = point[1] - pivot[1];
  return [
    pivot[0] + dx * Math.cos(a) - dy * Math.sin(a),
    pivot[1] + dx * Math.sin(a) + dy * Math.cos(a),
  ];
}

// Both portraits use the same gait. Each silhouette retains the clothes, shoes,
// arm shape and joint locations from the particular illustration it belongs to.
function createTraveler(sheet, name) {
  const person = svgElement("g", {}, sheet);
  const rig = rigs[name];
  const legs = ["back", "front"].map((side) => {
    const leg = rig[side];
    const thigh = leg.waist
      ? svgElement("path", { fill: side === "back" ? "#333a2d" : "#353c2e" }, person)
      : null;
    const joint = svgElement("g", {}, person);
    if (!thigh) sprite(joint, name + "-" + side + "-thigh");
    const lower = thigh
      ? svgElement("use", { href: sceneDir + "walker-legs.svg#" + side + "-calf" }, joint)
      : sprite(joint, name + "-" + side + "-calf");
    return { joint, lower, thigh, ...leg };
  });
  const nearArm = name === "recap" ? sprite(person, "recap-near-arm") : null;
  const body = sprite(person, name + "-body");
  if (name === "walker") {
    // The old torso cutout also contains a sliver of the original trousers.
    // Trim below the knitted hem, preserving both hands and the full pencil.
    body.setAttribute(
      "clip-path",
      "path('M0 0H540V590H280V323Q242 311 180 310V590H0Z')",
    );
  }
  const arm = sprite(person, name + "-arm");
  const rotation = (angle, pivot) => `rotate(${angle} ${pivot.join(" ")})`;

  function pose(phase, apply) {
    const swing = Math.cos(phase),
      lift = Math.sin(phase);
    const hipAngles = [-25 + 21 * swing, 23 - 21 * swing];
    const kneeAngles = [17 * Math.max(0, lift), 17 * Math.max(0, -lift)];
    let sole = -Infinity;
    legs.forEach(({ joint, lower, thigh, waist, kneeEdge, hip, knee, heel, toe }, i) => {
      for (const point of [heel, toe]) {
        const foot = rotate(
          rotate(point, knee, kneeAngles[i]),
          hip,
          hipAngles[i],
        );
        sole = Math.max(sole, foot[1]);
      }
      if (apply) {
        joint.setAttribute("transform", rotation(hipAngles[i], hip));
        lower.setAttribute("transform", rotation(kneeAngles[i], knee));
        if (thigh) {
          // Keep the trousers attached to the sweater while their knees swing.
          const [left, right] = kneeEdge.map((point) =>
            rotate(point, hip, hipAngles[i]),
          );
          const [seamLeft, hipLeft, hipRight, seamRight] = waist;
          thigh.setAttribute(
            "d",
            `M${seamLeft} Q${hipLeft} ${left} L${right} Q${hipRight} ${seamRight} Z`,
          );
        }
      }
    });
    if (apply) {
      arm.setAttribute("transform", rotation(-8 - 6 * swing, [195, 203]));
      nearArm?.setAttribute("transform", rotation(7 + 9 * swing, [263, 203]));
    }
    return sole;
  }
  return { person, pose };
}

function walker(element) {
  const sheet = svgElement(
    "svg",
    { viewBox: "0 65 2172 615", preserveAspectRatio: "xMidYMax meet" },
    element,
  );
  sprite(sheet, "sprig", 0, 537, 190, 123);
  const ink = svgElement(
    "svg",
    { x: 0, y: 0, width: 0, height: 724, overflow: "hidden" },
    sheet,
  );
  const line = svgElement(
    "path",
    {
      fill: "none",
      stroke: "#394336",
      "stroke-width": 7,
      "stroke-linecap": "round",
    },
    ink,
  );
  const { person, pose } = createTraveler(sheet, "walker");
  const nib = [450, 538],
    start = 445,
    end = 2072,
    scale = 1.02;
  const phase = (p) => p * 4.6 * 2 * Math.PI;
  const contact = (p) => 646 + 7 * Math.sin(p * 3 * Math.PI);
  const samples = 256;
  const points = Array.from({ length: samples + 1 }, (_, i) => {
    const p = i / samples;
    return [
      start + (end - start) * p,
      contact(p) + scale * (nib[1] - pose(phase(p), false)),
    ];
  });
  // Connect the ground already printed on the sprig to the pen's starting point.
  const startY = points[0][1];
  ink.before(
    svgElement(
      "path",
      {
        d: `M189 639 C249 630 279 628 322 633 S408 ${startY + 3} ${start} ${startY}`,
        fill: "none",
        stroke: "#394336",
        "stroke-width": 5,
        "stroke-linecap": "round",
      },
      sheet,
    ),
  );
  // Clip by x rather than arc length. The traced line ends at the same position
  // as the nib even halfway between two path samples.
  line.setAttribute(
    "d",
    points
      .map(([x, y], i) => (i ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2))
      .join(" "),
  );
  return (p) => {
    const index = Math.min(samples - 1, Math.floor(samples * p)),
      fraction = samples * p - index;
    const x = start + (end - start) * p;
    const y =
      points[index][1] + (points[index + 1][1] - points[index][1]) * fraction;
    pose(phase(p), true);
    person.setAttribute(
      "transform",
      `translate(${x - scale * nib[0]} ${y - scale * nib[1]}) scale(${scale})`,
    );
    ink.setAttribute("width", x);
    line.style.opacity = p ? "1" : "0";
  };
}

// Heights along the inked ground stroke of the supplied 1279px-wide panorama,
// measured every 32 source pixels. They keep the walking feet on its hills.
const recapGround = [
  354, 352, 347, 347, 352, 356, 360, 361, 358, 351, 343, 337, 334, 335, 338,
  342, 345, 342, 337, 334, 334, 339, 342, 339, 337, 341, 347, 348, 343, 336,
  334, 337, 343, 348, 352, 353, 349, 339, 335, 339, 342, 342,
];
function groundAt(x) {
  const sample =
    clamp(x / (32 * (recapGround.length - 1))) * (recapGround.length - 1);
  const i = Math.min(recapGround.length - 2, Math.floor(sample));
  return recapGround[i] + (recapGround[i + 1] - recapGround[i]) * (sample - i);
}

let recapId = 0;
function recap(element) {
  const sheet = svgElement(
    "svg",
    { viewBox: "-46 76 1420 325", preserveAspectRatio: "xMidYMax meet" },
    element,
  );
  const id = "recap-" + ++recapId;
  const defs = svgElement("defs", {}, sheet);
  const fade = svgElement("linearGradient", { id: id + "-fade" }, defs);
  svgElement("stop", { offset: "0%", "stop-color": "white" }, fade);
  svgElement("stop", { offset: "100%", "stop-color": "black" }, fade);
  const mask = svgElement(
    "mask",
    { id, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: 1322, height: 427 },
    defs,
  );
  const revealed = svgElement(
    "rect",
    { x: 0, y: 0, height: 427, fill: "white" },
    mask,
  );
  const edge = svgElement(
    "rect",
    { y: 0, width: 22, height: 427, fill: `url(#${id}-fade)` },
    mask,
  );
  // The near edge of the panorama is still masked as the traveller walks past it.
  // Continue its ground stroke under the shoes until the landscape catches up.
  const ground = svgElement(
    "path",
    {
      fill: "none",
      stroke: "#444b38",
      "stroke-width": 4,
      "stroke-linecap": "round",
    },
    sheet,
  );
  sprite(sheet, "recap-land", 0, 0, 1279, 427).setAttribute(
    "mask",
    `url(#${id})`,
  );
  const { person, pose } = createTraveler(sheet, "recap");
  const scale = 0.37;
  return (p) => {
    const x = 48 + p * 1265;
    const feet = pose(p * 8.3 * 2 * Math.PI, true);
    const y = groundAt(x);
    person.setAttribute(
      "transform",
      `translate(${x - 221 * scale} ${y - feet * scale}) scale(${scale})`,
    );
    const boundary = Math.max(0, x - 38);
    revealed.setAttribute("width", boundary);
    edge.setAttribute("x", boundary);
    const left = Math.max(9, Math.min(boundary - 12, 1254));
    const right = x + 23;
    const floor = [[left, groundAt(left)]];
    for (let step = Math.ceil(left / 32) * 32; step < right; step += 32)
      floor.push([step, groundAt(step)]);
    floor.push([right, groundAt(right)]);
    ground.setAttribute(
      "d",
      "M" + floor.map((point) => point.join(" ")).join(" L"),
    );
  };
}

const scenes = { forest, clock, cliffs, chair, recap, walker };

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
