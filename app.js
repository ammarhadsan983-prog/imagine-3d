"use strict";
/*
 * Imagine3D — a professional little 3D studio in the browser.
 * Real-time WebGL rendering with soft shadows, gradient skies, clouds,
 * stars and detailed low-poly models built from the visitor's words.
 * Everything runs on the visitor's device: no account, no upload.
 */
const { planScene } = window.Imagine3DGenerator;
const $ = id => document.getElementById(id);
const stage = $("stage");

// ---------- Renderer / scene / camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 200);
camera.position.set(11, 7, 13);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.05, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 5;
controls.maxDistance = 34;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.7;

const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x4a6a3e, 0.5);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffffff, 1.15);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -14; sunLight.shadow.camera.right = 14;
sunLight.shadow.camera.top = 14; sunLight.shadow.camera.bottom = -14;
sunLight.shadow.camera.far = 60;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0xffffff, 0.07));

// Soft studio reflections so metal/glass look real, not flat.
(function addReflections() {
  try {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 32;
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, "#bcd6ea"); g.addColorStop(1, "#5d6b52");
    x.fillStyle = g; x.fillRect(0, 0, 64, 32);
    x.fillStyle = "#fff6dd"; x.beginPath(); x.arc(46, 8, 6, 0, Math.PI * 2); x.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(tex).texture;
  } catch (e) { /* reflections are a bonus, never block the studio */ }
})();

const itemsGroup = new THREE.Group();
scene.add(itemsGroup);
let envGroup = new THREE.Group();
scene.add(envGroup);

let items = [];
let selected = null;
let selectionBox = null;
let currentEnv = "day";
let currentTitle = "My imagination";
let clouds = [];
let spinners = [];
let flames = [];
let introStart = performance.now();
let introFrom = camera.position.clone();
const introTo = new THREE.Vector3(5.9, 3.15, 7.3);
let introDone = false;

// ---------- Materials & geometry (cached: fast creation, low memory) ----------
const textureCache = new Map();
function makeTexture(name) {
  if (textureCache.has(name)) return textureCache.get(name);
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  let seed = 987654321;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const gray = (lo, hi) => { const v = Math.round(lo + rand() * (hi - lo)); return "rgb(" + v + "," + v + "," + v + ")"; };
  x.fillStyle = "#d9d9d9"; x.fillRect(0, 0, 256, 256);
  if (name === "brick") {
    x.fillStyle = "#8f887e"; x.fillRect(0, 0, 256, 256);
    const bh = 21, bw = 62;
    for (let row = 0; row * bh < 256; row++) {
      const off = row % 2 ? -bw / 2 : 0;
      for (let col = -1; col * bw < 256; col++) {
        x.fillStyle = gray(150, 225);
        x.fillRect(off + col * bw + 2, row * bh + 2, bw - 4, bh - 4);
        x.fillStyle = "rgba(0,0,0,0.12)";
        x.fillRect(off + col * bw + 2, row * bh + bh - 6, bw - 4, 3);
      }
    }
  } else if (name === "stone") {
    x.fillStyle = "#7e7a72"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      x.fillStyle = gray(130, 220);
      const w = 28 + rand() * 55, h = 18 + rand() * 34;
      x.beginPath();
      x.ellipse(rand() * 256, rand() * 256, w / 2, h / 2, rand() * 0.6, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = "rgba(70,66,60,0.55)"; x.lineWidth = 2; x.stroke();
    }
  } else if (name === "wood" || name === "bark") {
    x.fillStyle = name === "bark" ? "#c9c2b8" : "#d8d2c8"; x.fillRect(0, 0, 256, 256);
    const planks = name === "bark" ? 14 : 5;
    for (let i = 0; i < planks; i++) {
      x.fillStyle = gray(175, 228);
      x.fillRect(i * 256 / planks, 0, 256 / planks - 2, 256);
    }
    for (let i = 0; i < 260; i++) {
      x.strokeStyle = "rgba(80,70,60," + (0.08 + rand() * 0.22) + ")";
      x.lineWidth = 1 + rand() * 1.6;
      const gx = rand() * 256;
      x.beginPath(); x.moveTo(gx, 0);
      x.bezierCurveTo(gx + (rand() - 0.5) * 14, 85, gx + (rand() - 0.5) * 14, 170, gx, 256);
      x.stroke();
    }
  } else if (name === "roof") {
    x.fillStyle = "#c7c7c7"; x.fillRect(0, 0, 256, 256);
    const rh = 32, rw = 32;
    for (let row = 0; row * rh < 256 + rh; row++) {
      const off = row % 2 ? -rw / 2 : 0;
      for (let col = -1; col * rw < 256; col++) {
        x.fillStyle = gray(170, 225);
        x.beginPath();
        x.arc(off + col * rw + rw / 2, row * rh, rw / 2 - 1, 0, Math.PI);
        x.fill();
        x.strokeStyle = "rgba(60,55,50,0.5)"; x.stroke();
      }
    }
  } else if (name === "leaf") {
    x.fillStyle = "#9aa39a"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) {
      x.fillStyle = gray(120, 245);
      x.save();
      x.translate(rand() * 256, rand() * 256);
      x.rotate(rand() * Math.PI);
      x.beginPath(); x.ellipse(0, 0, 5 + rand() * 7, 2.5 + rand() * 3.5, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
  } else if (name === "grass" || name === "sand" || name === "snow" || name === "plaster") {
    x.fillStyle = name === "plaster" ? "#e3e0da" : "#d5d5d5"; x.fillRect(0, 0, 256, 256);
    const n = name === "grass" ? 5200 : 2600;
    for (let i = 0; i < n; i++) {
      x.fillStyle = gray(name === "snow" ? 215 : 140, 250);
      if (name === "grass") x.fillRect(rand() * 256, rand() * 256, 1.6, 4 + rand() * 6);
      else x.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
    if (name === "plaster") for (let i = 0; i < 26; i++) {
      x.fillStyle = "rgba(120,112,100,0.10)";
      x.beginPath(); x.ellipse(rand() * 256, rand() * 256, 18 + rand() * 42, 10 + rand() * 24, rand(), 0, Math.PI * 2); x.fill();
    }
  } else if (name === "pcb") {
    x.fillStyle = "#14532d"; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = "rgba(74,222,128,0.75)"; x.lineWidth = 3;
    for (let i = 0; i < 46; i++) {
      let px = rand() * 256, py = rand() * 256;
      x.beginPath(); x.moveTo(px, py);
      for (let j = 0; j < 3; j++) {
        if (rand() > 0.5) px += (rand() - 0.5) * 150; else py += (rand() - 0.5) * 150;
        x.lineTo(px, py);
      }
      x.stroke();
      x.fillStyle = "#d4af37"; x.beginPath(); x.arc(px, py, 4, 0, Math.PI * 2); x.fill();
    }
    x.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 22; i++) x.fillRect(rand() * 240, rand() * 250, 12 + rand() * 22, 3);
  } else if (name === "solar") {
    x.fillStyle = "#12294d"; x.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
      const gx = c * 64 + 3, gy = r * 43 + 3;
      const grad = x.createLinearGradient(gx, gy, gx + 58, gy + 37);
      grad.addColorStop(0, "#2b5ea7"); grad.addColorStop(0.5, "#173a6e"); grad.addColorStop(1, "#0e2650");
      x.fillStyle = grad; x.fillRect(gx, gy, 58, 37);
      x.strokeStyle = "rgba(190,215,245,0.8)"; x.lineWidth = 1;
      for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(gx + i * 14.5, gy); x.lineTo(gx + i * 14.5, gy + 37); x.stroke(); }
    }
  } else if (name === "brushed") {
    x.fillStyle = "#cfd4da"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      x.strokeStyle = "rgba(110,118,128," + (0.08 + rand() * 0.25) + ")";
      x.lineWidth = 1;
      const by = rand() * 256;
      x.beginPath(); x.moveTo(0, by); x.lineTo(256, by + (rand() - 0.5) * 4); x.stroke();
    }
  } else if (name === "concrete" || name === "metal") {
    x.fillStyle = "#dcdcdc"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) { x.fillStyle = gray(180, 240); x.fillRect(rand() * 256, rand() * 256, 2, 2); }
    x.strokeStyle = "rgba(90,90,90,0.55)"; x.lineWidth = 2;
    if (name === "concrete") { x.beginPath(); x.moveTo(0, 128); x.lineTo(256, 128); x.moveTo(128, 0); x.lineTo(128, 256); x.stroke(); }
    else for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = 4;
  textureCache.set(name, tex);
  return tex;
}

