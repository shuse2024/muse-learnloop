# LearnLoop Tools

All tools are zero-dependency Node.js scripts. They operate on a private data
repository checkout and never require a GitHub token in the PWA.

## Private bundle adapter

Build a bundle from a course pack, private cards, and review queue:

```bash
node tools/private-bundle.mjs build \
  --private-dir ../muse-learnloop-data \
  --learner feng \
  --course examples/ai-agent-handbook.json \
  --cards ../muse-learnloop-data/learning/feng/cards.json \
  --source-repo shuse2024/muse-learnloop-data \
  --out ../muse-learnloop-data/data/private-bundle.json
```

Import that JSON in the PWA. After studying, export the private bundle from
the PWA and apply it back:

```bash
node tools/private-bundle.mjs apply \
  --private-dir ../muse-learnloop-data \
  --bundle ~/Downloads/learnloop-private-bundle-*.json
```

Apply writes the current bundle, a dated backup, `progress.md`, and an updated
`review-queue.md` in the private repository.

## Ingest

```bash
node tools/ingest.mjs --input https://example.com/article --type web --out-dir ../muse-learnloop-data/raw/snapshots
node tools/ingest.mjs --input ./paper.pdf --type pdf --out-dir ../muse-learnloop-data/raw/snapshots
node tools/ingest.mjs --input ./transcript.txt --type transcript --out-dir ../muse-learnloop-data/raw/snapshots
node tools/ingest.mjs --input https://github.com/owner/repo --type github --out-dir ../muse-learnloop-data/raw/snapshots
```

Each ingest creates an immutable snapshot plus `manifest.json` and
`manifest.md` with SHA-256, byte count, license, capture time, refresh cadence,
and GitHub commit when applicable. PDF text extraction uses `pdftotext` when
available. Add `--repomix` for a GitHub source when Repomix is installed.

## Lint

```bash
node tools/lint.mjs --root ../muse-learnloop-data --out ../muse-learnloop-data/wiki/lint-YYYY-MM-DD.md
```

Checks broken internal links, orphan pages, duplicate titles, missing
provenance frontmatter, and stale compiled pages.

## Retrieval

```bash
node tools/retrieve.mjs --root ../muse-learnloop-data --query "Harness 和恢复的关系"
node tools/retrieve.mjs --root ../muse-learnloop-data --query "为什么安全边界不能只写在 Prompt 里"
```

Routing: exact terms use BM25, relationship questions expand through the
Markdown link graph, and why/how questions use a TF-IDF vector fallback. The
fallback is explicitly labeled; it is not a semantic embedding model. Real
embeddings can replace that layer later without changing the wiki format.
