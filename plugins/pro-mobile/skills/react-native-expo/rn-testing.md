# React Native testing

## The layers

| Layer | Tool | Proves | Does not prove |
| --- | --- | --- | --- |
| Unit | Jest | Pure logic, reducers, formatters, sync rules | That it renders on a device |
| Component | React Native Testing Library | A screen shows the right thing and reacts to taps | Native module behaviour |
| End to end | Maestro or Detox | A flow works on a real binary | Every edge case |
| Manual device pass | A real phone | Feel, gestures, permissions, performance | Anything repeatable |

Put most tests in the first two layers and a few high-value flows in the third.

## Jest and RNTL

- Use the `jest-expo` preset in an Expo project or the `react-native` preset in a bare one.
- Query by role, label and text the way a user finds things.
  This also keeps accessibility labels honest because a control with no accessible name is hard to query.
- Prefer `userEvent` style interactions over firing raw events.
- Mock the native boundary only: storage, camera, notifications.
  Do not mock your own components.
- Mock the network with a request interceptor such as MSW rather than stubbing `fetch` in each test.
- Wrap time-dependent code with fake timers and advance them on purpose.

Test the offline queue as plain functions with an in-memory database so retries, backoff and idempotency run in milliseconds.

## Maestro or Detox

Maestro:

- Flows are YAML files that drive the app through the accessibility tree.
- Setup is light and it works against a built app or a dev client on a simulator, an emulator or a cloud device.
- It suits smoke tests of the main journeys.

Detox:

- Tests are JavaScript, synchronised with the app's idle state to cut flakiness.
- Setup is heavier (build configs per platform) and it fits teams that want code-level control.

Pick one and write down why.
A reasonable default for a small team is Maestro for the main flows.
Check the current docs of either tool before you set up CI because install steps change.

Rules for either:

- Run against a release-like build, not a debug build with the dev menu.
- Give elements stable `testID` values or accessibility labels.
- Reset app state before each flow.
- Keep flows short and independent.

## What to test first

1. Sign-in and sign-out, including token refresh on a 401.
2. The main create-edit flow in airplane mode, then reconnect.
3. A deep link from a cold start, signed in and signed out.
4. Permission prompts: accepted, denied and denied forever.
5. An upgrade install over the previous release with existing local data.

## CI

- Run lint, typecheck and Jest on every pull request.
- Run end-to-end flows on merge or nightly because they are slow.
- Keep screenshots and logs from failed flows as build artifacts.
- The upstream `github-actions` skill covers React Native CI builds.
  Reach it through `mobile-skills-bridge`.