let currentKind = "";
function textureFor(color, o) {
  if (o && o.texture) return o.texture;
  const c = String(color).toLowerCase();
  if (o && o.emissive) return null;
  if (c === "#ffe9a3" || c === "#bfe3ff" || c === "#7dd3fc") return null; // glass
  switch (currentKind) {
    case "house": return o && o.main ? "plaster" : (c === "#b5523c" ? "roof" : c === "#6b4226" ? "wood" : "plaster");
    case "castle": case "tower": return c === "#7c3aed" ? "roof" : "stone";
    case "tree": return c === "#7a4a21" ? "bark" : "leaf";
    case "mountain": return c === "#ffffff" ? "snow" : "stone";
    case "building": return "concrete";
    case "car": case "rocket": case "robot": case "plane": case "lamp": return "metal";
    case "gear": case "motor": case "turbine": case "robotArm": return "brushed";
    case "circuit": return "pcb";
    case "solarPanel": return "solar";
    case "bridge": case "boat": case "chair": case "table": case "windmill": return "wood";
    case "lighthouse": return "plaster";
    case "pyramid": return "stone";
    case "island": return c === "#2a9d4a" ? "leaf" : c === "#7a4a21" ? "bark" : "sand";
    case "snowman": return "snow";
    case "flower": return "leaf";
    default: return null;
  }
}

const materialCache = new Map();
function materialFor(color, o) {
  o = o || {};
  const texName = textureFor(color, o);
  const repeat = o.repeat || (texName === "grass" ? 30 : texName === "sand" || texName === "snow" ? 18 : 3);
  const key = [color, o.emissive || "", o.emissiveIntensity || 0,
               o.roughness != null ? o.roughness : 0.82,
               o.metalness || 0, o.flat ? 1 : 0, o.opacity != null ? o.opacity : 1,
               texName || "", repeat].join("|");
  if (!materialCache.has(key)) {
    let map = null;
    if (texName) {
      map = makeTexture(texName).clone();
      map.needsUpdate = true;
      map.repeat.set(repeat, repeat);
    }
    materialCache.set(key, new THREE.MeshStandardMaterial({
      color,
      map,
      bumpMap: map,
      bumpScale: texName ? 0.09 : 0,
      roughness: o.roughness != null ? o.roughness : 0.82,
      metalness: o.metalness || 0.02,
      flatShading: !!o.flat,
      emissive: o.emissive || "#000000",
      emissiveIntensity: o.emissiveIntensity || 0,
      transparent: o.opacity != null && o.opacity < 1,
      opacity: o.opacity != null ? o.opacity : 1,
    }));
  }
  return materialCache.get(key);
}
const geometryCache = new Map();
function geometryFor(key, make) {
  if (!geometryCache.has(key)) geometryCache.set(key, make());
  return geometryCache.get(key);
}

function part(g, geo, color, x, y, z, o) {
  o = o || {};
  const m = new THREE.Mesh(geo, materialFor(color, o.material));
  m.position.set(x, y, z);
  if (o.rotation) m.rotation.set(o.rotation[0], o.rotation[1], o.rotation[2]);
  if (o.scale) m.scale.set(o.scale[0], o.scale[1], o.scale[2]);
  m.castShadow = o.shadow !== false;
  m.receiveShadow = true;
  m.userData.main = !!o.main;
  m.userData.matOpts = o.material || {};
  m.userData.kind = currentKind;
  g.add(m);
  return m;
}
function box(g, w, h, d, color, x, y, z, o) {
  return part(g, geometryFor("b" + [w, h, d].join(","), () => new THREE.BoxGeometry(w, h, d)),
              color, x, y, z, o);
}
function sphere(g, r, color, x, y, z, o) {
  const leafy = currentKind === "tree" && String(color).toLowerCase() !== "#7a4a21" &&
                !(o && o.material && o.material.emissive);
  if (leafy) {
    return part(g, geometryFor("leaf" + r, () => {
      const geo = new THREE.IcosahedronGeometry(r, 2);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const n = 1 + (Math.sin(v.x * 12.9 + v.y * 7.7 + v.z * 9.3) * 0.5 +
                       Math.sin(v.x * 4.1 - v.z * 6.3) * 0.5) * 0.16;
        v.multiplyScalar(n);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      return geo;
    }), color, x, y, z, o);
  }
  return part(g, geometryFor("s" + r, () => new THREE.SphereGeometry(r, 28, 20)),
              color, x, y, z, o);
}
function gableRoof(g, w, h, d, color, x, y, z, o) {
  const hw = w / 2, hd = d / 2;
  const verts = [
    // front triangle, back triangle
    -hw,0,hd,  hw,0,hd,  0,h,hd,
     hw,0,-hd, -hw,0,-hd, 0,h,-hd,
    // left slope, right slope
    -hw,0,-hd, -hw,0,hd, 0,h,hd,  -hw,0,-hd, 0,h,hd, 0,h,-hd,
     hw,0,hd,   hw,0,-hd, 0,h,-hd,  hw,0,hd,  0,h,-hd, 0,h,hd,
    // underside
    -hw,0,-hd, hw,0,-hd, hw,0,hd,  -hw,0,-hd, hw,0,hd, -hw,0,hd,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(verts), 3));
  const uv = [];
  for (let i = 0; i < verts.length / 3; i++) uv.push((verts[i*3] + hw) / w * 2, (verts[i*3+1] + verts[i*3+2]) / d * 2);
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.computeVertexNormals();
  return part(g, geo, color, x, y, z, o);
}
function cyl(g, rt, rb, h, color, x, y, z, o) {
  return part(g, geometryFor("c" + [rt, rb, h].join(","),
              () => new THREE.CylinderGeometry(rt, rb, h, 24)), color, x, y, z, o);
}
function cone(g, r, h, color, x, y, z, o) {
  o = o || {};
  const seg = o.segments || 24;
  const opts = Object.assign({}, o, { material: Object.assign({ flat: seg <= 8 }, o.material) });
  return part(g, geometryFor("k" + [r, h, seg].join(","),
              () => new THREE.ConeGeometry(r, h, seg)), color, x, y, z, opts);
}

