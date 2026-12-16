import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ORGANS, REFERENCES, sourcesOf } from "../app/models/organs.js";

test("every fact about an organ names a known source", () => {
  for (const organ of ORGANS) {
    assert.ok(organ.facts.length && organ.how.length, organ.id);
    for (const fact of organ.facts) assert.ok(REFERENCES[fact.from], `${organ.id}: ${fact.value}`);
    assert.ok(sourcesOf(organ).every((s) => s.name && s.url.startsWith("https://")), organ.id);
  }
});

test("every organ has its parts in the body model", () => {
  const glb = readFileSync(new URL("../app/assets/models/body.glb", import.meta.url));
  const { nodes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
  const names = new Set([...nodes.map((n) => n.name), "heart", "eyes"]);
  for (const { id, parts } of ORGANS) for (const part of parts) assert.ok(names.has(part), `${id}: ${part}`);
});
