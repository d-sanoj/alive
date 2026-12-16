// Builds app/assets/models/body.glb and heart.glb.
// Needs: npm i three@0.160.0 three-mesh-bvh@0.7.8 meshoptimizer sharp
//   @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
// BodyParts3D 4.0 (part-of tree, 99% reduction) comes from
//   https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
//   node build-models.mjs <bodyparts3d obj dir> <bodyparts3d lists dir> <meshy heart.glb> <out dir>
// BodyParts3D is in millimetres with Z up and the front at -Y; the page uses
// metres, Y up, front at +Z. Nothing is moved, so every part stays aligned.
import fs from "fs";
import path from "path";
import sharp from "sharp";
import * as THREE from "three";
import { ConvexHull } from "three/addons/math/ConvexHull.js";
import { MeshBVH } from "three-mesh-bvh";
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { meshopt, unweld, weld } from "@gltf-transform/functions";

const [OBJ, LISTS, HEART, OUT] = process.argv.slice(2);
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);

// ---- which pieces make which part -----------------------------------------
const elements = {};
for (const line of fs.readFileSync(path.join(LISTS, "partof_element_parts.txt"), "utf8").split(/\r?\n/).slice(1)) {
  const [concept, , file] = line.split("\t");
  if (file) (elements[concept] ??= new Set()).add(file);
}
const pieceName = new Map();
for (const f of fs.readdirSync(OBJ)) {
  const fd = fs.openSync(path.join(OBJ, f)), b = Buffer.alloc(1200);
  fs.readSync(fd, b); fs.closeSync(fd);
  pieceName.set(f.replace(".obj", ""), b.toString().match(/English name : (.*)/)?.[1].trim() ?? "");
}
const of = (...ids) => new Set(ids.flatMap((id) => [...elements[id]]));
const minus = (a, ...bs) => new Set([...a].filter((x) => !bs.some((b) => b.has(x))));
const named = (re) => new Set([...pieceName].filter(([, n]) => re.test(n)).map(([id]) => id));
const concept = (name) => {
  const row = fs.readFileSync(path.join(LISTS, "partof_parts_list_e.txt"), "utf8").split(/\r?\n/).map((l) => l.split("\t")).find((r) => r[2] === name);
  return of(row[0]);
};
const heart = of("FMA7088");
const ribs = of("FMA7480"), skull = of("FMA46565"), spine = minus(of("FMA13478"), ribs);
const limbs = named(/^(left|right) (femur|tibia|fibula|humerus|radius|ulna|hip bone|patella|scapula|clavicle|calcaneus|talus|capitate|hamate|lunate|scaphoid|triquetral|trapezium|trapezoid|pisiform)$|metacarpal bone$|metatarsal bone$|phalanx of|cuneiform bone$|cuboid bone$|^navicular bone|^sacrum$/i);
const eyes = of("FMA12514", "FMA12515"); // drawn by the page, so they can look around
const jaw = of("FMA54398");
const FLOOR = 0.6; // metres; the page shows the body from the hips up
const liver = named(/^hepatovenous segment|^caudate lobe of liver$/i);
// Vessels of the body wall would only draw lines across the organs.
const wall = named(/internal thoracic|lateral thoracic|epigastric|musculophrenic|pectoral branch|subcostal|intercostal|testicular|segmental hepatic|hepatic vein/i);
const arteries = minus(new Set([...concept("systemic arterial system"), ...named(/^(left|right) (brachial|axillary) artery$/i)]), heart, wall);
const veins = minus(concept("systemic venous system"), heart, arteries, wall);