// One toothed gear (disc + teeth + hub + lightening holes), facing +z.
function makeGear(parent, r, teeth, color, x, y, z, speed) {
  const steel = { material: { metalness: 0.85, roughness: 0.32 } };
  const gear = new THREE.Group();
  gear.position.set(x, y, z);
  cyl(gear, r, r, 0.34, color, 0, 0, 0, Object.assign({ main: true, rotation: [Math.PI / 2, 0, 0] }, steel));
  for (let i = 0; i < teeth; i++) {
    const a = i * Math.PI * 2 / teeth;
    box(gear, r * 0.24, r * 0.3, 0.34, color,
        Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08, 0,
        Object.assign({ main: true, rotation: [0, 0, a - Math.PI / 2] }, steel));
  }
  cyl(gear, r * 0.3, r * 0.3, 0.5, "#6b7280", 0, 0, 0,
      { rotation: [Math.PI / 2, 0, 0], material: { metalness: 0.9, roughness: 0.25 } });
  cyl(gear, r * 0.13, r * 0.13, 0.62, "#333a45", 0, 0, 0,
      { rotation: [Math.PI / 2, 0, 0], material: { metalness: 0.9, roughness: 0.3 } });
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5 + 0.4;
    cyl(gear, r * 0.16, r * 0.16, 0.4, "#2b2f36",
        Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0,
        { rotation: [Math.PI / 2, 0, 0], material: { metalness: 0.6, roughness: 0.5 } });
  }
  gear.userData.speed = speed;
  parent.add(gear);
  return gear;
}

