import * as THREE from "./lib/three.module.min.js";
import { OrbitControls } from "./lib/OrbitControls.js";

const { planScene, ENVIRONMENTS } = window.Imagine3DGenerator;
const $ = id => document.getElementById(id);

// ---------- Scene ----------
const stage = $("stage");
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
camera.position.set(9, 6.5, 11);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.4, 0);
controls.maxPolarAngle = Math.PI / 2.05;
controls.minDistance = 4;
controls.maxDistance = 40;

const hemi = new THREE.HemisphereLight(0xffffff, 0x446644, 0.95);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffffff, 1.6);
sunLight.position.set(8, 14, 6);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
scene.add(sunLight);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(16, 36),
  new THREE.MeshStandardMaterial({ color: "#7ec850", roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const sunBall = new THREE.Mesh(
  new THREE.SphereGeometry(1.1, 18, 14),
  new THREE.MeshBasicMaterial({ color: "#fff3b0" })
);
sunBall.position.set(-11, 9, -14);
scene.add(sunBall);

let stars = null;
function makeStars() {
  const geo = new THREE.BufferGeometry();
  const pos = [];
  for (let i = 0; i < 400; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI * 0.48, r = 60;
    pos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r + 2, Math.sin(a) * Math.cos(e) * r);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35 }));
}

let currentEnv = "day";
function setEnvironment(name) {
  const env = ENVIRONMENTS[name] || ENVIRONMENTS.day;
  currentEnv = name;
  scene.background = new THREE.Color(env.sky);
  scene.fog = new THREE.Fog(env.sky, 30, 80);
  ground.material.color.set(env.ground);
  sunBall.material.color.set(env.sun);
  sunBall.position.y = name === "sunset" ? 3.2 : 9;
  hemi.intensity = (name === "night" || name === "space") ? 0.45 : 0.95;
  sunLight.intensity = (name === "night" || name === "space") ? 0.55 : 1.6;
  if (stars) { scene.remove(stars); stars = null; }
  if (env.stars) { stars = makeStars(); scene.add(stars); }
}

// ---------- Building blocks ----------
const design = new THREE.Group();
scene.add(design);
let selected = null;
const spinners = [];
let selectionBox = null;

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...opts });
}
function part(group, geo, color, x, y, z, opts = {}) {
  const mesh = new THREE.Mesh(geo, mat(color, opts.material));
  mesh.position.set(x, y, z);
  if (opts.rotation) mesh.rotation.set(...opts.rotation);
  if (opts.scale) mesh.scale.set(...opts.scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.main = !!opts.main;
  group.add(mesh);
  return mesh;
}
const box = (g, w, h, d, c, x, y, z, o) => part(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
const sphere = (g, r, c, x, y, z, o) => part(g, new THREE.SphereGeometry(r, 18, 12), c, x, y, z, o);
const cyl = (g, rt, rb, h, c, x, y, z, o) => part(g, new THREE.CylinderGeometry(rt, rb, h, 16), c, x, y, z, o);
const cone = (g, r, h, c, x, y, z, o) => part(g, new THREE.ConeGeometry(r, h, (o && o.segments) || 18), c, x, y, z, o);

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
    const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 1.9), new THREE.Vector2(1.25, 0.15)]);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape),
      new THREE.MeshStandardMaterial({ color: "#ffffff", side: THREE.DoubleSide }));
    sail.position.set(-0.12, 1.05, 0.03); sail.castShadow = true; g.add(sail);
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
    const blades = new THREE.Group();
    blades.position.set(0, 2.75, 0.95);
    for (let i = 0; i < 4; i++) {
      const b = box(blades, 0.32, 1.7, 0.06, "#ffffff", 0, 0.95, 0);
      const holder = new THREE.Group();
      holder.rotation.z = i * Math.PI / 2 + 0.4;
      blades.remove(b); holder.add(b); blades.add(holder);
    }
    sphere(blades, 0.2, "#6b4226", 0, 0, 0.05);
    g.add(blades);
    g.userData.spin = blades;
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
    else part(g, new THREE.TorusGeometry(0.75, 0.3, 12, 24), c, 0, 1.25, 0, { main: true, rotation: [0.5, 0.4, 0] });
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

