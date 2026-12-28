# Trade-off analysis (ATAM-style)

Use this when the options are close or when a stakeholder will challenge the recommendation.
It is a lightweight form of the Architecture Tradeoff Analysis Method: stakeholders' quality goals become scenarios, scenarios are tested against the design and the output is a list of risks and trade-offs the design accepts.
The full method is a multi-day workshop.
This reference keeps the parts that work from files and one or two conversations.

## Steps

1. Restate the business drivers in three lines at most: what must be true for the outcome to count as achieved.
2. Build a utility tree.
   The root is "utility", the second level is the quality attributes that matter (availability, latency, modifiability, operability, cost, security), the leaves are concrete scenarios.
   Rate each leaf by business importance and by difficulty for the design, each as high, medium or low.
   Only leaves rated high on both get analysed first.
3. Write each scenario in the six-part form: source, stimulus, artifact, environment, response, response measure ([quality-attributes.md](quality-attributes.md)).
   A scenario with no measure is a wish; mark the measure UNSET and ask.
4. For each high-priority scenario walk the design: which components respond, which decisions make the response possible, what could make it fail.
5. Record four things per decision the scenario touches.
   - Sensitivity point: a property of one component that strongly affects one quality attribute (for example, the number of consumers on one queue partition affects throughput).
   - Trade-off point: a decision that moves two attributes in opposite directions (for example, synchronous replication raises durability and raises write latency).
   - Risk: a decision that may cause a scenario to miss its measure, with the reason.
   - Non-risk: a decision the walkthrough showed to be safe for that scenario, with the reason.
6. Group risks into themes.
   A theme is a pattern across several risks, such as "the design assumes one writer per entity in four places".
   Themes are what a decision maker can act on.
7. Compare options by the same scenarios.
   An option that wins on cost and loses on the two scenarios rated high-high has to say what it does about those two.

## Output shape

| Scenario | Importance / difficulty | Decision it rests on | Sensitivity or trade-off | Risk or non-risk | Evidence |
|---|---|---|---|---|---|

Then a short list of risk themes, the open scenarios whose measure is UNSET and the one or two questions whose answer would change the recommendation.

## Diagnostics

- Every option scores "strong" on everything: the criteria are vague or the scenarios were not walked.
  Rebuild the leaves with measures.
- The trade-off list is empty: nothing was walked against a real constraint.
  A design with no trade-off points has not been analysed.
- One stakeholder's scenario dominates the tree: ask who else has a stake (operations, security, finance, support) before ranking.
- A scenario needs a number nobody can supply: record it as UNSET, give the answer for the two ends of a plausible range and say which end the recommendation assumes.

## Worked example

Context: a claims intake system for a fictional insurer (Lantern Mutual) must accept photos from a mobile app at a rate that spikes after storms.
Leaf scenario: "After a regional storm (environment), 20 times the normal claim submissions arrive within an hour (stimulus); the intake accepts every claim without loss (response); acceptance p95 is below a value that is UNSET (measure)."
Importance high, difficulty high.

Decision it rests on: photos are uploaded straight to object storage with a signed URL and the claim record is written after the upload completes.
- Sensitivity point: the claim record write is the only synchronous dependency; its capacity sets the acceptance limit.
- Trade-off point: writing the record after the upload keeps the claim path light and risks orphan photos when the second step fails, so a cleanup job is needed.
- Risk: the claim table is a single partition keyed by date, so a burst concentrates on one partition.
- Non-risk: photo storage scales independently of the claim table.

The theme "the design scales the cheap part and not the part that serialises" is the finding to take to the decision maker.
The recommendation changes only if the measure turns out to be so loose that the single partition survives the burst.