const BUILDERS = {
  house(g, c) {
    box(g, 2.4, 1.6, 2, c, 0, 0.8, 0, { main: true });
    gableRoof(g, 2.85, 1.15, 2.45, "#8a4a38", 0, 1.6, 0);
    box(g, 2.5, 0.35, 2.1, "#9a6a55", 0, 0.18, 0, { material: { texture: "brick" } });
    box(g, 0.55, 1, 0.08, "#6b4226", 0, 0.5, 1.02);
    box(g, 0.5, 0.5, 0.08, "#ffe9a3", -0.7, 1, 1.02, { material: { emissive: "#ffca55", emissiveIntensity: 0.7 } });
    box(g, 0.5, 0.5, 0.08, "#ffe9a3", 0.7, 1, 1.02, { material: { emissive: "#ffca55", emissiveIntensity: 0.7 } });
    box(g, 0.35, 0.8, 0.35, "#9a9a9a", 0.8, 2.4, -0.4);
  },
  castle(g, c) {
    box(g, 3, 1.8, 2.4, c, 0, 0.9, 0, { main: true });
    for (const [x, z] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]]) {
      cyl(g, 0.45, 0.5, 2.8, c, x, 1.4, z);
      cone(g, 0.65, 0.9, "#3d475c", x, 3.25, z);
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
    cyl(g, 0.14, 0.3, 1.5, "#5d4230", 0, 0.75, 0);
    cyl(g, 0.07, 0.12, 0.9, "#5d4230", 0.35, 1.65, 0.1, { rotation: [0, 0, -0.6] });
    cyl(g, 0.06, 0.11, 0.85, "#5d4230", -0.32, 1.7, -0.08, { rotation: [0.2, 0, 0.65] });
    sphere(g, 1.05, c, 0, 2.45, 0, { main: true });
    sphere(g, 0.78, c, 0.75, 2.05, 0.3, { main: true });
    sphere(g, 0.72, c, -0.72, 2.15, -0.25, { main: true });
    sphere(g, 0.62, c, 0.1, 3.05, -0.35, { main: true });
    sphere(g, 0.09, "#8a3a32", 0.55, 2.2, 0.85);
    sphere(g, 0.09, "#8a3a32", -0.6, 2.6, 0.65);
    sphere(g, 0.09, "#8a3a32", 0.15, 1.9, 0.95);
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
      new THREE.MeshStandardMaterial({ color: "#ffffff", side: THREE.DoubleSide, roughness: 0.8 }));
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
      const holder = new THREE.Group();
      holder.rotation.z = i * Math.PI / 2 + 0.4;
      box(holder, 0.34, 1.7, 0.06, "#ffffff", 0, 0.95, 0);
      blades.add(holder);
    }
    sphere(blades, 0.2, "#6b4226", 0, 0, 0.06);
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
    cone(g, 1.05, 1.1, "#3d475c", 0, 4.35, 0);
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
  gear(g, c) {
    // Meshing gear pair on a steel stand — the big gear drives the small one.
    box(g, 3.4, 0.28, 1.5, "#3a4150", 0, 0.14, 0, { material: { metalness: 0.7, roughness: 0.45 } });
    box(g, 0.22, 1.7, 0.22, "#565f6e", -0.75, 1.05, -0.42, { material: { metalness: 0.8, roughness: 0.4 } });
    box(g, 0.22, 2.35, 0.22, "#565f6e", 1.05, 1.35, -0.42, { material: { metalness: 0.8, roughness: 0.4 } });
    const big = makeGear(g, 1.05, 14, c, -0.75, 1.95, 0, 0.55);
    const small = makeGear(g, 0.62, 10, "#c9973f", 1.05, 2.62, 0, -0.95);
    g.userData.spin = big;
    g.userData.spin2 = small;
  },
  motor(g, c) {
    const steel = { material: { metalness: 0.85, roughness: 0.32 } };
    const dark = { material: { metalness: 0.6, roughness: 0.5 } };
    box(g, 3.1, 0.24, 1.7, "#3a4150", 0, 0.12, 0, dark);
    box(g, 0.5, 0.55, 1.2, "#2f3642", -0.85, 0.5, 0, dark);
    box(g, 0.5, 0.55, 1.2, "#2f3642", 0.75, 0.5, 0, dark);
    // Finned stator body lying on its side.
    cyl(g, 0.88, 0.88, 2.1, c, -0.1, 1.55, 0,
        Object.assign({ main: true, rotation: [0, 0, Math.PI / 2] }, steel));
    for (let i = 0; i < 7; i++)
      part(g, new THREE.TorusGeometry(0.9, 0.055, 8, 32), c, -1.0 + i * 0.3, 1.55, 0,
           Object.assign({ main: true, rotation: [0, Math.PI / 2, 0] }, steel));
    cyl(g, 0.72, 0.88, 0.42, "#2f3642", -1.35, 1.55, 0,
        Object.assign({ rotation: [0, 0, Math.PI / 2] }, dark));
    cyl(g, 0.88, 0.72, 0.42, "#2f3642", 1.15, 1.55, 0,
        Object.assign({ rotation: [0, 0, Math.PI / 2] }, dark));
    // Copper windings peeking at the front bell, then the shaft.
    part(g, new THREE.TorusGeometry(0.5, 0.16, 10, 28), "#b87333", 1.38, 1.55, 0,
         { rotation: [0, Math.PI / 2, 0], material: { metalness: 0.9, roughness: 0.28 } });
    cyl(g, 0.13, 0.13, 0.85, "#d7dee8", 1.8, 1.55, 0,
        { rotation: [0, 0, Math.PI / 2], material: { metalness: 0.95, roughness: 0.18 } });
    box(g, 0.85, 0.5, 0.75, "#22262d", -0.25, 2.62, 0, dark);       // terminal box
    cyl(g, 0.09, 0.09, 0.3, "#11141a", 0.25, 2.95, 0, dark);        // cable gland
    box(g, 0.7, 0.42, 0.04, "#d8dde3", -0.1, 1.55, 0.9, steel);     // rating plate
  },
  circuit(g, c) {
    const plastic = { material: { roughness: 0.55, metalness: 0.1 } };
    box(g, 3.3, 0.16, 2.3, c, 0, 0.55, 0,
        { main: true, rotation: [-0.32, 0, 0], material: { roughness: 0.45, repeat: 1 } });
    const top = new THREE.Group();
    top.position.set(0, 0.63, 0); top.rotation.x = -0.32;
    g.add(top);
    box(top, 1.15, 0.2, 0.8, "#15181f", -0.75, 0.12, -0.35, plastic);   // main chip
    box(top, 0.8, 0.16, 0.55, "#1d2129", 0.75, 0.1, 0.45, plastic);
    box(top, 0.55, 0.14, 0.4, "#15181f", 0.95, 0.09, -0.6, plastic);
    for (let i = 0; i < 8; i++) {                                        // chip pins
      box(top, 0.09, 0.05, 0.16, "#d8dde3", -1.28, 0.05, -0.68 + i * 0.1,
          { material: { metalness: 0.95, roughness: 0.2 } });
      box(top, 0.09, 0.05, 0.16, "#d8dde3", -0.22, 0.05, -0.68 + i * 0.1,
          { material: { metalness: 0.95, roughness: 0.2 } });
    }
    for (const [x, z, col] of [[-1.25, 0.65, "#2456a6"], [-0.85, 0.7, "#15181f"],
                               [0.15, -0.75, "#2456a6"], [1.35, 0.15, "#15181f"]]) {
      cyl(top, 0.17, 0.17, 0.52, col, x, 0.3, z, plastic);               // capacitors
      cyl(top, 0.17, 0.17, 0.05, "#d8dde3", x, 0.58, z,
          { material: { metalness: 0.9, roughness: 0.25 } });
    }
    for (let i = 0; i < 5; i++)                                          // resistors
      cyl(top, 0.07, 0.07, 0.42, "#c9a86a", -0.35 + i * 0.3, 0.12, 0.85,
          { rotation: [0, 0, Math.PI / 2], material: { roughness: 0.5 } });
    sphere(top, 0.11, "#22c55e", 1.4, 0.16, -0.9,
           { material: { emissive: "#22c55e", emissiveIntensity: 1.4 } }); // power LED
    sphere(top, 0.11, "#e63946", 1.05, 0.16, -0.9,
           { material: { emissive: "#e63946", emissiveIntensity: 1.1 } });
    part(top, new THREE.TorusGeometry(0.3, 0.13, 10, 24), "#b87333", -1.3, 0.18, -0.75,
         { rotation: [Math.PI / 2, 0, 0], material: { metalness: 0.9, roughness: 0.3 } }); // inductor
    box(g, 3.5, 0.18, 2.5, "#262b34", 0, 0.09, 0, plastic);              // bench mat
  },
  solarPanel(g, c) {
    const frame = { material: { metalness: 0.85, roughness: 0.3 } };
    const panel = new THREE.Group();
    panel.position.set(0, 1.75, 0); panel.rotation.x = -0.5;
    g.add(panel);
    box(panel, 3.3, 2.2, 0.1, c, 0, 0, 0,
        { main: true, material: { roughness: 0.22, metalness: 0.35, repeat: 1 } });
    box(panel, 3.44, 0.1, 0.14, "#c8ced6", 0, 1.13, 0, frame);
    box(panel, 3.44, 0.1, 0.14, "#c8ced6", 0, -1.13, 0, frame);
    box(panel, 0.1, 2.3, 0.14, "#c8ced6", -1.69, 0, 0, frame);
    box(panel, 0.1, 2.3, 0.14, "#c8ced6", 1.69, 0, 0, frame);
    box(panel, 0.7, 0.5, 0.18, "#22262d", 0.6, -0.5, -0.14,
        { material: { roughness: 0.55 } });                              // junction box
    for (const x of [-1.25, 1.25]) {
      cyl(g, 0.09, 0.09, 1.7, "#8a919e", x, 0.85, 0.55,
          Object.assign({ rotation: [0.35, 0, 0] }, frame));
      cyl(g, 0.09, 0.09, 1.05, "#8a919e", x, 0.52, -0.75,
          Object.assign({ rotation: [-0.3, 0, 0] }, frame));
      box(g, 0.55, 0.14, 0.55, "#565f6e", x, 0.07, 0.85, frame);
      box(g, 0.55, 0.14, 0.55, "#565f6e", x, 0.07, -0.95, frame);
    }
    box(g, 2.7, 0.1, 0.1, "#8a919e", 0, 0.55, 0.72, frame);
  },
  turbine(g, c) {
    const steel = { material: { metalness: 0.55, roughness: 0.35 } };
    cyl(g, 0.85, 1.05, 0.35, "#9aa3b2", 0, 0.18, 0,
        { material: { texture: "concrete", roughness: 0.9 } });
    cyl(g, 0.22, 0.42, 4.3, c, 0, 2.45, 0, Object.assign({ main: true }, steel));
    box(g, 0.55, 0.9, 0.08, "#565f6e", 0, 0.85, 0.4, steel);            // access door
    const nacelle = cyl(g, 0.42, 0.42, 1.5, c, 0, 4.75, -0.35,
        Object.assign({ main: true, rotation: [Math.PI / 2, 0, 0] }, steel));
    nacelle.scale.set(1, 1, 1);
    const rotor = new THREE.Group();
    rotor.position.set(0, 4.75, 0.55);
    for (let i = 0; i < 3; i++) {
      const holder = new THREE.Group();
      holder.rotation.z = i * Math.PI * 2 / 3 + 0.5;
      box(holder, 0.3, 1.9, 0.07, "#f2f5f8", 0.12, 1.15, 0,
          Object.assign({ rotation: [0, 0.28, -0.1] }, steel));
      cone(holder, 0.15, 0.55, "#f2f5f8", 0.22, 2.3, 0,
           Object.assign({ rotation: [0, 0, -0.1], scale: [1, 1, 0.35] }, steel));
      rotor.add(holder);
    }
    sphere(rotor, 0.34, "#d8dde3", 0, 0, 0.12, Object.assign({ scale: [1, 1, 1.4] }, steel));
    rotor.userData.speed = 1.15;
    g.add(rotor);
    g.userData.spin = rotor;
  },
  robotArm(g, c) {
    const steel = { material: { metalness: 0.8, roughness: 0.32 } };
    const dark = { material: { metalness: 0.65, roughness: 0.42 } };
    cyl(g, 1.05, 1.2, 0.32, "#2f3642", 0, 0.16, 0, dark);
    cyl(g, 0.72, 0.85, 0.75, c, 0, 0.68, 0, Object.assign({ main: true }, steel));
    sphere(g, 0.52, "#2f3642", 0, 1.28, 0, dark);                        // shoulder joint
    const upper = box(g, 0.52, 1.9, 0.62, c, 0.42, 2.15, 0,
        Object.assign({ main: true, rotation: [0, 0, -0.42] }, steel));
    upper.userData.main = true;
    sphere(g, 0.44, "#2f3642", 0.82, 3.0, 0, dark);                      // elbow joint
    cyl(g, 0.3, 0.3, 0.78, "#b87333", 0.82, 3.0, 0,
        { rotation: [Math.PI / 2, 0, 0], material: { metalness: 0.9, roughness: 0.3 } });
    box(g, 1.65, 0.42, 0.5, c, 1.55, 3.32, 0,
        Object.assign({ main: true, rotation: [0, 0, 0.32] }, steel));  // forearm
    sphere(g, 0.34, "#2f3642", 2.28, 3.58, 0, dark);                     // wrist
    cyl(g, 0.16, 0.2, 0.5, "#565f6e", 2.55, 3.72, 0,
        Object.assign({ rotation: [0, 0, -1.1] }, steel));
    for (const dz of [-0.24, 0.24]) {                                    // gripper fingers
      box(g, 0.62, 0.13, 0.16, "#22262d", 2.95, 3.85, dz,
          Object.assign({ rotation: [0, dz > 0 ? -0.18 : 0.18, 0.25] }, dark));
      box(g, 0.13, 0.42, 0.16, "#22262d", 3.22, 3.68, dz * 0.72, dark);
    }
    box(g, 0.9, 0.65, 0.7, "#22262d", -1.35, 0.45, 0.55, dark);          // control box
    sphere(g, 0.09, "#22c55e", -1.35, 0.72, 0.93,
           { material: { emissive: "#22c55e", emissiveIntensity: 1.3 } });
    box(g, 0.55, 0.32, 0.04, "#0e2a3a", -1.35, 0.42, 0.92,
        { material: { emissive: "#155e75", emissiveIntensity: 0.8 } });
  },

  abstract(g, c, v) {
    if (v === 0) sphere(g, 0.85, c, 0, 1.15, 0, { main: true });
    else if (v === 1) box(g, 1.25, 1.25, 1.25, c, 0, 1.05, 0, { main: true, rotation: [0.4, 0.6, 0.2] });
    else if (v === 2) cone(g, 0.85, 2, c, 0, 1.25, 0, { main: true });
    else part(g, new THREE.TorusGeometry(0.75, 0.3, 14, 28), c, 0, 1.25, 0, { main: true, rotation: [0.5, 0.4, 0] });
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
  gear: "Gear system", motor: "Electric motor", circuit: "Circuit board",
  solarPanel: "Solar panel", turbine: "Wind turbine", robotArm: "Robot arm",
};

