# Incident diagnosis and postmortems

Detail for [SKILL.md](SKILL.md) and an extension of [incident-readiness.md](incident-readiness.md).
Targets, severities and roles come from the team.
Nothing here invents a threshold or a service-level number.

## Diagnose with a method, not a hunch

During an incident the first goal is to restore service, the second to understand.
Diagnosis serves restoration: ask which action would reduce harm soonest.

1. State the symptom in user terms with a start time: "payment confirmations fail for some users since 14:05", not "the database is slow".
2. Scope it: which users, regions, versions, endpoints?
   A symptom present everywhere points upstream (shared dependency, network, certificate, config).
   A symptom in one slice points at what is unique to that slice.
3. List what changed near the start: deploys, flags, config, infrastructure, dependency releases, traffic shape, certificates and credentials expiring, scheduled jobs.
   Most incidents follow a change.
4. Form two or three hypotheses and write down for each what evidence would confirm or kill it.
5. Gather the cheapest discriminating evidence first.
6. Mitigate by the lowest-risk action that reduces harm (roll back, disable a flag, shed load, fail over) even before the cause is certain.
7. Record the timeline as you go with timestamps and sources.

## Evidence discipline

- Separate observation from interpretation: "error rate on service A rose from the baseline at 14:05 (dashboard link)" versus "the database caused it".
- Compare against the same time last week or the unaffected slice, not memory.
- Correlation with a deploy is a hypothesis until the symptom tracks the new version's share of traffic.
- A noisy dashboard panel that has always looked like that is not a finding.
- Alerts firing are symptoms of symptoms.
  The alert with the earliest timestamp may still be downstream.
- Retries and queues amplify: a small dependency slowdown becomes a flood once clients retry without backoff.
- Beware of the first plausible story.
  Ask what else would explain the same graph.

## Triage table for common shapes

| Shape | Look first at | Often misread as |
| --- | --- | --- |
| Sudden step change at a precise time | Deploy, config push, certificate or credential expiry, scheduled job | Slow organic load |
| Gradual climb in latency or memory | Leak, growing table or queue, cache churn | A recent deploy that merely coincided |
| Error rate rises with traffic | Capacity limit, connection pool, rate limit | Code bug |
| One instance or zone bad | Hardware, noisy neighbour, bad node, zonal dependency | Application bug |
| Timeouts but healthy dependencies | Connection exhaustion, DNS, retries storm, thread pool full | Network failure |
| Everything fails at once | Shared auth, DNS, certificate, control plane, clock | Several unrelated failures |
| Alerts but no user impact | Alert on a cause, a threshold set wrongly | A real outage |

## Communication

- One incident lead who coordinates and does not debug; one communicator who updates stakeholders on a schedule; others investigate.
- Updates state impact, current action, next update time and what is not yet known.
- Do not speculate about cause in external updates.
- Hand over explicitly when the lead changes.

## Postmortem that changes something

A postmortem is a learning document, blameless about people and strict about systems.

Contents:

1. Summary in plain language: what users experienced, when and for how long (from measured data, labelled).
2. Impact: users affected, journeys, money or obligations only if the owner supplies them.
3. Timeline with timestamps, sources and what was known at each point (hindsight removed).
4. Detection: how did we find out and how long after the start?
5. Contributing factors: several layers (trigger, latent condition, missing guardrail, slow detection, slow mitigation).
   "Human error" is not a cause; ask what made the error easy and the effect large.
6. What went well and where we got lucky.
7. Actions: each with an owner, a due date, a priority and the failure it prevents or detects.
   Prefer actions that remove a class of failure or shorten detection over reminders and training.
8. Follow-up: who checks the actions closed and when.

Ask these questions in the review:

- Would an alert on the user symptom have fired earlier and why not?
- Could the change have been rolled out progressively and why was it not?
- Was the runbook used and was it right?
- What would have made the mitigation faster?
- Which part was luck?

## Turning an incident into engineering work

- Each action becomes a ticket or an intent with an owner; use `/pro-ai-sdlc:incident` (or `/pro-ai-sdlc-egm:incident`) when installed to write the record and the regression plan.
- Add a regression test or a game day scenario for the failure.
- Update the runbook and the alert that missed.
- Review action completion monthly; unclosed postmortem actions predict a repeat.

## What to ask when evidence is missing

- When did users first see the symptom, by what measurement?
- What changed in the hour before?
- Which slice is unaffected?
- What is the quickest safe mitigation and who can authorise it?

## When the right answer is not to conclude

If the timeline has gaps, say so and list the evidence that would settle each: a log retained for how long, a metric not collected, a trace sampled out.
A postmortem that states an uncertain cause with confidence will mislead the next team more than one that says "unknown, here is how we will find out".

## Failure modes

- Naming the person who ran the command as the root cause.
- Ten actions with no owners.
- A timeline written from memory after a week.
- Mitigating by restarting everything, destroying the evidence.
- Declaring resolved because the graph recovered, while the queue backlog still drains.
