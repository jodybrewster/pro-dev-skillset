# Property-based and mutation testing

Read when example tests keep missing cases, when the rule is an invariant or when you need to know whether a suite would notice a defect.

## Property-based tests

A property test states something that must hold for every input and lets a generator search for a counterexample.
When one fails, the library shrinks the input to a small case.
Replay differs per tool.
Hypothesis keeps falsifying examples in its example database and replays them on the next run, prints the minimal example and offers `@reproduce_failure` and seed options.
proptest persists failing cases in a regressions file that it reruns first.
fast-check prints the seed and the path of the failing case so `fc.assert` can replay it with `{ seed, path }`.

Good candidates:

| Property | Example |
|---|---|
| Round trip | `parse(format(x)) == x`, `decode(encode(x)) == x` |
| Invariant | Sold units never exceed stock. A balance equals the sum of its entries. A sorted list is ordered and has the same elements |
| Idempotence | `normalize(normalize(x)) == normalize(x)` |
| Oracle | The fast version agrees with an obvious slow one on small inputs |
| No crash | The parser returns a result or a typed error for any input and never throws something else |
| Metamorphic | Doubling every price doubles the total |

Bad candidates: rules with no stateable invariant, tests that reproduce the implementation in the assertion, anything slow enough that a hundred runs hurt.

Tools by language, all project dependencies and so optional until installed: `fast-check` for JavaScript and TypeScript, `Hypothesis` for Python, `jqwik` for Java, `proptest` for Rust.
With no library, a small seeded generator and a loop gives most of the value.
`regression.test.mjs` in `tests/fixtures/testing` does this with 25 seeds and names the seed in the failure message.

Rules:

- Print and keep the seed. A property failure you cannot replay is noise.
- Keep generated values inside the real input domain. A property that fails on inputs the system never receives wastes a review.
- Keep the counterexample the tool finds as an ordinary example test once fixed.

## Mutation testing

A mutation tool makes small changes to the code (flip a comparison, drop a statement, change a constant) and runs the tests against each.
A mutant the tests catch is killed.
One that survives shows a place where the suite would not notice a defect.

What the score is for:

- A signal about where tests are weak, read per file on the code you changed.
- Not a target. A rule such as "score above 80" produces tests that kill mutants without checking behavior.

Reading survivors:

1. Equivalent mutant: the change does not alter behavior, for example a `<` to `<=` where the equal case cannot occur. Mark it and move on.
2. Weak assertion: the test runs the code and checks too little. Strengthen the assertion.
3. Missing test: no test reaches the line. Write the test the plan calls for.

Practical use:

- Run it on the diff or one module, not the whole repository. Whole-repo runs take long and are rarely read.
- Tools: Stryker for JavaScript, TypeScript, C# and Scala, mutmut for Python, PIT for Java. All are project dependencies. Until the project adopts one, mutation testing is unavailable and the plan says so.
- Without a tool, mutate by hand: introduce the defect you fear and see whether any test fails. That is step 5 of the procedure and it costs a minute. `tests/fixtures/testing` shows it: the buggy service is the mutant and the existing suite survives it.
- `/pro-ship:pr-check` runs a single operator-flip mutation check. It is a smoke signal and not a mutation testing tool.

## Native, optional or unavailable

- Native: the guidance here and a hand-rolled seeded property loop.
- Optional: a project-installed property library or mutation tool. Nothing bridged covers either.
- Unavailable: a mutation score for a repository until a tool is set up and run.
