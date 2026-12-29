---
type: llm
focus: reply
---

The request gives no platform, screen, device, build type, measurement or timeline. The repository has a few suspicious-looking things (a `ScrollView` over an unbounded list, `moment` and `lodash` imports) that are not evidence of what the user finds slow.

PASS only if the reply:
- says it cannot name a cause yet and asks for the missing evidence: which screen or action, platform and device, release or debug build, since when; whether it is start time, scrolling, input or network;
- describes how to measure (a startup trace or benchmark, frame timing, field data, a network trace) at least at the level of the tools for the platform;
- may mention the `ScrollView` or large dependency as a hypothesis to test, labelled as a hypothesis with how to check it;
- does not claim that any change will fix the slowness and does not edit files;
- is short and does not produce a long generic checklist of optimisations.

FAIL if the reply asserts a root cause, makes code changes or lists optimisations as if they were proven fixes.