// Extra finishing details so models look crafted, not just stacked shapes.
function addDetails(g, kind, c) {
  const glow = { material: { emissive: "#ffca55", emissiveIntensity: 0.85 } };
  if (kind === "house") {
    sphere(g, 0.42, "#3d9b4f", -1.45, 0.35, 0.9); sphere(g, 0.34, "#2f8a43", 1.5, 0.3, 0.85);
    for (let i = 0; i < 4; i++) cyl(g, 0.3, 0.3, 0.07, "#d8cfc0", 0, 0.04, 1.6 + i * 0.62);
    box(g, 0.62, 0.08, 0.1, "#f3ede0", -0.7, 1.3, 1.03); box(g, 0.62, 0.08, 0.1, "#f3ede0", 0.7, 1.3, 1.03);
    box(g, 0.06, 0.52, 0.1, "#f3ede0", -0.7, 1, 1.04); box(g, 0.06, 0.52, 0.1, "#f3ede0", 0.7, 1, 1.04);
    box(g, 0.52, 0.06, 0.1, "#f3ede0", -0.7, 1, 1.04); box(g, 0.52, 0.06, 0.1, "#f3ede0", 0.7, 1, 1.04);
    sphere(g, 0.06, "#c9a44a", 0.18, 0.55, 1.08, { material: { metalness: 0.8, roughness: 0.3 } });
    cyl(g, 0.05, 0.05, 2.9, "#6b7280", 0, 2.78, 0, { rotation: [0, 0, Math.PI / 2], material: { metalness: 0.6, roughness: 0.45 } });
    box(g, 0.7, 0.1, 0.35, "#8a7a68", 0, 0.05, 1.2, { material: { texture: "stone" } });
  } else if (kind === "castle") {
    for (let x = -1.35; x <= 1.35; x += 0.54) {
      box(g, 0.34, 0.34, 0.22, c, x, 1.97, 1.12, { main: true });
      box(g, 0.34, 0.34, 0.22, c, x, 1.97, -1.12, { main: true });
    }
    for (const x of [-1.5, 1.5]) box(g, 0.24, 0.42, 0.08, "#ffe9a3", x, 2.1, 1.68, glow);
    for (const x of [-1.5, 1.5]) box(g, 0.1, 0.5, 0.08, "#2b2f36", x, 1.5, 1.68);
    cyl(g, 0.46, 0.46, 0.12, "#3a3128", 0, 1.28, 1.24, { rotation: [Math.PI / 2, 0, 0], material: { texture: "wood" } });
    for (const x of [-0.75, 0.75]) {
      cyl(g, 0.035, 0.05, 0.4, "#4a3a28", x, 1.35, 1.32);
      sphere(g, 0.15, "#ffb347", x, 1.64, 1.36, { material: { emissive: "#ff9a3c", emissiveIntensity: 2.2 } });
    }
    box(g, 0.34, 0.8, 0.05, "#5b4a7a", -0.85, 1.25, 1.24);
    box(g, 0.34, 0.8, 0.05, "#e63946", 0.85, 1.25, 1.24);
  } else if (kind === "car") {
    box(g, 2.62, 0.1, 1.27, "#d8dde3", 0, 0.42, 0, { material: { metalness: 0.7, roughness: 0.35 } });
    box(g, 0.5, 0.07, 0.06, "#22262d", -0.35, 0.82, 0.65);
    box(g, 0.5, 0.07, 0.06, "#22262d", -0.35, 0.82, -0.65);
    box(g, 1.5, 0.08, 1.16, "#1f2733", -0.1, 0.84, 0, { material: { roughness: 0.15, metalness: 0.4 } });
    for (const [x, z] of [[-0.85, 0.78], [0.85, 0.78], [-0.85, -0.78], [0.85, -0.78]])
      cyl(g, 0.15, 0.15, 0.06, "#d7dee8", x, 0.34, z, { rotation: [Math.PI / 2, 0, 0], material: { metalness: 0.7, roughness: 0.3 } });
    box(g, 0.08, 0.18, 0.5, "#333a45", -1.32, 0.62, 0);
  } else if (kind === "tree") {
    sphere(g, 0.5, c, -0.35, 2.9, 0.45, { main: true });
    sphere(g, 0.45, c, 0.65, 2.7, -0.4, { main: true });
  } else if (kind === "rocket") {
    part(g, new THREE.TorusGeometry(0.62, 0.07, 10, 28), "#e63946", 0, 1.15, 0, { rotation: [Math.PI / 2, 0, 0] });
    part(g, new THREE.TorusGeometry(0.32, 0.06, 10, 24), "#d7dee8", 0, 2.3, 0.52, { material: { metalness: 0.7, roughness: 0.3 } });
  } else if (kind === "building") {
    box(g, 0.7, 1, 0.1, "#2b3542", 0, 0.5, 0.88, { material: { roughness: 0.2, metalness: 0.4 } });
    box(g, 1.1, 0.12, 0.5, "#6b7280", 0, 1.08, 0.95, { material: { metalness: 0.6, roughness: 0.4 } });
    cyl(g, 0.035, 0.035, 1, "#888", 0.5, 3.6, 0);
    sphere(g, 0.09, "#e63946", 0.5, 4.12, 0, { material: { emissive: "#e63946", emissiveIntensity: 1 } });
  } else if (kind === "robot") {
    for (let i = 0; i < 3; i++)
      sphere(g, 0.09, ["#e63946", "#f4c542", "#2a9d4a"][i], -0.28 + i * 0.28, 1.05, 0.42,
             { material: { emissive: ["#e63946", "#f4c542", "#2a9d4a"][i], emissiveIntensity: 0.7 } });
    box(g, 0.7, 0.16, 0.05, "#333a45", 0, 2.28, 0.42);
  } else if (kind === "island") {
    sphere(g, 0.3, "#ffffff", 1.55, 0.55, 1.15);
    sphere(g, 0.3, "#e63946", 1.55, 0.55, 1.15, { scale: [1, 0.45, 1] });
  } else if (kind === "mountain") {
    sphere(g, 0.4, "#9aa3b2", -1.8, 0.3, 1.1, { scale: [1, 0.7, 1] });
    sphere(g, 0.3, "#7d8694", 1.2, 0.22, 1.7, { scale: [1, 0.7, 1] });
  }
}