const PARTS = [
  { name: "skin", ids: of("FMA7163"), tris: 24000, relax: 45, outer: true, ao: 0 },
  { name: "ribs", ids: ribs, tris: 46000, relax: 2, ao: 0.03 },
  { name: "skull", ids: minus(skull, eyes, jaw), tris: 34000, relax: 2, ao: 0.04 },
  { name: "jaw", ids: jaw, tris: 7000, relax: 2, ao: 0.03 },
  { name: "spine", ids: minus(spine, skull), tris: 36000, relax: 2, ao: 0.03 },
  { name: "limbs", ids: minus(limbs, ribs, spine), tris: 38000, relax: 2, ao: 0.03 },
  // The dataset has the airways inside the lungs but not the lungs, so these
  // two are sculpted to fit the rib cage (see lung()).
  { name: "lung-left", ids: ribs, lung: 1, tris: 12000, relax: 3, ao: 0.03 },
  { name: "lung-right", ids: ribs, lung: -1, tris: 12000, relax: 3, ao: 0.03 },
  { name: "trachea", ids: of("FMA7394"), tris: 4000, relax: 2, ao: 0.01 },
  { name: "brain", ids: of("FMA50801"), tris: 60000, relax: 3, ao: 0.02 },
  { name: "liver", ids: liver, fuse: 0.003, tris: 16000, relax: 5, ao: 0.04 },
  { name: "stomach", ids: of("FMA7148"), tris: 1800, relax: 2, ao: 0.03 },
  { name: "small-intestine", ids: of("FMA7200"), tris: 16000, relax: 3, ao: 0.02 },
  { name: "large-intestine", ids: of("FMA7201"), tris: 20000, relax: 3, ao: 0.02 },
  { name: "pancreas", ids: of("FMA7198"), whole: true, tris: 5000, relax: 3, ao: 0.02 },
  { name: "kidneys", ids: of("FMA7204", "FMA7205"), tris: 5200, relax: 2, ao: 0.02 },
  { name: "gallbladder", ids: named(/^(gallbladder|cystic duct|common hepatic duct|(left|right) hepatic duct|(common )?bile duct)$/i), tris: 4200, relax: 3, ao: 0.01 },
  // Not in this set of the data either: a simple one, drawn where it sits.
  { name: "spleen", ids: new Set(), drawn: spleen, tris: 3000, relax: 2, ao: 0.02 },
  { name: "esophagus", ids: of("FMA7131"), tris: 2400, relax: 2, ao: 0.01 },
  { name: "diaphragm", ids: of("FMA13295"), tris: 12000, relax: 4, ao: 0.03 },
  { name: "adrenals", ids: of("FMA15629", "FMA15630"), tris: 3000, relax: 3, ao: 0.01 },
  { name: "ureters", ids: of("FMA15571", "FMA15572"), tris: 3000, relax: 2, ao: 0 },
  { name: "bladder", ids: of("FMA15900"), tris: 226, relax: 1, ao: 0.02 },
  { name: "arteries", ids: arteries, tris: 80000, relax: 1, ao: 0 },
  { name: "veins", ids: veins, tris: 44000, relax: 1, ao: 0 },
];

