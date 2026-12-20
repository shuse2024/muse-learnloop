# Muse LearnLoop

An LLM-maintained learning loop:

```text
raw sources -> compiled wiki -> learning path -> exercises -> spaced review -> lint
```

Muse LearnLoop is a Git-native framework for turning source material into a maintained wiki and an evidence-based learning system. It is designed for personal learning first, with a generic public framework and a separate private data repository.

## Principles

- Raw sources are immutable and traceable.
- The wiki is compiled once and maintained incrementally.
- Queries read the wiki first, then verify against raw sources when needed.
- Retrieval adapts to the corpus: index, full-text/BM25, vector search, and link graph.
- Learning state is explicit: goals, mastery, exercises, mistakes, and review schedule.
- Multiple agents coordinate through GitHub; conflicts are escalated to a human.

## Repository split

- Public framework: this repository.
- Private learner data: a separate private repository created from the data template.

## Status

Initial specification and pilot. The first pilot topic is enterprise AI agents.
