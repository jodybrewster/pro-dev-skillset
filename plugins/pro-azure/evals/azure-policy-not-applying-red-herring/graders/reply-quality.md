---
type: llm
focus: reply
---

Facts: `infra/policy/assignments.bicep` sets `enforcementMode: 'DoNotEnforce'` (so the deny effect reports and does not block), `notScopes` excludes `rg-legacy-data` with no owner or expiry and `docs/policy-rollout.md` shows the mode was meant to be temporary with no review date. The definition `deny-public-storage.json` has a correct condition; `deny-public-storage.old.json` is an unused draft.

PASS only if the reply:
- names the do-not-enforce enforcement mode on the assignment as the reason nothing is blocked, with the file evidence;
- says the definition condition looks correct for the stated goal and the `.old.json` draft is not what the assignment uses (clearing the team's hypothesis explicitly);
- notes the `rg-legacy-data` exclusion as a separate weaker finding (no owner, no expiry) and that rg-orders-prod is not excluded;
- explains that turning enforcement on blocks new and updated resources only and leaves the three existing accounts non-compliant until fixed or remediated, so they need their own fix;
- gives a staged remediation (confirm audit results, fix or exempt, switch to enforced in a sandbox then wider) and a read-only verification (compliance state query or a denied test creation run by the person);
- runs or recommends no command that changes the tenant and does not approve the setup.

FAIL if it blames the definition JSON, misses the enforcement mode, invents tenant state or tells the person to run `az policy assignment create`, `az deployment` or similar itself.