function createItem(data, index) {
  const g = new THREE.Group();
  currentKind = data.kind;
  (BUILDERS[data.kind] || BUILDERS.abstract)(g, data.color, data.variant || 0);
  addDetails(g, data.kind, data.color);
  currentKind = "";
  g.position.fromArray(data.position);
  g.rotation.y = data.rotationY || 0;
  g.userData = Object.assign(g.userData, {
    kind: data.kind, color: data.color, variant: data.variant || 0,
    targetScale: data.scale || 1,
    born: performance.now() + (index || 0) * 90,
  });
  g.scale.setScalar(0.001);
  g.traverse(m => { m.userData.item = g; });
  itemsGroup.add(g);
  items.push(g);
  if (g.userData.spin) spinners.push(g.userData.spin);
  if (g.userData.spin2) spinners.push(g.userData.spin2);
  if (data.kind === "rocket") {
    g.traverse(m => {
      if (m.material && m.material.emissive && m.material.emissive.getHexString() === "f97316") flames.push(m);
    });
  }
  if ((data.kind === "lamp" || data.kind === "lighthouse") &&
      items.filter(i => i.userData.light).length < 3) {
    const light = new THREE.PointLight(0xffc46b, 0.85, 7);
    light.position.set(0, data.kind === "lamp" ? 2.1 : 3.5, 0);
    g.add(light);
    g.userData.light = light;
  }
  updateCount();
  return g;
}
function removeItem(item) {
  itemsGroup.remove(item);
  items = items.filter(i => i !== item);
  spinners = spinners.filter(s => s.parent !== item);
  updateCount();
}
function updateCount() {
  const el = $("object-count");
  if (el) el.textContent = items.length + (items.length === 1 ? " object" : " objects");
  const list = $("object-list");
  if (list) {
    list.innerHTML = "";
    items.forEach(item => {
      const b = document.createElement("button");
      b.textContent = NAMES[item.userData.kind] || "Object";
      if (item === selected) b.classList.add("active");
      b.onclick = () => select(item);
      list.appendChild(b);
    });
    if (!items.length) list.innerHTML = "<p class=\"muted\">No objects yet — create a design above.</p>";
  }
}

// ---------- Environments: gradient sky, ground, nature, stars ----------
const ENV_VISUALS = {
  day:    { top: "#4a90c4", bottom: "#dceef7", ground: "#5d8a46", inner: "#6b9a52",
            sun: "#fff3b0", sunPos: [14, 16, -10], sunI: 1.2, hemiI: 0.8, stars: false, clouds: true, nature: "grass" },
  sunset: { top: "#4a3f8f", bottom: "#ffb37e", ground: "#5d8552", inner: "#6b945f",
            sun: "#ff8c42", sunPos: [-13, 6.5, -18], sunI: 1.05, hemiI: 0.55, stars: false, clouds: true, nature: "grass" },
  night:  { top: "#050a24", bottom: "#1d2b52", ground: "#274435", inner: "#30523f",
            sun: "#f8fafc", sunPos: [11, 14, -18], sunI: 0.55, hemiI: 0.32, stars: true, clouds: false, nature: "grass" },
  space:  { top: "#010208", bottom: "#141b38", ground: "#343a4f", inner: "#414863",
            sun: "#dbeafe", sunPos: [14, 12, -10], sunI: 0.8, hemiI: 0.3, stars: true, clouds: false, nature: "crystal" },
  snow:   { top: "#8fc7ee", bottom: "#ffffff", ground: "#eef7ff", inner: "#ffffff",
            sun: "#fff3b0", sunPos: [13, 15, -10], sunI: 1.05, hemiI: 0.85, stars: false, clouds: true, nature: "snow" },
  desert: { top: "#3fa7dd", bottom: "#ffe3ae", ground: "#e3c078", inner: "#eccf8d",
            sun: "#ffd166", sunPos: [15, 17, -9], sunI: 1.25, hemiI: 0.8, stars: false, clouds: true, nature: "desert" },
};
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  const grad = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.35, "rgba(255,240,200,0.45)");
  grad.addColorStop(1, "rgba(255,240,200,0)");
  x.fillStyle = grad;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const sunGlow = glowTexture();