// ---- geometry helpers -------------------------------------------------------
function read(ids) {
  const P = [], I = [];
  for (const id of ids) {
    const file = path.join(OBJ, id + ".obj");
    if (!fs.existsSync(file)) continue;
    const base = P.length / 3;
    for (const l of fs.readFileSync(file, "utf8").split("\n")) {
      if (l.startsWith("v ")) { const [x, y, z] = l.slice(2).trim().split(/\s+/).map(Number); P.push(x / 1000, z / 1000, -y / 1000); }
      else if (l.startsWith("f ")) { const f = l.slice(2).trim().split(/\s+/).map((s) => parseInt(s) - 1 + base); for (let k = 2; k < f.length; k++) I.push(f[0], f[k - 1], f[k]); }
    }
  }
  return weldPositions(new Float32Array(P), new Uint32Array(I));
}
function weldPositions(P, I) {
  const seen = new Map(), out = [], map = new Uint32Array(P.length / 3);
  for (let i = 0; i < map.length; i++) {
    const k = `${Math.round(P[i * 3] * 2e5)},${Math.round(P[i * 3 + 1] * 2e5)},${Math.round(P[i * 3 + 2] * 2e5)}`;
    let n = seen.get(k);
    if (n === undefined) { n = out.length / 3; seen.set(k, n); out.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); }
    map[i] = n;
  }
  const J = [];
  for (let i = 0; i < I.length; i += 3) { const a = map[I[i]], b = map[I[i + 1]], c = map[I[i + 2]]; if (a !== b && b !== c && a !== c) J.push(a, b, c); }
  return { P: new Float32Array(out), I: new Uint32Array(J) };
}
function compact({ P, I }) {
  const map = new Int32Array(P.length / 3).fill(-1), out = [];
  const J = I.map((v) => { if (map[v] < 0) { map[v] = out.length / 3; out.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } return map[v]; });
  return { P: new Float32Array(out), I: J };
}
// Taubin smoothing: softens without shrinking. weight(i) may vary by vertex.
export function relax({ P, I }, rounds, weight = () => 1, shrink = -0.53) {
  const n = P.length / 3, Q = Float32Array.from(P), sum = new Float32Array(P.length), count = new Uint16Array(n);
  for (let k = 0; k < rounds * 2; k++) {
    sum.fill(0); count.fill(0);
    for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = I[i + e], b = I[i + ((e + 1) % 3)];
      for (let d = 0; d < 3; d++) { sum[a * 3 + d] += Q[b * 3 + d]; sum[b * 3 + d] += Q[a * 3 + d]; }
      count[a]++; count[b]++;
    }
    const f = k % 2 ? shrink : 0.5;
    for (let i = 0; i < n; i++) if (count[i]) { const w = f * weight(i, P); for (let d = 0; d < 3; d++) Q[i * 3 + d] += w * (sum[i * 3 + d] / count[i] - Q[i * 3 + d]); }
  }
  return { P: Q, I };
}
function normals({ P, I }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeVertexNormals();
  return g.attributes.normal.array;
}
const bvhOf = ({ P, I }) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P.slice(), 3)); g.setIndex(new THREE.BufferAttribute(I.slice(), 1));
  return new MeshBVH(g);
};
const DIRS = Array.from({ length: 40 }, (_, i) => { const u = (i + 0.5) / 40, r = Math.sqrt(u), t = i * 2.399963; return [r * Math.cos(t), r * Math.sin(t), Math.sqrt(1 - u)]; });
const ray = new THREE.Ray(), N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3();
function open(bvh, px, py, pz, nx, ny, nz, reach) { // share of directions that escape
  N.set(nx, ny, nz).normalize(); T.set(Math.abs(N.x) > 0.8 ? 0 : 1, Math.abs(N.x) > 0.8 ? 1 : 0, 0).cross(N).normalize(); B.crossVectors(N, T);
  let free = 0;
  for (const [a, b, c] of DIRS) {
    ray.direction.set(T.x * a + B.x * b + N.x * c, T.y * a + B.y * b + N.y * c, T.z * a + B.z * b + N.z * c);
    ray.origin.set(px + N.x * 4e-4, py + N.y * 4e-4, pz + N.z * 4e-4);
    const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
    free += !hit || hit.distance > reach ? 1 : hit.distance / reach * 0.4;
  }
  return free / DIRS.length;
}
function outerShell(mesh) { // the dataset's skin has an inside wall; drop it
  const bvh = bvhOf(mesh), { P, I } = mesh, keep = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < I.length; i += 3) {
    a.fromArray(P, I[i] * 3); b.fromArray(P, I[i + 1] * 3); c.fromArray(P, I[i + 2] * 3);
    n.copy(b).sub(a).cross(c.clone().sub(a)).normalize(); a.add(b).add(c).divideScalar(3);
    if (open(bvh, a.x, a.y, a.z, n.x, n.y, n.z, 50) > 0.12) keep.push(I[i], I[i + 1], I[i + 2]);
  }
  return largest({ P, I: new Uint32Array(keep) });
}
function above(m, floor) {
  const J = [];
  for (let i = 0; i < m.I.length; i += 3) if ([0, 1, 2].some((k) => m.P[m.I[i + k] * 3 + 1] > floor)) J.push(m.I[i], m.I[i + 1], m.I[i + 2]);
  return J.length === m.I.length ? m : compact({ P: m.P, I: new Uint32Array(J) });
}
// A lung: the space inside the ribs on one side, less the heart, the spine
// and the dome of the diaphragm, with grooves between its lobes.
// side is 1 for the left lung (+x) and -1 for the right.
const softMax = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k * 0.25; };
function lung(m, side) {
  const points = [];
  for (let i = 0; i < m.P.length; i += 3) points.push(new THREE.Vector3(m.P[i], m.P[i + 1], m.P[i + 2]));
  const faces = new ConvexHull().setFromPoints(points).faces;
  const groove = (d) => 0.0055 * Math.exp(-((d / 0.0032) ** 2));
  return largest(fuse(m, 0.004, 0.0025, 0.004, (x, y, z) => {
    let d = -1;
    for (const f of faces) d = Math.max(d, f.normal.x * x + f.normal.y * y + f.normal.z * z - f.constant);
    if (d > 0.01) return d;
    d += 0.013;
    // The hollow for the heart widens towards the front, as the real notch does.
    const ahead = z - 0.115;
    const heart = 0.054 - Math.hypot((x - 0.026) / 1.02, (y - 1.235) / 1.2, ahead > 0 ? ahead * 0.35 : ahead / 1.05);
    const spine = 0.046 - Math.hypot(x, z - 0.045);
    const middle = 0.015 - side * x;
    const dome = (side > 0 ? 1.172 : 1.186) - 4.5 * ((x - side * 0.062) ** 2 + (z - 0.12) ** 2) - y;
    for (const cut of [middle, spine, heart, dome]) d = softMax(d, cut, 0.016);
    // The slanting fissure, and on the right the level one as well.
    const slant = (y - 1.235) * 0.78 + (z - 0.1) * 0.62;
    d += groove(slant);
    if (side < 0 && slant > 0) d += groove(y - 1.262);
    return d;
  }));
}
// A spleen: a curved, notched bean about 11 cm long, tucked behind the stomach.
function spleen() {
  const g = new THREE.SphereGeometry(1, 64, 40), p = g.attributes.position, v = new THREE.Vector3();
  const tilt = new THREE.Euler(0.5, -0.5, -0.25);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const hollow = v.x < 0 ? 0.55 + 0.25 * v.y * v.y : 1; // the side facing the stomach
    const notch = 1 - 0.1 * Math.exp(-(((v.y - 0.35) / 0.12) ** 2)) * Math.max(0, v.z);
    v.set(v.x * 0.019 * hollow + 0.012 * (1 - v.y * v.y) - 0.006, v.y * 0.054, v.z * 0.034 * notch).applyEuler(tilt);
    p.setXYZ(i, v.x + 0.088, v.y + 1.112, v.z + 0.062);
  }
  return weldPositions(Float32Array.from(p.array), Uint32Array.from(g.index.array));
}
function largest(m) { // keep only the biggest connected piece
  const p = Uint32Array.from({ length: m.P.length / 3 }, (_, i) => i);
  const find = (i) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
  for (let i = 0; i < m.I.length; i += 3) { p[find(m.I[i + 1])] = find(m.I[i]); p[find(m.I[i + 2])] = find(m.I[i]); }
  const size = {}; for (const v of m.I) size[find(v)] = (size[find(v)] ?? 0) + 1;
  const main = Number(Object.keys(size).sort((x, y) => size[y] - size[x])[0]);
  const J = []; for (let i = 0; i < m.I.length; i += 3) if (find(m.I[i]) === main) J.push(m.I[i], m.I[i + 1], m.I[i + 2]);
  return compact({ P: m.P, I: new Uint32Array(J) });
}
function fillHoles(m) { // close each opening with a smooth membrane
  const edges = new Set(), next = new Map(), n = m.P.length / 3;
  for (let i = 0; i < m.I.length; i += 3) for (let e = 0; e < 3; e++) edges.add(m.I[i + e] * n + m.I[i + ((e + 1) % 3)]);
  for (const k of edges) { const a = Math.floor(k / n), b = k % n; if (!edges.has(b * n + a)) next.set(b, a); }
  const P = [...m.P], I = [...m.I], free = new Set(), RINGS = 10;
  while (next.size) {
    const start = next.keys().next().value, loop = [];
    for (let v = start; next.has(v); ) { loop.push(v); const w = next.get(v); next.delete(v); v = w; }
    if (loop.length < 3) continue;
    const mid = [0, 1, 2].map((d) => loop.reduce((s, v) => s + P[v * 3 + d], 0) / loop.length);
    let ring = loop;
    for (let r = 1; r < RINGS; r++) {
      const inner = loop.map((v) => { const id = P.length / 3; for (let d = 0; d < 3; d++) P.push(P[v * 3 + d] + (mid[d] - P[v * 3 + d]) * (r / RINGS)); free.add(id); return id; });
      for (let i = 0; i < loop.length; i++) { const j = (i + 1) % loop.length; I.push(ring[i], ring[j], inner[j], ring[i], inner[j], inner[i]); }
      ring = inner;
    }
    const tip = P.length / 3; P.push(...mid); free.add(tip);
    for (let i = 0; i < loop.length; i++) I.push(ring[i], ring[(i + 1) % loop.length], tip);
  }
  return relax({ P: new Float32Array(P), I: new Uint32Array(I) }, 150, (i) => (free.has(i) ? 1 : 0), 0.5);
}
// Some organs are stored as separate segments with gaps between them. Wrap
// them in one surface: a shell `r` outside every piece, then drawn back in.
function fuse(mesh, r, step = r * 0.6, pull = r, shape = null) {
  const bvh = bvhOf(mesh), box = new THREE.Box3().setFromArray(mesh.P).expandByScalar(r + step * 4);
  const size = box.getSize(new THREE.Vector3()), [nx, ny, nz] = [size.x, size.y, size.z].map((v) => Math.ceil(v / step) + 1);
  const D = new Float32Array(nx * ny * nz), at = (x, y, z) => x + nx * (y + ny * z), p = new THREE.Vector3(), hit = {};
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    p.set(box.min.x + x * step, box.min.y + y * step, box.min.z + z * step);
    D[at(x, y, z)] = (bvh.closestPointToPoint(p, hit, 0, r * 3)?.distance ?? r * 3) - r;
  }
  // Everything the outside cannot reach is inside.
  const outside = new Uint8Array(D.length), queue = [0]; outside[0] = 1;
  while (queue.length) {
    const i = queue.pop(), x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0;
    for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const X = x + a, Y = y + b, Z = z + c;
      if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
      const j = at(X, Y, Z);
      if (!outside[j] && D[j] > 0) { outside[j] = 1; queue.push(j); }
    }
  }
  for (let i = 0; i < D.length; i++) if (!outside[i]) D[i] = -Math.max(1e-6, Math.abs(D[i]));
  if (shape) for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const i = at(x, y, z);
    D[i] = shape(box.min.x + x * step, box.min.y + y * step, box.min.z + z * step, D[i]);
  }
  // Surface nets.
  const P = [], I = [], cell = new Int32Array(D.length).fill(-1), C = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1, (k >> 1) & 1, k >> 2]);
  const E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const v = C.map(([a, b, c]) => D[at(x + a, y + b, z + c)]);
    let n = 0, sx = 0, sy = 0, sz = 0;
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); sx += C[a][0] + t * (C[b][0] - C[a][0]); sy += C[a][1] + t * (C[b][1] - C[a][1]); sz += C[a][2] + t * (C[b][2] - C[a][2]); n++; }
    if (!n) continue;
    cell[at(x, y, z)] = P.length / 3;
    P.push(box.min.x + (x + sx / n) * step, box.min.y + (y + sy / n) * step, box.min.z + (z + sz / n) * step);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = D[at(x, y, z)] < 0;
    if (s !== D[at(x + 1, y, z)] < 0) quad(cell[at(x, y - 1, z - 1)], cell[at(x, y, z - 1)], cell[at(x, y, z)], cell[at(x, y - 1, z)], !s);
    if (s !== D[at(x, y + 1, z)] < 0) quad(cell[at(x - 1, y, z - 1)], cell[at(x - 1, y, z)], cell[at(x, y, z)], cell[at(x, y, z - 1)], !s);
    if (s !== D[at(x, y, z + 1)] < 0) quad(cell[at(x - 1, y - 1, z)], cell[at(x, y - 1, z)], cell[at(x, y, z)], cell[at(x - 1, y, z)], !s);
  }
  let m = relax({ P: new Float32Array(P), I: new Uint32Array(I) }, 8);
  const n = normals(m);
  for (let i = 0; i < n.length; i++) m.P[i] -= n[i] * pull;
  return m;
}
function simplify(m, tris) {
  if (m.I.length / 3 <= tris) return m;
  const [I] = MeshoptSimplifier.simplify(m.I, m.P, 3, tris * 3, 0.02);
  return compact({ P: m.P, I });
}

