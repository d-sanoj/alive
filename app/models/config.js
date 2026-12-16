// app/models/config.js
//
// The 3D body. Both files are part of the page, so it works from any static
// host. If they, WebGL or the Three.js CDN cannot be reached, the page keeps
// the drawn figure. tools/build-models.mjs makes them; docs/SOURCES.md says
// where they come from.
// Three.js itself is pinned in the import map in index.html.

export const BODY_URL = "app/assets/models/body.glb";
export const HEART_URL = "app/assets/models/heart.glb";
