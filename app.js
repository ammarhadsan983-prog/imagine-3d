"use strict";
/*
 * Imagine3D — simple and light.
 * A tiny built-in 3D renderer (no libraries): the whole site is a few
 * small files, so it opens fast on any phone and works offline.
 */
const { planScene, ENVIRONMENTS } = window.Imagine3DGenerator;
const $ = id => document.getElementById(id);
const stage = $("stage");
const canvas = document.createElement("canvas");
canvas.id = "scene";
canvas.setAttribute("aria-label", "Your 3D design");
stage.appendChild(canvas);
const ctx = canvas.getContext("2d");

let items = [];
let selected = null;
let currentEnv = "day";
let currentTitle = "My imagination";
let viewAngle = 0.65;
let zoom = 1;

// ---------- Parts: every object is a list of simple 3D shapes ----------
function box(g, w, h, d, color, x, y, z, o) {
  g.push({ shape: "box", w, h, d, color, x, y, z, main: !!(o && o.main) });
}
function sphere(g, r, color, x, y, z, o) {
  g.push({ shape: "sphere", r, color, x, y, z, main: !!(o && o.main),
           sy: o && o.scale ? o.scale[1] : 1 });
}
function cyl(g, rt, rb, h, color, x, y, z, o) {
  g.push({ shape: "cyl", r: Math.max(rt, rb), h, color, x, y, z, main: !!(o && o.main),
           axis: o && o.rotation && Math.abs(o.rotation[2]) > 1 ? "x"
               : o && o.rotation && Math.abs(o.rotation[0]) > 1 ? "z" : "y" });
}
function cone(g, r, h, color, x, y, z, o) {
  g.push({ shape: (o && o.segments === 4) ? "pyramid" : "cone", r, h, color, x, y, z,
           main: !!(o && o.main),
           flip: !!(o && o.rotation && Math.abs(o.rotation[0]) > 2),
           sz: o && o.scale ? o.scale[2] : 1 });
}

