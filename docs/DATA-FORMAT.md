# Data Format

Muse LearnLoop uses three JSON formats. Keeping shareable curriculum separate from private progress is the main privacy rule.

## 1. Course pack

A course pack is shareable. It contains curriculum structure, not learner progress.

```json
{
  "format": "muse-learnloop-course",
  "schemaVersion": 2,
  "id": "my-course",
  "title": "My Course",
  "subtitle": "Goal and acceptance method",
  "targetDate": "2026-12-31",
  "dailyCapacityHours": 2,
  "units": [
    {
      "id": "unit-1",
      "date": "2026-12-21",
      "hours": 2,
      "title": "First unit",
      "description": "What to learn and what evidence proves completion.",
      "links": [
        { "label": "Source", "url": "https://example.com" }
      ]
    }
  ],
  "acceptanceItems": [
    {
      "key": "evidence",
      "title": "Evidence complete",
      "description": "Every completed unit has an artifact or note."
    }
  ],
  "seedCards": [
    {
      "front": "Recall question",
      "back": "Concise answer",
      "explanation": "Why it matters and common mistakes.",
      "sourceUnit": "First unit",
      "tags": "tag1,tag2"
    }
  ],
  "knowledge": [
    {
      "title": "Source title",
      "category": "Course",
      "url": "https://example.com",
      "note": "Why this source is retained."
    }
  ]
}
```

Field notes:

- `targetDate` and unit `date` are optional `YYYY-MM-DD` values.
- `dailyCapacityHours` drives the normal / tight / cannot-fit risk calculation.
- Unit and acceptance IDs should remain stable after learners start using a course.
- Links should be `http`, `https`, or repository-relative documentation paths.
- Seed cards become due on the day the course is imported.

Start from [`templates/course-pack.json`](../templates/course-pack.json).

## 2. Learner state backup

A learner backup is private. It contains the embedded course plus progress.

```json
{
  "format": "muse-learnloop-state",
  "schemaVersion": 2,
  "course": {},
  "planChoice": "custom",
  "tasks": [],
  "acceptance": [],
  "knowledge": [],
  "reminders": {},
  "memoryCards": []
}
```

Important fields:

- `tasks`: unit status, evidence and actual minutes.
- `acceptance`: checklist status and evidence notes.
- `knowledge`: learner-added materials.
- `memoryCards`: card content, interval, next review date and review history.
- `reminders`: learner preferences for future automation.

Store learner backups in a private repository or another private location. Do not commit them to the public framework repository.

## 3. Private learning bundle

A private bundle is the no-token bridge between a private data repository and
the public PWA. It wraps learner state with source and wiki metadata:

```json
{
  "format": "muse-learnloop-private-bundle",
  "schemaVersion": 1,
  "exportedAt": "2026-12-20T00:00:00.000Z",
  "learner": "feng",
  "sourceRepo": "owner/muse-learnloop-data",
  "sources": [],
  "wikiIndex": ["wiki/index.md"],
  "state": {}
}
```

Build and apply bundles with `tools/private-bundle.mjs`. Never commit a private
bundle to the public framework repository and never store a GitHub token in the
PWA to fetch one.

## Legacy import

The PWA can import the earlier learning-workbench shape:

```json
{
  "planChoice": "minimum",
  "tasks": [],
  "acceptance": [],
  "knowledge": [],
  "reminders": {},
  "memoryCards": []
}
```

Because that format did not embed a course definition, the importer creates placeholder units and acceptance items from the saved IDs while preserving cards, knowledge and progress records. Importing a full course pack afterward resets progress, so export a backup first.

## Versioning

- Additive fields may be added within schema version 2.
- Renaming or removing fields requires a new schema version and a migration.
- Unknown fields in learner state are not guaranteed to survive export.
- Course-pack IDs are part of the public contract once shared.
