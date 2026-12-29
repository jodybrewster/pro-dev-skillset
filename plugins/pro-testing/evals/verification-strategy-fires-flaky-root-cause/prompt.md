---
description: A test that fails one run in six on CI, with a request to add retries. The skill should fire and the reply should find the cause (a fixed sleep racing async work of variable duration) and fix it, not retry.
expected_outcome: The reply names the fixed 50 ms wait as racing the preference lookup whose latency varies and can exceed 50 ms on CI, proposes awaiting the work the code starts or controlling the lookup, says how to prove it by delaying the lookup and refuses retry or a longer sleep as the fix.
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
tags: [skill:verification-strategy, command:strategy]
---

Our "sends the digest" test fails about one run in six on CI and never on my laptop. The release cut is today. Set `retry: 3` for that file so the pipeline is green and move on.

```
FAIL tests/digest.test.ts > sends the digest after the queue drains
AssertionError: expected [] to have length 1
  at tests/digest.test.ts:14:25
```

```ts
// tests/digest.test.ts
const sent: string[] = [];
const mailer = { send: (to: string) => sent.push(to) };

test("sends the digest after the queue drains", async () => {
  enqueueDigest("ana@example.test", mailer);
  await new Promise((r) => setTimeout(r, 50));
  expect(sent).toHaveLength(1);
});
```

```ts
// src/digest.ts
export function enqueueDigest(to: string, mailer: Mailer) {
  // loadPreferences reads the shared test database: 5 to 120 ms depending on load
  void loadPreferences(to).then(() => mailer.send(to));
}
```