const BUILDERS = {
  house(g, c) {
    box(g, 2.4, 1.6, 2, c, 0, 0.8, 0, { main: true });
    cone(g, 2.1, 1.2, "#b5523c", 0, 2.2, 0, { rotation: [0, Math.PI / 4, 0], segments: 4, scale: [1, 1, 0.85] });
    box(g, 0.55, 1, 0.08, "#6b4226", 0, 0.5, 1.02);
    box(g, 0.5, 0.5, 0.08, "#ffe9a3", -0.7, 1, 1.02, { material: { emissive: "#ffca55", emissiveIntensity: 0.7 } });
    box(g, 0.5, 0.5, 0.08, "#ffe9a3", 0.7, 1, 1.02, { material: { emissive: "#ffca55", emissiveIntensity: 0.7 } });
    box(g, 0.35, 0.8, 0.35, "#9a9a9a", 0.8, 2.4, -0.4);
  },
  castle(g, c) {
    box(g, 3, 1.8, 2.4, c, 0, 0.9, 0, { main: true });
    for (const [x, z] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]]) {
      cyl(g, 0.45, 0.5, 2.8, c, x, 1.4, z);
      cone(g, 0.65, 0.9, "#7c3aed", x, 3.25, z);
    }
    box(g, 0.9, 1.3, 0.1, "#4a3220", 0, 0.65, 1.22);
    box(g, 0.08, 1, 0.08, "#dddddd", 0, 3.1, 0);
    box(g, 0.7, 0.4, 0.04, "#e63946", 0.38, 3.4, 0);
  },
  car(g, c) {
    box(g, 2.6, 0.55, 1.25, c, 0, 0.55, 0, { main: true });
    box(g, 1.4, 0.55, 1.1, "#bfe3ff", -0.1, 1.08, 0, { material: { roughness: 0.2 } });
    for (const [x, z] of [[-0.85, 0.65], [0.85, 0.65], [-0.85, -0.65], [0.85, -0.65]])
      cyl(g, 0.34, 0.34, 0.22, "#1c1e24", x, 0.34, z, { rotation: [Math.PI / 2, 0, 0] });
    sphere(g, 0.13, "#ffe9a3", 1.32, 0.62, 0.4, { material: { emissive: "#ffca55", emissiveIntensity: 0.9 } });
    sphere(g, 0.13, "#ffe9a3", 1.32, 0.62, -0.4, { material: { emissive: "#ffca55", emissiveIntensity: 0.9 } });
  },
  rocket(g, c) {
    cyl(g, 0.55, 0.65, 2.4, c, 0, 1.7, 0, { main: true });
    cone(g, 0.55, 1, "#e63946", 0, 3.4, 0);
    sphere(g, 0.3, "#7dd3fc", 0, 2.3, 0.5);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      box(g, 0.12, 0.9, 0.6, "#e63946", Math.cos(a) * 0.72, 0.75, Math.sin(a) * 0.72, { rotation: [0, -a, 0] });
    }
    cone(g, 0.4, 1, "#f97316", 0, 0.05, 0, { rotation: [Math.PI, 0, 0], material: { emissive: "#f97316", emissiveIntensity: 0.8 } });
  },
  robot(g, c) {
    box(g, 1.2, 1.4, 0.8, c, 0, 1.35, 0, { main: true });
    box(g, 0.95, 0.8, 0.8, "#d7dee8", 0, 2.55, 0);
    sphere(g, 0.13, "#22d3ee", -0.22, 2.62, 0.42, { material: { emissive: "#22d3ee", emissiveIntensity: 1 } });
    sphere(g, 0.13, "#22d3ee", 0.22, 2.62, 0.42, { material: { emissive: "#22d3ee", emissiveIntensity: 1 } });
    cyl(g, 0.04, 0.04, 0.6, "#888", 0, 3.25, 0);
    sphere(g, 0.13, "#e63946", 0, 3.6, 0, { material: { emissive: "#e63946", emissiveIntensity: 0.8 } });
    box(g, 0.35, 1.1, 0.35, c, -0.85, 1.5, 0, { rotation: [0, 0, 0.25] });
    box(g, 0.35, 1.1, 0.35, c, 0.85, 1.5, 0, { rotation: [0, 0, -0.25] });
    box(g, 0.4, 0.7, 0.4, "#5b6b7d", -0.35, 0.35, 0);
    box(g, 0.4, 0.7, 0.4, "#5b6b7d", 0.35, 0.35, 0);
    sphere(g, 0.22, "#f4c542", 0, 1.55, 0.42, { material: { emissive: "#f4c542", emissiveIntensity: 0.7 } });
  },
  tree(g, c) {
    cyl(g, 0.18, 0.28, 1.1, "#7a4a21", 0, 0.55, 0);
    cone(g, 0.95, 1.7, c, 0, 1.75, 0, { main: true });
    cone(g, 0.7, 1.3, c, 0, 2.55, 0, { main: true });
    sphere(g, 0.12, "#e63946", 0.45, 1.7, 0.55);
    sphere(g, 0.12, "#e63946", -0.5, 2.1, 0.4);
  },
  mountain(g, c) {
    cone(g, 2.2, 3.4, c, 0, 1.7, 0, { main: true, segments: 7 });
    cone(g, 0.85, 1.3, "#ffffff", 0, 2.95, 0, { segments: 7 });
    cone(g, 1.4, 2.2, c, 1.7, 1.1, 0.7, { segments: 7 });
  },
  building(g, c, v) {
    const h = 2.6 + v * 0.9;
    box(g, 1.7, h, 1.7, c, 0, h / 2, 0, { main: true });
    for (let y = 0.6; y < h - 0.3; y += 0.65)
      for (const x of [-0.45, 0.05, 0.55])
        box(g, 0.3, 0.38, 0.05, "#ffe9a3", x - 0.05, y, 0.87,
          { material: { emissive: "#ffca55", emissiveIntensity: 0.55 } });
    box(g, 1.85, 0.18, 1.85, "#5b6b7d", 0, h + 0.09, 0);
  },
  chair(g, c) {
    box(g, 1.1, 0.16, 1.1, c, 0, 0.85, 0, { main: true });
    box(g, 1.1, 1.2, 0.16, c, 0, 1.55, -0.5, { main: true });
    for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]])
      cyl(g, 0.07, 0.07, 0.85, "#5b3a1a", x, 0.42, z);
  },
  table(g, c) {
    box(g, 2.4, 0.16, 1.4, c, 0, 1.15, 0, { main: true });
    for (const [x, z] of [[-1.05, -0.55], [1.05, -0.55], [-1.05, 0.55], [1.05, 0.55]])
      cyl(g, 0.08, 0.08, 1.15, "#5b3a1a", x, 0.57, z);
    sphere(g, 0.3, "#e63946", 0.4, 1.5, 0);
    cyl(g, 0.16, 0.22, 0.45, "#2563eb", -0.6, 1.45, 0.2);
  },
  lamp(g, c) {
    cyl(g, 0.45, 0.55, 0.18, "#444a55", 0, 0.09, 0);
    cyl(g, 0.07, 0.07, 1.9, "#444a55", 0, 1.05, 0);
    cone(g, 0.75, 0.85, c, 0, 2.3, 0, { main: true, material: { emissive: c, emissiveIntensity: 0.45 } });
    sphere(g, 0.22, "#fff3b0", 0, 2.05, 0, { material: { emissive: "#ffdf80", emissiveIntensity: 1.2 } });
  },
  bridge(g, c) {
    box(g, 5.2, 0.3, 1.6, c, 0, 1.5, 0, { main: true });
    for (const x of [-2.2, 2.2]) box(g, 0.5, 1.5, 1.4, "#8a919e", x, 0.75, 0);
    for (const z of [-0.72, 0.72]) {
      box(g, 5.2, 0.12, 0.12, "#6b4226", 0, 2.25, z);
      for (let x = -2.4; x <= 2.4; x += 0.8) box(g, 0.1, 0.65, 0.1, "#6b4226", x, 1.95, z);
    }
    box(g, 5.4, 0.08, 2.4, "#4db8e8", 0, 0.04, 0, { material: { roughness: 0.25 } });
  },
  boat(g, c) {
    box(g, 2.8, 0.7, 1.2, c, 0, 0.55, 0, { main: true });
    cone(g, 0.6, 1.1, c, 1.85, 0.55, 0, { rotation: [0, 0, -Math.PI / 2], scale: [1, 1, 1] });
    cyl(g, 0.07, 0.07, 2.4, "#6b4226", -0.2, 1.9, 0);
    g.push({ shape: "sail", color: "#ffffff", x: 0.45, y: 2, z: 0.03, w: 1.25, h: 1.9 });
    box(g, 3.6, 0.08, 2.2, "#4db8e8", 0, 0.04, 0, { material: { roughness: 0.25 } });
  },
  plane(g, c) {
    cyl(g, 0.5, 0.5, 3.4, c, 0, 1.1, 0, { main: true, rotation: [0, 0, Math.PI / 2] });
    sphere(g, 0.5, c, 1.7, 1.1, 0, { main: true });
    box(g, 0.9, 0.1, 3.6, "#2563eb", 0.1, 1.15, 0);
    box(g, 0.6, 0.09, 1.7, "#2563eb", -1.65, 1.35, 0);
    box(g, 0.6, 0.85, 0.09, "#e63946", -1.65, 1.65, 0);
    for (const z of [-0.85, 0.85]) cyl(g, 0.3, 0.3, 0.9, "#5b6b7d", 0.25, 0.95, z, { rotation: [0, 0, Math.PI / 2] });
  },
  lighthouse(g, c) {
    cyl(g, 0.62, 0.85, 3.2, "#f8fafc", 0, 1.6, 0, { main: true });
    cyl(g, 0.72, 0.8, 0.65, c, 0, 1.15, 0, { main: true });
    cyl(g, 0.62, 0.68, 0.65, c, 0, 2.45, 0, { main: true });
    cyl(g, 0.55, 0.55, 0.55, "#ffe9a3", 0, 3.5, 0, { material: { emissive: "#ffca55", emissiveIntensity: 1 } });
    cone(g, 0.75, 0.7, "#333a45", 0, 4.1, 0);
    cyl(g, 1.7, 2, 0.25, "#8a919e", 0, 0.12, 0);
  },
  windmill(g, c) {
    cyl(g, 0.8, 1.15, 3, c, 0, 1.5, 0, { main: true });
    cone(g, 1.05, 0.9, "#b5523c", 0, 3.45, 0);
    box(g, 0.55, 1, 0.08, "#6b4226", 0, 0.5, 1.02);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      box(g, 0.32, 1.7, 0.06, "#ffffff", Math.sin(a) * 0.95, 2.75 + Math.cos(a) * 0.95, 0.95);
    }
    sphere(g, 0.2, "#6b4226", 0, 2.75, 1);
  },
  pyramid(g, c) {
    cone(g, 2.5, 2.8, c, 0, 1.4, 0, { main: true, segments: 4, rotation: [0, Math.PI / 4, 0] });
    cone(g, 1.4, 1.6, c, 2.3, 0.8, 0.9, { segments: 4, rotation: [0, Math.PI / 4, 0] });
    sphere(g, 0.55, "#f4c542", -2.6, 2.6, -1.5, { material: { emissive: "#f4c542", emissiveIntensity: 0.8 } });
  },
  tower(g, c) {
    cyl(g, 0.75, 1, 3.8, c, 0, 1.9, 0, { main: true });
    cone(g, 1.05, 1.1, "#7c3aed", 0, 4.35, 0);
    box(g, 0.45, 0.7, 0.08, "#ffe9a3", 0, 2.9, 0.82, { material: { emissive: "#ffca55", emissiveIntensity: 0.8 } });
    box(g, 0.6, 1.1, 0.08, "#4a3220", 0, 0.55, 0.97);
  },
  flower(g, c) {
    cyl(g, 0.06, 0.08, 1, "#2a9d4a", 0, 0.5, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      sphere(g, 0.28, c, Math.cos(a) * 0.38, 1.15, Math.sin(a) * 0.38, { main: true, scale: [1, 0.55, 1] });
    }
    sphere(g, 0.3, "#f4c542", 0, 1.22, 0);
    sphere(g, 0.22, "#2a9d4a", 0.25, 0.55, 0, { scale: [1.4, 0.4, 0.7], rotation: [0, 0, -0.5] });
  },
  snowman(g, c) {
    sphere(g, 0.85, c, 0, 0.8, 0, { main: true });
    sphere(g, 0.58, c, 0, 1.95, 0, { main: true });
    sphere(g, 0.42, c, 0, 2.8, 0, { main: true });
    cone(g, 0.13, 0.55, "#f97316", 0, 2.78, 0.55, { rotation: [Math.PI / 2, 0, 0] });
    sphere(g, 0.07, "#222", -0.15, 2.95, 0.38);
    sphere(g, 0.07, "#222", 0.15, 2.95, 0.38);
    cyl(g, 0.34, 0.34, 0.5, "#22252d", 0, 3.35, 0);
    cyl(g, 0.52, 0.52, 0.07, "#22252d", 0, 3.12, 0);
    box(g, 0.16, 0.9, 0.16, "#7a4a21", -0.85, 2.1, 0, { rotation: [0, 0, 0.9] });
    box(g, 0.16, 0.9, 0.16, "#7a4a21", 0.85, 2.1, 0, { rotation: [0, 0, -0.9] });
  },
  island(g, c) {
    cyl(g, 2.4, 2.9, 0.5, c, 0, 0.25, 0, { main: true });
    cyl(g, 3.4, 3.4, 0.1, "#4db8e8", 0, 0.05, 0, { material: { roughness: 0.25 } });
    cyl(g, 0.14, 0.22, 1.9, "#7a4a21", -0.5, 1.35, 0, { rotation: [0, 0, 0.22] });
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      cone(g, 0.32, 1.5, "#2a9d4a", -0.95 + Math.cos(a) * 0.65, 2.45, Math.sin(a) * 0.65,
        { rotation: [Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15] });
    }
    sphere(g, 0.32, "#e63946", 1.1, 0.75, 0.7);
    box(g, 0.9, 0.7, 0.8, "#f2c894", 0.9, 0.85, -0.7);
    cone(g, 0.85, 0.6, "#b5523c", 0.9, 1.5, -0.7, { segments: 4, rotation: [0, Math.PI / 4, 0] });
  },
  abstract(g, c, v) {
    if (v === 0) sphere(g, 0.85, c, 0, 1.15, 0, { main: true });
    else if (v === 1) box(g, 1.25, 1.25, 1.25, c, 0, 1.05, 0, { main: true, rotation: [0.4, 0.6, 0.2] });
    else if (v === 2) cone(g, 0.85, 2, c, 0, 1.25, 0, { main: true });
    else g.push({ shape: "ring", color: c, x: 0, y: 1.25, z: 0, r: 0.75, main: true });
    cyl(g, 0.5, 0.65, 0.35, "#5b6b7d", 0, 0.18, 0);
  },
  cube(g, c) { box(g, 1.3, 1.3, 1.3, c, 0, 0.65, 0, { main: true }); },
  ball(g, c) { sphere(g, 0.85, c, 0, 0.85, 0, { main: true }); },
  coneShape(g, c) { cone(g, 0.9, 1.9, c, 0, 0.95, 0, { main: true }); },
  cylinderShape(g, c) { cyl(g, 0.65, 0.65, 1.6, c, 0, 0.8, 0, { main: true }); },
};



