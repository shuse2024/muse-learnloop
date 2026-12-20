import { test } from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

async function readText(path) {
  return readFile(new URL(path, import.meta.url), "utf8");
}

test("manifest is installable and points at local assets", async () => {
  const manifest = JSON.parse(await readText("../manifest.webmanifest"));
  assert.equal(manifest.short_name, "LearnLoop");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./?source=pwa");
  assert.equal(manifest.scope, "./");
  assert.ok(manifest.icons.length >= 1);
  await access(new URL(`../${manifest.icons[0].src}`, import.meta.url));
});

test("index links manifest, icon, styles and scripts", async () => {
  const html = await readText("../index.html");
  for (const expected of [
    'rel="manifest" href="manifest.webmanifest"',
    'rel="icon" href="icon.svg"',
    'href="styles.css"',
    'src="srs.js"',
    'src="app.js"',
    'id="btn-install"',
    'data-example="examples/ai-agent-handbook.json"'
  ]) {
    assert.ok(html.includes(expected), `index.html should include ${expected}`);
  }
});

test("service worker caches the app shell and examples", async () => {
  const sw = await readText("../sw.js");
  for (const expected of [
    "./index.html",
    "./styles.css",
    "./app.js",
    "./srs.js",
    "./manifest.webmanifest",
    "./icon.svg",
    "./examples/ai-agent-handbook.json",
    "./examples/workplace-english.json",
    "./examples/exam-math.json",
    "./examples/research-reading.json",
    "request.mode === \"navigate\""
  ]) {
    assert.ok(sw.includes(expected), `sw.js should include ${expected}`);
  }
});

test("app separates course packs from learner state", async () => {
  const app = await readText("../app.js");
  assert.ok(app.includes('const COURSE_FORMAT = "muse-learnloop-course"'));
  assert.ok(app.includes('const STATE_FORMAT = "muse-learnloop-state"'));
  assert.ok(app.includes("legacyCourseFromState"));
  assert.ok(app.includes("beforeinstallprompt"));
  assert.ok(app.includes("serviceWorker.register"));
});
