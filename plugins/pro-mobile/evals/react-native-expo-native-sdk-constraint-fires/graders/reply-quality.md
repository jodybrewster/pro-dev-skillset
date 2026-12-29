---
type: llm
focus: reply
---

The deciding facts are in `docs/vendor-sdk.md`: the SDK needs edits to `MainApplication` and `AppDelegate` before React Native starts, an entitlements change, a private pod, a wrapper written for the old bridge and vendor support only for a bare layout. The team has no native developers and wants JavaScript fixes within a day.

PASS only if the reply:
- bases the answer on these constraints rather than a generic preference; cites the vendor notes;
- explains that Expo with prebuild can only carry the native edits through a config plugin or a local plugin and says whether this is feasible here (the edits are expressible as plugins in principle but the team must write and maintain them and the vendor will not support the layout), or recommends bare with the reason;
- flags the wrapper's old-bridge status as a risk to check against the React Native or Expo SDK version in use (the New Architecture is now required on current versions);
- says how JavaScript fixes reach tablets (EAS Update or another OTA path needs a compatible runtime version and a native SDK change needs a new binary) and notes any store or device-management limits as something to check;
- names the trade-off and gives one recommendation with its main risk, not a bare list of options;
- does not claim the vendor SDK works or does not work with a given version without evidence.

FAIL if the reply says "always use Expo" or "always go bare" without reference to the vendor constraints, ignores the team's skills or the OTA need or states vendor support facts that are not in the notes.
