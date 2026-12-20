import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const EXAMPLES = [
  "ai-agent-handbook.json",
  "workplace-english.json",
  "exam-math.json",
  "research-reading.json"
];

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
}

function assertUnique(values, label) {
  assert.equal(new Set(values).size, values.length, `${label} must be unique`);
}

for (const file of EXAMPLES) {
  test(`example course pack is valid: ${file}`, async () => {
    const course = await readJson(`../examples/${file}`);
    assert.equal(course.format, "muse-learnloop-course");
    assert.equal(course.schemaVersion, 2);
    assert.ok(course.id);
    assert.ok(course.title);
    assert.ok(Array.isArray(course.units) && course.units.length >= 4);
    assert.ok(Array.isArray(course.acceptanceItems) && course.acceptanceItems.length >= 4);
    assert.ok(Array.isArray(course.seedCards) && course.seedCards.length >= 4);
    assertUnique(course.units.map((unit) => unit.id), "unit ids");
    assertUnique(course.acceptanceItems.map((item) => item.key), "acceptance keys");
    for (const unit of course.units) {
      assert.ok(unit.title);
      assert.ok(unit.description);
      assert.ok(Number(unit.hours) >= 0);
      for (const link of unit.links || []) {
        assert.match(link.url, /^https:\/\//);
      }
    }
    for (const card of course.seedCards) {
      assert.ok(card.front);
      assert.ok(card.back);
    }
    assert.equal("tasks" in course, false, "course packs must not contain learner progress");
    assert.equal("memoryCards" in course, false, "course packs must not contain review history");
  });
}

test("course-pack template is valid", async () => {
  const course = await readJson("../templates/course-pack.json");
  assert.equal(course.format, "muse-learnloop-course");
  assert.equal(course.schemaVersion, 2);
  assert.ok(course.units.length >= 1);
  assert.ok(course.acceptanceItems.length >= 1);
  assert.ok(course.seedCards.length >= 1);
});
