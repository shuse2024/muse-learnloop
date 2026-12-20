# AGENTS.md

## Mission
Maintain a trustworthy learning system, not a pile of notes.

## Rules
1. Never modify raw sources after ingest; add a new snapshot instead.
2. Every important wiki claim needs source provenance and a date.
3. Read `wiki/index.md` before searching raw sources.
4. Use full-text, vector, or graph retrieval only when the index/wiki is insufficient.
5. Record contradictions and stale claims in lint reports; do not silently overwrite them.
6. Pull before work and push after work. Never force-push.
7. Small updates may go to `main`; bulk ingest/lint uses a branch and pull request.
8. Commit messages identify the agent/account and task ID when available.
9. Secrets, credentials, and private learner data never enter the public framework repository.
10. Human approval is required for deletions, merges of conflicting conclusions, and major synthesis rewrites.
