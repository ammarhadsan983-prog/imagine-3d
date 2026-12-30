(function () {
"use strict";
/*
 * Imagine3D prompt planner.
 *
 * Turns a written idea ("a red castle at night with trees") into a simple
 * scene plan that app.js builds from 3D shapes. This runs entirely in the
 * visitor's browser — no server, no account, and the idea never leaves
 * their device. Pure functions, unit-tested in test.js.
 */

const COLORS = {
  red: "#a63a3a", blue: "#3a5f8a", green: "#4a7a3f", yellow: "#c9a44a",
  purple: "#6b5a8a", pink: "#b06a8a", orange: "#c06a35", black: "#22252d",
  white: "#f8fafc", gold: "#d4a017", silver: "#c0c6d4", brown: "#7a5a3a",
  teal: "#4a8a7f", cyan: "#4a7f96", grey: "#7d838c", gray: "#7d838c",
};

const DEFAULT_COLORS = {
  house: "#e6dbc4", castle: "#9aa0ab", car: "#a63a3a", rocket: "#e8eaed",
  robot: "#8a99a8", tree: "#4a7a3f", mountain: "#7d838c", building: "#8a97a5",
  chair: "#7a5a3a", table: "#8a6a45", lamp: "#c9a44a", bridge: "#9a6a4f",
  boat: "#3a5f8a", plane: "#e8eaed", lighthouse: "#a63a3a",
  windmill: "#e2d5ba", pyramid: "#c9ad72", tower: "#9aa0ab",
  flower: "#b06a8a", snowman: "#f8fafc", island: "#dcc491", abstract: "#6b5a8a",
  gear: "#b8bfc9", motor: "#3f6d8e", circuit: "#1e6b3a", solarPanel: "#1d3a6e",
  turbine: "#e8eaed", robotArm: "#d97c2b",
};

// keyword -> kind. Longer/more specific words first.
const KEYWORDS = [
  ["robot arm", "robotArm"], ["circuit board", "circuit"], ["solar panel", "solarPanel"],
  ["wind turbine", "turbine"], ["electric motor", "motor"], ["gearbox", "gear"],
  ["gear system", "gear"], ["pcb", "circuit"], ["circuit", "circuit"],
  ["solar", "solarPanel"], ["turbine", "turbine"], ["propeller", "turbine"],
  ["motor", "motor"], ["gear", "gear"],
  ["lighthouse", "lighthouse"], ["windmill", "windmill"], ["snowman", "snowman"],
  ["spaceship", "rocket"], ["rocket", "rocket"], ["castle", "castle"],
  ["pyramid", "pyramid"], ["mountain", "mountain"], ["building", "building"],
  ["skyscraper", "building"], ["city", "building"], ["bridge", "bridge"],
  ["island", "island"], ["beach", "island"], ["house", "house"],
  ["home", "house"], ["cottage", "house"], ["cabin", "house"],
  ["robot", "robot"], ["plane", "plane"], ["airplane", "plane"],
  ["boat", "boat"], ["ship", "boat"], ["chair", "chair"], ["table", "table"],
  ["lamp", "lamp"], ["tower", "tower"], ["flower", "flower"],
  ["garden", "flower"], ["forest", "tree"], ["tree", "tree"], ["car", "car"],
];

const ENVIRONMENTS = {
  day:    { sky: "#bcdcf2", ground: "#6d9a52", sun: "#fff3b0", stars: false },
  sunset: { sky: "#e8a87e", ground: "#5d8552", sun: "#ff8c42", stars: false },
  night:  { sky: "#101736", ground: "#2e4a3a", sun: "#f8fafc", stars: true },
  space:  { sky: "#05060f", ground: "#3a3f52", sun: "#f8fafc", stars: true },
  snow:   { sky: "#d4e6f2", ground: "#ffffff", sun: "#fff3b0", stars: false },
  desert: { sky: "#f0d9a8", ground: "#d9bc7e", sun: "#ffd166", stars: false },
};

function pickColor(text, kind, isMain) {
  // A colour word right before the object ("red castle", "blue cars")
  // colours that object; a lone colour colours the main subject only,
  // so "red castle with trees" keeps the trees green.
  const words = text.split(/[^a-z]+/).filter(Boolean);
  const kindWords = KEYWORDS.filter(([, k]) => k === kind).map(([w]) => w);
  for (let i = 0; i < words.length; i++) {
    if (kindWords.some(w => words[i] === w || words[i] === w + "s")) {
      for (let j = Math.max(0, i - 3); j < i; j++) {
        if (COLORS[words[j]]) return COLORS[words[j]];
      }
    }
  }
  if (isMain) {
    // Lone colour before the main subject ("a red castle...") colours it.
    const firstKindAt = words.findIndex(w =>
      KEYWORDS.some(([kw]) => w === kw || w === kw + "s"));
    const upto = firstKindAt === -1 ? words.length : firstKindAt;
    for (let j = 0; j < upto; j++) if (COLORS[words[j]]) return COLORS[words[j]];
  }
  return DEFAULT_COLORS[kind] || "#6b5a8a";
}

function pickEnvironment(text) {
  if (/\b(space|galaxy|planet|moon|stars?)\b/.test(text)) return "space";
  if (/\b(night|midnight|dark)\b/.test(text)) return "night";
  if (/\b(sunset|evening|dusk)\b/.test(text)) return "sunset";
  if (/\b(snow|winter|ice|frozen)\b/.test(text)) return "snow";
  if (/\b(desert|sand|egypt)\b/.test(text)) return "desert";
  return "day";
}

function countFor(text, kind) {
  if (kind === "tree" && /\bforest\b/.test(text)) return 7;
  if (kind === "building" && /\bcity\b/.test(text)) return 6;
  if (kind === "flower" && /\bgarden\b/.test(text)) return 8;
  if (kind === "gear" && /\b(gearbox|gear system|meshing)\b/.test(text)) return 3;
  if (kind === "solarPanel" && /\b(solar farm|panel array|panels)\b/.test(text)) return 4;
  if (kind === "turbine" && /\b(wind farm|turbines)\b/.test(text)) return 3;
  const m = text.match(/\b(\d{1,2})\s+(?:\w+\s+){0,3}?(trees?|houses?|cars?|buildings?|flowers?|mountains?|gears?|motors?|turbines?|panels?)\b/);
  if (m) return Math.min(12, Math.max(1, parseInt(m[1], 10)));
  if (/\b(many|lots of|several|multiple)\b/.test(text)) return 5;
  return 1;
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * planScene(prompt) -> { title, environment, items }
 * item: { kind, color, position:[x,y,z], scale, rotationY }
 */
function planScene(prompt) {
  const raw = String(prompt || "").trim();
  const text = raw.toLowerCase();
  const environment = pickEnvironment(text);
  const big = /\b(big|huge|giant|large|tall)\b/.test(text);
  const small = /\b(small|tiny|little|mini)\b/.test(text);
  const baseScale = big ? 1.5 : small ? 0.65 : 1;

  const kinds = [];
  for (const [keyword, kind] of KEYWORDS) {
    if (new RegExp("\\b" + keyword + "s?\\b").test(text) && !kinds.includes(kind)) {
      kinds.push(kind);
    }
  }

  // "robot arm" is one machine, not an arm plus a robot.
  const robotAt = kinds.indexOf("robot");
  if (kinds.includes("robotArm") && robotAt !== -1) kinds.splice(robotAt, 1);

  const items = [];
  if (kinds.length === 0) {
    // Unknown idea: build a colourful abstract sculpture from the words,
    // so the visitor always gets something they can edit.
    const seed = hashCode(text || "imagination");
    const palette = ["#6b5a8a", "#3a5f8a", "#b06a8a", "#c9a44a", "#4a8a7f"];
    const n = 5 + (seed % 4);
    for (let i = 0; i < n; i++) {
      items.push({
        kind: "abstract",
        color: palette[(seed + i) % palette.length],
        position: [Math.cos(i * 1.26) * (1.6 + (i % 3) * 0.7), 0, Math.sin(i * 1.26) * 1.8],
        scale: (0.7 + ((seed >> i) % 5) * 0.18) * baseScale,
        rotationY: (i * 0.7) % Math.PI,
        variant: i % 4,
      });
    }
  } else {
    kinds.slice(0, 4).forEach((kind, kindIndex) => {
      const count = countFor(text, kind);
      for (let i = 0; i < count; i++) {
        let position, scale;
        if (kindIndex === 0 && count === 1) {
          position = [0, 0, -0.4];           // main subject, centre stage
          scale = baseScale * 1.35;
        } else if (count > 1) {
          const a = Math.PI * (0.15 + 0.7 * (count === 1 ? 0.5 : i / (count - 1)));
          const r = 3.4 + kindIndex * 1.1 + (i % 2) * 0.9;
          position = [Math.cos(a) * r * (kindIndex % 2 ? -1 : 1) * 0.95, 0,
                      -Math.sin(a) * r * 0.55 + (i % 2) * 0.8];
          scale = baseScale * (0.8 + (i % 3) * 0.16);
        } else {
          const side = kindIndex % 2 ? 1 : -1;
          position = [side * (2.9 + kindIndex * 0.7), 0, -1.2 + kindIndex * 0.55];
          scale = baseScale * 0.92;
        }
        items.push({
          kind,
          color: pickColor(text, kind, kindIndex === 0),
          position,
          scale,
          rotationY: count > 1 ? (i % 5) * 0.35 : 0.35,
          variant: i % 4,
        });
      }
    });
  }
  const title = raw
    ? raw.charAt(0).toUpperCase() + raw.slice(1, 80)
    : "My imagination";
  return { title, environment, items };
}

if (typeof module !== "undefined") {
  module.exports = { planScene, pickColor, pickEnvironment, COLORS, ENVIRONMENTS };
}
if (typeof window !== "undefined") {
  window.Imagine3DGenerator = { planScene, ENVIRONMENTS };
}
})();
