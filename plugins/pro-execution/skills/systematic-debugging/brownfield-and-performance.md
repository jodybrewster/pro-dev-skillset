# Brownfield orientation and performance diagnosis

Read this when you meet code you did not write and must change or speed up.

## Orient before you change

1. **Find the entry points** that other code or users call. Start there, not at the function the ticket names.
2. **Find the consumers.** Search for callers, exports, serialised output, reports, jobs and other repositories that read what this code produces. The consumer often holds the rule the code forgot (a ledger, an export, a parser).
3. **Write down the invariants** you find: units, rounding, ordering, identity, who owns each field. Mark each one as read from code, read from a consumer or guessed.
4. **Read the history** of the lines in play (`git log -L`, blame, linked tickets). A strange line often has a reason. Do not remove it until you know what it guards.
5. **Characterize** the behaviour you are about to touch (see `test-driven-development/characterization-tests.md`).
6. **State the blast radius** in a sentence: who breaks if this changes.

If the consumer's rule and the code disagree, the consumer is the reference until its owner says otherwise.

## Performance diagnosis

Measure, then change, then measure again.

1. **Define the number.** One metric, one workload, one environment: p95 latency on this request, peak memory on this job, queries per page. Run it three times to learn the noise.
2. **Find the bottleneck by measurement:** a profile, a trace, query counts, a flame graph. A hunch about the slow function is a hypothesis, not a finding.
3. **Classify it:** CPU, waiting on I/O, waiting on a lock, too many round trips (N+1), memory pressure and garbage collection, a missing index, or an unbounded fan-out.
4. **Change one thing** that the measurement points at.
5. **Re-measure the same way.** Keep the change only if the number moved by more than the noise. State before and after.
6. **Keep correctness pinned.** The characterization tests must pass unchanged.

Do not optimise code that is not on the measured path. Do not trade correctness or readability for a gain you did not measure.