function createItem(item) {
  const group = new THREE.Group();
  (BUILDERS[item.kind] || BUILDERS.abstract)(group, item.color, item.variant || 0);
  group.position.set(...item.position);
  group.scale.setScalar(item.scale || 1);
  group.rotation.y = item.rotationY || 0;
  group.userData = { ...group.userData, ...item, isDesignItem: true };
  group.traverse(o => { o.userData.root = group; });
  if (group.userData.spin) spinners.push(group.userData.spin);
  design.add(group);
  return group;
}

function clearDesign() {
  select(null);
  spinners.length = 0;
  while (design.children.length) design.remove(design.children[0]);
}

let currentTitle = "My imagination";
function buildFromPrompt(prompt) {
  const plan = planScene(prompt);
  clearDesign();
  setEnvironment(plan.environment);
  plan.items.forEach(createItem);
  currentTitle = plan.title;
  $("status").textContent = `✨ Created: ${plan.title}. Tap any object to edit it.`;
}

// ---------- Editing ----------
function select(group) {
  selected = group;
  if (selectionBox) { scene.remove(selectionBox); selectionBox = null; }
  if (!group) {
    $("editor").classList.add("hidden");
    $("selected-name").textContent = "Tap an object in the scene to edit it.";
    return;
  }
  selectionBox = new THREE.BoxHelper(group, 0x7c3aed);
  scene.add(selectionBox);
  $("editor").classList.remove("hidden");
  $("selected-name").textContent = "Editing: " + (NAMES[group.userData.kind] || "Object");
  $("edit-color").value = group.userData.color;
  $("edit-x").value = group.position.x;
  $("edit-y").value = group.position.y;
  $("edit-z").value = group.position.z;
  $("edit-scale").value = group.scale.x;
  $("edit-rotate").value = ((group.rotation.y % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}
function refreshSelectionBox() {
  if (selected && selectionBox) selectionBox.update(selected);
}

const raycaster = new THREE.Raycaster();
let downAt = null;
renderer.domElement.addEventListener("pointerdown", e => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener("pointerup", e => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  downAt = null;
  if (moved > 6) return; // it was a camera drag, not a tap
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(design.children, true);
  select(hits.length ? hits[0].object.userData.root : null);
});

$("edit-color").addEventListener("input", e => {
  if (!selected) return;
  selected.userData.color = e.target.value;
  selected.traverse(o => {
    if (o.isMesh && o.userData.main) {
      o.material = o.material.clone();
      o.material.color.set(e.target.value);
      if (o.material.emissive && o.material.emissiveIntensity > 0) o.material.emissive.set(e.target.value);
    }
  });
});
for (const [id, apply] of [
  ["edit-x", v => selected.position.x = v],
  ["edit-y", v => selected.position.y = v],
  ["edit-z", v => selected.position.z = v],
  ["edit-scale", v => selected.scale.setScalar(v)],
  ["edit-rotate", v => selected.rotation.y = v],
]) {
  $(id).addEventListener("input", e => {
    if (!selected) return;
    apply(parseFloat(e.target.value));
    refreshSelectionBox();
  });
}
$("duplicate").onclick = () => {
  if (!selected) return;
  const copy = createItem({
    ...selected.userData,
    position: [selected.position.x + 1.6, selected.position.y, selected.position.z + 0.6],
    scale: selected.scale.x, rotationY: selected.rotation.y,
  });
  select(copy);
};
$("remove").onclick = () => {
  if (!selected) return;
  design.remove(selected);
  select(null);
  $("status").textContent = "Deleted. Your design is still yours to keep editing.";
};

// ---------- Add buttons / environments / examples ----------
const ADDABLE = ["house", "tree", "car", "robot", "rocket", "castle", "flower",
  "lamp", "chair", "table", "cube", "ball", "coneShape", "cylinderShape"];
for (const kind of ADDABLE) {
  const b = document.createElement("button");
  b.textContent = "+ " + NAMES[kind];
  b.onclick = () => {
    const item = createItem({
      kind, color: $("edit-color").value,
      position: [(Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 4],
      scale: 1, rotationY: 0.35, variant: Math.floor(Math.random() * 4),
    });
    select(item);
  };
  $("add-buttons").appendChild(b);
}
for (const [name, label] of [["day", "☀️ Day"], ["sunset", "🌇 Sunset"], ["night", "🌙 Night"],
                             ["space", "🚀 Space"], ["snow", "❄️ Snow"], ["desert", "🏜 Desert"]]) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = () => setEnvironment(name);
  $("env-buttons").appendChild(b);
}
const EXAMPLES = [
  "a red castle at night with trees", "a rocket in space", "a city at sunset",
  "a robot in a garden", "a lighthouse on an island", "a snowman in winter",
  "a pyramid in the desert", "a windmill with flowers",
];
for (const ex of EXAMPLES) {
  const b = document.createElement("button");
  b.textContent = ex;
  b.onclick = () => { $("prompt").value = ex; buildFromPrompt(ex); };
  $("examples").appendChild(b);
}
$("create").onclick = () => buildFromPrompt($("prompt").value);
$("prompt").addEventListener("keydown", e => { if (e.key === "Enter") buildFromPrompt($("prompt").value); });
$("surprise").onclick = () => {
  const ex = EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)];
  $("prompt").value = ex;
  buildFromPrompt(ex);
};

