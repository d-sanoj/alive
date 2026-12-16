// app/views/journey.js
//
// The scroll story: one body, drawn live with Three.js. Scrolling moves the
// camera along app/models/path.js. The body is always an X-ray, the skin only
// a glass outline. It builds itself up on arrival, draws apart to show the
// organs, lets the camera in to the heart (which squeezes on the same counter
// the page prints), and dives to the close-ups in views/closeups.js.
// If WebGL, the CDN or a model is missing, init() rejects and the page keeps
// the drawn figure. Nothing here grows with time.

import { BODY_URL, HEART_URL } from "../models/config.js";
import { squeeze, inhale, fraction } from "../models/motion.js";
import { buildBlood, buildGut, buildTaste } from "./closeups.js";
import { Face } from "./face.js";
import { ORGANS } from "../models/organs.js";
import { APART, HOLD, offsetAt, poseAt, scrollAt, smooth, wordsAt } from "../models/path.js";

const SCAN = { from: 0.7, to: 1.85, ms: 2600 }; // the build-up on arrival
const HEART = { x: 0.021, y: 1.25, z: 0.118, size: 0.088 };
const BONE = { color: "#ecd3bb", rim: "#ffd9c2" };

// Soft, matte colours, so every part belongs with the heart.
const LOOK = {
  skin: { color: "#ffb7aa", rim: "#ffb7aa", rough: 0.8, layer: 4 }, // an outline
  ribs: { ...BONE, rough: 0.75, layer: 3 },
  skull: { ...BONE, rough: 0.75, layer: 3 },
  jaw: { ...BONE, rough: 0.75, layer: 3 },
  spine: { ...BONE, rough: 0.75, layer: 3 },
  limbs: { ...BONE, rough: 0.75, layer: 3 },
  "lung-left": { color: "#c9746c", rim: "#ffb7aa", rough: 0.62, layer: 2 },
  "lung-right": { color: "#c9746c", rim: "#ffb7aa", rough: 0.62, layer: 2 },
  // layer 1: solid, but able to turn to glass when another part is picked.
  trachea: { color: "#e9c3a8", rough: 0.7 },
  brain: { color: "#e6a79a", rough: 0.62 },
  liver: { color: "#8f2f2b", rough: 0.55 },
  stomach: { color: "#d9796a", rough: 0.6 },
  "small-intestine": { color: "#e39a86", rough: 0.6 },
  "large-intestine": { color: "#c9705f", rough: 0.6 },
  pancreas: { color: "#e3b183", rough: 0.65 },
  kidneys: { color: "#9c3a35", rough: 0.55 },
  gallbladder: { color: "#6f8f4a", rough: 0.5 },
  spleen: { color: "#7a2740", rough: 0.6 },
  esophagus: { color: "#d98f7c", rough: 0.6 },
  diaphragm: { color: "#b5493f", rough: 0.65, only: true }, // it would cover the organs
  adrenals: { color: "#e6b05e", rough: 0.6 },
  ureters: { color: "#e8bf9a", rough: 0.6 },
  bladder: { color: "#dba58f", rough: 0.6 },
  arteries: { color: "#c8323a", rough: 0.5, wave: 1 },
  veins: { color: "#41509c", rough: 0.55 },
};

for (const look of Object.values(LOOK)) look.layer ??= 1;
const SOFT = 320; // ms for the camera to settle on a part that was picked

export const canShow3d = () => {
  if (navigator.connection?.saveData) return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};

export class Journey {
  constructor({ section, view, steps, header }) {
    Object.assign(this, { section, view, steps, header });
    this.top = 0; // where the view starts on screen
    this.ready = false;
    this.at = 0;
    this.pose = {};
    this.chapter = steps.at(-1).querySelector(".explorer");
    section.style.setProperty("--hold", `${HOLD * 100}vh`);
    this.slot = this.chapter.querySelector(".part-view");
    this.words = steps.map((s) => s.querySelector(".words, .hero-text, .explorer"));
    this.lookAt = { x: 0, y: 0 };
    this.aim = { x: 0, y: 0, toX: 0, toY: 0 }; // where the pointer is
    this.width = 0;
    this.height = 0;
    this.slow = 0;
    this.spot = null; // where the camera is, on its way to the picked part
  }

