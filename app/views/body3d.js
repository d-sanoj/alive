// app/views/body3d.js
//
// The centerpiece. Two implementations behind one interface:
//  - 3D: if a GLB body model is present at BODY_MODEL_URL, load Three.js
//    from CDN, render the rotating body, pulse the heart mesh, breathe
//    the chest, and flash system meshes as their counters tick.
//  - 2D fallback (default today): a canvas-drawn body silhouette with a
//    glowing point per body system; each point pulses when its counters
//    cross a whole unit, the chest ring breathes, the heart point beats.
// Both pause when hidden or when the user prefers reduced motion, and
// neither allocates per frame beyond a fixed particle/point set.

import { BODY_MODEL_URL, THREE_CDN, GLTF_LOADER_CDN, SYSTEM_MESH_KEYWORDS } from "../models/config.js";

// System points on the 2D body, in normalized [x, y] over the silhouette.
const SYSTEM_POINTS = {
  "Brain & senses": [0.5, 0.09],
  "Lungs": [0.44, 0.26],
  "Heart & blood": [0.53, 0.29],
  "Digestion": [0.5, 0.42],
  "Kidneys & fluids": [0.44, 0.47],
  "Cells & renewal": [0.58, 0.62],
  "Skin, hair & nails": [0.36, 0.38],
  "Energy & sleep": [0.62, 0.78],
};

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

export class BodyView {
  constructor(container, canvas) {
    this.container = container;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.mode = "2d";
    this.pulses = new Map(); // system -> pulse start time (bounded by #systems)
    this.heartRate = 70;
    this.breathRate = 14;
    this.running = false;
    this.raf = 0;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.three = null;
    this.model = null;
    this.systemMeshes = new Map();
  }

  // Try the 3D model; silently stay 2D if anything is missing.
  async init() {
    this.draw2d(performance.now());
    try {
      const head = await fetch(BODY_MODEL_URL, { method: "HEAD" });
      if (!head.ok) return "2d";
      await this.init3d();
      return "3d";
    } catch {
      return "2d"; // no model today is a normal state, not an error
    }
  }

  async init3d() {
    const THREE = await import(/* @vite-ignore */ THREE_CDN);
    const { GLTFLoader } = await import(/* @vite-ignore */ GLTF_LOADER_CDN);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const w = this.container.clientWidth || 420;
    const h = this.container.clientHeight || 520;
    renderer.setSize(w, h);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
    camera.position.set(0, 1.0, 3.4);
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 3, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7fd4ff, 0.9);
    rim.position.set(-3, 1, -2);
    scene.add(rim);

    const gltf = await new GLTFLoader().loadAsync(BODY_MODEL_URL);
    const model = gltf.scene;
    // Normalize: centre and scale to ~2 units tall whatever the export was.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const scale = 2 / (size.y || 1);
    model.scale.setScalar(scale);
    model.position.set(-centre.x * scale, -centre.y * scale, -centre.z * scale);
    scene.add(model);

