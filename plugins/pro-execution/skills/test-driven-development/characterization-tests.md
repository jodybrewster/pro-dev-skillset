# Characterization tests

Read this before refactoring or changing code that has no tests.
A characterization test records what the code does today.
It is not a statement of what the code should do, so it is written against the unchanged code and it passes on the first run.

## When to write them

- You are about to move, extract, rename or restructure untested code.
- You are about to change untested code and need to know what else the change moves.
- A fix touches a function whose neighbours you do not understand.

Skip them for code that already has tests covering the behaviour you will touch. Skip them too for a one-line edit with no logic.

## Steps

1. **Find the seam.** Pick the public entry points other code calls and test those, not the private helpers you plan to move.
2. **Find who depends on the output.** Search for callers, exports, serialised formats and other repos that read it.
   The shape and the exact values a consumer reads are the invariants.
3. **Choose inputs that cover the branches.** Take real examples from logs, fixtures or production samples (scrubbed) first.
   Add the boundaries: empty, one, many, zero, negative, the largest value and anything that rounds.
4. **Run the code and pin the output as it is.** Copy the actual output into the assertion.
   If it looks wrong, pin it anyway and put a comment above the assertion: `current behaviour, believed wrong, see <issue>`.
   Do not fix a bug while pinning it. A fix is a separate change with its own failing test.
5. **Check the pins can fail.** Break the logic on purpose (flip a comparison, drop a rounding step) and see a test go red, then put it back.
   A characterization test that cannot fail pins nothing.
6. **Commit the tests alone, before the refactor.** Then the refactor diff shows no test changes, which is the evidence that behaviour did not move.
7. **Refactor in steps small enough to bisect.** Run the pins after every step.
   If a pin goes red, the step changed behaviour: undo it, do not edit the pin.

## Output shape and API compatibility

Pin the shape as well as the values: the keys and their order, the types and the exports with their arity.
When a requested change adds behaviour, keep the old shape byte for byte for old inputs and add new fields only when the new input is given.
Prove it with a test that compares old-input output before and after.

## When a pin is wrong

If the maintainer or a consumer confirms a pinned value is a bug, change it in its own commit with a failing test first, as any bug fix.
The history then shows the behaviour change on purpose.

For a worked case where the pins, a reproduction and a compatibility check are used together, see `systematic-debugging/worked-example.md`.
