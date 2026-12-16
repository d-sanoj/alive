// app/views/closeups.js
//
// Three places too small to see, built from code rather than scans: inside an
// artery, the surface of the tongue, and the lining of the gut. Sizes within
// each scene keep their real proportions where it matters (a red cell is a
// dimpled disc about 8 µm wide and 2 µm thick); colours and crowding are
// chosen so you can see what is going on.
// Every position is a wrapped fraction, so nothing here grows with time.

const TAU = Math.PI * 2;
const wrap = (v) => v - Math.floor(v);
const ease = (v) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

// The same numbers on every visit, so the scenes always look as designed.
const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// A patchwork of cells, for the walls: xy to the nearest seed, z its number.
const CELLS = `
  vec2 cellHash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  vec3 cells(vec2 p) {
    vec2 n = floor(p), f = fract(p); float first = 8.0, second = 8.0, id = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j)), o = cellHash(n + g); float d = length(g + o - f);
      if (d < first) { second = first; first = d; id = o.x; } else if (d < second) second = d;
    }
    return vec3(first, second - first, id);
  }`;

// Matte, softly lit at the edges, like the rest of the body.
function soft(THREE, color, { rough = 0.55, rim = 0.35, vertex = "", head = "", paint = "", uniforms = {}, key = "", ...rest } = {}) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: rough, envMapIntensity: 0.6, ...rest });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAt;\n${head}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvAt = position;\n${vertex}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAt;\n${CELLS}\n${head}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${paint}`)
      .replace("#include <opaque_fragment>", `
        float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.6);
        outgoingLight += diffuseColor.rgb * edge * ${rim.toFixed(2)} * 2.0;
        ${rest.transparent ? "diffuseColor.a = clamp(diffuseColor.a + edge * 0.6, 0.0, 1.0);" : ""}
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `soft-${key}-${rim}-${!!rest.transparent}`;
  return material;
}

function stage(THREE, environment, color, fog, lights) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.background = new THREE.Color(color);
  scene.fog = new THREE.Fog(color, ...fog);
  for (const [tint, power, x, y, z] of lights) {
    const light = new THREE.DirectionalLight(tint, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  return scene;
}

const instances = (THREE, scene, geometry, material, count) => {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
};
const lathe = (THREE, points, around) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), around);

