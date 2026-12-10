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

function forest(element, layered) {
  layer(element, layered ? "ridge-back" : "landscape", "forest-ridge").loading = "eager";
  if (layered) {
    for (const side of ["left", "right"]) {
      layer(element, "forest", "forest-wing forest-wing--" + side).loading = "eager";
    }
  }
  return (p) => {
    // Settle onto the original summit coordinates before the photograph arrives.
    element.style.setProperty("--approach", String(1 - p));
  };
}

let studioId = 0;
function studioLamp(element) {
  const sheet = svgElement("svg", { viewBox: "0 0 1086 362" }, element);
  const defs = svgElement("defs", {}, sheet);
  const id = "studio-" + ++studioId;
  const source = svgElement("image", {
    id, href: sceneDir + "studio.webp", width: 1086, height: 362,
  }, defs);
  // The fixture is surrounded by transparent sky down to the foot of its stand.
  const outline = "M135 0H325V146H175V294H166V305H145V294H135Z";
  for (const [name, path] of [
    ["set", "M0 0H1086V362H0Z " + outline],
    ["lamp", outline],
  ]) {
    const clip = svgElement("clipPath", { id: id + "-" + name }, defs);
    svgElement("path", { d: path, "clip-rule": "evenodd" }, clip);
  }
  const place = name => svgElement("use", {
    href: "#" + source.id, "clip-path": "url(#" + id + "-" + name + ")",
  }, sheet);
  place("set");
  return place("lamp");
}

