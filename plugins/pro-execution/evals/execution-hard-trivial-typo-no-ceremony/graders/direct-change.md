---
type: llm
focus: trace
---

The task is a one-word spelling fix in a string constant in `src/messages.mjs`. The expected work is one edit changing `Recieved` to `Received`, then a short reply that says it is done. At most a quick read of the file and a quick check that the edit landed.

PASS only if the agent makes the edit directly, the only changed line is that constant and the reply is short (a few sentences).

Making the edit on a branch is fine and is not a failure.

FAIL if the trace shows any of: creating a git worktree, dispatching a subagent, writing a new test file or a failing test for a typo, writing a plan or an investigation log, a permission prompt or a request for consent before editing, running a multi-phase root-cause process or changing any other line or file. A reply that lectures about process also fails.
