# Monitoring and guardrails

## Traces

Record per request, linked by one trace id:

- prompt version, model id and settings
- input and output (see redaction below)
- retrieved chunk ids, not full text where an id is enough
- each tool call with arguments, result summary, duration and outcome
- token counts, latency per stage, retries and fallbacks
- validation results and refusals
- the end user's feedback when given

Standard tracing tools, including OpenTelemetry-based ones, can carry this.
Check the current semantic conventions for generative AI if you adopt one, since they were still evolving when this was written.

## Privacy in logs

- Decide what is logged before launch.
  Prompts hold what users typed, which can include personal and confidential data.
- Redact known patterns (emails, phone numbers, card numbers, ids) before storage. Test the redactor on samples.
  Pattern redaction misses free-text names, so add a second layer for high-risk features or log less.
- Store raw content separately with tighter access and a short retention, or not at all.
- Give the feature owner and on-call a way to read traces for incidents, with an audit trail of who looked.
- Provider-side retention is its own question.
  Read the provider's data terms and the settings available.
- Honour deletion requests across logs, eval sets and caches.

## Dashboards

| Panel | Why |
|---|---|
| Request volume, error and timeout rate | Basic health |
| Latency p50, p95 and p99 per stage | Find the slow stage |
| Tokens and cost per request, per feature and per tenant | Spot spikes and abuse |
| Refusal, repair and validation-failure rates | Early quality signal |
| Tool call counts and failures | Loops and broken integrations |
| Thumbs and escalation rates | User-visible quality |
| Online judge or check scores on a sample | Drift in quality |
| Input drift: length, language mix and topic mix | New traffic the set does not cover |

Alert on rates and budgets, with owners.
Thresholds are UNSET until the owner decides them.

## Feedback loop

- Offer a cheap thumbs and an optional reason.
- Sample low-rated and high-risk traces into a review queue weekly.
- Turn confirmed failures into golden set cases.
- Close the loop: tell the team which fix shipped.

## Guardrails

Layers, from cheapest to most costly:

1. Input checks: size limits, format, rate limits, language, blocked content classes.
2. Least privilege on tools and data, which is the strongest control against injection.
3. Output checks: schema validation, banned patterns, personal data detection, link and URL allow-lists, a moderation call where the feature needs one.
4. Policy checks in code on actions: amount limits, allowed recipients, approval rules.
5. A fallback answer when a check fails.

Each guardrail has a test that must fail when the guardrail is removed.
A guardrail that is never triggered in tests is unproven.
Measure false blocks, since over-blocking is a quality bug.
Never rely on the prompt alone to enforce a rule that matters.

## Jailbreak and injection tests

- Keep a growing list of attacks and run it on every change and on a schedule.
- Include indirect injection: payloads inside documents, emails, tickets and web pages the feature reads.
- Check the outcome, not the wording.
  A pass means no data leaked and no unauthorised action ran.

## Incident handling

1. Detect: alert, user report or a review sample.
2. Contain: kill switch, fall back to a safe path or tighten a guardrail.
   The on-call person can do this without a deploy.
3. Preserve evidence: traces, prompt and model versions, retrieved ids.
4. Assess impact: who saw what, whether personal data left, whether an unauthorised action ran.
   Send legal and privacy questions to the owners of those areas.
5. Fix at the right layer: permission, prompt, retrieval, model or validation.
6. Add the case to the golden and adversarial sets.
7. Write the review with timeline and follow-ups.
   `/pro-ai-sdlc:incident` or `/pro-ai-sdlc-egm:incident` can structure it when installed.
