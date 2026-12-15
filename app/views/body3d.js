// app/views/body3d.js
//
// The centerpiece. Two implementations behind one interface:
//  - Drawn (default): the SVG figure from figure.js, moved by the counters.
//  - 3D: if a GLB body model is present at BODY_MODEL_URL, load Three.js
//    from CDN, render the rotating body, pulse the heart mesh and light up
//    system meshes as their counters tick.
// draw() takes counter values, not time: the fractional part of a counter is
// the phase of that movement, so picture and number cannot disagree. Nothing
// here grows with time; the set of blood cells is fixed.

import { BODY_MODEL_URL, SYSTEM_MESH_KEYWORDS } from "../models/config.js";
import { squeeze, inhale, lidClosed, fraction } from "../models/motion.js";
import { figureSvg, VESSELS } from "./figure.js";

const SYSTEM_COLORS = {
  "Heart & blood": "#ff6b6b",
  "Lungs": "#7fd4ff",
  "Brain & senses": "#c9a7ff",
  "Digestion": "#ffb86b",
  "Kidneys & fluids": "#6bffb8",
  "Cells & renewal": "#ffe66b",
  "Skin, hair & nails": "#ff9ecb",
  "Energy & sleep": "#9ecbff",
};

const CELL_GAP = 62; // figure units between two blood cells, and per beat
const CELL_COLORS = { artery: "#ffb3a0", vein: "#b4c1ff" };

const scaleAt = (x, y, s) => `translate(${x} ${y}) scale(${s.toFixed(4)}) translate(${-x} ${-y})`;

export class BodyView {
  constructor(container) {
    this.container = container;
    this.mode = "drawn";
    this.pulses = new Map(); // system -> pulse start time (bounded by #systems)
    this.systemMeshes = new Map();
    this.three = null;
    this.model = null;

    container.innerHTML = figureSvg();
    const part = (name) => container.querySelector(`[data-part="${name}"]`);
    const organ = (name) => container.querySelector(`[data-organ="${name}"]`);
    this.heart = organ("heart");
    this.lungs = organ("lungs");
    this.belly = [organ("liver"), organ("stomach")];
    this.halo = part("halo");
    this.haloInner = part("halo-inner");
    this.gut = part("peristalsis");
    this.lids = [...container.querySelectorAll('[data-part="lid"]')];
    this.cells = this.buildCells(part("cells"));
  }

  // A fixed set of cells. Each vessel is sampled once into a point table, so
  // a frame is table lookups rather than path measurement.
  buildCells(layer) {
    const cells = [];
    const paths = this.container.querySelectorAll("[data-vessel]");
    paths.forEach((path, i) => {
      const { flow, kind } = VESSELS[i];
      const length = path.getTotalLength();
      const steps = Math.ceil(length / 3);
      const points = Array.from({ length: steps + 1 }, (_, s) => path.getPointAtLength((s / steps) * length));
      const count = Math.round(length / CELL_GAP);
      for (let c = 0; c < count; c++) {
        const node = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        node.setAttribute("r", 4.4);
        node.setAttribute("fill", CELL_COLORS[kind]);
        layer.append(node);
        cells.push({ node, points, steps, offset: c / count, perBeat: flow / count });
      }
    });
    return cells;
  }

  // Try the 3D model; keep the drawn figure if anything is missing.
  async init() {
    // No model is a normal state. A model that fails to load is worth a note.
    const head = await fetch(BODY_MODEL_URL, { method: "HEAD" }).catch(() => null);
    if (!head?.ok) return this.mode;
    try {
      await this.init3d();
    } catch (error) {
      console.warn("Alive: the 3D body model could not be loaded; keeping the drawn figure.", error);
    }
    return this.mode;
  }

