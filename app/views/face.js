// app/views/face.js
//
// The moving parts of the head: eyes that look towards the pointer, a jaw on
// its hinge, and a tongue that comes out. Units are metres, as in the body.

const HINGE = { y: 1.492, z: 0.096 };
const EYES = [[0.0298, 1.5172, 0.1462], [-0.0312, 1.5172, 0.1462]];
const mix = (a, b, t) => a + (b - a) * t;

function canvas(width, height, paint) {
  const c = Object.assign(document.createElement("canvas"), { width, height });
  paint(c.getContext("2d"));
  return c;
}

// A white eyeball with a black iris.
function eyeTexture(THREE) {
  const picture = canvas(1024, 512, (g) => {
    // Shaded towards the lids, so the ball sits in its socket.
    const shade = g.createRadialGradient(256, 256, 90, 256, 256, 230);
    shade.addColorStop(0, "#efe4dc");
    shade.addColorStop(1, "#a88478");
    g.fillStyle = shade;
    g.fillRect(0, 0, 1024, 512);
    const disc = (r, style) => { g.fillStyle = style; g.beginPath(); g.arc(256, 256, r, 0, 7); g.fill(); };
    const soft = g.createRadialGradient(256, 256, 92, 256, 256, 112);
    soft.addColorStop(0, "#0a0708");
    soft.addColorStop(1, "#0a070800");
    disc(112, soft);
    disc(98, "#0d090a"); // the iris
    g.strokeStyle = "#2b2021";
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      g.beginPath();
      g.moveTo(256 + Math.cos(a) * 52, 256 + Math.sin(a) * 52);
      g.lineTo(256 + Math.cos(a) * 90, 256 + Math.sin(a) * 90);
      g.stroke();
    }
    disc(48, "#000");
  });
  const texture = new THREE.CanvasTexture(picture);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Fine pale bumps with a scatter of larger red ones.
function tongueTexture(THREE) {
  let n = 9;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const texture = new THREE.CanvasTexture(canvas(1024, 1024, (g) => {
    g.fillStyle = "#c4545a";
    g.fillRect(0, 0, 1024, 1024);
    const dot = (r, style) => { g.fillStyle = style; g.beginPath(); g.arc(rnd() * 1024, rnd() * 1024, r, 0, 7); g.fill(); };
    for (let i = 0; i < 9000; i++) dot(2 + rnd() * 2.5, `rgb(240 168 158 / ${0.2 + rnd() * 0.35})`);
    for (let i = 0; i < 260; i++) dot(5 + rnd() * 3, "rgb(214 52 60 / 0.9)");
  }));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// The anatomy data has no lower teeth, so these fourteen follow the gum.
function lowerTeeth(THREE) {
  const widths = [0.0052, 0.0058, 0.0066, 0.007, 0.0072, 0.0104, 0.0102]; // middle to back
  const group = new THREE.Group();
  const enamel = new THREE.MeshStandardMaterial({ color: "#f0e2cf", roughness: 0.35, envMapIntensity: 0.6 });
  for (const side of [1, -1]) {
    let along = 0;
    widths.forEach((width, i) => {
      along += width / 2;
      const a = along / 0.0262; // round the front of the arch, then straight back
      const bent = Math.min(a, 1.15), rest = (a - bent) * 0.0262;
      const x = Math.sin(bent) * 0.0235 + rest * Math.cos(1.15) * 0.75;
      const z = 0.1415 + Math.cos(bent) * 0.0235 - rest * Math.sin(1.15) * 1.05;
      const deep = i < 3 ? 0.0058 : i < 5 ? 0.0078 : 0.0098;
      const tooth = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 14), enamel);
      const p = tooth.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) { // a ball pressed towards a rounded block
        const square = (v) => Math.sign(v) * 0.5 * Math.abs(v * 2) ** 0.45;
        p.setXYZ(k, square(p.getX(k)), square(p.getY(k)), square(p.getZ(k)));
      }
      tooth.geometry.computeVertexNormals();
      tooth.scale.set(width * 0.96, i < 5 ? 0.0135 : 0.0115, deep);
      tooth.position.set(side * x, 1.4585 - HINGE.y, z - HINGE.z);
      tooth.rotation.y = side * bent;
      group.add(tooth);
      along += width / 2;
    });
  }
  return group;
}

const LONG = 44;
const ROUND = 30;
// Height and depth of the middle line, root to tip: at rest, and put out.
const REST = [[1.432, 0.108], [1.466, 0.12], [1.466, 0.148], [1.453, 0.164]];
const OUT = [[1.43, 0.11], [1.478, 0.134], [1.462, 0.2], [1.408, 0.222]];
const bezier = (p, t, k) => {
  const u = 1 - t;
  return u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k];
};

