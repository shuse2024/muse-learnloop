# Architecture

Muse LearnLoop separates the reusable framework from private learner data.

```text
web / PDF / transcript / notes / GitHub repository
                    |
                    v
        raw source or source manifest
                    |
                    v
       LLM-compiled wiki (Markdown)
                    |
                    v
 learning path + exercises + mistakes + review queue
                    |
                    v
          PWA learning workbench
                    |
                    v
       evidence, acceptance and spaced review
```

## Repository split

### Public framework repository

This repository contains:

- The zero-dependency PWA workbench.
- Course-pack examples and templates.
- Wiki, source-manifest, review-queue and coordination templates.
- Architecture, data-format, PWA and case documentation.
- Tests for spaced repetition, examples and PWA assets.

It must not contain private learner progress, credentials, private source material or personal backups.

### Private learner-data repository

A separate private repository should contain:

- `raw/` source manifests and immutable snapshots where licensing and size permit.
- `wiki/` compiled Markdown pages, `index.md`, `log.md` and lint reports.
- `learning/` learner plans, exercises, mistakes and review queues.
- `data/` exported workbench state.
- `backups/` dated workbench backups.
- `coordination/` task and handoff records.
- `tasks/` source-refresh and lint tasks.

Git history is part of the privacy boundary. Do not publish a private data repository merely by adding `.gitignore` rules later.

## Retrieval routing

Use the cheapest retrieval method that can answer reliably:

1. Read `wiki/index.md` and relevant compiled pages first.
2. Use full-text or BM25 search for exact terms, names and quotations.
3. Use vector retrieval for semantic similarity across a larger corpus.
4. Use the Markdown link graph for relationship questions.
5. Verify important conclusions against raw sources.

Indexes and vector stores are derived data. They should be rebuildable from raw sources and wiki files.

## GitHub source ingest

For a GitHub repository source:

1. Record URL, branch and commit.
2. Extract the relevant files with Repomix or an equivalent snapshot tool.
3. Record tool version, include/exclude rules, file count and token count.
4. Compile original synthesis pages; do not commit a huge packed snapshot by default.
5. Refresh weekly for active sources and monthly for stable sources.
6. If HEAD is unchanged, do nothing.
7. If HEAD changed, summarize the diff and update only affected wiki pages.

## Multi-agent coordination

- GitHub is the source of truth for facts, task status and evidence.
- Email or chat is for assignment, handoff, progress notices and human decisions.
- Every task has a unique ID.
- A message claiming completion is not evidence; link a commit, pull request, issue or file.
- Conflicts, deletions, conflicting conclusions and major synthesis rewrites stop for human decision.
- Pull before work, push after work, never force-push.
- Small updates may go to `main`; bulk ingest or lint should use a branch and pull request.

## Workbench boundary

The PWA is intentionally local-first:

- Course packs are shareable JSON.
- Learner state stays in browser `localStorage`.
- Learner backups are exported explicitly.
- The service worker caches the app shell and examples, not learner state.
- No account, analytics or server is required.

This keeps the public demo safe: visitors see demo data in their own browser, not the repository owner's progress.