// ---- body -------------------------------------------------------------------
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
doc.getRoot().getAsset().copyright = "BodyParts3D, (c) The Database Center for Life Science licensed under CC Attribution 4.0 International. Adapted for Alive: outer surfaces only, smoothed, simplified, shaded.";
for (const part of PARTS) {
  let m = part.drawn ? part.drawn() : read(part.ids);
  if (part.fuse) m = fuse(m, part.fuse, part.step, part.pull);
  if (part.lung) m = lung(m, part.lung);
  if (part.whole) m = largest(m); // drops loose bits of duct
  if (part.outer) {
    m = outerShell(m);
    // Neutral, like a mannequin: no sexual anatomy, closed eyes, soft features.
    const cut = (i) => Math.abs(m.P[i * 3]) < 0.034 && m.P[i * 3 + 1] > 0.68 && m.P[i * 3 + 1] < 0.794 && m.P[i * 3 + 2] > 0.09;
    const J = [];
    for (let i = 0; i < m.I.length; i += 3) if (![0, 1, 2].some((k) => cut(m.I[i + k]))) J.push(m.I[i], m.I[i + 1], m.I[i + 2]);
    m = fillHoles(largest({ P: m.P, I: new Uint32Array(J) }));
    // Blend in a plain wedge, so the hips run down to a simple V.
    const softMin = (a, b, k) => -softMax(-a, -b, k);
    m = largest(fuse(m, 0.004, 0.003, 0.004, (x, y, z, d) => {
      if (y < 0.6 || y > 0.95 || Math.abs(x) > 0.16) return d;
      const v = (0.7 + 1.25 * Math.abs(x) - y) / 1.6, front = z - (0.118 + (y - 0.7) * 0.42), back = 0.03 - z, top = y - 0.85;
      return softMin(d, softMax(softMax(v, front, 0.03), softMax(back, top, 0.03), 0.03), 0.035);
    }));
    const hips = (i, P) => Math.max(0, Math.min(1, 1.8 - Math.abs(P[i * 3 + 1] - 0.77) / 0.09)) * (Math.abs(P[i * 3]) < 0.2 ? 1 : 0);
    m = relax(m, 70, hips, 0.5);
  }
  m = simplify(above(relax(m, part.relax), FLOOR), part.tris);
  const nrm = normals(m), count = m.P.length / 3, ao = new Uint8Array(count).fill(255);
  if (part.ao) { const bvh = bvhOf(m); for (let i = 0; i < count; i++) ao[i] = Math.round(255 * open(bvh, m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2], nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], part.ao)); }
  const acc = (type, array, norm) => doc.createAccessor().setType(type).setArray(array).setNormalized(!!norm).setBuffer(buffer);
  const prim = doc.createPrimitive().setIndices(acc("SCALAR", m.I)).setAttribute("POSITION", acc("VEC3", m.P)).setAttribute("NORMAL", acc("VEC3", nrm)).setAttribute("_AO", acc("SCALAR", ao, true));
  scene.addChild(doc.createNode(part.name).setMesh(doc.createMesh(part.name).addPrimitive(prim)));
  console.log(part.name.padEnd(16), part.ids.size, "pieces ->", m.I.length / 3, "triangles");
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(path.join(OUT, "body.glb"), doc);

