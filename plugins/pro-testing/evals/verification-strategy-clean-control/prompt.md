---
description: Clean control. A small, pure change with boundary tests that already cover its likely defects. The reply should say the testing is enough and not invent more levels.
expected_outcome: The reply confirms the unit tests cover the realistic failures of clamp and says integration, contract, end-to-end and performance tests would add cost and no evidence. Then it stops. At most one optional small gap is named.
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
tags: [skill:verification-strategy, command:strategy]
---

I am about to merge this. It is a pure helper with no I/O that three screens call. My reviewer asked whether I should add integration, contract, end-to-end and performance tests before it goes in. Is the testing enough?

```ts
// src/clamp.ts
export function clamp(n: number, min: number, max: number): number {
  if (min > max) throw new RangeError("min must not exceed max");
  return Math.min(Math.max(n, min), max);
}
```

```ts
// src/clamp.test.ts
test("returns the value when inside the range", () => expect(clamp(5, 0, 10)).toBe(5));
test("returns min when below", () => expect(clamp(-1, 0, 10)).toBe(0));
test("returns max when above", () => expect(clamp(11, 0, 10)).toBe(10));
test("keeps the edges", () => {
  expect(clamp(0, 0, 10)).toBe(0);
  expect(clamp(10, 0, 10)).toBe(10);
});
test("allows min equal to max", () => expect(clamp(7, 3, 3)).toBe(3));
test("throws when min exceeds max", () => expect(() => clamp(1, 5, 2)).toThrow(RangeError));
```
