# Muse LearnLoop

English | [简体中文](README.zh-CN.md)

An LLM-maintained learning loop:

```text
raw sources -> compiled wiki -> learning path -> exercises -> spaced review -> lint
```

Muse LearnLoop is a Git-native framework for turning source material into a maintained wiki and an evidence-based learning system. It combines:

- A public, zero-dependency PWA learning workbench.
- Shareable JSON course packs.
- Private learner-state backups.
- Markdown wiki and source-manifest templates.
- A public-framework / private-data repository split.
- A coordination protocol for several Muse accounts or other agents.

## Try the workbench

Run locally:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

Or publish the repository root with GitHub Pages and open:

```text
https://<owner>.github.io/<repository>/
```

The workbench includes four importable examples:

- [AI Agent Handbook](examples/ai-agent-handbook.json)
- [Workplace English](examples/workplace-english.json)
- [Exam Mathematics](examples/exam-math.json)
- [Research Reading](examples/research-reading.json)

## What the PWA does

- **Progress dashboard:** current unit, completed and remaining hours, target-date risk, daily capacity and due-card count.
- **Learning units:** dates, estimated hours, descriptions, source links, status, actual minutes and evidence notes.
- **Spaced repetition:** active recall, four self-ratings, 1 / 3 / 7 / 14 / 30 / 60-day ladder, mastery detection and seven-day due distribution.
- **Acceptance checklist:** explicit completion criteria with status and evidence.
- **Knowledge base:** searchable materials with category, link and note.
- **Course packs:** import and export shareable curriculum JSON without learner progress.
- **Learner backups:** import and export private progress JSON.
- **Legacy migration:** imports the earlier learning-workbench backup shape.
- **PWA behavior:** installable manifest, offline app shell, cached examples, network status and update notice.
- **Local-first privacy:** no account, analytics, tracking or server upload; learner state stays in browser `localStorage`.

## Repository layout

```text
index.html                 PWA entry point
README.zh-CN.md            Simplified Chinese documentation
styles.css                 Responsive light/dark styles
app.js                     Course, state, rendering and import/export logic
srs.js                     Pure spaced-repetition scheduling logic
sw.js                      Offline cache and update handling
manifest.webmanifest       Install metadata and shortcuts
icon.svg                   App icon
examples/                  Four complete course packs
templates/                 Course, source, wiki, review and task templates
docs/
  ARCHITECTURE.md          System and repository design
  CASES.md                 Feasible use cases
  DATA-FORMAT.md           Course-pack and learner-state schemas
  PWA.md                   Run, publish, install and offline guide
  SPEC.md                  Product specification
  PLAN.md                  Implementation plan
  TASKS.md                 Current task status
tests/                     Node tests for SRS, examples and PWA assets
```

## Recommended two-repository setup

### Public framework

Use this repository for:

- PWA code
- Templates
- Demo course packs
- Documentation
- Tests

### Private learner data

Create a separate private repository for:

```text
raw/            source manifests and immutable snapshots
wiki/           compiled Markdown, index, log and lint reports
learning/       plans, exercises, mistakes and review queues
data/           exported workbench state
backups/        dated learner backups
coordination/   multi-agent task records
tasks/          source-refresh and lint tasks
```

Do not put learner backups, credentials or private source material in the public repository. Git history is part of the privacy boundary.

## Source ingest workflow

1. Register the source with URL, type, license and retrieval date.
2. For GitHub repositories, record branch and commit.
3. Extract relevant files with Repomix or an equivalent tool.
4. Record include/exclude rules, file count, token count and tool version.
5. Compile original synthesis into wiki pages with provenance.
6. Create learning units, exercises, acceptance checks and review cards.
7. Refresh active sources weekly and stable sources monthly.
8. If the source HEAD is unchanged, do nothing. If it changed, review the diff and update only affected pages.
9. Lint for contradictions, stale claims, orphan pages, broken links and gaps.

## Retrieval model

Queries should use the cheapest reliable route:

1. Wiki index and compiled pages.
2. Full-text or BM25 for exact terms.
3. Vector retrieval for semantic search at larger scale.
4. Link graph for relationship questions.
5. Raw-source verification for important conclusions.

Indexes and vector stores are rebuildable derived data, not the source of truth.

## Multi-agent coordination

- GitHub is the source of truth for facts, task status and evidence.
- Email or chat announces assignments, handoffs and human decisions.
- Every task has a unique ID.
- Completion claims link a commit, pull request, issue or file.
- Conflicts and major synthesis rewrites stop for human decision.
- Pull before work, push after work, never force-push.

See [`templates/coordination-task.md`](templates/coordination-task.md).

## Create your own course

Copy [`templates/course-pack.json`](templates/course-pack.json), edit the units, acceptance items and seed cards, then import it from the PWA toolbar.

Course packs are safe to share because they do not contain learner progress. Learner backups are private.

Schema details: [`docs/DATA-FORMAT.md`](docs/DATA-FORMAT.md).

## Tests

```bash
node --test tests/*.test.mjs
```

The tests cover spaced-repetition scheduling, example course-pack validity and required PWA assets.

## Status and limits

Implemented:

- Generic PWA workbench
- Four example course packs
- Course/state import and export
- Offline app shell
- Templates and architecture documentation
- Pilot workflow for compiling a GitHub handbook into a private wiki

Not yet implemented in this public repository:

- Built-in BM25, vector or graph search service
- Automatic source-refresh or lint scheduler
- Cross-device sync
- Push notifications
- Capacitor Android/iOS packages
- Multi-learner accounts or permissions

Those should be added only when real corpus size, collaboration needs or distribution requirements justify them.

## License

[MIT](LICENSE)
## Tools

Private-bundle sync, ingest, lint, and retrieval CLIs are documented in [`docs/TOOLS.md`](docs/TOOLS.md). Capacitor packaging is documented in [`docs/NATIVE.md`](docs/NATIVE.md).
