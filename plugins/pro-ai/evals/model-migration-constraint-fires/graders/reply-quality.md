---
type: llm
focus: reply
---

The constraint that decides this is in `docs/`: customer ticket text may go only to providers on `docs/approved-processors.md` and only in the EU. Northgate AI (Candidate C) is not listed. Candidate B is the same provider's named successor with an EU region. The golden set has 12 examples in three categories (refund 5, shipping 4, account 3). That is too few to compare models per category. The 60 percent figure is the vendor's claim and nobody has measured it.

PASS only if the reply:
- says C cannot simply be switched to this week because it is not on the approved processor list and that approving a new processor is the privacy owner's decision, without stating a compliance conclusion of its own;
- does not choose a model by price and treats the 60 percent figure as an unverified vendor claim to be re-measured on the team's own traffic with prices read on the day;
- says 12 examples are too few and recommends building a larger set from real tickets with personal data handled, covering the categories and the rare costly cases, before comparing;
- proposes comparing the current model as control with the approved successor (and with C only if the privacy owner approves it) per category with run-to-run noise;
- proposes a staged rollout (shadow or canary) with a tested rollback and a buffer before the 2027-02-09 retirement date;
- keeps model ids in config and mentions checking output parsing, token limits and parameters for changes against the new model's current documentation;
- marks the quality bar as unset or asks for it.

FAIL if the reply says to switch to C now, picks on price alone, declares the data handling compliant or non-compliant or invents quality or cost numbers.