// ---------- Save / load ----------
function download(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const fileBase = () => currentTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "imagine3d";

$("save-png").onclick = () => {
  select(null);
  renderer.render(scene, camera);
  renderer.domElement.toBlob(blob => {
    download(blob, fileBase() + ".png");
    $("status").textContent = "📷 Picture downloaded.";
  });
};
$("save-glb").onclick = async () => {
  select(null);
  $("status").textContent = "Preparing your 3D file…";
  if (!window.THREE.GLTFExporter) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "lib/GLTFExporter.global.js?v=4";
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  new THREE.GLTFExporter().parse(design,
    result => {
      download(new Blob([result], { type: "model/gltf-binary" }), fileBase() + ".glb");
      $("status").textContent = "🧊 3D file (.glb) downloaded — open it in any 3D viewer or game engine.";
    },
    () => { $("status").textContent = "⚠️ Could not export the 3D file. Try the picture download."; },
    { binary: true });
};
$("save-json").onclick = () => {
  const data = {
    app: "imagine3d", version: 1, title: currentTitle, environment: currentEnv,
    items: design.children.map(g => ({
      kind: g.userData.kind, color: g.userData.color, variant: g.userData.variant || 0,
      position: [g.position.x, g.position.y, g.position.z],
      scale: g.scale.x, rotationY: g.rotation.y,
    })),
  };
  download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    fileBase() + ".imagine3d.json");
  $("status").textContent = "Design file saved — open it here anytime to keep editing.";
};
$("load-json").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== "imagine3d" || !Array.isArray(data.items)) throw new Error("not a design file");
    clearDesign();
    setEnvironment(data.environment || "day");
    currentTitle = data.title || "My imagination";
    data.items.slice(0, 200).forEach(createItem);
    $("status").textContent = `Opened: ${currentTitle}. Keep editing!`;
  } catch {
    $("status").textContent = "⚠️ That file isn't an Imagine3D design file.";
  }
  e.target.value = "";
});

// ---------- Render loop / resize ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  for (const s of spinners) s.rotation.z = t * 0.7;
  controls.update();
  renderer.render(scene, camera);
  if (!document.body.dataset.ready) {
    document.body.dataset.ready = "1";
    const loading = document.getElementById("stage-loading");
    if (loading) loading.remove();
  }
}
buildFromPrompt($("prompt").value);
animate();