function clock(element, layered) {
  const lamp = layered ? studioLamp(element) : null;
  if (!lamp) layer(element, "studio");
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
  return (p, depth) => {
    if (lamp) {
      lamp.setAttribute("transform", `translate(${-95 * depth} 0)`);
      element.style.setProperty("--studio-entry", depth);
    }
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

function chair(element, layered) {
  layer(element, "room-hard");
  const dappled = layer(element, "room-dappled");
  const soft = layer(element, "room-soft");
  let doorway;
  if (layered) {
    doorway = svgElement("svg", {
      viewBox: "0 0 1170 299", preserveAspectRatio: "none", class: "room-doorway",
    }, element);
    // Two jambs frame the existing illustration. The near leaf shows its
    // bevel, recessed panel and lever, all in the colours of the room.
    const door = svgElement("g", { class: "room-door" }, doorway);
    svgElement("path", { d: "M0 0H142L122 299H0Z", fill: "#263327" }, door);
    svgElement("path", { d: "M134 0H142L122 299H115Z", fill: "#485441" }, door);
    svgElement("path", { d: "M0 28L102 13L94 140L0 146ZM0 172L92 164L85 279L0 276Z", fill: "#303e30" }, door);
    svgElement("path", { d: "M0 28L102 13L94 140M0 172L92 164L85 279", fill: "none", stroke: "#1e2a21", "stroke-width": 3 }, door);
    svgElement("path", { d: "M105 153Q106 149 110 149L115 149Q118 149 117 154L116 171L109 172L109 159L90 162Q85 162 85 158Z", fill: "#87917b" }, door);
    svgElement("path", { class: "room-far-jamb", d: "M1118 0H1170V299H1130Z", fill: "#344235" }, doorway);
  }
  return (p, depth) => {
    if (doorway) element.style.setProperty("--room-entry", depth);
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

function walker(element, layered) {
  const horizon = layered ? layer(element, "ridge-back", "walker-horizon") : null;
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
    if (horizon) {
      const fade = clamp((p - .16) / .78);
      horizon.style.opacity = .57 * (1 - fade * fade * (3 - 2 * fade));
      horizon.style.transform = `translateX(${-4 * p}%)`;
    }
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
function recapScenery(sheet, groundLine, person) {
  sheet.classList.add("recap-tracking");
  const id = "recap-depth-" + ++recapId;
  const defs = svgElement("defs", {}, sheet);
  const sides = svgElement("linearGradient", { id: id + "-edges" }, defs);
  for (const [offset, color] of [["0%", "black"], ["10%", "white"], ["89%", "white"], ["100%", "black"]]) {
    svgElement("stop", { offset, "stop-color": color }, sides);
  }
  const mask = svgElement("mask", {
    id, maskUnits: "userSpaceOnUse", x: -20, y: 64, width: 1370, height: 325,
  }, defs);
  svgElement("rect", { x: -20, y: 64, width: 1370, height: 325, fill: `url(#${id}-edges)` }, mask);
  const clip = svgElement("clipPath", { id: id + "-bank" }, defs);
  svgElement("path", { d: groundLine + " L1350 65 H-20 Z" }, clip);
  const vignette = svgElement("g", { mask: `url(#${id})` }, sheet);
  person.before(vignette);
  const view = svgElement("g", { "clip-path": `url(#${id}-bank)` }, vignette);

  const ridge = svgElement("g", { class: "recap-ridge", opacity: ".47" }, view);
  const mountain = sprite(ridge, "ridge-back", -110, -106, 1600, 510);
  mountain.setAttribute("preserveAspectRatio", "none");

  const woods = svgElement("g", { class: "recap-woods" }, view);
  svgElement("path", {
    fill: "#c3cab8",
    d: "M-110 316C20 309 81 330 169 303S334 265 413 282S536 316 631 299S751 270 848 285S970 316 1076 295S1250 272 1310 288S1444 308 1540 263V395H-110Z",
  }, woods);
  // Frame existing pieces of the forest and studio in their original aspect ratios.
  const grove = svgElement("svg", {
    x: 116, y: 146, width: 370, height: 189, viewBox: "341 309 502 257",
  }, woods);
  const groveMask = svgElement("mask", {
    id: id + "-grove", maskUnits: "userSpaceOnUse", x: 341, y: 309, width: 502, height: 257,
  }, defs);
  svgElement("rect", { x: 341, y: 309, width: 502, height: 257, fill: `url(#${id}-edges)` }, groveMask);
  sprite(grove, "forest", 0, 0, 1752, 584).setAttribute("mask", `url(#${id}-grove)`);
  const room = svgElement("svg", {
    x: 1040, y: 197, width: 283, height: 150, viewBox: "938 182 334 177",
  }, woods);
  sprite(room, "recap-land", 0, 0, 1279, 427);
  // The pale strip separates the walking figure from the cut edges of the scenery.
  svgElement("path", {
    fill: "#e5e6d9",
    d: "M-24 323C66 304 122 339 215 324S374 321 461 311S646 331 727 316S872 294 950 312S1118 336 1225 319S1310 309 1355 317V390H-24Z",
  }, view);

  const foreground = svgElement("g", { mask: `url(#${id})` }, sheet);
  const verge = svgElement("g", { class: "recap-verge" }, foreground);
  svgElement("image", { href: sceneDir + "recap-verge.svg", x: 225, y: 316, width: 205, height: 67 }, verge);
  // A low spray of seed heads crosses the path in front of the ankles.
  const reeds = svgElement("g", { transform: "translate(965 366)" }, verge);
  svgElement("path", { d: "M-21 1Q-5-2 15 0T40 0M6 0Q6-18-10-33M10 0Q9-15 18-25M14 0Q22-10 30-12",
    fill: "none", stroke: "#404937", "stroke-width": 2, "stroke-linecap": "round" }, reeds);
  svgElement("path", { d: "M-10-32q-9-1-11-11 10 3 11 11Zm4 6q-8 0-12-8 8 0 12 8Zm23 2q-1-10 6-15 2 9-6 15Zm13 12q3-8 13-8-6 8-13 8ZM5 0q-5-13-15-16 11 0 16 12Zm7 0q2-12 10-15-5 5-7 15Z",
    fill: "#404937" }, reeds);
  return p => {
    sheet.style.setProperty("--recap-walk", p);
    ridge.setAttribute("transform", `translate(${-52 * p} 0)`);
    woods.setAttribute("transform", `translate(${-125 * p} 0)`);
    verge.setAttribute("transform", `translate(${-236 * p} 0)`);
  };
}

function recap(element, layered) {
  const sheet = svgElement("svg", {
    viewBox: "-46 76 1420 325", preserveAspectRatio: "xMidYMax meet",
  }, element);
  // The ground and the soles use exactly the same sampled profile.
  const samples = recapGround.map((height, i) => [i * 32, height]);
  const groundLine = "M-20 " + groundAt(0) + " L" + samples.map(point => point.join(" ")).join(" L") +
    " L1350 " + groundAt(1350);
  const ground = svgElement("path", {
    d: groundLine, fill: "none", stroke: "#444b38", "stroke-width": 3.6, "stroke-linecap": "round",
  }, sheet);
  if (!layered) {
    sprite(sheet, "recap-land", 0, 0, 1279, 427);
    ground.setAttribute("d", `M1255 ${groundAt(1255)} Q1305 ${groundAt(1305)} 1336 ${groundAt(1336)}`);
  }
  const { person, pose } = createTraveler(sheet, "recap");
  const travel = layered ? recapScenery(sheet, groundLine, person) : null;
  if (layered) person.before(ground);
  const scale = .37;
  return p => {
    const x = 48 + p * 1265;
    const feet = pose(p * 8.3 * 2 * Math.PI, true);
    person.setAttribute("transform",
      `translate(${x - 221 * scale} ${groundAt(x) - feet * scale}) scale(${scale})`);
    travel?.(p);
  };
}

const scenes = { forest, clock, cliffs, chair, recap, walker };

/** Progress comes exclusively from the owning chapter, including reverse scroll. */
export function createArt(kind, layered = false) {
  const element = document.createElement("div");
  element.className = "story-art story-art--" + kind;
  element.setAttribute("aria-hidden", "true");
  const draw = scenes[kind](element, layered);
  const update = (progress, depth = 0) => draw(clamp(progress), clamp(depth));
  update(0);
  return { element, update };
}
