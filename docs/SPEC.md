# Muse LearnLoop Specification v0.1

## Goal
Build a GitHub-native learning management system usable by several Muse accounts without divergence.

## Users
- Primary: one learner.
- Extensible: additional learner profiles with separate progress and private data.

## Core loop
1. Ingest web pages, PDFs, transcripts, notes, and GitHub repositories.
2. Preserve raw snapshots or source manifests read-only.
3. Compile sources into linked wiki pages.
4. Generate learning paths, exercises, mistake records, and spaced-review queues.
5. Query wiki first; fall back to full-text/vector/graph retrieval and raw verification.
6. Lint weekly for contradictions, stale claims, orphan pages, broken links, and gaps.

## GitHub source ingest
- Use Repomix for repository snapshots.
- Record URL, branch, commit, extraction time, include/exclude rules, and token count.
- Refresh weekly for active sources and monthly for stable sources.
- If HEAD is unchanged, do nothing. If changed, summarize the diff and update only affected pages.

## Workbench
- Web/PWA first for desktop, Android, and iOS.
- Generic course packs define units, acceptance items, seed cards and knowledge materials.
- Learner state is separate private JSON stored locally and exported explicitly.
- Progress, evidence, acceptance checklist, knowledge base, and spaced repetition are core views.
- The PWA works offline after first load and can be installed from GitHub Pages.
- Later wrap the same web app with Capacitor if native distribution is needed.

## Multi-agent coordination
- GitHub is the source of truth for facts and task status.
- Shared Gmail is for task handoff, progress notices, token-aware assignment, and human decision requests.
- Every task has a unique ID; email alone does not prove completion.
- Conflicts stop for human decision.

## Privacy
- Public repository: framework, templates, demo data, docs.
- Private repository: raw personal sources, wiki, progress, mistakes, reviews.
- No credentials in either repository or coordination email.

## Pilot acceptance
- Pilot source: Aliyun AI Agent Handbook.
- Ingest source manifest and chapter map. Done in the private data repository.
- Compile an initial wiki index and concept map. Done in the private data repository.
- Create a learner plan with units, exercises, and review cards. Done in the private data repository.
- Publish a generic AI Agent Handbook course pack without private progress. Done in `examples/`.
- Verify at least five representative questions against raw sources. Pending learner review.
- Run one lint report. Done for wiki v1; repeat after source changes or deep compilation.
