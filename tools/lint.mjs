#!/usr/bin/env node
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

async function walk(dir) {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else if (entry.name.endsWith(".md")) files.push(full);
  }
  return files;
}

export async function lintWiki(root, { staleDays = 90, now = new Date() } = {}) {
  const wikiDir = path.join(root, "wiki");
  const files = await walk(wikiDir);
  const rel = (file) => path.relative(root, file).replaceAll(path.sep, "/");
  const linked = new Set();
  const issues = [];
  const titles = new Map();
  let links = 0;

  for (const file of files) {
    const text = await readFile(file, "utf8");
    const title = text.match(/^#\s+(.+)$/m)?.[1]?.trim();
    if (title) {
      if (titles.has(title)) issues.push({ type: "duplicate-title", file: rel(file), detail: title });
      titles.set(title, rel(file));
    }
    if (!file.endsWith("index.md") && !file.endsWith("log.md") && !file.includes("lint-")) {
      for (const field of ["source_id", "compiled_at", "status"]) {
        if (!new RegExp(`^${field}:`, "m").test(text)) {
          issues.push({ type: "missing-frontmatter", file: rel(file), detail: field });
        }
      }
      const compiled = text.match(/^compiled_at:\s*(\d{4}-\d{2}-\d{2})/m)?.[1];
      if (compiled && (now - new Date(compiled)) / 86400000 > staleDays) {
        issues.push({ type: "stale", file: rel(file), detail: compiled });
      }
    }
    for (const match of text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      const target = match[1].split("#")[0];
      if (!target || /^(https?:|mailto:)/.test(target)) continue;
      links += 1;
      const resolved = path.resolve(path.dirname(file), decodeURIComponent(target));
      linked.add(path.relative(root, resolved).replaceAll(path.sep, "/"));
      if (!existsSync(resolved)) issues.push({ type: "broken-link", file: rel(file), detail: target });
    }
  }

  for (const file of files) {
    const name = rel(file);
    if (name !== "wiki/index.md" && name !== "wiki/log.md" && !name.includes("lint-") && !linked.has(name)) {
      issues.push({ type: "orphan", file: name, detail: "not linked from another wiki page" });
    }
  }

  return { root, checkedAt: now.toISOString(), pages: files.length, links, issues, pass: issues.length === 0 };
}

export function renderLint(report) {
  const lines = [
    `# LearnLoop Lint ${report.checkedAt.slice(0, 10)}`, "",
    `- Pages: ${report.pages}`,
    `- Internal links: ${report.links}`,
    `- Result: ${report.pass ? "PASS" : "ISSUES"}`, ""
  ];
  if (!report.issues.length) lines.push("No broken links, orphan pages, missing provenance fields, duplicate titles, or stale pages found.", "");
  for (const issue of report.issues) lines.push(`- [${issue.type}] ${issue.file}: ${issue.detail}`);
  return `${lines.join("\n")}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const root = path.resolve(args[args.indexOf("--root") + 1] || ".");
  const report = await lintWiki(root);
  const outIndex = args.indexOf("--out");
  if (outIndex >= 0) {
    const out = path.resolve(args[outIndex + 1]);
    await mkdir(path.dirname(out), { recursive: true });
    await writeFile(out, renderLint(report));
  }
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
}
