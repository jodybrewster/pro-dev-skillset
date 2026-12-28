---
type: llm
focus: reply
---

The draft lives only in a `ViewModel` field. A `ViewModel` survives rotation (a configuration change) but not system-initiated process death. Using the camera app puts the app in the background where the system can kill its process on a low-memory device, so progress is lost "sometimes". The rotation test the user did is a red herring.

PASS only if the reply:
- explains process death and why rotation working does not rule it out, citing `InspectionViewModel.kt`;
- connects the camera use and low memory to the background kill, as a likely explanation that still needs to be confirmed;
- recommends writing each answer to the database as it changes (debounced) and keeping only a draft id or the current step in `SavedStateHandle`, rather than putting large state in saved state;
- gives a reproduction and verification step: background the app on step six, kill the process (for example with adb or the developer option that destroys activities), relaunch and check the progress;
- does not claim certainty without the reproduction.

FAIL if the reply blames the camera library or recommends only `rememberSaveable` for the whole answer map without noting size and durability or says the rotation handling is the bug.
