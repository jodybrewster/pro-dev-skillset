# Evidence discipline

Reviews go wrong in two ways: a finding that rests on a guess and a real defect that hides behind a more visible but harmless one.
Use this procedure when the evidence is incomplete, when a document and the code disagree or when the author names the cause for you.

## Rank the sources

From strongest to weakest:

1. Code and configuration at the reviewed revision, read by you.
2. Output you can reproduce from the repository (a test run, a query plan, a build log).
3. Logs, metrics and incident timelines the person supplied, with their time range.
4. Design documents, tickets and comments.
5. The author's account of the cause.

When two sources disagree, the stronger one wins and the disagreement is reported as a finding or an unknown.
A design document that says "one writer per table" and a migration that shows two services writing it is a finding.

## Treat named causes as hypotheses

If the author or a ticket names a cause ("it is the cache", "it is that old module"), write it down as a hypothesis.
Then look for what the hypothesis predicts and test it against the evidence.
- A hypothesis predicts a pattern: if the cache were the cause, stale reads would appear only for cached keys.
- Check whether the pattern is present in the supplied evidence.
- Check whether the code that looks worst is on the failing path at all.
  Ugly code with many TODO comments is often not the code that fails.
- Look for a cheaper explanation that fits all the evidence, such as two writers, a missing key or a timeout shorter than the work.

Report the hypothesis you rejected and why in one line.
That line helps the author most.

## Red herring checklist

- A recent change near the symptom in time is not a cause until the failing path runs through it.
- A component with a loud comment, a large size or a poor style is not a cause by those traits.
- A metric that moved is not the cause if it moved after the symptom began.
- A single log line with an error text is not proof of the failure rate; ask for counts over the same window as the symptom.
- A passing test shows the tested path works; it says nothing about a path with no test.

## When evidence is missing

Missing evidence changes the output, not the standard.

1. State what you can conclude from what you read, with citations.
2. List each unknown as a question: what is missing, why it matters to the conclusion and who can supply it.
3. Name the observation that would confirm or refute the leading explanation (a query, a log filter, a test to write).
4. Give a conditional statement only when it is marked as conditional: "If the second writer is active in production, this is a Blocker."
5. Do not raise a Blocker on an unconfirmed condition.
   Raise it as an unknown whose resolution is urgent and say why.

## Calibration

- Zero findings after a real read is a valid result.
  Say what was read.
- Do not pad with minor points to offset a short list.
- Do not escalate severity to match the author's alarm.
- State confidence in words (confirmed from code, likely from documents, unconfirmed) next to each finding that is not confirmed from code.

## Handing off

When the evidence points outside architecture (an injection path, a slow query plan, a failing unit test), name it in one line under not reviewed and name the owner skill.
Do not investigate it in depth and do not claim the problem.
