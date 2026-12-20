# Feasible Use Cases

These cases use the same loop: preserve sources, compile a wiki, define evidence, practice, review, and lint.

## Case 1: Learn a technical handbook

**Example:** [`examples/ai-agent-handbook.json`](../examples/ai-agent-handbook.json)

Workflow:

1. Register the handbook repository and record its commit.
2. Extract chapter Markdown with Repomix.
3. Compile overview, part pages, concept map and chapter inventory into a private wiki.
4. Turn the seven parts into PWA learning units.
5. Require evidence for each unit: a form-selection table, prototype, recovery drill, governance checklist or eval table.
6. Convert key distinctions into spaced-review cards.
7. Check the source repository weekly; if HEAD changes, review the diff before updating wiki pages.

Why it works: the learner is not asked to reread 84 files for every question. The wiki carries the synthesis, while the chapter inventory preserves a path back to the source.

## Case 2: Workplace English

**Example:** [`examples/workplace-english.json`](../examples/workplace-english.json)

Workflow:

1. Collect real meeting phrases, email templates and presentation structures.
2. Compile them by scenario instead of grammar topic.
3. Practice with a simulated meeting, a 60-second update and three email types.
4. Make cards whose front side describes the situation, not only the English sentence.
5. Review expressions before real meetings and add corrections afterward.

Acceptance is behavioral: run the meeting, give the update, send the email. Memorizing isolated sentences is not enough.

## Case 3: Exam mathematics

**Example:** [`examples/exam-math.json`](../examples/exam-math.json)

Workflow:

1. Start with a timed diagnostic.
2. Classify every miss as knowledge gap, slow method, calculation error, reading error or time pressure.
3. Build topic units only for the largest score losses.
4. Require delayed redo of mistakes after 1 day and 7 days.
5. Make formula cards with trigger conditions: when to use the method, not only what it says.
6. Compare mock exams using the same difficulty and scoring rules.

Why it works: careless errors and knowledge gaps need different repairs. The workbench keeps that distinction visible.

## Case 4: Research reading

**Example:** [`examples/research-reading.json`](../examples/research-reading.json)

Workflow:

1. Define the decision the research must support.
2. Collect primary sources with version and date.
3. Compile claims, evidence, counterexamples, boundaries and unresolved questions.
4. Search deliberately for the strongest opposing evidence.
5. Produce a decision memo with next verification actions.

This is suitable for technology selection, market research, investment research notes, policy analysis and literature reviews. It does not replace professional advice or primary-source verification.

## Case 5: Team onboarding

Create a course pack from internal documentation:

- Units: product map, development setup, code review, incident response, security rules.
- Acceptance: first pull request, local environment running, incident simulation, security checklist.
- Cards: commands, escalation paths, architecture boundaries and common failure modes.
- Knowledge base: runbooks and ownership pages.

Keep the course pack public only if it contains no internal material. Otherwise store both course and learner state privately.

## Case 6: Multi-agent learning operations

Several Muse accounts or other agents can share the work:

- One agent ingests and compiles sources.
- One agent creates exercises and review cards.
- One agent runs lint and source-refresh checks.
- A human resolves conflicts and approves major rewrites.

GitHub records task status and evidence. Email or chat only announces assignments and decisions. This avoids several agents silently overwriting the same synthesis.

## When not to use it

Muse LearnLoop is not the first choice for:

- Real-time collaborative editing by many people.
- Permissioned enterprise search across millions of documents.
- Regulated records that require a certified learning-management system.
- Automatic grading that must be legally or academically authoritative.
- Content that cannot be stored in Git or browser-local storage.

For those cases, use the wiki and course-pack ideas as a front end to a larger system rather than pretending a static PWA solves governance.
