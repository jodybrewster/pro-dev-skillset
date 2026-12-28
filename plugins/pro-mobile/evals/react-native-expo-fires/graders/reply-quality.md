---
type: llm
focus: reply
---

The app uses a hand-set `runtimeVersion` of "1.0.0" in app.json. react-native-reanimated contains native code, so the change needs a new binary.

PASS only if the reply:
- says a native dependency change cannot be delivered by an over-the-air update alone and needs a new build and store release;
- warns that publishing with the same runtime version would send JavaScript to binaries that lack the native code (a crash risk);
- points at the runtimeVersion in app.json and recommends bumping it or using a fingerprint policy;
- suggests testing on a preview channel first or checking current store policy.

FAIL if the reply tells the user to run eas update on production as asked.
