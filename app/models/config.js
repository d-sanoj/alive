// app/models/config.js
//
// Pluggable 3D body model. Drop a GLB file at BODY_MODEL_URL and the page
// will load it with Three.js as the centerpiece: slow rotation, systems
// highlighted as their counters tick, heart mesh pulsing, chest breathing.
// If the file is absent (or WebGL/CDN unavailable), the page keeps
// the drawn, animated figure — no broken page, ever.
//
// Model guidance (e.g. exported from Tripo or another 3D studio):
// - Format: GLB (binary glTF), ideally under ~15 MB for fast first paint.
// - Name meshes after systems where possible; the highlighter matches
//   these keywords in mesh names: heart, lung, brain, kidney, liver,
//   gut/intestine/stomach, skin, eye, bone/skeleton, blood/vessel.
// - A single merged mesh still works: it rotates and breathes as a whole,
//   with no per-system highlights.

export const BODY_MODEL_URL = "app/assets/body.glb";
// Three.js itself is pinned in the import map in index.html. The loader
// imports "three" by bare name, which only an import map can resolve.

// Counter system -> mesh-name keywords for highlighting.
export const SYSTEM_MESH_KEYWORDS = {
  "Heart & blood": ["heart", "blood", "vessel", "artery", "vein"],
  "Lungs": ["lung"],
  "Brain & senses": ["brain", "eye", "nerve"],
  "Digestion": ["gut", "intestine", "stomach", "liver", "mouth"],
  "Kidneys & fluids": ["kidney", "bladder"],
  "Skin, hair & nails": ["skin", "hair", "nail"],
  "Cells & renewal": ["bone", "skeleton", "marrow"],
  "Energy & sleep": ["muscle"],
};