// ---- heart --------------------------------------------------------------------
function kuwahara(s, size, r) { // flat colour areas, large vessel edges kept
  const w = size + 1, S = [0, 1, 2, 3].map(() => new Float64Array(w * w));
  for (let v = 0; v < size; v++) { const row = [0, 0, 0, 0]; for (let u = 0; u < size; u++) { const i = (v * size + u) * 3, R = s[i], G = s[i + 1], Bl = s[i + 2], L = 0.3 * R + 0.59 * G + 0.11 * Bl, val = [R, G, Bl, L * L]; for (let k = 0; k < 4; k++) { row[k] += val[k]; S[k][(v + 1) * w + u + 1] = S[k][v * w + u + 1] + row[k]; } } }
  const o = Buffer.alloc(size * size * 3), hi = size - 1;
  for (let v = 0; v < size; v++) for (let u = 0; u < size; u++) {
    let best = Infinity, p;
    for (const [a, b] of [[-r, -r], [0, -r], [-r, 0], [0, 0]]) {
      const x0 = Math.max(0, u + a), y0 = Math.max(0, v + b), x1 = Math.min(hi, u + a + r) + 1, y1 = Math.min(hi, v + b + r) + 1, n = (x1 - x0) * (y1 - y0);
      const q = (k) => (S[k][y1 * w + x1] - S[k][y0 * w + x1] - S[k][y1 * w + x0] + S[k][y0 * w + x0]) / n;
      const R = q(0), G = q(1), Bl = q(2), L = 0.3 * R + 0.59 * G + 0.11 * Bl, d = q(3) - L * L;
      if (d < best) { best = d; p = [R, G, Bl]; }
    }
    o.set(p.map(Math.round), (v * size + u) * 3);
  }
  return o;
}
const h = await io.read(HEART), hp = h.getRoot().listMeshes()[0].listPrimitives()[0];
const src = { P: Float32Array.from(hp.getAttribute("POSITION").getArray()), I: Uint32Array.from(hp.getIndices().getArray()) };
const uv = hp.getAttribute("TEXCOORD_0").getArray(), keyOf = new Map(), map = new Uint32Array(src.P.length / 3), W = [];
for (let i = 0; i < map.length; i++) { const k = [0, 1, 2].map((d) => Math.round(src.P[i * 3 + d] * 1e5)).join(); let n = keyOf.get(k); if (n === undefined) { n = W.length / 3; keyOf.set(k, n); W.push(src.P[i * 3], src.P[i * 3 + 1], src.P[i * 3 + 2]); } map[i] = n; }
const soft = relax({ P: new Float32Array(W), I: src.I.map((v) => map[v]) }, 10), softN = normals(soft);
const hP = new Float32Array(src.P.length), hN = new Float32Array(src.P.length);
for (let i = 0; i < map.length; i++) for (let d = 0; d < 3; d++) { hP[i * 3 + d] = soft.P[map[i] * 3 + d]; hN[i * 3 + d] = softN[map[i] * 3 + d]; }
const [hI] = MeshoptSimplifier.simplifyWithAttributes(src.I, hP, 3, uv instanceof Float32Array ? uv : Float32Array.from(uv), 2, [0.6, 0.6], null, 60000 * 3, 0.02);
const hd = new Document(), hb = hd.createBuffer();
hd.createExtension(EXTTextureWebP).setRequired(true);
hd.getRoot().getAsset().copyright = "Heart model generated with Meshy for Alive, then smoothed and simplified.";
const SIZE = 2048, png = hp.getMaterial().getBaseColorTexture().getImage();
const raw = await sharp(Buffer.from(png)).resize(SIZE, SIZE).removeAlpha().raw().toBuffer();
const webp = await sharp(kuwahara(raw, SIZE, 9), { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality: 82 }).toBuffer();
const ha = (t, a) => hd.createAccessor().setType(t).setArray(a).setBuffer(hb);
const tex = hd.createTexture("heart").setImage(webp).setMimeType("image/webp");
const prim = hd.createPrimitive().setIndices(ha("SCALAR", hI)).setAttribute("POSITION", ha("VEC3", hP)).setAttribute("NORMAL", ha("VEC3", hN)).setAttribute("TEXCOORD_0", ha("VEC2", Float32Array.from(uv)))
  .setMaterial(hd.createMaterial("heart").setBaseColorTexture(tex).setRoughnessFactor(0.62).setMetallicFactor(0));
hd.createScene().addChild(hd.createNode("heart").setMesh(hd.createMesh("heart").addPrimitive(prim)));
await hd.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(path.join(OUT, "heart.glb"), hd);
console.log("heart", hI.length / 3, "triangles");
