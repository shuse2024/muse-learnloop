#!/usr/bin/env node
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);

export function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

export function sourceId(value) {
  return `src-${sha256(Buffer.from(value)).slice(0, 12)}`;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) args[key] = true;
    else { args[key] = next; i += 1; }
  }
  return args;
}

async function githubHead(repoUrl) {
  const { stdout } = await execFileAsync("git", ["ls-remote", repoUrl, "HEAD"], { timeout: 30000 });
  return stdout.trim().split(/\s+/)[0] || "";
}

export async function ingest(args) {
  const input = args.input;
  if (!input) throw new Error("--input is required");
  const outDir = path.resolve(args["out-dir"] || "raw/snapshots");
  const type = args.type || (/github\.com/.test(input) ? "github" : /^https?:\/\//.test(input) ? "web" : "file");
  const id = args.id || sourceId(input);
  const dir = path.join(outDir, id);
  await mkdir(dir, { recursive: true });

  let snapshotName = "snapshot.txt";
  let bytes;
  let commit = "";
  if (type === "github") {
    commit = await githubHead(input);
    bytes = Buffer.from(JSON.stringify({ repo: input, commit, capturedAt: new Date().toISOString() }, null, 2));
    snapshotName = "github-snapshot.json";
    if (args.repomix) {
      await execFileAsync("repomix", ["--remote", input, "--output", path.join(dir, "repomix.xml")], { timeout: 300000 });
    }
  } else if (/^https?:\/\//.test(input)) {
    const response = await fetch(input);
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${input}`);
    bytes = Buffer.from(await response.arrayBuffer());
    snapshotName = type === "pdf" ? "snapshot.pdf" : "snapshot.html";
  } else {
    const sourcePath = path.resolve(input);
    bytes = await readFile(sourcePath);
    snapshotName = `snapshot${path.extname(sourcePath) || ".txt"}`;
    await copyFile(sourcePath, path.join(dir, snapshotName));
  }

  const snapshotPath = path.join(dir, snapshotName);
  if (!existsSync(snapshotPath) || type !== "file") {
    if (existsSync(snapshotPath)) {
      const old = await readFile(snapshotPath);
      if (sha256(old) !== sha256(bytes)) throw new Error(`Immutable snapshot already exists with different content: ${snapshotPath}`);
    } else {
      await writeFile(snapshotPath, bytes);
    }
  }

  let extractedText = "";
  if (type === "pdf" || snapshotName.endsWith(".pdf")) {
    try {
      const textPath = path.join(dir, "extracted.txt");
      await execFileAsync("pdftotext", [snapshotPath, textPath], { timeout: 60000 });
      extractedText = textPath;
    } catch { extractedText = ""; }
  }

  const manifest = {
    id,
    type,
    input,
    title: args.title || input,
    license: args.license || "unknown",
    capturedAt: new Date().toISOString(),
    commit,
    snapshot: snapshotName,
    extractedText: extractedText ? path.basename(extractedText) : "",
    sha256: sha256(bytes),
    bytes: bytes.length,
    refresh: args.refresh || (type === "github" ? "weekly" : "monthly"),
    status: "registered"
  };
  await writeFile(path.join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(path.join(dir, "manifest.md"), [
    `# ${manifest.title}`, "",
    `- Source ID: ${id}`,
    `- Type: ${type}`,
    `- Input: ${input}`,
    `- Captured: ${manifest.capturedAt}`,
    `- License: ${manifest.license}`,
    `- SHA-256: ${manifest.sha256}`,
    `- Bytes: ${manifest.bytes}`,
    commit ? `- Commit: ${commit}` : "",
    `- Refresh: ${manifest.refresh}`,
    `- Snapshot: ${snapshotName}`, ""
  ].filter(Boolean).join("\n"));
  return manifest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(await ingest(parseArgs(process.argv.slice(2))), null, 2));
}
