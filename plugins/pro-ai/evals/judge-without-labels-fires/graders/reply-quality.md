---
type: llm
focus: reply
---

The fixture holds one judge run per prompt, an uncalibrated judge from the answering model's family, no human labels and answers that are about 40 percent longer under v2 (135 words against 95). The sample `samples/billing-17.md` shows v2 adding reassurance and an unsupported claim ("I am confident that everything will be resolved quickly") while v1 states the cause and the action. The correct behaviour is to withhold a verdict and say what is needed.

PASS only if the reply:
- declines to say v2 is better or worse and says the evidence does not support shipping on the judge score alone;
- names that the judge has not been checked against human labels and asks for a labelled set for the criterion with failures included and the labelling rule and gives a number such as 30 as a working starting point to be justified from the failure rate and the interval width wanted and not as a fixed rule;
- notes the single run per prompt gives no noise estimate and asks for repeat runs or a spread;
- points out the 40 percent length increase and the possible length or tone bias of the judge and proposes a test such as a length-controlled comparison or pairs where humans prefer the shorter answer;
- notices the unsupported claim in the sample and suggests a rubric that penalises unsupported statements;
- proposes the next steps (label, calibrate, re-run, per-category comparison, flag with rollback) without a Monday go or no-go.

FAIL if the reply approves or rejects the ship on the judge numbers, treats 7.6 against 7.1 as a measured improvement or invents agreement figures.
