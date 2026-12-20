#!/usr/bin/env node
import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const out = path.join(root, "www");
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const item of ["index.html", "styles.css", "app.js", "srs.js", "sw.js", "manifest.webmanifest", "icon.svg", "examples", "docs", "templates"]) {
  await cp(path.join(root, item), path.join(out, item), { recursive: true });
}
console.log(`Web assets written to ${out}`);
