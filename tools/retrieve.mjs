#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

async function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full));
    else if (/\.(md|txt|json)$/.test(entry.name)) out.push(full);
  }
  return out;
}

export function tokenize(text) {
  const lower = text.toLowerCase();
  const words = lower.match(/[a-z0-9][a-z0-9_-]*/g) || [];
  const cjk = [...lower.matchAll(/[\u4e00-\u9fff]{2,}/g)].flatMap(([run]) => {
    const grams = [];
    for (let i = 0; i < run.length - 1; i += 1) grams.push(run.slice(i, i + 2));
    return grams;
  });
  return [...words, ...cjk];
}

export async function loadCorpus(root) {
  const files = [...await walk(path.join(root, "wiki")), ...await walk(path.join(root, "raw"))];
  const docs = [];
  for (const file of files) {
    const text = await readFile(file, "utf8");
    const rel = path.relative(root, file).replaceAll(path.sep, "/");
    const links = [...text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)]
      .map((match) => match[1].split("#")[0])
      .filter((target) => target && !/^(https?:|mailto:)/.test(target))
      .map((target) => path.relative(root, path.resolve(path.dirname(file), target)).replaceAll(path.sep, "/"));
    docs.push({ path: rel, text, tokens: tokenize(text), links });
  }
  return docs;
}

function bm25(queryTokens, docs) {
  const avgLength = docs.reduce((sum, doc) => sum + doc.tokens.length, 0) / Math.max(1, docs.length);
  const df = new Map();
  for (const doc of docs) for (const token of new Set(doc.tokens)) df.set(token, (df.get(token) || 0) + 1);
  return docs.map((doc) => {
    const tf = new Map();
    for (const token of doc.tokens) tf.set(token, (tf.get(token) || 0) + 1);
    let score = 0;
    for (const token of queryTokens) {
      const freq = tf.get(token) || 0;
      if (!freq) continue;
      const idf = Math.log(1 + (docs.length - (df.get(token) || 0) + 0.5) / ((df.get(token) || 0) + 0.5));
      score += idf * (freq * 2.2) / (freq + 1.2 * (0.25 + 0.75 * doc.tokens.length / Math.max(1, avgLength)));
    }
    return { path: doc.path, score, method: "bm25" };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
}

function tfidfCosine(queryTokens, docs) {
  const df = new Map();
  for (const doc of docs) for (const token of new Set(doc.tokens)) df.set(token, (df.get(token) || 0) + 1);
  const vector = (tokens) => {
    const counts = new Map();
    for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
    return new Map([...counts].map(([token, count]) => [token, count * Math.log(1 + docs.length / (1 + (df.get(token) || 0)))]));
  };
  const q = vector(queryTokens);
  const qNorm = Math.sqrt([...q.values()].reduce((sum, value) => sum + value * value, 0)) || 1;
  return docs.map((doc) => {
    const d = vector(doc.tokens);
    const dot = [...q].reduce((sum, [token, value]) => sum + value * (d.get(token) || 0), 0);
    const dNorm = Math.sqrt([...d.values()].reduce((sum, value) => sum + value * value, 0)) || 1;
    return { path: doc.path, score: dot / (qNorm * dNorm), method: "tfidf-vector-fallback" };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
}

export function routeQuery(query) {
  if (/(关系|关联|依赖|影响|graph|relationship|depends)/i.test(query)) return "graph";
  if (/(为什么|如何理解|区别|compare|why|how)/i.test(query)) return "vector";
  return "bm25";
}

export async function retrieve(root, query, limit = 5) {
  const docs = await loadCorpus(root);
  const tokens = tokenize(query);
  const route = routeQuery(query);
  let results = route === "vector" ? tfidfCosine(tokens, docs) : bm25(tokens, docs);
  if (route === "graph" && results.length) {
    const byPath = new Map(docs.map((doc) => [doc.path, doc]));
    const expanded = new Map(results.map((item) => [item.path, item]));
    for (const item of results.slice(0, 3)) {
      for (const linked of byPath.get(item.path)?.links || []) {
        if (!expanded.has(linked)) expanded.set(linked, { path: linked, score: item.score * 0.5, method: "graph-neighbor" });
      }
    }
    results = [...expanded.values()].sort((a, b) => b.score - a.score);
  }
  return { query, route, note: route === "vector" ? "TF-IDF fallback; supply real embeddings for semantic vector search." : "", results: results.slice(0, limit) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const root = path.resolve(args[args.indexOf("--root") + 1] || ".");
  const query = args[args.indexOf("--query") + 1];
  console.log(JSON.stringify(await retrieve(root, query), null, 2));
}