  // Shows one of ORGANS in the last chapter.
  show(organ) {
    this.organ = organ;
  }

  async init() {
    const [THREE, { GLTFLoader }, { MeshoptDecoder }, { RoomEnvironment }] = await Promise.all([
      import("three"),
      import("three/addons/loaders/GLTFLoader.js"),
      import("three/addons/libs/meshopt_decoder.module.js"),
      import("three/addons/environments/RoomEnvironment.js"),
    ]);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [body, heart] = await Promise.all([loader.loadAsync(BODY_URL), loader.loadAsync(HEART_URL)]);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    this.ratio = Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.75 : 2);
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // The lights travel with the camera, so the body keeps its modelling
    // from every side.
    this.rig = new THREE.Group();
    const key = new THREE.DirectionalLight("#ffe9d8", 1.7);
    key.position.set(1.6, 2.2, 3);
    const rim = new THREE.DirectionalLight("#f5644f", 3.2);
    rim.position.set(-2.4, 1.2, -2.6);
    const cool = new THREE.DirectionalLight("#7f8cff", 1.3);
    cool.position.set(2.6, -0.4, -2.2);
    for (const light of [key, rim, cool]) this.rig.add(light, light.target);
    scene.add(this.rig);

    this.uniforms = {
      uHeart: { value: new THREE.Vector3(HEART.x, HEART.y, HEART.z) },
      uBeat: { value: 0 },
      uFlow: { value: 0 }, // how far the blood has run, wrapped
      uQuiet: { value: 0 }, // dims everything but the heart
      uScan: { value: SCAN.to },
    };
    this.parts = {};
    for (const mesh of [...body.scene.children]) {
      const look = LOOK[mesh.name];
      if (!look) continue;
      const clear = { value: 0 };
      const faint = { value: 0.05 };
      const lift = { value: 0 }; // lightens shade cast by parts that are now glass
      mesh.material = this.material(THREE, look, clear, faint, lift);
      mesh.frustumCulled = false;
      const part = { mesh, look, clear, faint, lift, dim: 0, base: mesh.position.clone(), scale: mesh.scale.clone() };
      // See-through layers write depth first, so only the nearest surface
      // shows and the far side does not add up into a haze.
      part.depth = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
      part.depth.position.copy(mesh.position);
      part.depth.quaternion.copy(mesh.quaternion);
      part.depth.scale.copy(mesh.scale);
      part.depth.renderOrder = look.layer * 2;
      part.depth.frustumCulled = false;
      mesh.renderOrder = look.layer * 2 + 1;
      mesh.material.transparent = true;
      scene.add(part.depth);
      scene.add(mesh);
      this.parts[mesh.name] = part;
    }
    scene.add(this.buildHeart(THREE, heart.scene));
    this.measure(THREE);
    this.face = new Face(THREE, scene, this.parts.jaw);
    const light = innerWidth < 760;
    this.closeups = {
      blood: buildBlood(THREE, scene.environment, light),
      taste: buildTaste(THREE, scene.environment, light),
      gut: buildGut(THREE, scene.environment, light),
    };
    this.veil = document.createElement("div");
    this.veil.className = "journey-veil";

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.02, 20);
    // Everything above this height is still to be built.
    this.scan = new THREE.Plane(new THREE.Vector3(0, -1, 0), SCAN.to);
    renderer.clippingPlanes = [this.scan];
    Object.assign(this, { renderer, scene });
    this.resize();
    this.render({ beats: 0, breaths: 0, seconds: 0 });
    this.view.append(renderer.domElement, this.veil);
    // Ready the close-ups now, so the first dive does not stutter.
    for (const { scene: inner, camera } of Object.values(this.closeups)) renderer.compile(inner, camera);
    renderer.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.ready = false;
      this.onLost?.();
    });
    // The body leans a little towards a mouse; touch has no such pointer.
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      this.aim.toX = (e.clientX / innerWidth) * 2 - 1;
      this.aim.toY = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
    this.section.addEventListener("click", (e) => {
      if (this.ready && this.at > this.steps.length - 1.2 && e.target.closest(".explorer, .explore") && !e.target.closest(".part, .picker")) this.pickAt(e.clientX, e.clientY);
    });
    this.ready = true;
  }

  // Where the camera stands to show each of ORGANS, from the part's own size.
  measure(THREE) {
    this.spots = new Map();
    for (const organ of ORGANS) {
      const box = new THREE.Box3();
      for (const name of organ.parts) {
        if (name === "heart") box.expandByObject(this.heart);
        else if (name === "eyes") box.set(new THREE.Vector3(-0.06, 1.48, 0.1), new THREE.Vector3(0.06, 1.55, 0.16));
        else box.expandByObject(this.parts[name].mesh);
      }
      // The page shows nothing below the hips, so nor does this.
      box.min.y = Math.max(box.min.y, 0.8);
      const middle = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const [s, c] = [Math.abs(Math.sin(organ.turn)), Math.abs(Math.cos(organ.turn))];
      this.spots.set(organ.id, {
        x: middle.x, y: middle.y, z: middle.z, turn: organ.turn, zoom: organ.zoom,
        wide: size.x * c + size.z * s, high: size.y, deep: size.x * s + size.z * c,
      });
    }
    this.ray = new THREE.Raycaster();
    this.point = new THREE.Vector2();
  }

  // A click on the body: organs come first, then vessels and bones, then skin.
  pickAt(x, y) {
    const box = this.view.getBoundingClientRect();
    this.point.set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2);
    this.ray.setFromCamera(this.point, this.camera);
    const rank = (id) => (id === "skin" ? 3 : id === "bones" ? 2 : id === "vessels" || id === "diaphragm" ? 1 : 0);
    let best = null;
    for (const organ of ORGANS) {
      const nodes = organ.parts.flatMap((name) => (name === "heart" ? [this.heart] : name === "eyes" ? this.face.eyes : [this.parts[name].mesh]));
      const hit = this.ray.intersectObjects(nodes, true)[0];
      if (!hit || (organ.id === "diaphragm" && this.organ !== organ)) continue;
      const score = rank(organ.id) * 10 + hit.distance;
      if (!best || score < best.score) best = { id: organ.id, score };
    }
    if (best && best.id !== this.organ.id) this.onPick?.(best.id);
  }

  material(THREE, look, clear, faint, lift) {
    const material = new THREE.MeshStandardMaterial({ color: look.color, roughness: look.rough, metalness: 0, envMapIntensity: look.shine ?? 0.55 });
    const rim = { value: new THREE.Color(look.rim ?? look.color) };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms, { uClear: clear, uFaint: faint, uRim: rim, uLift: lift });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float _ao;\nvarying float vAo;\nvarying vec3 vBody;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAo = _ao;\nvBody = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform vec3 uHeart; uniform vec3 uRim; uniform float uFlow; uniform float uQuiet; uniform float uScan; uniform float uClear; uniform float uFaint; uniform float uLift;
          varying float vAo; varying vec3 vBody;`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          diffuseColor.rgb *= mix(diffuseColor.rgb * 0.55, vec3(1.0), smoothstep(0.1, 0.85, max(vAo, uLift)));`)
        .replace("#include <opaque_fragment>", `
          float away = distance(vBody, uHeart);
          outgoingLight *= 1.0 - 0.62 * uQuiet;
          outgoingLight += diffuseColor.rgb * 1.3 * uLift * (1.0 - smoothstep(0.0, 0.5, dot(outgoingLight, vec3(0.333)))); // fill light for the picked part
          ${look.wave ? `
          // Red cells running outwards from the heart.
          float lane = away * 130.0 - uFlow;
          float cell = mod(floor(lane), 64.0);
          float across = fract(dot(vBody, vec3(150.0, 40.0, 130.0)) + fract(sin(cell * 7.3) * 913.7)) - 0.5;
          float bead = smoothstep(0.5, 0.2, length(vec2(fract(lane) - 0.5, across)));
          outgoingLight *= mix(0.72, 1.35 + 0.5 * fract(sin(cell * 12.9) * 43758.5), bead);
          // The heart model has its own great vessels; hide these under it.
          if (away < 0.075) discard;` : ""}
          ${look.layer ? `
          float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          float outline = pow(1.0 - facing, 2.4);
          outgoingLight = mix(outgoingLight, mix(outgoingLight, uRim, 0.75) * (0.45 + outline), uClear);
          diffuseColor.a = clamp(mix(1.0, uFaint + outline * (uFaint * 6.0 + 0.2) * step(0.001, uFaint), uClear), 0.0, 1.0);` : ""}
          float edge = exp(-max(uScan - vBody.y, 0.0) / 0.018) * step(uScan, 1.84);
          outgoingLight += vec3(1.0, 0.42, 0.3) * edge * 1.6;
          diffuseColor.a = max(diffuseColor.a, edge * 0.8);
          #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => (look.wave ? "wave" : "layer");
    return material;
  }

  buildHeart(THREE, source) {
    let mesh;
    source.traverse((o) => { if (o.isMesh) mesh = o; });
    const box = new THREE.Box3().setFromObject(source);
    const middle = box.getCenter(new THREE.Vector3());
    const shader = mesh.material;
    shader.envMapIntensity = 0.65;
    shader.transparent = true;
    mesh.renderOrder = 1;
    this.heartClear = { value: 0 };
    this.heartDim = this.eyesDim = 0;
    shader.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms, { uClear: this.heartClear });
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uClear;")
        .replace("#include <opaque_fragment>", `
          float outline = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.4);
          outgoingLight = mix(outgoingLight, vec3(1.0, 0.5, 0.44) * (0.3 + outline), uClear);
          diffuseColor.a = mix(1.0, 0.04 + outline * 0.3, uClear);
          #include <opaque_fragment>`);
      // The muscle below the great vessels tightens, lifts and twists a
      // little, as a real one does. The vessels above it barely move.
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uBeat; uniform vec3 uHeart;")
        .replace("#include <project_vertex>", `
          vec4 placed = modelMatrix * vec4(transformed, 1.0);
          vec3 rel = placed.xyz - uHeart;
          float muscle = smoothstep(0.035, -0.045, rel.y) * uBeat;
          float twist = muscle * 0.1;
          rel.xz = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * rel.xz * (1.0 - 0.1 * muscle);
          rel.y += muscle * 0.007;
          vec4 mvPosition = viewMatrix * vec4(uHeart + rel, 1.0);
          gl_Position = projectionMatrix * mvPosition;`);
    };
    const inner = new THREE.Group();
    inner.add(source);
    source.position.sub(middle);
    const group = new THREE.Group();
    group.add(inner);
    group.position.set(HEART.x, HEART.y, HEART.z);
    group.scale.setScalar(HEART.size);
    mesh.frustumCulled = false;
    this.heart = group;
    this.heartMesh = mesh;
    return group;
  }

  resize() {
    const { clientWidth, clientHeight } = this.view;
    if (clientWidth === this.width && clientHeight === this.height) return;
    this.width = clientWidth;
    this.height = clientHeight;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / (clientHeight || 1);
  }

  // Where .part-view stands once the last chapter has reached the top.
  findSpace() {
    if (this.at < this.steps.length - 2.2) return;
    const { slot, chapter } = this;
    const box = slot.getBoundingClientRect();
    if (!box.height) return;
    const { top } = chapter.getBoundingClientRect();
    // Once it sticks, or scrolls away with the words, the part stays put.
    if (top < -1 && this.free?.window === innerWidth * 1e4 + innerHeight) return;
    this.free = { x: box.left + box.width / 2, y: box.top - top + box.height / 2, width: box.width, height: box.height, window: innerWidth * 1e4 + innerHeight };
    this.view.classList.toggle("is-picking", this.pose.picked > 0.5);
  }

  get visible() {
    const box = this.section.getBoundingClientRect();
    return box.bottom > 0 && box.top < innerHeight;
  }

  // Called on every animation frame while the page is visible.
  frame(values, t) {
    if (!this.ready || !this.visible) return;
    const gap = t - (this.last ?? t);
    this.last = t;
    // The last chapter can be taller than the screen: it is reached when its
    // top is, and stays.
    const middles = this.steps.map((s, i) => {
      const box = s.getBoundingClientRect();
      return box.top + (i < this.steps.length - 1 ? box.height : Math.min(box.height, innerHeight)) / 2;
    });
    const box = this.view.getBoundingClientRect();
    this.top = box.top;
    const target = scrollAt(middles, box.top + box.height / 2, HOLD * innerHeight);
    // Follow the scroll with a little weight, but jump after a long pause.
    this.at += (target - this.at) * (gap > 250 ? 1 : 1 - Math.exp(-gap / 160));
    if (Math.abs(target - this.at) < 1e-4) this.at = target;
    const ease = 1 - Math.exp(-Math.min(gap, 250) / 260);
    this.aim.x += (this.aim.toX - this.aim.x) * ease;
    this.aim.y += (this.aim.toY - this.aim.y) * ease;
    // The words rest with the camera and step aside while the body moves.
    this.words.forEach((node, i) => {
      const show = Math.round(wordsAt(this.at, i) * 100) / 100;
      if (node.shown === show) return;
      node.shown = show;
      node.style.opacity = show;
      node.style.visibility = show ? "" : "hidden";
    });
    // Built from the hips up on arrival; skipped when arriving mid-story.
    this.began ??= this.at > 0.3 ? -Infinity : t;
    const built = smooth((t - this.began) / SCAN.ms);
    this.scan.constant = built < 1 ? SCAN.from + (SCAN.to - SCAN.from) * built : 1e3;
    this.uniforms.uScan.value = this.scan.constant;
    this.resize();
    this.findSpace();
    this.render(values, Math.min(gap, 60) / 1000);
    this.keepSmooth(gap);
  }

  // Without the 3D the chapters are plain text, all of it readable.
  showAllWords() {
    for (const node of this.words) {
      node.shown = undefined;
      node.style.opacity = node.style.visibility = "";
    }
  }

  // Slower devices get a slightly softer picture, not a stutter.
  keepSmooth(gap) {
    if (gap <= 0 || gap > 250) return;
    this.slow = this.slow * 0.95 + (gap > 30 ? 0.05 : 0);
    if (this.slow < 0.7 || this.ratio <= 1) return;
    this.ratio = Math.max(1, this.ratio - 0.35);
    this.slow = 0;
    this.width = 0;
  }

  render({ beats, breaths, seconds }, dt = 0) {
    const pose = poseAt(this.at, this.pose, this.follow(dt));
    const beat = squeeze(fraction(beats));
    const breath = inhale(fraction(breaths));
    const { uniforms, parts, camera, rig } = this;
    this.flow = ((this.flow ?? 0) + dt * (5 + 26 * beat)) % 64;
    uniforms.uFlow.value = this.flow;
    this.veil.style.opacity = pose.veil;
    if (pose.through) this.veil.style.background = this.closeups[pose.through].wash;
    if (pose.scene !== "body") {
      this.renderCloseup(this.closeups[pose.scene], { dt, beat, seconds, within: pose.within, aim: this.aim });
      return;
    }
    uniforms.uBeat.value = beat;
    uniforms.uQuiet.value = pose.near;

    const { open, near } = pose;
    parts.skin.clear.value = 1;
    parts.skin.faint.value = 0.07 * (1 - 0.5 * open) * (1 - smooth(near, 0.1, 0.75));
    parts.skin.mesh.visible = parts.skin.depth.visible = near < 0.9;
    // Bones turn to glass as the body opens; the skull shows the brain.
    const glass = smooth(open, 0, 0.55);
    for (const [name, most] of [["ribs", 1], ["skull", 0.8], ["jaw", 0.8], ["limbs", 0.75], ["spine", 0]]) {
      parts[name].clear.value = Math.max(0.25 * (name === "ribs"), most * glass, near);
      parts[name].faint.value = 0.1 * (1 - 0.85 * near);
    }
    for (const side of ["left", "right"]) {
      parts[`lung-${side}`].clear.value = near;
      parts[`lung-${side}`].faint.value = 0.06;
    }

    // Ribs and lungs fill with the counted breath, each about its own root.
    this.place("ribs", pose, seconds, breath * 0.016, 0, 1.25, -0.02);
    for (const [side, x] of [["left", 0.03], ["right", -0.03]]) {
      this.place(`lung-${side}`, pose, seconds, breath * 0.045, x, 1.24, 0.08);
    }
    for (const name of ["liver", "stomach", "gallbladder", "pancreas", "large-intestine", "small-intestine"]) {
      this.place(name, pose, seconds, 0, 0, 0, 0, breath * -0.004);
    }

    // On wide screens the words sit on the left and the body to their right;
    // on tall ones the body sits above the words.
    const { width, height } = this;
    const tall = width < 760 || width < height;
    const sway = Math.sin((seconds / 5) % (Math.PI * 2)) * (0.05 + 0.07 * near);
    const turn = pose.turn + sway + this.aim.x * 0.2;
    const rise = pose.lift - this.aim.y * 0.07;
    const { picked } = pose;
    const far = pose.far * (tall ? 1.5 - 0.5 * picked : 1);
    camera.position.set(
      pose.x + Math.sin(turn) * Math.cos(rise) * far,
      pose.y + Math.sin(rise) * far,
      pose.z + Math.cos(turn) * Math.cos(rise) * far,
    );
    camera.lookAt(pose.x, pose.y, pose.z);
    // Centred in what the top bar leaves visible; on tall screens the closer
    // steps have more words, so the picture moves up to make room.
    const shift = tall ? height * pose.up : -this.header.offsetHeight / 2;
    // A picked part stands in the middle of the space its words leave free.
    const { offX, offY } = offsetAt({ offX: tall ? 0 : -width * 0.17, offY: shift }, this.free, picked, width, height);
    camera.setViewOffset(width, height, offX, Math.max(this.top, 0) + offY, width, height);
    camera.updateProjectionMatrix();
    this.focus(pose, dt, breath);
    this.lookAt.x = Math.max(-1, Math.min(1, turn * 0.9 + this.aim.x * 0.5));
    this.lookAt.y = this.aim.y;
    this.face.update({ mouth: smooth(pose.mouth, 0.35, 1), seconds, look: this.lookAt, ...this.faceShown(pose) });
    rig.position.set(pose.x, pose.y, pose.z);
    rig.rotation.y = turn;
    this.renderer.render(this.scene, camera);
  }

  // Teeth and tongue have no glass version, so they go when the skull does.
  faceShown({ near, picked }) {
    const id = picked > 0.5 ? this.organ?.id : null;
    const whole = !id || id === "skin" || id === "bones";
    return { mouthShown: near < 0.9 && whole, eyesShown: near < 0.9, eyesClear: smooth(picked, 0.3, 0.9) * this.eyesDim };
  }

  // Moves `spot` towards the picked part, or jumps while it is out of sight.
  follow(dt) {
    const spot = this.spots?.get(this.organ?.id);
    if (!spot) return null;
    const goal = { ...spot, far: this.fit(spot) };
    const ease = this.spot && this.pose.picked > 0.2 ? 1 - Math.exp((-dt * 1000) / SOFT) : 1;
    this.spot ??= { ...goal };
    for (const key of ["x", "y", "z", "turn"]) this.spot[key] += (goal[key] - this.spot[key]) * ease;
    this.spot.far *= (goal.far / this.spot.far) ** ease;
    return this.spot;
  }

  // How far back the camera stands so the part fills the free space.
  fit({ wide, high, deep, zoom }) {
    const { free, height } = this;
    if (!free?.height) return 1;
    const view = 2 * Math.tan((this.camera.fov / 2) * (Math.PI / 180)); // what one metre away shows
    const far = (Math.max(high / free.height, wide / free.width) * height * 1.14) / view;
    return Math.max(0.3, far / zoom + deep * 0.4);
  }

  // In the last chapter the picked part stays solid and the rest turns to
  // glass. Runs after the story has set every part, and adds to it.
  focus({ picked, open }, dt, breath) {
    const { organ, parts } = this;
    const ease = 1 - Math.exp((-dt * 1000) / 180);
    const goal = (names) => (organ && !organ.whole && !names.some((n) => organ.parts.includes(n)) ? 1 : 0);
    for (const [name, part] of Object.entries(parts)) {
      const { mesh, depth, look, clear, faint } = part;
      const chosen = !!organ?.parts.includes(name) && picked > 0.5;
      part.dim += (goal([name]) - part.dim) * (picked ? ease : 1);
      if (look.layer === 1) clear.value = faint.value = 0;
      const glass = smooth(picked, 0.3, 0.9) * part.dim;
      const solid = chosen && !organ.whole ? smooth(picked, 0.5, 1) * (1 - part.dim) : 0;
      clear.value = Math.max(clear.value * (1 - solid), glass);
      part.lift.value = 0.55 * solid;
      const thin = look.layer === 1 ? 0.035 : name === "skin" ? 0.045 : 0.03;
      faint.value += (thin - faint.value) * glass;
      if (chosen && organ.whole) faint.value = 0.07 + 0.11 * smooth(picked, 0.5, 1);
      // The picked part is drawn first, so glass in front cannot hide it.
      mesh.renderOrder = solid > 0.5 ? -1 : look.layer * 2 + 1;
      if (look.only) mesh.visible = depth.visible = picked > 0.5 && part.dim < 0.95 && !organ.whole;
      else if (look.layer === 1) depth.visible = clear.value > 0.01;
    }
    this.eyesDim += ((goal(["eyes"]) && organ.id !== "bones" ? 1 : 0) - this.eyesDim) * (picked ? ease : 1);
    this.heartDim += (goal(["heart"]) - this.heartDim) * (picked ? ease : 1);
    this.heartClear.value = smooth(picked, 0.3, 0.9) * this.heartDim;
    this.heartMesh.renderOrder = this.heartClear.value > 0.5 ? 2 : -1;
    // The dome flattens as the counted breath comes in.
    const dome = parts.diaphragm;
    const flat = 1 - 0.1 * breath;
    for (const node of [dome.mesh, dome.depth]) {
      node.scale.y = dome.scale.y * flat;
      node.position.y = 0.99 + (dome.base.y - 0.99) * flat;
    }
  }

  renderCloseup(closeup, moment) {
    const { width, height } = this;
    const { scene, camera } = closeup;
    const tall = width < 760 || width < height;
    closeup.update(moment);
    // Tall screens see a narrower slice, so step back by widening the lens.
    closeup.lens ??= camera.fov;
    camera.fov = closeup.lens * (tall ? 1.45 : 1);
    camera.aspect = width / (height || 1);
    camera.setViewOffset(width, height, tall ? 0 : -width * 0.15, Math.max(this.top, 0) + (tall ? height * 0.13 : 0), width, height);
    camera.updateProjectionMatrix();
    this.renderer.render(scene, camera);
  }

  // Puts a part where the opening body wants it: moved apart, drifting a
  // little while it hangs free, and swollen by `swell` about (x, y, z).
  place(name, { open }, seconds, swell, x, y, z, sink = 0) {
    const part = this.parts[name];
    const { x: dx, y: dy, z: dz, from } = APART[name];
    const out = smooth(open, from, from + 0.5);
    const side = Math.sign(dx);
    const drift = Math.sin((seconds * 0.9 + side) % (Math.PI * 2)) * 0.005 * out;
    for (const node of [part.mesh, part.depth]) {
      if (!node) continue;
      node.scale.copy(part.scale).multiplyScalar(1 + swell);
      node.position.set(
        part.base.x + (part.base.x - x) * swell + dx * out,
        part.base.y + (part.base.y - y) * swell + dy * out + drift + sink,
        part.base.z + (part.base.z - z) * swell + dz * out,
      );
    }
  }
}