    // Index meshes by system via name keywords; clone materials so
    // highlighting one system does not tint the whole body.
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.material = obj.material.clone();
      const name = (obj.name || "").toLowerCase();
      for (const [system, words] of Object.entries(SYSTEM_MESH_KEYWORDS)) {
        if (words.some((word) => name.includes(word))) {
          if (!this.systemMeshes.has(system)) this.systemMeshes.set(system, []);
          this.systemMeshes.get(system).push(obj);
        }
      }
    });

    this.canvas.hidden = true;
    this.container.appendChild(renderer.domElement);
    this.three = { THREE, renderer, scene, camera };
    this.model = model;
    this.mode = "3d";
  }

  pulse(system) {
    this.pulses.set(system, performance.now());
  }

  setRates(heartRate, breathRate) {
    this.heartRate = heartRate;
    this.breathRate = breathRate;
  }

  start() {
    if (this.running || this.reducedMotion) {
      if (this.reducedMotion) this.draw2d(performance.now());
      return;
    }
    this.running = true;
    const frame = (t) => {
      if (!this.running) return;
      if (this.mode === "3d") this.draw3d(t);
      else this.draw2d(t);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  draw3d(t) {
    const { renderer, scene, camera } = this.three;
    const beatPhase = (t / 1000) * (this.heartRate / 60);
    const beat = Math.pow(Math.max(0, Math.sin(beatPhase * Math.PI * 2)), 3);
    const breathPhase = (t / 1000) * (this.breathRate / 60);
    const breath = 0.5 + 0.5 * Math.sin(breathPhase * Math.PI * 2);
    this.model.rotation.y = t / 9000; // one slow turn ~56 s
    const s = 1 + breath * 0.008;
    this.model.scale.setScalar(this.model.scale.x); // keep normalized scale
    this.model.position.y = breath * 0.01;
    for (const [system, meshes] of this.systemMeshes) {
      const started = this.pulses.get(system);
      const glow = started ? Math.max(0, 1 - (t - started) / 900) : 0;
      const heartGlow = system === "Heart & blood" ? beat * 0.55 : 0;
      for (const mesh of meshes) {
        if (mesh.material.emissive) {
          mesh.material.emissive.set(SYSTEM_COLORS[system] || "#ffffff");
          mesh.material.emissiveIntensity = Math.max(glow, heartGlow) * 0.85;
        }
        if (system === "Heart & blood") {
          const base = mesh.userData.baseScale ?? (mesh.userData.baseScale = mesh.scale.x);
          mesh.scale.setScalar(base * (1 + beat * 0.06));
        }
      }
    }
    void s;
    renderer.render(scene, camera);
  }

  draw2d(t) {
    const { ctx, canvas } = this;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 360;
    const h = canvas.clientHeight || 520;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2;
    const top = h * 0.03;
    const bodyH = h * 0.94;
    const beatPhase = (t / 1000) * (this.heartRate / 60);
    const beat = Math.pow(Math.max(0, Math.sin(beatPhase * Math.PI * 2)), 3);
    const breathPhase = (t / 1000) * (this.breathRate / 60);
    const breath = 0.5 + 0.5 * Math.sin(breathPhase * Math.PI * 2);

    this.drawSilhouette(cx, top, bodyH, breath);

    for (const [system, [nx, ny]] of Object.entries(SYSTEM_POINTS)) {
      const x = cx + (nx - 0.5) * w * 0.72;
      const y = top + ny * bodyH;
      const started = this.pulses.get(system);
      const glow = started ? Math.max(0, 1 - (t - started) / 900) : 0;
      const heartGlow = system === "Heart & blood" ? beat : 0;
      const intensity = Math.max(glow, heartGlow, 0.25);
      const r = 5 + intensity * 7;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 1.7);
      const color = SYSTEM_COLORS[system];
      grad.addColorStop(0, color);
      grad.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.18 + intensity * 0.55;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // A calm, stylized human silhouette: head, torso (breathing), arms, legs.
  drawSilhouette(cx, top, bodyH, breath) {
    const { ctx } = this;
    const u = bodyH / 100; // unit
    const chest = 15 + breath * 1.1;
    ctx.save();
    ctx.fillStyle = "rgba(201,220,238,0.16)";
    ctx.strokeStyle = "rgba(201,220,238,0.75)";
    ctx.lineWidth = 1.8;

    const shape = (path) => {
      ctx.beginPath();
      path();
      ctx.fill();
      ctx.stroke();
    };
    // Head
    shape(() => ctx.arc(cx, top + 7 * u, 6.2 * u, 0, Math.PI * 2));
    // Torso
    shape(() => {
      ctx.moveTo(cx - chest * u * 0.62, top + 16 * u);
      ctx.quadraticCurveTo(cx, top + 13.5 * u, cx + chest * u * 0.62, top + 16 * u);
      ctx.quadraticCurveTo(cx + 8.5 * u, top + 34 * u, cx + 7 * u, top + 52 * u);
      ctx.lineTo(cx - 7 * u, top + 52 * u);
      ctx.quadraticCurveTo(cx - 8.5 * u, top + 34 * u, cx - chest * u * 0.62, top + 16 * u);
    });
    // Arms
    for (const side of [-1, 1]) {
      shape(() => {
        ctx.moveTo(cx + side * 9.5 * u, top + 17 * u);
        ctx.quadraticCurveTo(cx + side * 15 * u, top + 32 * u, cx + side * 14.5 * u, top + 50 * u);
        ctx.quadraticCurveTo(cx + side * 13 * u, top + 53 * u, cx + side * 11.8 * u, top + 50 * u);
        ctx.quadraticCurveTo(cx + side * 11 * u, top + 34 * u, cx + side * 7.5 * u, top + 20 * u);
        ctx.closePath();
      });
    }
    // Legs
    for (const side of [-1, 1]) {
      shape(() => {
        ctx.moveTo(cx + side * 1.2 * u, top + 52 * u);
        ctx.lineTo(cx + side * 6.8 * u, top + 52 * u);
        ctx.quadraticCurveTo(cx + side * 6 * u, top + 76 * u, cx + side * 5.4 * u, top + 97 * u);
        ctx.lineTo(cx + side * 1.8 * u, top + 97 * u);
        ctx.quadraticCurveTo(cx + side * 1.6 * u, top + 76 * u, cx + side * 1.2 * u, top + 52 * u);
      });
    }
    ctx.restore();
  }
}
