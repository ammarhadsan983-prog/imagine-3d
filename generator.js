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
  red: "#e63946", blue: "#2563eb", green: "#2a9d4a", yellow: "#f4c542",
  purple: "#7c3aed", pink: "#ec4899", orange: "#f97316", black: "#22252d",
  white: "#f8fafc", gold: "#d4a017", silver: "#c0c6d4", brown: "#8b5a2b",
  teal: "#14b8a6", cyan: "#06b6d4", grey: "#8a919e", gray: "#8a919e",
};

const DEFAULT_COLORS = {
  house: "#f2c894", castle: "#b8bfd0", car: "#e63946", rocket: "#eef1f6",
  robot: "#9fb4c7", tree: "#2a9d4a", mountain: "#8a919e", building: "#7ea6d8",
  chair: "#8b5a2b", table: "#a9743f", lamp: "#f4c542", bridge: "#c96f4a",
  boat: "#2563eb", plane: "#eef1f6", lighthouse: "#e63946",
  windmill: "#f2e3c6", pyramid: "#e0b96a", tower: "#b8bfd0",
  flower: "#ec4899", snowman: "#f8fafc", island: "#ecd28a", abstract: "#7c3aed",
};

// keyword -> kind. Longer/more specific words first.
const KEYWORDS = [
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
  day:    { sky: "#aee3ff", ground: "#7ec850", sun: "#fff3b0", stars: false },
  sunset: { sky: "#ffb37e", ground: "#6fae5a", sun: "#ff8c42", stars: false },
  night:  { sky: "#101736", ground: "#2e4a3a", sun: "#f8fafc", stars: true },
  space:  { sky: "#05060f", ground: "#3a3f52", sun: "#f8fafc", stars: true },
  snow:   { sky: "#dceefb", ground: "#ffffff", sun: "#fff3b0", stars: false },
  desert: { sky: "#ffe3ae", ground: "#e8c97e", sun: "#ffd166", stars: false },
};

function pickColor(text, kind) {
  for (const [name, hex] of Object.entries(COLORS)) {
    if (new RegExp("\\b" + name + "\\b").test(text)) return hex;
  }
  return DEFAULT_COLORS[kind] || "#7c3aed";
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
  const m = text.match(/\b(\d{1,2})\s+(?:\w+\s+){0,3}?(trees?|houses?|cars?|buildings?|flowers?|mountains?)\b/);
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

  const items = [];
  if (kinds.length === 0) {
    // Unknown idea: build a colourful abstract sculpture from the words,
    // so the visitor always gets something they can edit.
    const seed = hashCode(text || "imagination");
    const palette = ["#7c3aed", "#2563eb", "#ec4899", "#f4c542", "#14b8a6"];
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
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 2.6;
        items.push({
          kind,
          color: pickColor(text, kind),
          position: [
            kinds.length === 1 ? spread : (kindIndex - (kinds.length - 1) / 2) * 4.2 + (count > 1 ? spread * 0.55 : 0),
            0,
            count > 1 ? ((i % 2) * 2.2 - 1.1) : (kindIndex % 2) * 1.4,
          ],
          scale: baseScale * (count > 1 ? 0.8 + (i % 3) * 0.16 : 1),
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
