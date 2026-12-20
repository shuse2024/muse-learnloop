# Multi-Agent Collaboration Test

Use this test before claiming several Muse accounts can work seamlessly.

1. Account A creates a task file in the private repository with a unique ID,
   owner, inputs, outputs, conflict rule, and completion evidence.
2. Account B reads both repositories and claims the task through the shared
   coordination mailbox using `[LearnLoop][TASK-ID][CLAIM] title`.
3. Account B makes one small reversible commit and sends
   `[LearnLoop][TASK-ID][DONE] title` with the commit SHA.
4. Account A cross-checks the mailbox messages against the GitHub commit.
5. Conflict drill: when a change would overwrite a wiki conclusion, the agent
   stops, sends `[LearnLoop][TASK-ID][DECISION] conflict needs owner`, and
   waits for the human decision.

Completion requires mailbox evidence plus GitHub evidence. A chat claim alone
is not completion.
