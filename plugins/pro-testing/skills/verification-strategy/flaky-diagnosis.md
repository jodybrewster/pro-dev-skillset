# Flaky test diagnosis

Read when a test passes and fails with no code change.
The rule: find the cause and remove it.
Do not add a retry, a longer timeout or a skip and call it fixed.

## Procedure

1. Reproduce on purpose. Run the single test in a loop (50 to 200 times). Then run the whole file, then the whole suite, in the same order as CI. If the project's runner can shuffle with a seed, use it and keep the seed. Check the flag in the version you have: Vitest has `sequence.shuffle` and `sequence.seed`, Jest has `--randomize` and `--seed`, pytest uses the `pytest-randomly` plugin.
2. Note what changes the rate: alone versus in suite, parallel versus serial, fast versus loaded machine (run something heavy beside it), first run versus rerun.
3. Classify (table below).
4. Prove the cause before the fix: make the failure happen every time by controlling the cause, such as forcing the order, freezing the clock or delaying the dependency.
5. Fix the cause. Run the loop again at the same count. Zero failures in 200 runs of a failure that happened one in twenty is evidence. Zero in five is not.
6. Delete any retry or skip added during diagnosis.

## Classify by cause

| Cause | Signs | Prove it | Fix |
|---|---|---|---|
| Order dependence | Fails only after a certain test or only in the full run. Passes alone | Run with a shuffle seed. Bisect (below) | Remove the shared state or have each test build what it needs |
| Shared state | Module-level variable, singleton, cache, env var, global mock not reset, a database row another test leaves | Reset between tests and watch the failure disappear | Scope the state to the test. Reset in `afterEach`. Fresh instance per test |
| Time | Fails near midnight, month end, timezone or DST changes or when the machine is slow | Set the clock to the failing instant | Inject the clock. Freeze or fake it. Never read `Date.now()` in code under test without a seam |
| Async waits | A fixed sleep or a poll with a timeout before an assertion. Fails on slow CI | Add a delay inside the awaited work and see the test fail | Await the event, the promise or the state change. Use the framework's wait-for with a condition. Fake timers for timers |
| Network and dependencies | Real HTTP, DNS, third-party sandbox or shared service | Block the network in the test and see what breaks | Fake at the boundary for logic tests. Use a local server or container for integration. Contract test the real shape |
| Randomness | Random ids, shuffled data, generated values | Print and fix the seed | Seed it. Or assert the property that holds for any value |
| Concurrency | Two things at once inside the test or the code. Rate depends on CPU load | Control the interleaving. See `concurrency-and-races.md` | Fix the race in the code if it is real. Synchronize the test on the event if the race is in the test |
| Environment and resources | Ports in use, files in the temp dir, leftover processes, memory, file watchers | Run two copies at once. Run on a clean machine | Ephemeral ports, unique temp dirs, cleanup in teardown |
| Real defect | The test is right and the code is wrong sometimes | The failure survives a controlled, isolated setup | Fix the code. A retry hides this case. It then ships |

## Bisect to the polluter

When a test fails only after others:

1. List the test files in the failing run's order and put the victim last.
2. Run the victim alone: it passes.
3. Run the first half of the list plus the victim. If it fails, the polluter is in that half. If not, take the other half.
4. Repeat until one test remains. Run that one with the victim to confirm.
5. Diff what the polluter leaves behind: a module variable, a row, a file, a mock, a listener, an env var.

For tests inside one file, do the same with the test names.
A script that automates the halving is worth writing once per repo.
The `systematic-debugging` skill in pro-execution ships `find-polluter.sh`, which runs test files one at a time and reports the first that creates an unwanted file or directory.
It does not bisect an order-dependent victim, because it never runs a victim after a set of other tests.
For that case halve the list by hand as above.

## Retries

- A retry is a detection tool. It tells you which tests are flaky. It does not make them correct.
- A quarantine needs an owner, a ticket and an expiry date. A quarantined test with no expiry is deleted coverage.
- Never report a suite green because a retry hid a failure. Report the retried tests by name.

## Worked mini case

```js
test("job completes", async () => {
  startJob();
  await new Promise((r) => setTimeout(r, 100));
  expect(jobStatus()).toBe("done");
});
```

Fails when the machine is slow.
Wrong fixes: raise 100 to 500, add `retry: 3`.
Right fix: `startJob` returns a promise or emits a completion event. The test awaits that.
If the code under test uses a timer, fake the timers and advance them.
Prove it by adding a 300 ms delay inside the job: the old test fails every time, the new one passes.