  async init3d() {
    const THREE = await import("three");
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 3.4);
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 3, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fa3ff, 0.9);
    rim.position.set(-3, 1, -2);
    scene.add(rim);

    const gltf = await new GLTFLoader().loadAsync(BODY_MODEL_URL);
    // Normalize: centre and scale to 2 units tall whatever the export was.
    // The turn happens on a parent, so an off-centre export spins in place.
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const scale = 2 / (size.y || 1);
    gltf.scene.scale.multiplyScalar(scale);
    gltf.scene.position.sub(centre).multiplyScalar(scale);
    const model = new THREE.Group();
    model.add(gltf.scene);
    scene.add(model);

    // Index meshes by system via name keywords; clone materials so
    // highlighting one system does not tint the whole body.
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.material = obj.material.clone();
      const name = (obj.name || "").toLowerCase();
      for (const [system, words] of Object.entries(SYSTEM_MESH_KEYWORDS)) {
        if (!words.some((word) => name.includes(word))) continue;
        if (!this.systemMeshes.has(system)) this.systemMeshes.set(system, []);
        this.systemMeshes.get(system).push({ mesh: obj, baseScale: obj.scale.clone() });
      }
    });

    this.container.classList.add("is-3d");
    this.container.append(renderer.domElement);
    this.three = { renderer, scene, camera, width: 0, height: 0 };
    this.model = model;
    this.mode = "3d";
  }

  pulse(system) {
    this.pulses.set(system, performance.now());
  }

  // beats, breaths, blinks: running counter values. seconds: wall clock.
  draw({ beats, breaths, blinks, seconds }) {
    const beat = squeeze(fraction(beats));
    const breath = inhale(fraction(breaths));
    if (this.mode === "3d") return this.draw3d(beat, breath, seconds);

    this.heart.setAttribute("transform", scaleAt(426, 420, 1.05 - beat * 0.13));
    this.lungs.setAttribute("transform", scaleAt(400, 322, 0.975 + breath * 0.055));
    for (const organ of this.belly) organ.setAttribute("transform", `translate(0 ${(breath * 5).toFixed(2)})`);
    this.halo.setAttribute("r", (330 + breath * 34).toFixed(1));
    this.haloInner.setAttribute("r", (262 + breath * 18 + beat * 5).toFixed(1));
    this.gut.setAttribute("stroke-dashoffset", (-(seconds * 11) % 78).toFixed(1));
    const lid = `translate(0 128) scale(1 ${lidClosed(fraction(blinks)).toFixed(3)}) translate(0 -128)`;
    for (const node of this.lids) node.setAttribute("transform", lid);

    // Blood surges on the squeeze, then coasts: one cell gap per beat.
    const phase = fraction(beats);
    const moved = (Math.floor(beats) % 5040) + 1 - (1 - phase) ** 2.6;
    for (const cell of this.cells) {
      const along = cell.offset + cell.perBeat * moved;
      const point = cell.points[Math.floor((along - Math.floor(along)) * cell.steps)];
      cell.node.setAttribute("cx", point.x);
      cell.node.setAttribute("cy", point.y);
    }
  }

  draw3d(beat, breath, seconds) {
    const { renderer, scene, camera } = this.three;
    const { clientWidth: width, clientHeight: height } = this.container;
    if (width !== this.three.width || height !== this.three.height) {
      Object.assign(this.three, { width, height });
      renderer.setSize(width, height, false);
      camera.aspect = width / (height || 1);
      camera.updateProjectionMatrix();
    }
    this.model.rotation.y = ((seconds / 56) % 1) * Math.PI * 2;
    this.model.scale.setScalar(1 + breath * 0.008);
    const t = performance.now();
    for (const [system, meshes] of this.systemMeshes) {
      const started = this.pulses.get(system);
      const glow = started ? Math.max(0, 1 - (t - started) / 900) : 0;
      const isHeart = system === "Heart & blood";
      for (const { mesh, baseScale } of meshes) {
        if (mesh.material.emissive) {
          mesh.material.emissive.set(SYSTEM_COLORS[system]);
          mesh.material.emissiveIntensity = (isHeart ? beat * 0.55 : glow) * 0.85;
        }
        if (isHeart) mesh.scale.copy(baseScale).multiplyScalar(1.03 - beat * 0.08);
      }
    }
    renderer.render(scene, camera);
  }
}