const NAMES = {
  house: "House", castle: "Castle", car: "Car", rocket: "Rocket", robot: "Robot",
  tree: "Tree", mountain: "Mountain", building: "Building", chair: "Chair",
  table: "Table", lamp: "Lamp", bridge: "Bridge", boat: "Boat", plane: "Plane",
  lighthouse: "Lighthouse", windmill: "Windmill", pyramid: "Pyramid", tower: "Tower",
  flower: "Flower", snowman: "Snowman", island: "Island", abstract: "Sculpture",
  cube: "Cube", ball: "Ball", coneShape: "Cone", cylinderShape: "Cylinder",
};

function createItem(data) {
  const parts = [];
  (BUILDERS[data.kind] || BUILDERS.abstract)(parts, data.color, data.variant || 0);
  const item = {
    kind: data.kind, color: data.color, variant: data.variant || 0,
    position: data.position.slice(), scale: data.scale || 1,
    rotationY: data.rotationY || 0, parts, bounds: null,
  };
  items.push(item);
  return item;
}

// ---------- Drawing ----------
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return "rgb(" + r + "," + g + "," + b + ")";
}

let W = 0, H = 0, S = 40, CX = 0, CY = 0;
function project(x, y, z, angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const rx = x * cos - z * sin;
  const rz = x * sin + z * cos;
  return {
    x: CX + rx * S,
    y: CY + (rz * 0.42 - y) * S,
    depth: rz,
  };
}
function poly(points, fill) {
  ctx.beginPath();
  points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function ellipse(cx, cy, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawPart(item, part) {
  const sc = item.scale;
  const angle = viewAngle + item.rotationY;
  const px = item.position[0] + part.x * sc;
  const py = item.position[1] + part.y * sc;
  const pz = item.position[2] + part.z * sc;
  // rotate the part offset with the item
  const c = Math.cos(item.rotationY), s = Math.sin(item.rotationY);
  const ox = part.x * sc, oz = part.z * sc;
  const wx = item.position[0] + ox * c - oz * s;
  const wz = item.position[2] + ox * s + oz * c;
  const center = project(wx, py, wz, viewAngle);
  const u = S * sc;

  if (part.shape === "box") {
    const hw = part.w / 2, hh = part.h / 2, hd = part.d / 2;
    const corner = (dx, dy, dz) => {
      const lx = dx * sc, lz = dz * sc;
      return project(item.position[0] + (part.x + dx) * sc * c - (part.z + dz) * sc * s,
                     item.position[1] + (part.y + dy) * sc,
                     item.position[2] + (part.x + dx) * sc * s + (part.z + dz) * sc * c,
                     viewAngle);
    };
    const a = corner(-hw, -hh, -hd), b = corner(hw, -hh, -hd),
          d = corner(hw, -hh, hd), e = corner(-hw, -hh, hd);
    const a2 = corner(-hw, hh, -hd), b2 = corner(hw, hh, -hd),
          d2 = corner(hw, hh, hd), e2 = corner(-hw, hh, hd);
    poly([e, d, d2, e2], shade(part.color, 0.82));
    poly([b, d, d2, b2], shade(part.color, 0.62));
    poly([a2, b2, d2, e2], shade(part.color, 1.12));
  } else if (part.shape === "sphere") {
    const r = part.r * u;
    const grad = ctx.createRadialGradient(center.x - r * 0.35, center.y - r * 0.35, r * 0.15,
                                          center.x, center.y, r);
    grad.addColorStop(0, shade(part.color, 1.25));
    grad.addColorStop(1, shade(part.color, 0.72));
    ellipse(center.x, center.y, r, r * (part.sy || 1), grad);
  } else if (part.shape === "ring") {
    ctx.beginPath();
    ctx.arc(center.x, center.y, part.r * u, 0, Math.PI * 2);
    ctx.strokeStyle = part.color;
    ctx.lineWidth = part.r * u * 0.55;
    ctx.stroke();
  } else if (part.shape === "sail") {
    poly([{ x: center.x - part.w * u * 0.5, y: center.y + part.h * u * 0.5 },
          { x: center.x - part.w * u * 0.5, y: center.y - part.h * u * 0.5 },
          { x: center.x + part.w * u * 0.5, y: center.y + part.h * u * 0.42 }],
         shade(part.color, 0.97));
  } else if (part.shape === "cyl" && part.axis !== "y") {
    ellipse(center.x, center.y, part.r * u, part.r * u, shade(part.color, 0.8));
    ellipse(center.x, center.y, part.r * u * 0.45, part.r * u * 0.45, shade(part.color, 1.15));
  } else if (part.shape === "cyl") {
    const r = part.r * u, hh = part.h * u / 2;
    ctx.fillStyle = shade(part.color, 0.85);
    ctx.fillRect(center.x - r, center.y - hh, r * 2, hh * 2);
    ellipse(center.x, center.y + hh, r, r * 0.32, shade(part.color, 0.68));
    ellipse(center.x, center.y - hh, r, r * 0.32, shade(part.color, 1.12));
  } else if (part.shape === "cone" || part.shape === "pyramid") {
    const r = part.r * u, hh = part.h * u / 2;
    const apexY = part.flip ? center.y + hh : center.y - hh;
    const baseY = part.flip ? center.y - hh : center.y + hh;
    if (part.shape === "pyramid") {
      poly([{ x: center.x, y: apexY }, { x: center.x - r, y: baseY },
            { x: center.x, y: baseY + r * 0.3 }], shade(part.color, 0.78));
      poly([{ x: center.x, y: apexY }, { x: center.x, y: baseY + r * 0.3 },
            { x: center.x + r, y: baseY }], shade(part.color, 1.05));
    } else {
      poly([{ x: center.x, y: apexY }, { x: center.x - r, y: baseY },
            { x: center.x + r, y: baseY }], shade(part.color, 0.92));
      ellipse(center.x, baseY, r, r * 0.3, shade(part.color, 0.7));
      poly([{ x: center.x, y: apexY }, { x: center.x - r * 0.25, y: baseY },
            { x: center.x + r * 0.45, y: baseY }], shade(part.color, 1.1));
    }
  }
  return center;
}

function draw() {
  if (!W) return;
  const env = ENVIRONMENTS[currentEnv] || ENVIRONMENTS.day;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, env.sky);
  sky.addColorStop(1, shade(env.sky, 1.18));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  if (env.stars) {
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 90; i++) {
      const x = (i * 137.5) % W, y = (i * 89.3) % (H * 0.55);
      ctx.globalAlpha = 0.35 + (i % 5) * 0.13;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // sun / moon
  ellipse(W * 0.82, H * (currentEnv === "sunset" ? 0.42 : 0.16), 26, 26, env.sun);

  // ground
  const g1 = project(-9, 0, -9, viewAngle), g2 = project(9, 0, -9, viewAngle),
        g3 = project(9, 0, 9, viewAngle), g4 = project(-9, 0, 9, viewAngle);
  poly([g1, g2, g3, g4], env.ground);
  poly([g4, g3, { x: g3.x, y: H }, { x: g4.x, y: H }], shade(env.ground, 0.88));

  // shadows + objects, far to near
  const sorted = items.slice().sort((a, b) =>
    project(a.position[0], 0, a.position[2], viewAngle).depth -
    project(b.position[0], 0, b.position[2], viewAngle).depth);
  for (const item of sorted) {
    const base = project(item.position[0], item.position[1], item.position[2], viewAngle);
    ellipse(base.x, base.y + 4, 1.5 * S * item.scale, 0.42 * S * item.scale, "rgba(0,0,0,0.16)");
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    const parts = item.parts.slice().sort((a, b) => (a.z + a.x) - (b.z + b.x));
    for (const part of parts) {
      const center = drawPart(item, part);
      const reach = Math.max(part.w || 0, part.h || 0, (part.r || 0) * 2) * S * item.scale * 0.75;
      minX = Math.min(minX, center.x - reach); maxX = Math.max(maxX, center.x + reach);
      minY = Math.min(minY, center.y - reach); maxY = Math.max(maxY, center.y + reach);
    }
    item.bounds = { minX, minY, maxX, maxY };
    if (item === selected) {
      ctx.save();
      ctx.strokeStyle = "#7c3aed";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(minX - 6, minY - 6, maxX - minX + 12, maxY - minY + 12);
      ctx.restore();
    }
  }
  document.body.dataset.ready = "1";
  const loading = document.getElementById("stage-loading");
  if (loading) loading.remove();
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  W = w; H = h;
  S = Math.min(w, h) / 13 * zoom;
  CX = w / 2; CY = h * 0.58;
  draw();
}
window.addEventListener("resize", resize);

// ---------- Create / edit ----------
function buildFromPrompt(prompt) {
  const plan = planScene(prompt);
  items = [];
  selected = null;
  currentEnv = plan.environment;
  plan.items.forEach(createItem);
  currentTitle = plan.title;
  select(null);
  draw();
  $("status").textContent = "✨ Created: " + plan.title + ". Tap any object to edit it.";
}

function select(item) {
  selected = item;
  if (!item) {
    $("editor").classList.add("hidden");
    $("selected-name").textContent = "Tap an object in the scene to edit it.";
  } else {
    $("editor").classList.remove("hidden");
    $("selected-name").textContent = "Editing: " + (NAMES[item.kind] || "Object");
    $("edit-color").value = item.color;
    $("edit-x").value = item.position[0];
    $("edit-y").value = item.position[1];
    $("edit-z").value = item.position[2];
    $("edit-scale").value = item.scale;
    $("edit-rotate").value = ((item.rotationY % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  }
  draw();
}

let drag = null;
canvas.addEventListener("pointerdown", e => {
  drag = { x: e.clientX, y: e.clientY, angle: viewAngle, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", e => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 6) drag.moved = true;
  if (drag.moved) {
    viewAngle = drag.angle + dx * 0.01;
    draw();
  }
});
canvas.addEventListener("pointerup", e => {
  if (!drag) return;
  const wasDrag = drag.moved;
  drag = null;
  if (wasDrag) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  const hit = items.slice().reverse().find(item => item.bounds &&
    x >= item.bounds.minX && x <= item.bounds.maxX &&
    y >= item.bounds.minY && y <= item.bounds.maxY);
  select(hit || null);
});
canvas.addEventListener("wheel", e => {
  e.preventDefault();
  zoom = Math.min(2.2, Math.max(0.55, zoom * (e.deltaY < 0 ? 1.1 : 0.9)));
  resize();
}, { passive: false });

$("rotate-left").onclick = () => { viewAngle -= 0.45; draw(); };
$("rotate-right").onclick = () => { viewAngle += 0.45; draw(); };
$("zoom-in").onclick = () => { zoom = Math.min(2.2, zoom * 1.2); resize(); };
$("zoom-out").onclick = () => { zoom = Math.max(0.55, zoom / 1.2); resize(); };

$("edit-color").addEventListener("input", e => {
  if (!selected) return;
  selected.color = e.target.value;
  selected.parts.forEach(p => { if (p.main) p.color = e.target.value; });
  draw();
});
[["edit-x", v => selected.position[0] = v],
 ["edit-y", v => selected.position[1] = v],
 ["edit-z", v => selected.position[2] = v],
 ["edit-scale", v => selected.scale = v],
 ["edit-rotate", v => selected.rotationY = v]].forEach(([id, apply]) => {
  $(id).addEventListener("input", e => {
    if (!selected) return;
    apply(parseFloat(e.target.value));
    draw();
  });
});
$("duplicate").onclick = () => {
  if (!selected) return;
  select(createItem({
    kind: selected.kind, color: selected.color, variant: selected.variant,
    position: [selected.position[0] + 1.6, selected.position[1], selected.position[2] + 0.6],
    scale: selected.scale, rotationY: selected.rotationY,
  }));
};
$("remove").onclick = () => {
  if (!selected) return;
  items = items.filter(i => i !== selected);
  select(null);
  $("status").textContent = "Deleted. Your design is still yours to keep editing.";
};

// ---------- Buttons ----------
const ADDABLE = ["house", "tree", "car", "robot", "rocket", "castle", "flower",
  "lamp", "chair", "table", "cube", "ball", "coneShape", "cylinderShape"];
ADDABLE.forEach(kind => {
  const b = document.createElement("button");
  b.textContent = "+ " + NAMES[kind];
  b.onclick = () => select(createItem({
    kind, color: $("edit-color").value,
    position: [(Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 4],
    scale: 1, rotationY: 0.35, variant: Math.floor(Math.random() * 4),
  }));
  $("add-buttons").appendChild(b);
});
[["day", "☀️ Day"], ["sunset", "🌇 Sunset"], ["night", "🌙 Night"],
 ["space", "🚀 Space"], ["snow", "❄️ Snow"], ["desert", "🏜 Desert"]].forEach(([name, label]) => {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = () => { currentEnv = name; draw(); };
  $("env-buttons").appendChild(b);
});
const EXAMPLES = [
  "a red castle at night with trees", "a rocket in space", "a city at sunset",
  "a robot in a garden", "a lighthouse on an island", "a snowman in winter",
  "a pyramid in the desert", "a windmill with flowers",
];
EXAMPLES.forEach(ex => {
  const b = document.createElement("button");
  b.textContent = ex;
  b.onclick = () => { $("prompt").value = ex; buildFromPrompt(ex); };
  $("examples").appendChild(b);
});
$("create").onclick = () => buildFromPrompt($("prompt").value);
$("prompt").addEventListener("keydown", e => {
  if (e.key === "Enter") buildFromPrompt($("prompt").value);
});
$("surprise").onclick = () => {
  const ex = EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)];
  $("prompt").value = ex;
  buildFromPrompt(ex);
};

// ---------- Save / open ----------
function download(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const fileBase = () =>
  currentTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "imagine3d";

$("save-png").onclick = () => {
  const keep = selected;
  selected = null;
  draw();
  canvas.toBlob(blob => {
    download(blob, fileBase() + ".png");
    $("status").textContent = "📷 Picture downloaded.";
    selected = keep;
    draw();
  });
};
$("save-json").onclick = () => {
  const data = {
    app: "imagine3d", version: 1, title: currentTitle, environment: currentEnv,
    items: items.map(i => ({
      kind: i.kind, color: i.color, variant: i.variant,
      position: i.position, scale: i.scale, rotationY: i.rotationY,
    })),
  };
  download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    fileBase() + ".imagine3d.json");
  $("status").textContent = "Design file saved — open it here anytime to keep editing.";
};
$("load-json").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  file.text().then(text => {
    const data = JSON.parse(text);
    if (data.app !== "imagine3d" || !Array.isArray(data.items)) throw new Error("bad file");
    items = [];
    selected = null;
    currentEnv = data.environment || "day";
    currentTitle = data.title || "My imagination";
    data.items.slice(0, 200).forEach(createItem);
    select(null);
    $("status").textContent = "Opened: " + currentTitle + ". Keep editing!";
  }).catch(() => {
    $("status").textContent = "⚠️ That file isn't an Imagine3D design file.";
  });
  e.target.value = "";
});

buildFromPrompt($("prompt").value);
resize();
