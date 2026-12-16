import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { APART, STEPS, offsetAt, poseAt, scrollAt, wordsAt } from "../app/models/path.js";
import { BODY_URL, HEART_URL } from "../app/models/config.js";

test("the camera rests on each step", () => {
  STEPS.forEach((step, i) => {
    const pose = poseAt(i);
    for (const key of ["x", "y", "z", "far", "turn", "open", "near", "mouth", "up"]) {
      assert.ok(Math.abs(pose[key] - step[key]) < 1e-9, `${step.id}.${key}`);
    }
  });
});

test("the camera never jumps and never leaves its range", () => {
  let last = { ...poseAt(0) };
  for (let at = 0; at <= STEPS.length - 1; at += 0.002) {
    const pose = poseAt(at);
    assert.ok(Math.abs(pose.turn - last.turn) < 0.1 && Math.abs(Math.log(pose.far / last.far)) < 0.08, `jump at ${at}`);
    assert.ok(pose.far >= 0.049 && pose.open >= 0 && pose.open <= 1 && pose.near >= 0 && pose.near <= 1);
    last = { ...pose };
  }
  assert.deepEqual({ ...poseAt(-5) }, { ...poseAt(0) });
  assert.deepEqual({ ...poseAt(99) }, { ...poseAt(STEPS.length - 1) });
});

test("the words are gone before the body moves far", () => {
  STEPS.forEach((_, i) => assert.equal(wordsAt(i, i), 1));
  assert.equal(wordsAt(0.5, 0), 0);
  assert.equal(wordsAt(0.5, 1), 0);
  // and before a close-up is covered by its wash of colour
  STEPS.forEach((s, i) => { if (s.micro) assert.ok(wordsAt(i + 0.25, i) === 0); });
  for (const { from } of Object.values(APART)) assert.ok(from >= 0 && from <= 0.5);
});

test("a wash of colour covers every change of scene", () => {
  let last = poseAt(0, {}).scene;
  const seen = new Set([last]);
  for (let at = 0; at <= STEPS.length - 1; at += 0.001) {
    const { scene, veil } = poseAt(at);
    if (scene !== last) assert.ok(veil > 0.99, `bare cut at ${at}`);
    last = scene;
    seen.add(scene);
  }
  assert.deepEqual([...seen], ["body", "blood", "taste", "gut"]);
  STEPS.forEach((s, i) => assert.equal(poseAt(i).scene, s.micro ?? "body"));
});

test("the picture has a place before and after a part is picked", () => {
  const story = { offX: -170, offY: -30 };
  assert.deepEqual(offsetAt(story, undefined, 0, 1000, 800), story);
  assert.deepEqual(offsetAt(story, { x: 500, y: 300 }, 0, 1000, 800), story);
  assert.deepEqual(offsetAt(story, { x: 600, y: 300 }, 1, 1000, 800), { offX: -100, offY: 100 });
});

test("scrolling maps onto steps", () => {
  const middles = [400, 1200, 3000];
  assert.equal(scrollAt(middles, 0), 0);
  assert.equal(scrollAt(middles, 800), 0.5);
  assert.equal(scrollAt(middles, 1200), 1);
  assert.equal(scrollAt(middles, 9999), 2);
});

test("a step holds still while its words are read", () => {
  const middles = [400, 2400, 5400];
  for (const y of [1900, 2400, 2900]) assert.equal(scrollAt(middles, y, 1000), 1);
  assert.equal(scrollAt(middles, 1150, 1000), 0.5);
  assert.equal(scrollAt(middles, 4150, 1000), 1.5);
  assert.equal(scrollAt(middles, 5400, 1000), 2);
  let last = 0;
  for (let y = 0; y < 6000; y += 7) {
    const at = scrollAt(middles, y, 1000);
    assert.ok(at >= last && at - last < 0.02, `jump at ${y}`);
    last = at;
  }
});

test("the models are bundled and stay light", () => {
  for (const [url, limit] of [[BODY_URL, 5e6], [HEART_URL, 2e6]]) {
    assert.ok(existsSync(url), url);
    assert.ok(statSync(url).size < limit, `${url} is over ${limit} bytes`);
  }
});