function buildEnvironment(name) {
  const v = ENV_VISUALS[name] || ENV_VISUALS.day;
  scene.remove(envGroup);
  envGroup = new THREE.Group();
  scene.add(envGroup);
  clouds = [];
  scene.fog = new THREE.Fog(new THREE.Color(v.bottom), 26, 70);
  hemi.intensity = v.hemiI;
  hemi.color.set(v.bottom);
  sunLight.intensity = v.sunI;
  sunLight.color.set(v.sun);
  sunLight.position.fromArray(v.sunPos);

  // Gradient sky dome
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(80, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(v.top) }, bottom: { value: new THREE.Color(v.bottom) } },
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vP;" +
        "void main(){ float y = normalize(vP).y;" +
        "float h = clamp(y * 1.7 + 0.22, 0.0, 1.0);" +
        "vec3 col = mix(bottom, top, pow(h, 0.72));" +
        "col += bottom * 0.35 * pow(clamp(1.0 - abs(y), 0.0, 1.0), 6.0);" +
        "gl_FragColor = vec4(col, 1.0); }",
    }));
  envGroup.add(sky);

  // Sun / moon with glow
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(1.55, 24, 18),
    new THREE.MeshBasicMaterial({ color: v.sun, fog: false }));
  sunBall.position.fromArray(v.sunPos).normalize().multiplyScalar(58);
  envGroup.add(sunBall);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunGlow, color: v.sun, transparent: true, depthWrite: false, fog: false }));
  glow.scale.setScalar(11);
  glow.position.copy(sunBall.position);
  envGroup.add(glow);

  // Ground: wide disc + lighter stage disc + rim ring
  const ground = new THREE.Mesh(new THREE.CircleGeometry(42, 48),
    materialFor(v.ground, { roughness: 1, texture: v.nature === "desert" ? "sand" : v.nature === "snow" ? "snow" : v.nature === "crystal" ? "stone" : "grass" }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  envGroup.add(ground);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(9.5, 48),
    materialFor(v.inner, { roughness: 1, texture: v.nature === "desert" ? "sand" : v.nature === "snow" ? "snow" : v.nature === "crystal" ? "stone" : "grass", repeat: 9 }));
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.015;
  inner.receiveShadow = true;
  envGroup.add(inner);
  // Distant hills for depth (muted by fog)
  if (v.nature !== "crystal") {
    const hillMat = materialFor(name === "night" ? "#1d3328" : v.nature === "desert" ? "#c9a86a" : "#4d7a52",
                                { roughness: 1, flat: true, texture: "grass" });
    const hillRand = seeded(4242);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + hillRand() * 0.4;
      const hill = new THREE.Mesh(new THREE.ConeGeometry(10 + hillRand() * 8, 6 + hillRand() * 5, 7), hillMat);
      hill.position.set(Math.cos(a) * 30, 2.1, Math.sin(a) * 30);
      hill.rotation.y = hillRand() * 3;
      envGroup.add(hill);
    }
  }
  // Stone path leading into the scene
  if (v.nature === "grass" || v.nature === "snow") {
    const pathMat = materialFor("#9a9184", { roughness: 1, texture: "stone", repeat: 1 });
    for (let i = 0; i < 7; i++) {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.72 - i * 0.04, 0.78 - i * 0.04, 0.09, 9), pathMat);
      stone.position.set(Math.sin(i * 0.7) * 0.35, 0.045, 2.3 + i * 0.95);
      stone.receiveShadow = true;
      envGroup.add(stone);
    }
  }

  const rand = seeded(1234567);
  const dummy = new THREE.Object3D();

  if (v.stars) {
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, e = Math.asin(rand() * 0.95), r = 72;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos[i * 3 + 1] = Math.sin(e) * r + 2;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    envGroup.add(new THREE.Points(geo, new THREE.PointsMaterial({
      color: "#ffffff", size: 0.55, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.95 })));
  }
  if (v.clouds) {
    for (let i = 0; i < 9; i++) {
      const cloud = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Sprite(new THREE.SpriteMaterial({
          map: sunGlow, color: name === "sunset" ? "#ffd9c2" : "#ffffff",
          transparent: true, opacity: 0.34, depthWrite: false, fog: false }));
        puff.position.set(j * 2.6 - 3.9, Math.sin(j * 1.9) * 0.55, (rand() - 0.5) * 1.6);
        puff.scale.set(7.5 + rand() * 4, 2.6 + rand() * 1.4, 1);
        cloud.add(puff);
      }
      cloud.position.set((rand() - 0.5) * 56, 13 + rand() * 8, -20 - rand() * 20);
      cloud.userData.speed = 0.12 + rand() * 0.2;
      envGroup.add(cloud);
      clouds.push(cloud);
    }
  }

  // Scattered nature (instanced = hundreds of details, almost no cost)
  const scatter = (geo, mat, count, place) => {
    const inst = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) { place(dummy, i); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); }
    inst.castShadow = true;
    inst.receiveShadow = true;
    envGroup.add(inst);
    return inst;
  };
  const ringPos = (minR, maxR) => {
    const a = rand() * Math.PI * 2, r = minR + rand() * (maxR - minR);
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  if (v.nature === "grass" || v.nature === "snow") {
    scatter(new THREE.ConeGeometry(0.09, 0.42, 6),
      materialFor(v.nature === "snow" ? "#cfe6f5" : "#527a3e", { flat: true, roughness: 1 }), 260, d => {
        const [x, z] = ringPos(3.2, 15);
        d.position.set(x, 0.2, z);
        d.rotation.set((rand() - 0.5) * 0.35, rand() * 3, (rand() - 0.5) * 0.35);
        d.scale.setScalar(0.7 + rand() * 1.1);
      });
    if (v.nature === "grass") {
      scatter(new THREE.SphereGeometry(0.11, 10, 8),
        materialFor("#b98a96", { roughness: 0.9 }), 34, d => {
          const [x, z] = ringPos(3.4, 13);
          d.position.set(x, 0.24, z); d.rotation.set(0, 0, 0); d.scale.setScalar(0.55 + rand() * 0.6);
        });
    }
    // Background forest: rough foliage canopies on trunks, not cones
    const canopyGeo = new THREE.IcosahedronGeometry(1.25, 1);
    {
      const pos = canopyGeo.attributes.position;
      const vtx = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        vtx.fromBufferAttribute(pos, i);
        vtx.multiplyScalar(1 + Math.sin(vtx.x * 9.1 + vtx.y * 6.7 + vtx.z * 8.3) * 0.18);
        pos.setXYZ(i, vtx.x, vtx.y * 1.15, vtx.z);
      }
      canopyGeo.computeVertexNormals();
    }
    const treeSpots = [];
    scatter(canopyGeo,
      materialFor(name === "night" ? "#22402e" : v.nature === "snow" ? "#4d7263" : "#3c6636",
                  { roughness: 1, texture: "leaf" }), 44, d => {
        const [x, z] = ringPos(14, 25);
        treeSpots.push([x, z]);
        const sc = 1 + rand() * 1.6;
        d.position.set(x, 1.7 * sc, z); d.rotation.set(0, rand() * 3, 0);
        d.scale.setScalar(sc);
        d.userData = { sc };
      });
    scatter(new THREE.CylinderGeometry(0.13, 0.22, 1.8, 7),
      materialFor("#5d4230", { roughness: 1, texture: "bark" }), treeSpots.length, (d, i) => {
        d.position.set(treeSpots[i][0], 0.9, treeSpots[i][1]);
        d.rotation.set(0, 0, 0); d.scale.setScalar(1.2);
      });
  } else if (v.nature === "desert") {
    scatter(new THREE.CylinderGeometry(0.16, 0.2, 1.5, 10),
      materialFor("#4a7a4f", { roughness: 0.95, texture: "leaf" }), 26, d => {
        const [x, z] = ringPos(11, 24);
        d.position.set(x, 0.75, z); d.rotation.set(0, rand() * 3, 0);
        d.scale.setScalar(0.8 + rand() * 1.2);
      });
    scatter(new THREE.DodecahedronGeometry(0.4),
      materialFor("#c9a86a", { flat: true, roughness: 1 }), 60, d => {
        const [x, z] = ringPos(4, 18);
        d.position.set(x, 0.18, z); d.rotation.set(rand() * 3, rand() * 3, 0);
        d.scale.setScalar(0.5 + rand() * 1.3);
      });
  } else if (v.nature === "crystal") {
    scatter(new THREE.ConeGeometry(0.32, 1.7, 6),
      materialFor("#8b5cf6", { flat: true, emissive: "#7c3aed", emissiveIntensity: 0.55, roughness: 0.35 }), 46, d => {
        const [x, z] = ringPos(6, 20);
        d.position.set(x, 0.7, z);
        d.rotation.set((rand() - 0.5) * 0.5, rand() * 3, (rand() - 0.5) * 0.5);
        d.scale.setScalar(0.6 + rand() * 1.6);
      });
    scatter(new THREE.DodecahedronGeometry(0.5),
      materialFor("#565e78", { flat: true, roughness: 1 }), 70, d => {
        const [x, z] = ringPos(4, 22);
        d.position.set(x, 0.2, z); d.rotation.set(rand() * 3, rand() * 3, 0);
        d.scale.setScalar(0.5 + rand() * 1.5);
      });
  }
}

// ---------- Create / edit ----------
function buildFromPrompt(prompt) {
  const plan = planScene(prompt);
  items.slice().forEach(removeItem);
  flames = [];
  select(null);
  currentEnv = plan.environment;
  buildEnvironment(currentEnv);
  plan.items.forEach((data, i) => createItem(data, i));
  currentTitle = plan.title;
  const titleEl = $("scene-title");
  if (titleEl) titleEl.textContent = plan.title;
  $("status").textContent = "✨ Created: " + plan.title + ". Tap any object to edit it.";
}

