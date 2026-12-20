#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PRIVATE_BUNDLE_FORMAT = "muse-learnloop-private-bundle";

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) args[key] = true;
    else { args[key] = next; i += 1; }
  }
  return args;
}

export function parseReviewQueue(markdown) {
  return markdown.split("\n")
    .filter((line) => line.startsWith("|") && !line.includes("---") && !line.includes("| Card |"))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
    .filter((cells) => cells.length >= 5)
    .map(([id, prompt, source, status, nextReview]) => ({ id, prompt, source, status, nextReview }));
}

export function stateFromCourse(course, reviewRows = [], today = new Date().toISOString().slice(0, 10), cardOverrides = null) {
  const byPrompt = new Map(reviewRows.map((row) => [row.prompt, row]));
  const byId = new Map(reviewRows.map((row) => [row.id, row]));
  const sourceCards = Array.isArray(cardOverrides) && cardOverrides.length ? cardOverrides : (course.seedCards || []);
  return {
    format: "muse-learnloop-state",
    schemaVersion: 2,
    course,
    planChoice: "custom",
    tasks: [],
    acceptance: [],
    knowledge: course.knowledge || [],
    reminders: { memoryReview: true, sourceRefresh: true, weeklyLint: true },
    bundleMeta: null,
    memoryCards: sourceCards.map((card, index) => {
      const row = byId.get(card.cardId) || byPrompt.get(card.front);
      return {
        ...card,
        id: index + 1,
        cardId: row?.id || `card-${index + 1}`,
        sourcePath: row?.source || "",
        intervalDays: 0,
        nextReviewDate: row?.nextReview || today,
        status: "new",
        reviewCount: 0,
        consecutiveCorrect: 0,
        lastGrade: "",
        history: []
      };
    })
  };
}

export function makePrivateBundle({ learner, sourceRepo, state, sources = [], wikiIndex = [] }) {
  return {
    format: PRIVATE_BUNDLE_FORMAT,
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    learner,
    sourceRepo,
    sources,
    wikiIndex,
    state
  };
}

export function validatePrivateBundle(bundle) {
  if (!bundle || bundle.format !== PRIVATE_BUNDLE_FORMAT) throw new Error("Not a muse-learnloop-private-bundle");
  if (!bundle.state?.course?.id || !Array.isArray(bundle.state.memoryCards)) throw new Error("Private bundle state is incomplete");
  return bundle;
}

export function renderReviewQueue(state) {
  const rows = state.memoryCards.map((card) => {
    const status = card.reviewCount ? `reviewed-${card.reviewCount}` : "new";
    return `| ${card.cardId || card.id} | ${String(card.front).replaceAll("|", "\\|")} | ${card.sourcePath || card.sourceUnit || ""} | ${status} | ${card.nextReviewDate || card.nextReview || ""} |`;
  });
  return ["# Review Queue", "", "| Card | Prompt | Source | Status | Next review |", "| --- | --- | --- | --- | --- |", ...rows, ""].join("\n");
}

export function renderProgress(state) {
  const doneUnits = (state.tasks || []).filter((task) => task.status === "done").length;
  const doneChecks = (state.acceptance || []).filter((item) => item.status === "done").length;
  const reviewed = state.memoryCards.filter((card) => card.reviewCount > 0).length;
  return [
    "# Learning Progress", "",
    `- Course: ${state.course.title} (${state.course.id})`,
    `- Units done: ${doneUnits}/${state.course.units?.length || 0}`,
    `- Acceptance done: ${doneChecks}/${state.course.acceptanceItems?.length || 0}`,
    `- Cards reviewed at least once: ${reviewed}/${state.memoryCards.length}`,
    `- Updated: ${new Date().toISOString()}`, ""
  ].join("\n");
}

async function build(args) {
  const privateDir = path.resolve(args["private-dir"] || ".");
  const learner = args.learner || "learner";
  const course = JSON.parse(await readFile(path.resolve(args.course), "utf8"));
  const queuePath = path.join(privateDir, "learning", learner, "review-queue.md");
  const rows = existsSync(queuePath) ? parseReviewQueue(await readFile(queuePath, "utf8")) : [];
  const statePath = path.join(privateDir, "data", "workbench-state.json");
  const cards = args.cards ? JSON.parse(await readFile(path.resolve(args.cards), "utf8")) : null;
  let state = stateFromCourse(course, rows, undefined, cards);
  if (existsSync(statePath)) {
    const existing = JSON.parse(await readFile(statePath, "utf8"));
    if (existing.course?.id === course.id && Array.isArray(existing.memoryCards)) state = existing;
  }
  const bundle = makePrivateBundle({
    learner,
    sourceRepo: args["source-repo"] || "",
    state,
    sources: args.source ? [{ id: args.source }] : [],
    wikiIndex: args["wiki-index"] ? [args["wiki-index"]] : []
  });
  const out = path.resolve(args.out || path.join(privateDir, "data", "private-bundle.json"));
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, `${JSON.stringify(bundle, null, 2)}\n`);
  console.log(JSON.stringify({ ok: true, out, units: course.units.length, cards: state.memoryCards.length }, null, 2));
}

async function apply(args) {
  const privateDir = path.resolve(args["private-dir"] || ".");
  const bundle = validatePrivateBundle(JSON.parse(await readFile(path.resolve(args.bundle), "utf8")));
  const learner = args.learner || bundle.learner || "learner";
  const date = new Date().toISOString().slice(0, 10);
  const files = new Map([
    [path.join(privateDir, "data", "private-bundle.json"), `${JSON.stringify(bundle, null, 2)}\n`],
    [path.join(privateDir, "backups", `${date}-private-bundle.json`), `${JSON.stringify(bundle, null, 2)}\n`],
    [path.join(privateDir, "learning", learner, "progress.md"), renderProgress(bundle.state)],
    [path.join(privateDir, "learning", learner, "review-queue.md"), renderReviewQueue(bundle.state)]
  ]);
  for (const [file, content] of files) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  console.log(JSON.stringify({ ok: true, written: [...files.keys()] }, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  if (command === "build") await build(args);
  else if (command === "apply") await apply(args);
  else throw new Error("Usage: private-bundle.mjs build|apply --private-dir <dir> ...");
}