export class Face {
  // jaw is { mesh, depth } from the body model.
  constructor(THREE, scene, jaw) {
    // uClear turns the eyes to glass while another part is picked.
    this.clear = { value: 0 };
    const eye = new THREE.MeshStandardMaterial({ map: eyeTexture(THREE), roughness: 0.14, envMapIntensity: 0.9, transparent: true });
    eye.onBeforeCompile = (s) => {
      s.uniforms.uClear = this.clear;
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uClear;")
        .replace("#include <opaque_fragment>", `
          float outline = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.4);
          outgoingLight = mix(outgoingLight, vec3(1.0, 0.72, 0.64) * (0.3 + outline), uClear);
          diffuseColor.a = mix(1.0, 0.03 + outline * 0.3, uClear);
          #include <opaque_fragment>`);
    };
    this.eyes = EYES.map(([x, y, z]) => {
      const pivot = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0122, 40, 30), eye);
      ball.renderOrder = 1;
      pivot.position.set(x, y, z);
      pivot.add(ball);
      scene.add(pivot);
      return pivot;
    });

    this.hinge = new THREE.Group();
    this.hinge.position.set(0, HINGE.y, HINGE.z);
    for (const node of [jaw.mesh, jaw.depth]) {
      node.position.y -= HINGE.y;
      node.position.z -= HINGE.z;
      this.hinge.add(node);
    }
    scene.add(this.hinge);
    this.teeth = lowerTeeth(THREE);
    this.hinge.add(this.teeth);

    const geometry = new THREE.BufferGeometry();
    const count = (LONG + 1) * (ROUND + 1);
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const uv = new Float32Array(count * 2);
    const index = [];
    for (let i = 0; i <= LONG; i++) for (let j = 0; j <= ROUND; j++) {
      const n = i * (ROUND + 1) + j;
      uv[n * 2] = j / ROUND;
      uv[n * 2 + 1] = i / LONG;
      if (i < LONG && j < ROUND) index.push(n, n + 1, n + ROUND + 1, n + 1, n + ROUND + 2, n + ROUND + 1);
    }
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const skin = tongueTexture(THREE);
    this.tongue = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: skin, bumpMap: skin, bumpScale: 0.6, roughness: 0.4, envMapIntensity: 0.7, side: THREE.DoubleSide }));
    this.tongue.frustumCulled = false;
    scene.add(this.tongue);
    this.shape(0);
  }

  shape(out) {
    if (this.out === out) return;
    this.out = out;
    const p = this.tongue.geometry.attributes.position;
    for (let i = 0; i <= LONG; i++) {
      const t = i / LONG;
      const at = (k, u) => mix(bezier(REST, u, k), bezier(OUT, u, k), out);
      const y = at(0, t), z = at(1, t);
      const a = Math.max(0, t - 0.02), b = Math.min(1, t + 0.02);
      const dy = at(0, b) - at(0, a), dz = at(1, b) - at(1, a), l = Math.hypot(dy, dz) || 1;
      const end = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2)) * Math.min(1, 0.5 + t * 4);
      const wide = mix(0.0195, 0.0172, t) * end;
      const thick = mix(0.0105, 0.0042, t) * end;
      for (let j = 0; j <= ROUND; j++) {
        const angle = (j / ROUND) * Math.PI * 2;
        const x = Math.sin(angle) * wide;
        const top = -Math.cos(angle);
        // A shallow groove down the middle of the upper side.
        const lift = top * thick - (top > 0 ? 0.0016 * Math.exp(-((x / 0.0028) ** 2)) * end : 0);
        p.setXYZ(i * (ROUND + 1) + j, x, y + (lift * dz) / l, z - (lift * dy) / l);
      }
    }
    p.needsUpdate = true;
    this.tongue.geometry.computeVertexNormals();
  }

  update({ mouth, seconds, look, mouthShown, eyesShown, eyesClear }) {
    this.clear.value = eyesClear;
    const sway = Math.sin((seconds * 0.8) % (Math.PI * 2));
    this.hinge.rotation.x = mouth * (0.36 + 0.012 * sway);
    this.shape(Math.round(mouth * (0.97 + 0.03 * sway) * 400) / 400);
    this.tongue.visible = this.teeth.visible = mouthShown;
    for (const pivot of this.eyes) {
      pivot.rotation.set(look.y * 0.3, look.x * 0.5, 0);
      pivot.visible = eyesShown;
    }
  }
}