// ---- inside an artery --------------------------------------------------
export function buildBlood(THREE, environment, light) {
  const rnd = random(7);
  const scene = stage(THREE, environment, "#5c0c14", [7, 40], [["#ffe2cf", 2.4, 3, 5, 6], ["#ff5a48", 1.8, -5, -2, -4]]);
  const R = 5;
  const bend = (z, out) => { out.x = Math.sin(z * 0.075) * 2.6; out.y = Math.sin(z * 0.05 + 0.4) * 1.5 - 0.58; return out; };
  const mid = {};

  // The wall: one layer of long flat cells, lying along the flow.
  const tube = new THREE.CylinderGeometry(R, R, 78, 72, 130, true).rotateX(Math.PI / 2);
  const at = tube.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i) - 33;
    bend(z, mid);
    at.setXYZ(i, at.getX(i) + mid.x, at.getY(i) + mid.y, z);
  }
  tube.computeVertexNormals();
  const wall = new THREE.Mesh(tube, soft(THREE, "#b23a3c", {
    side: THREE.BackSide, rough: 0.5, rim: 0.15, key: "wall",
    paint: `
      vec3 c = cells(vec2(atan(vAt.y, vAt.x) * 5.1, vAt.z * 0.42));
      float seam = smoothstep(0.0, 0.14, c.y);
      float nucleus = smoothstep(0.24, 0.1, c.x);
      diffuseColor.rgb *= mix(0.6, 0.9 + c.z * 0.25, seam);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.05, 0.1), nucleus * 0.4);`,
  }));
  wall.frustumCulled = false;
  scene.add(wall);

  // Red cells: the measured dimpled profile (Evans & Fung), turned on a lathe.
  const half = (r) => Math.sqrt(Math.max(0, 1 - r * r)) * (0.1036 + 1.0013 * r * r - 0.5614 * r ** 4);
  const rim = Array.from({ length: 15 }, (_, i) => Math.sin((i / 14) * Math.PI / 2));
  const profile = [...rim.map((r) => [r, -half(r)]), ...rim.slice(0, -1).reverse().map((r) => [r, half(r)])];
  const red = instances(THREE, scene, lathe(THREE, profile, 28), soft(THREE, "#c9252c", { rough: 0.38, rim: 0.5, key: "red" }), light ? 300 : 560);
  const bits = instances(THREE, scene, new THREE.IcosahedronGeometry(1, 2).scale(1, 0.45, 0.8), soft(THREE, "#f2c79c", { rim: 0.4, key: "bit" }), light ? 26 : 48);

  // White cells: larger, ruffled, rolling along the wall.
  const ball = new THREE.IcosahedronGeometry(1, 12);
  const p = ball.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + 0.05 * Math.sin(x * 9 + Math.sin(y * 7) * 2) * Math.sin(y * 8 + z * 5) + 0.03 * Math.sin(z * 17 + x * 13) * Math.sin(y * 19);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  ball.computeVertexNormals();
  const white = instances(THREE, scene, ball, soft(THREE, "#f1dfd6", { rough: 0.7, rim: 0.35, key: "white" }), 4);

  const swarm = (mesh, size, inner, outer, speed, spin) => Array.from({ length: mesh.count }, () => {
    const r = Math.sqrt(inner + rnd() * (outer - inner)) * R;
    return {
      r, turn: rnd() * TAU, z: rnd(), size: size * (0.92 + rnd() * 0.16), spin: (rnd() - 0.5) * spin,
      // Fastest in the middle of the stream, slowest along the wall.
      speed: speed * (1.15 - (r / R) ** 2), angle: rnd(),
      axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
      rest: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * TAU, rnd() * TAU, 0)),
    };
  });
  const flocks = [
    [red, swarm(red, 0.56, 0.05, 0.8, 0.15, 0.5)],
    [bits, swarm(bits, 0.15, 0.1, 0.84, 0.15, 0.9)],
    [white, swarm(white, 0.95, 0.5, 0.58, 0.06, 0.3)],
  ];
  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 90);
  return {
    scene, camera, wash: "#7d0f17",
    update({ dt, beat, within, aim }) {
      // Blood surges with each counted beat and never quite stops.
      const push = dt * (0.35 + 1.5 * beat);
      for (const [mesh, flock] of flocks) {
        for (let i = 0; i < flock.length; i++) {
          const c = flock[i];
          c.z = wrap(c.z + c.speed * push);
          c.angle = wrap(c.angle + c.spin * push);
          const z = 5 - c.z * 70;
          bend(z, mid);
          v.set(mid.x + Math.cos(c.turn) * c.r, mid.y + Math.sin(c.turn) * c.r, z);
          q.setFromAxisAngle(c.axis, c.angle * TAU).multiply(c.rest);
          mesh.setMatrixAt(i, m.compose(v, q, s.setScalar(c.size)));
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      const z = 3.5 - within * 5;
      bend(z, mid);
      camera.position.set(mid.x + aim.x * 0.7, mid.y - aim.y * 0.5, z);
      bend(z - 14, mid);
      camera.lookAt(mid.x, mid.y, z - 14);
    },
  };
}

// ---- the tongue, down to a taste bud --------------------------------------
export function buildTaste(THREE, environment, light) {
  const rnd = random(21);
  const scene = stage(THREE, environment, "#6d2430", [13, 34], [["#fff0e2", 2.5, 4, 8, 7], ["#ff7a66", 1.6, -6, 3, -5]]);
  const uTime = { value: 0 };
  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
  const ground = (x, z) => Math.sin(x * 0.5) * 0.14 + Math.sin(z * 0.42 + x * 0.2) * 0.2;

  const floor = new THREE.PlaneGeometry(46, 40, 90, 80).rotateX(-Math.PI / 2).translate(0, 0, -9);
  const f = floor.attributes.position;
  for (let i = 0; i < f.count; i++) f.setY(i, ground(f.getX(i), f.getZ(i)));
  floor.computeVertexNormals();
  scene.add(new THREE.Mesh(floor, soft(THREE, "#b04a50", { rough: 0.5, rim: 0.1, key: "floor" })));

  // The big fungiform papilla in the middle is cut in half to show its buds.
  const HERO = { x: 0, z: 0, size: 2.1 };
  const dome = [[0.0, 2.0], [0.42, 1.96], [0.78, 1.78], [0.98, 1.48], [1.0, 1.15], [0.86, 0.82], [0.74, 0.5], [0.76, 0.2], [0.95, -0.12]];
  const curve = new THREE.CatmullRomCurve3(dome.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(40).map((p) => [Math.max(0, p.x), p.y]).reverse();

  const spots = [];
  for (let i = 0; i < 400 && spots.length < 13; i++) {
    const x = (rnd() - 0.5) * 30, z = 3 - rnd() * 21, size = 0.9 + rnd() * 0.45;
    if (Math.hypot(x, z) < 5 || (Math.abs(x) < 4 && z > 0) || spots.some((o) => Math.hypot(o.x - x, o.z - z) < 4)) continue;
    spots.push({ x, z, size });
  }
  const domes = instances(THREE, scene, lathe(THREE, curve, 40), soft(THREE, "#d9474b", { rough: 0.42, rim: 0.3, key: "dome" }), spots.length);
  spots.forEach((o, i) => domes.setMatrixAt(i, m.compose(v.set(o.x, ground(o.x, o.z), o.z), q.identity(), s.setScalar(o.size))));

  // Filiform papillae: the rough, tasteless ones that cover most of the tongue.
  const spike = lathe(THREE, [[0.2, 0], [0.19, 0.3], [0.15, 0.62], [0.09, 0.92], [0.035, 1.12], [0, 1.17]], 9);
  const spikes = instances(THREE, scene, spike, soft(THREE, "#eda79b", {
    rough: 0.6, rim: 0.35, key: "spike", uniforms: { uTime }, head: "uniform float uTime;",
    vertex: `
      float h = transformed.y * transformed.y;
      vec2 home = instanceMatrix[3].xz;
      transformed.z += h * (0.3 + 0.07 * sin(uTime + home.x * 0.5 + home.y * 0.35));
      transformed.x += h * 0.06 * sin(uTime + home.y * 0.6);`,
    paint: "diffuseColor.rgb *= mix(vec3(0.6, 0.36, 0.38), vec3(1.12, 1.04, 1.0), smoothstep(0.0, 0.95, vAt.y));",
  }), light ? 1500 : 2600);
  let placed = 0;
  for (let i = 0; i < 40000 && placed < spikes.count; i++) {
    const x = (rnd() - 0.5) * 36, z = 7 - rnd() * 30;
    const inFront = Math.abs(x) < 3 && z > -0.4 && z < 2.6; // keep the cut face in view
    if (inFront || Math.hypot(x - HERO.x, z - HERO.z) < 2.3 || spots.some((o) => Math.hypot(o.x - x, o.z - z) < o.size * 1.05)) continue;
    const size = 0.85 + rnd() * 0.5;
    spikes.setMatrixAt(placed++, m.compose(v.set(x, ground(x, z) - 0.05, z), q.setFromEuler(e.set(0, rnd() * 0.5 - 0.25, (rnd() - 0.5) * 0.2)), s.set(size, size * (0.85 + rnd() * 0.4), size)));
  }
  spikes.count = placed;

  const hero = new THREE.Group();
  hero.scale.setScalar(HERO.size);
  scene.add(hero);
  const back = new THREE.LatheGeometry(curve.map(([x, y]) => new THREE.Vector2(x, y)), 48, Math.PI / 2, Math.PI);
  hero.add(new THREE.Mesh(back, soft(THREE, "#d9474b", { rough: 0.42, rim: 0.3, key: "dome", side: THREE.DoubleSide })));
  const face = new THREE.Shape([...curve.map(([x, y]) => new THREE.Vector2(x, y)), ...[...curve].reverse().map(([x, y]) => new THREE.Vector2(-x, y))]);
  // The cut face: a skin of flat cells over a soft core.
  hero.add(new THREE.Mesh(new THREE.ShapeGeometry(face, 24), soft(THREE, "#e48a7e", {
    rough: 0.7, rim: 0, key: "face", side: THREE.DoubleSide,
    paint: `
      float wide = mix(0.75, 1.0, smoothstep(0.45, 1.15, vAt.y)) + 0.2 * smoothstep(0.25, -0.12, vAt.y);
      float depth = min(wide - abs(vAt.x), (1.98 - vAt.y) * 1.1 - vAt.x * vAt.x * 0.35);
      float skin = 1.0 - smoothstep(0.17, 0.21, depth);
      vec3 c = cells(vAt.xy * vec2(11.0, 17.0));
      vec3 wall = mix(vec3(0.6, 0.15, 0.18), vec3(0.93, 0.47, 0.42), smoothstep(0.02, 0.12, c.y));
      wall = mix(wall, vec3(0.45, 0.1, 0.2), smoothstep(0.2, 0.1, c.x) * 0.7);
      // Loose tissue: crossing strands with small cells between them.
      vec3 loose = cells(vAt.xy * vec2(5.0, 3.4) + cells(vAt.xy * 2.3).xy * 1.1);
      vec3 core = mix(diffuseColor.rgb * 0.84, diffuseColor.rgb * 1.02, smoothstep(0.02, 0.3, loose.y));
      core = mix(core, vec3(0.66, 0.24, 0.26), smoothstep(0.09, 0.05, loose.x) * 0.7);
      diffuseColor.rgb = mix(core, wall, skin);`,
  })));

  // Three buds: long cells packed like the segments of an orange, all
  // reaching one pore, with a nerve fibre leaving from below.
  const TASTES = ["#fff3e4", "#f6b64a", "#b7d65c", "#8fa9f2", "#ff8f7c"]; // salt, sweet, sour, bitter, umami
  const spindle = lathe(THREE, [[0, 0], [0.022, 0.03], [0.05, 0.14], [0.056, 0.22], [0.042, 0.34], [0.018, 0.45], [0.012, 0.5], [0, 0.505]], 12);
  const buds = [[-0.56, 1.5, 0.55], [0, 1.62, 0], [0.56, 1.5, -0.55]].map(([x, y, lean]) => {
    const group = new THREE.Group();
    group.position.set(x, y - 0.14, 0.01);
    group.rotation.z = lean;
    const glow = { value: 0 };
    const tint = { value: new THREE.Color() };
    const [material, dark] = ["#ffd9b4", "#eeb488"].map((color) => soft(THREE, color, { rough: 0.5, rim: 0.12, key: "bud", uniforms: { uGlow: glow, uTint: tint }, head: "uniform float uGlow; uniform vec3 uTint;", paint: "diffuseColor.rgb = mix(diffuseColor.rgb, uTint * 1.5, uGlow * 0.75) * mix(0.72, 1.0, smoothstep(0.0, 0.4, vAt.y));" }));
    for (let row = 0; row < 2; row++) for (let i = 0; i < 9 - row; i++) {
      const k = (i + row * 0.5) / 8 - 0.5;
      const shape = spindle.clone();
      const p = shape.attributes.position;
      for (let n = 0; n < p.count; n++) { // narrow below, full in the middle, one pore on top
        const h = p.getY(n) / 0.505;
        const belly = Math.sin(Math.PI * Math.min(1, h * 0.92 + 0.1)) ** 0.8;
        p.setX(n, p.getX(n) + k * 0.4 * belly);
        p.setZ(n, p.getZ(n) + (row ? 0.03 : 0.075) * Math.cos(k * Math.PI) * belly);
      }
      shape.computeVertexNormals();
      group.add(new THREE.Mesh(shape, i % 3 === 1 ? dark : material));
    }
    hero.add(group);
    const route = new THREE.CatmullRomCurve3([new THREE.Vector3(x, y - 0.14, 0.05), new THREE.Vector3(x * 0.6, 1.0, 0.08), new THREE.Vector3(x * 0.16, 0.55, 0.06), new THREE.Vector3(x * 0.1, -0.12, 0.05)]);
    hero.add(new THREE.Mesh(new THREE.TubeGeometry(route, 30, 0.02, 8), soft(THREE, "#f0c25e", { rim: 0.1, key: "nerve" })));
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshBasicMaterial({ color: "#fffbe0" }));
    hero.add(pulse);
    const pore = group.localToWorld(new THREE.Vector3(0, 0.5, 0.06));
    return { glow, tint, route, pulse, pore, at: new THREE.Vector3(x - Math.sin(lean) * 0.36, y - 0.14 + Math.cos(lean) * 0.5, 0.07).multiplyScalar(HERO.size) };
  });

  // Flavours drift down in the saliva. One at a time finds each pore.
  const shapes = [new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.IcosahedronGeometry(1, 0), new THREE.TetrahedronGeometry(1.3), new THREE.OctahedronGeometry(1.1), new THREE.DodecahedronGeometry(1)];
  const drops = shapes.map((shape, k) => ({
    mesh: instances(THREE, scene, shape, soft(THREE, TASTES[k], { rough: 0.35, rim: 0.4, key: "drop" }), 16),
    list: Array.from({ length: 16 }, () => ({ x: (rnd() - 0.3) * 15, z: 3 - rnd() * 13, y: rnd(), spin: rnd(), size: 0.09 + rnd() * 0.07, speed: 0.04 + rnd() * 0.04 })),
  }));
  const guests = instances(THREE, scene, new THREE.IcosahedronGeometry(0.11, 2), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.3 }), 3);
  const tints = TASTES.map((c) => new THREE.Color(c));
  let round = 0;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  return {
    scene, camera, wash: "#b9525a",
    update({ dt, seconds, within, aim }) {
      uTime.value = (seconds * 1.1) % TAU;
      for (const { mesh, list } of drops) {
        list.forEach((d, i) => {
          d.y = wrap(d.y - d.speed * dt);
          d.spin = wrap(d.spin + dt * 0.08);
          q.setFromEuler(e.set(d.spin * TAU, d.spin * TAU * 2, 0));
          mesh.setMatrixAt(i, m.compose(v.set(d.x, 1.4 + d.y * 8, d.z), q, s.setScalar(d.size * ease(d.y * 8) * ease((1 - d.y) * 8))));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
      round = wrap(round + dt / 24); // fifteen tastings, then round again
      buds.forEach((bud, i) => {
        const turn = round * 5 + i / 3;
        const k = (Math.floor(turn) * 2 + i) % 5;
        const t = wrap(turn);
        const fall = ease(t / 0.4);
        v.copy(bud.at);
        v.y += (1 - fall) * 2.6;
        v.x += Math.sin((1 - fall) * 4 + i) * 0.5 * (1 - fall);
        guests.setMatrixAt(i, m.compose(v, q.identity(), s.setScalar(t < 0.4 ? ease(t * 12) : ease((0.48 - t) / 0.08))));
        guests.setColorAt(i, tints[k]);
        bud.tint.value.copy(tints[k]);
        bud.glow.value = ease((t - 0.38) / 0.06) * (1 - ease((t - 0.6) / 0.35));
        const run = (t - 0.46) / 0.34;
        bud.pulse.visible = run > 0 && run < 1;
        if (bud.pulse.visible) bud.route.getPoint(run, bud.pulse.position);
      });
      guests.instanceMatrix.needsUpdate = true;
      guests.instanceColor.needsUpdate = true;
      // Arrive high over the tongue, settle in front of the cut papilla.
      const high = ease(-within), away = ease(within);
      camera.position.set(aim.x * 1.2 + high * 3, 4.6 - aim.y * 0.6 + high * 8 - away * 0.8, 10.2 + high * 5 - away * 3.5);
      camera.lookAt(0, 2.5 - high, 0);
    },
  };
}

// ---- the lining of the gut -----------------------------------------------
export function buildGut(THREE, environment, light) {
  const rnd = random(5);
  const scene = stage(THREE, environment, "#5f2123", [12, 34], [["#fff0df", 2.5, 5, 9, 7], ["#ff8466", 1.7, -6, 2, -6]]);
  const uTime = { value: 0 }, uWave = { value: -30 };
  const q = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
  // Circular folds run across the gut, and its sides curve up and over.
  const ground = (x, z) => 0.012 * x * x + 0.9 * (0.5 + 0.5 * Math.sin(z * 0.62 + 1.1)) ** 2 - 0.2;
  const MOVE = `
    float lean = clamp(up / 3.2, 0.0, 1.3); lean *= lean;
    float wave = exp(-pow((home.y - uWave) / 2.6, 2.0));
    float squeeze = wave * 0.9;`;

  const floor = new THREE.PlaneGeometry(48, 44, 90, 110).rotateX(-Math.PI / 2).translate(0, 0, -12);
  const f = floor.attributes.position;
  for (let i = 0; i < f.count; i++) f.setY(i, ground(f.getX(i), f.getZ(i)));
  floor.computeVertexNormals();
  scene.add(new THREE.Mesh(floor, soft(THREE, "#b0504a", {
    rough: 0.6, rim: 0.1, key: "gutfloor", uniforms: { uTime, uWave }, head: "uniform float uTime; uniform float uWave;",
    vertex: `float up = 0.0; vec2 home = position.xz; ${MOVE} transformed.y += squeeze;`,
    // Between the villi lie the crypts, the pits where new cells are born.
    paint: `
      vec3 pit = cells(vAt.xz * 1.5);
      vec3 c = cells(vAt.xz * 6.5);
      diffuseColor.rgb *= mix(0.8, 1.1, smoothstep(0.0, 0.16, c.y)) * mix(0.82, 1.12, smoothstep(0.5, 0.22, pit.x));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.02, 0.03), smoothstep(0.17, 0.09, pit.x));`,
  })));

  // Villi. A wave of muscle rolls through and lifts and leans them.
  const finger = [[0.46, -0.3], [0.42, 0.1], [0.38, 0.7], [0.37, 1.4], [0.36, 2.0], [0.31, 2.45], [0.2, 2.74], [0.08, 2.86], [0, 2.88]];
  const smoothFinger = new THREE.CatmullRomCurve3(finger.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(20).map((p) => [Math.max(0, p.x), p.y]);
  const patch = `
    vec3 c = cells(vec2(atan(vAt.z, vAt.x) * 2.87, vAt.y * 5.5));
    diffuseColor.rgb *= mix(0.74, 1.0 + c.z * 0.08, smoothstep(0.0, 0.16, c.y));`;
  const villi = instances(THREE, scene, lathe(THREE, smoothFinger, 18), soft(THREE, "#dd7566", {
    rough: 0.55, rim: 0.32, key: "villus", uniforms: { uTime, uWave }, head: "uniform float uTime; uniform float uWave;",
    vertex: `
      float up = transformed.y; vec2 home = instanceMatrix[3].xz; ${MOVE}
      transformed.x += lean * 0.22 * sin(uTime + home.x * 0.7 + home.y * 0.4);
      transformed.z += lean * (0.16 * sin(uTime + home.y * 0.8) - wave * 0.9);
      transformed.y += squeeze;`,
    paint: `${patch} diffuseColor.rgb *= mix(vec3(0.52, 0.3, 0.32), vec3(1.08, 1.02, 0.98), smoothstep(-0.2, 2.3, vAt.y));`,
  }), light ? 620 : 1150);
  let placed = 0;
  const taken = [];
  for (let i = 0; i < 60000 && placed < villi.count; i++) {
    const x = (rnd() - 0.5) * 32, z = 5.5 - rnd() * 32;
    if ((z > -2.2 && Math.abs(x) < 4.6) || taken.some((o) => Math.hypot(o[0] - x, o[1] - z) < 0.84)) continue;
    taken.push([x, z]);
    const size = 0.85 + rnd() * 0.35;
    villi.setMatrixAt(placed++, m.compose(v.set(x, ground(x, z), z), q.setFromEuler(e.set((rnd() - 0.5) * 0.2, rnd() * TAU, (rnd() - 0.5) * 0.2)), s.set(1, size, 1)));
  }
  villi.count = placed;

  // Three large villi in front, clear enough to see what they carry.
  const heroes = [[-2.5, -0.7, 1.35], [0.15, 0.5, 1.62], [2.75, -0.5, 1.4]].map(([x, z, size], n) => {
    const group = new THREE.Group();
    group.position.set(x, ground(x, z) - 0.1, z);
    group.scale.set(size * 1.45, size, size * 1.45);
    scene.add(group);
    // In by the artery, up the sides, over the tip, and back by the vein.
    const loops = [0.15, 1.2, 2.25].map((turn, i) => {
      const c = Math.cos(turn), d = Math.sin(turn), r = 0.25;
      return new THREE.CatmullRomCurve3([[-r, -0.3], [-r, 0.8], [-r * 0.96, 1.8], [-r * 0.62, 2.42], [0, 2.6], [r * 0.62, 2.42], [r * 0.96, 1.8], [r, 0.8], [r, -0.3]].map(([a, y]) => new THREE.Vector3(a * c, y - i * 0.07, a * d)));
    });
    const blend = `diffuseColor.rgb = mix(vec3(0.75, 0.05, 0.07), vec3(0.13, 0.16, 0.55), smoothstep(-0.12, 0.14, vAt.x * 1.0));`;
    for (const loop of loops) group.add(new THREE.Mesh(new THREE.TubeGeometry(loop, 60, 0.03, 8), soft(THREE, "#ffffff", { rough: 0.45, rim: 0.08, key: "loop", paint: blend })));
    for (const y of [0.5, 0.95, 1.4, 1.85]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.014, 6, 40).rotateX(Math.PI / 2 + 0.14), soft(THREE, "#ffffff", { rough: 0.45, rim: 0.08, key: "loop", paint: blend }));
      ring.position.y = y;
      group.add(ring);
    }
    group.add(new THREE.Mesh(lathe(THREE, [[0.075, -0.3], [0.08, 1], [0.085, 1.9], [0.06, 2.15], [0, 2.22]], 16), soft(THREE, "#ecc65c", { rough: 0.5, rim: 0.12, key: "lacteal" })));
    const skin = new THREE.Mesh(lathe(THREE, smoothFinger, 48), soft(THREE, "#f08a78", {
      rough: 0.4, rim: 0.4, key: "glass", transparent: true, opacity: 0.2, depthWrite: false,
      paint: `${patch} float line = 1.0 - smoothstep(0.02, 0.14, c.y); diffuseColor.a = 0.16 + line * 0.2 + smoothstep(0.17, 0.09, c.x) * 0.22;`,
    }));
    skin.renderOrder = 2;
    group.add(skin);
    return { group, loops, size, phase: n * 1.7 };
  });

  // Food: sugars and amino acids for the blood, fats for the milky vessel.
  const FOOD = ["#ffe9b8", "#ff9d5c", "#fff8ee"];
  const tints = FOOD.map((c) => new THREE.Color(c));
  const loose = instances(THREE, scene, new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 0.4, envMapIntensity: 0.8 }), light ? 90 : 170);
  const floats = Array.from({ length: loose.count }, (_, i) => {
    loose.setColorAt(i, tints[i % 3]);
    return { x: (rnd() - 0.5) * 22, y: 2.6 + rnd() * 5, z: rnd(), bob: rnd() * TAU, size: 0.05 + rnd() * 0.07, speed: 0.012 + rnd() * 0.012 };
  });
  const eaten = instances(THREE, scene, new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 0.4, envMapIntensity: 0.8 }), 45);
  const meals = Array.from({ length: eaten.count }, (_, i) => {
    eaten.setColorAt(i, tints[i % 3]);
    return { hero: heroes[i % heroes.length], turn: rnd() * Math.PI, y: 1.2 + rnd() * 1.3, t: rnd(), fat: i % 3 === 2, loop: i % 3, speed: 0.07 + rnd() * 0.03 };
  });
  // Worn-out cells leaving the tips.
  const shed = instances(THREE, scene, new THREE.IcosahedronGeometry(1, 3).scale(1, 0.8, 1), soft(THREE, "#f7c0ae", { rim: 0.45, key: "shed" }), 12);
  const leaving = Array.from({ length: shed.count }, (_, i) => ({ hero: heroes[i % 3], t: i / 12, turn: rnd() * TAU }));

  const gate = new THREE.Vector3(), inner = new THREE.Vector3();
  let wave = 0;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  return {
    scene, camera, wash: "#d08573",
    update({ dt, seconds, within, aim }) {
      uTime.value = (seconds * 0.9) % TAU;
      wave = wrap(wave + dt / 9);
      uWave.value = 12 - wave * 48;
      for (const h of heroes) {
        h.group.rotation.z = Math.sin(uTime.value + h.phase) * 0.05;
        const lift = Math.exp(-(((h.group.position.z - uWave.value) / 2.6) ** 2));
        h.group.scale.y = h.size * (1 - 0.1 * lift);
        h.group.rotation.x = -0.14 * lift;
        h.group.updateMatrixWorld();
      }
      floats.forEach((d, i) => {
        d.z = wrap(d.z + d.speed * dt * (1 + 2 * Math.exp(-(((6 - d.z * 30 - uWave.value) / 3) ** 2))));
        v.set(d.x, d.y + Math.sin(uTime.value + d.bob) * 0.25, 6 - d.z * 30);
        loose.setMatrixAt(i, m.compose(v, q.identity(), s.setScalar(d.size * ease(d.z * 8) * ease((1 - d.z) * 8))));
      });
      loose.instanceMatrix.needsUpdate = true;
      meals.forEach((d, i) => {
        d.t = wrap(d.t + d.speed * dt);
        // First half: in from the gut to the wall. Second half: carried off.
        const c = Math.cos(d.turn), z = Math.sin(d.turn);
        gate.set(0.03 * c, d.y * 0.8, 0.09);
        const reach = 0.37 + (1 - ease(d.t / 0.45)) * 1.1;
        inner.set(c * reach, d.y + (1 - ease(d.t / 0.45)) * 0.9, z * reach);
        if (d.t > 0.45) {
          const go = (d.t - 0.45) / 0.55;
          if (d.fat) inner.lerp(gate, ease(go * 4)).setY(inner.y - ease((go - 0.2) / 0.8) * (inner.y + 0.2));
          else inner.lerp(d.hero.loops[d.loop].getPoint(0.62 + 0.38 * ease((go - 0.15) / 0.85), v), ease(go * 3.5));
        }
        inner.applyMatrix4(d.hero.group.matrixWorld);
        eaten.setMatrixAt(i, m.compose(inner, q.identity(), s.setScalar(0.075 * ease(d.t * 10) * ease((1 - d.t) * 10))));
      });
      eaten.instanceMatrix.needsUpdate = true;
      leaving.forEach((d, i) => {
        d.t = wrap(d.t + dt * 0.045);
        const up = ease((d.t - 0.2) / 0.8);
        v.set(Math.cos(d.turn) * (0.1 + up * 0.5), 2.84 + up * 1.2, Math.sin(d.turn) * (0.1 + up * 0.5)).applyMatrix4(d.hero.group.matrixWorld);
        shed.setMatrixAt(i, m.compose(v, q.setFromEuler(e.set(up * 3, up * 2, 0)), s.setScalar(0.15 * ease(d.t * 6) * ease((1 - d.t) * 4))));
      });
      shed.instanceMatrix.needsUpdate = true;
      const high = ease(-within), away = ease(within);
      camera.position.set(aim.x * 1.4 - high * 2, 4.2 - aim.y * 0.7 + high * 4 + away * 1.5, 11.6 + high * 5 + away * 2);
      camera.lookAt(0.1, 2.45, 0);
    },
  };
}