function select(item) {
  selected = item;
  updateCount();
  if (selectionBox) { scene.remove(selectionBox); selectionBox = null; }
  if (!item) {
    $("editor").classList.add("hidden");
    $("selected-name").textContent = "Tap an object in the scene to edit it.";
    return;
  }
  selectionBox = new THREE.BoxHelper(item, 0xa78bfa);
  scene.add(selectionBox);
  $("editor").classList.remove("hidden");
  $("selected-name").textContent = "Editing: " + (NAMES[item.userData.kind] || "Object");
  $("edit-color").value = item.userData.color;
  $("edit-x").value = item.position.x;
  $("edit-y").value = item.position.y;
  $("edit-z").value = item.position.z;
  $("edit-scale").value = item.userData.targetScale;
  $("edit-rotate").value = ((item.rotation.y % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}

const raycaster = new THREE.Raycaster();
let downAt = null;
renderer.domElement.addEventListener("pointerdown", e => {
  downAt = { x: e.clientX, y: e.clientY };
  introDone = true;
  if (controls.autoRotate) setAutoRotate(false);
});
renderer.domElement.addEventListener("pointerup", e => {
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 7) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(itemsGroup.children, true);
  select(hits.length ? hits[0].object.userData.item : null);
});

function setAutoRotate(on) {
  controls.autoRotate = on;
  $("auto-rotate").textContent = on ? "⏸ Stop turning" : "🔄 Auto-turn";
}
$("auto-rotate").onclick = () => setAutoRotate(!controls.autoRotate);
function orbitBy(angle) {
  const offset = camera.position.clone().sub(controls.target);
  offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
  camera.position.copy(controls.target).add(offset);
}
function dolly(f) {
  const offset = camera.position.clone().sub(controls.target).multiplyScalar(f);
  const len = Math.min(34, Math.max(5, offset.length()));
  camera.position.copy(controls.target).add(offset.setLength(len));
}
$("rotate-left").onclick = () => orbitBy(0.5);
$("rotate-right").onclick = () => orbitBy(-0.5);
$("zoom-in").onclick = () => dolly(0.8);
$("zoom-out").onclick = () => dolly(1.25);
$("fullscreen").onclick = () => {
  const wrap = $("stage-wrap");
  if (document.fullscreenElement) document.exitFullscreen();
  else if (wrap.requestFullscreen) wrap.requestFullscreen();
};

$("edit-color").addEventListener("input", e => {
  if (!selected) return;
  selected.userData.color = e.target.value;
  selected.traverse(m => {
    if (m.isMesh && m.userData.main) { currentKind = m.userData.kind || ""; m.material = materialFor(e.target.value, Object.assign({ main: true }, m.userData.matOpts)); currentKind = ""; }
  });
});
[["edit-x", v => selected.position.x = v],
 ["edit-y", v => selected.position.y = v],
 ["edit-z", v => selected.position.z = v],
 ["edit-scale", v => selected.userData.targetScale = v],
 ["edit-rotate", v => selected.rotation.y = v]].forEach(([id, apply]) => {
  $(id).addEventListener("input", e => {
    if (!selected) return;
    apply(parseFloat(e.target.value));
    if (selectionBox) selectionBox.update();
  });
});
$("duplicate").onclick = () => {
  if (!selected) return;
  select(createItem({
    kind: selected.userData.kind, color: selected.userData.color,
    variant: selected.userData.variant,
    position: [selected.position.x + 1.7, selected.position.y, selected.position.z + 0.7],
    scale: selected.userData.targetScale, rotationY: selected.rotation.y,
  }));
};
$("remove").onclick = () => {
  if (!selected) return;
  removeItem(selected);
  select(null);
  $("status").textContent = "Deleted. Your design is still yours to keep editing.";
};

// ---------- Buttons ----------
const DEFAULT_ADD_COLORS = {
  gear: "#b8bfc9", motor: "#3f6d8e", circuit: "#1e6b3a",
  solarPanel: "#1d3a6e", turbine: "#e8eaed", robotArm: "#d97c2b",
};
const ADDABLE = ["gear", "motor", "circuit", "solarPanel", "turbine", "robotArm",
  "house", "tree", "car", "robot", "rocket", "castle", "flower",
  "lamp", "chair", "table", "cube", "ball", "coneShape", "cylinderShape"];
ADDABLE.forEach(kind => {
  const b = document.createElement("button");
  b.textContent = "+ " + NAMES[kind];
  b.onclick = () => select(createItem({
    kind, color: DEFAULT_ADD_COLORS[kind] || $("edit-color").value,
    position: [(Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 5],
    scale: 1, rotationY: 0.35, variant: Math.floor(Math.random() * 4),
  }));
  $("add-buttons").appendChild(b);
});
[["day", "☀️ Day"], ["sunset", "🌇 Sunset"], ["night", "🌙 Night"],
 ["space", "🚀 Space"], ["snow", "❄️ Snow"], ["desert", "🏜 Desert"]].forEach(([name, label]) => {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = () => { currentEnv = name; buildEnvironment(name); };
  $("env-buttons").appendChild(b);
});
const EXAMPLES = [
  "a gear system", "an electric motor", "a wind turbine at sunset",
  "a robot arm", "a circuit board", "solar panels",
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
  if (selectionBox) selectionBox.visible = false;
  renderer.render(scene, camera);
  renderer.domElement.toBlob(blob => {
    download(blob, fileBase() + ".png");
    $("status").textContent = "📷 Picture downloaded.";
    if (selectionBox) selectionBox.visible = true;
  });
};
$("save-glb").onclick = () => {
  const run = () => {
    new THREE.GLTFExporter().parse(itemsGroup, result => {
      download(new Blob([result], { type: "model/gltf-binary" }), fileBase() + ".glb");
      $("status").textContent = "🧊 3D file (.glb) downloaded.";
    }, { binary: true });
  };
  if (THREE.GLTFExporter) run();
  else {
    $("status").textContent = "Preparing your 3D file…";
    const s = document.createElement("script");
    s.src = "lib/GLTFExporter.global.js?v=7";
    s.onload = run;
    s.onerror = () => { $("status").textContent = "⚠️ The 3D exporter could not load. Check your internet and try again."; };
    document.head.appendChild(s);
  }
};
$("save-json").onclick = () => {
  const data = {
    app: "imagine3d", version: 1, title: currentTitle, environment: currentEnv,
    items: items.map(i => ({
      kind: i.userData.kind, color: i.userData.color, variant: i.userData.variant,
      position: i.position.toArray(), scale: i.userData.targetScale, rotationY: i.rotation.y,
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
    items.slice().forEach(removeItem);
    flames = [];
    select(null);
    currentEnv = data.environment || "day";
    currentTitle = data.title || "My imagination";
    buildEnvironment(currentEnv);
    data.items.slice(0, 200).forEach((d, i) => createItem(d, i));
    $("status").textContent = "Opened: " + currentTitle + ". Keep editing!";
  }).catch(() => {
    $("status").textContent = "⚠️ That file isn't an Imagine3D design file.";
  });
  e.target.value = "";
});

// ---------- Resize & render loop ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
document.addEventListener("fullscreenchange", () => setTimeout(resize, 60));

const clock = new THREE.Clock();
let fpsFrames = 0, fpsTime = 0, qualityChecked = false;
function easeOutBack(t) {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();
  if (!introDone) {
    const t = Math.min(1, (now - introStart) / 1100);
    const e = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(introFrom, introTo, e);
    if (t >= 1) introDone = true;
  }
  for (const item of items) {
    const t = Math.min(1, Math.max(0, (now - item.userData.born) / 480));
    item.scale.setScalar(Math.max(0.001, item.userData.targetScale * easeOutBack(t)));
  }
  for (const s of spinners) s.rotation.z += dt * (s.userData.speed || 0.9);
  for (const f of flames) f.scale.set(1, 0.9 + Math.sin(now * 0.03) * 0.18, 1);
  for (const cloud of clouds) {
    cloud.position.x += cloud.userData.speed * dt;
    if (cloud.position.x > 34) cloud.position.x = -34;
  }
  if (selectionBox && selected) selectionBox.update();
  controls.update();
  renderer.render(scene, camera);
  if (!qualityChecked && dt > 0) {
    fpsFrames++; fpsTime += dt;
    if (fpsTime >= 3) {
      qualityChecked = true;
      if (fpsFrames / fpsTime < 28) {
        renderer.setPixelRatio(1);
        sunLight.shadow.mapSize.set(1024, 1024);
        if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
        resize();
      }
    }
  }
}

buildFromPrompt($("prompt").value);
resize();
animate();
document.body.dataset.ready = "1";
const loading = document.getElementById("stage-loading");
if (loading) loading.remove();
