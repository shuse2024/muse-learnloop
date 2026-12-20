import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { makePrivateBundle, parseReviewQueue, stateFromCourse, validatePrivateBundle } from "../tools/private-bundle.mjs";
import { ingest } from "../tools/ingest.mjs";
import { lintWiki } from "../tools/lint.mjs";
import { retrieve, routeQuery } from "../tools/retrieve.mjs";

test("private bundle preserves private card IDs and review dates", () => {
  const rows = parseReviewQueue("| Card | Prompt | Source | Status | Next review |\n| --- | --- | --- | --- | --- |\n| c1 | Q? | wiki/a.md | new | 2026-12-21 |");
  const course = { id: "x", title: "X", units: [], acceptanceItems: [], seedCards: [], knowledge: [] };
  const state = stateFromCourse(course, rows, "2026-12-20", [{ cardId: "c1", front: "Q?", back: "A" }]);
  const bundle = validatePrivateBundle(makePrivateBundle({ learner: "feng", sourceRepo: "private", state }));
  assert.equal(bundle.state.memoryCards[0].nextReviewDate, "2026-12-21");
});

test("ingest creates immutable snapshot manifest", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "learnloop-"));
  const input = path.join(root, "note.md");
  await writeFile(input, "# Note\nhello");
  const manifest = await ingest({ input, "out-dir": path.join(root, "raw"), type: "note", title: "Note" });
  assert.equal(manifest.bytes, 12);
  assert.match(manifest.sha256, /^[a-f0-9]{64}$/);
});

test("lint and retrieval work on a small wiki", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "learnloop-wiki-"));
  await mkdir(path.join(root, "wiki"), { recursive: true });
  await writeFile(path.join(root, "wiki/index.md"), "# Index\n\n[Agent](agent.md)\n");
  await writeFile(path.join(root, "wiki/agent.md"), "---\nsource_id: src-1\ncompiled_at: 2026-12-20\nstatus: compiled\n---\n# Agent\n\nAgent harness recovery state.\n");
  const report = await lintWiki(root, { now: new Date("2026-12-20") });
  assert.equal(report.pass, true);
  assert.equal(routeQuery("Agent 和 Harness 的关系"), "graph");
  const found = await retrieve(root, "harness recovery");
  assert.equal(found.results[0].path, "wiki/agent.md");
});
