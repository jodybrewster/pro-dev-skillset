# Worked example: from a decision to design drift

This page walks one fictional change through the EGM loop: an architecture decision, a design review that picks a specialist, a build, a drift check and a review.
The company is Larkspur Supply, the invented B2B order service in [tests/fixtures/order-service/README.md](../tests/fixtures/order-service/README.md).
Nothing here is a real system, person or number.
The example is about one defect, the retry that charges twice, which the fixture lists as D1.

Two kinds of output appear.
Blocks marked "Real output" were printed by the scripts in this repository when the commands in [Reproduce it](#reproduce-it) ran.
Blocks marked "Illustrative" are text a model writes at that step.
They show the shape and the content the skills ask for and are not a transcript.

Setup assumed: `pro-ai-sdlc-egm` and `pro-architecture` are installed and enabled for the repo and `pro-egm` is not.
That is the plain case: the design is reviewed by one fresh-context reviewer and specialists run beside it ([specialists.md](./specialists.md)).

## a. The decision: how to retry payment capture

The payment provider sometimes answers slowly.
The team asks for options.

```
/pro-architecture:solution Retry payment capture on timeout in the Larkspur order API. Constraint: a customer is never charged twice.
```

Illustrative: the options the command compares.
Keeping the existing system is always one of them.

| Option | Verdict |
|---|---|
| Keep one call and no retry | Cheapest. A timeout fails the order and support refunds by hand. |
| Retry with the same provider idempotency key built from the order id | A retry after a timeout is safe because the provider treats the repeats as one charge. Recommended. |
| Queue the capture and retry in a worker | Removes the timeout from the request but adds a queue and an order state the product has not asked for. |

The team picks the second option.
It is expensive to reverse once other services rely on the key, so they record it.

```
/pro-ai-sdlc:adr Payment capture retries use an idempotency key derived from the order id
```

Illustrative: the ADR it commits, in short.

```
# ADR-0007: Payment capture retries use an idempotency key derived from the order id

Status: accepted

Context: A timeout does not say whether the provider charged the card.
Decision: Every capture call, first or retry, sends the same key, which is the order id.
Consequences: A retry is safe. The key must not change between attempts.
```

## b. Intent and design

```
/pro-ai-sdlc-egm:intent Retry payment capture safely when the provider times out
/pro-ai-sdlc-egm:design LSP-1
```

The intent is recorded as `intent/LSP-1-payment-capture/intent.md`.
The design command writes the one design file for the feature, `docs/designs/payment-capture.md`.
It links that file to the intent.
Its decision section reads:

```
## Decision: retry with a stable idempotency key

Payment capture is synchronous.
`CapturePaymentAsync` in `src/OrderApi/PaymentService.cs` calls the provider with an idempotency key built from the order id.
A timeout is retried up to three times with the same idempotency key, so a retry never charges twice.
The retry policy backs off 200 ms per attempt and gives up after the third.
```

At stage 3 the command runs the reviewer and asks `specialists.py` who else is relevant.
Real output:

```
python3 plugins/pro-ai-sdlc-egm/scripts/specialists.py select --stage design --repo <temp repo> --target docs/designs/payment-capture.md --text "Retry payment capture on timeout with a stable idempotency key so a retry never charges twice"
```

```json
{
  "schemaVersion": 1,
  "stage": "design",
  "evidence": {
    "status": "ok",
    "target": "docs/designs/payment-capture.md"
  },
  "selected": [
    {
      "plugin": "pro-architecture",
      "domain": "architecture",
      "label": "Architecture",
      "agent": "architecture-reviewer",
      "dispatch": "pro-architecture:architecture-reviewer",
      "score": 2,
      "reasons": [
        "keywords: idempotency, retry policy"
      ]
    }
  ],
  "deferred": [],
  "notRelevant": [],
  "notInstalled": [],
  "catalog": "unavailable",
  "summary": "Specialists: architecture (keywords: idempotency, retry policy)."
}
```

The command shows the person one line: `Specialists: architecture (keywords: idempotency, retry policy).`
The `architecture-reviewer` agent of `pro-architecture` runs in the same turn as the reviewer, as a read-only subagent that gets the design path, the intent path and the scope "design review".
The other specialists, such as `pro-database` and `pro-azure`, are not installed in this example.
When one of them had matched, its name would appear under `notInstalled` and in the summary line.
Nothing would stop.

Illustrative: the consolidated finding list the person sees.

```
1. Minor - Decision: payment retry. State what happens when all three attempts time out: the order stays unpaid and the caller gets a retryable error. (Architecture)
```

The person accepts the finding, the design is edited, committed and its review is recorded at that version.
A Minor specialist finding adds no row to `## Flagged concerns`.
The people holding the roles approve that version:

```
/pro-ai-sdlc-egm:design approve LSP-1
```

## c. Approval and build

With the design approved at level 2 the build can start.

```
/pro-ai-sdlc-egm:execute LSP-1
```

The command writes the build ticket from the approved design and builds test-first in its own worktree.
Before the pull request it runs stage 7b, the drift check.
In this example the build adds the retry but derives the key as the order id plus the attempt number.
Each tried call now has a different key, so the provider sees three charges.

## d. Stage 7b: the drift check

The scope script lists what the change touched.
It is read-only.
Real output:

```
python3 plugins/pro-ai-sdlc-egm/scripts/design-drift.py scope --repo <temp repo> --intent intent/LSP-1-payment-capture --base main
```

```json
{
  "schemaVersion": 1,
  "intent": "intent/LSP-1-payment-capture",
  "design": "docs/designs/payment-capture.md",
  "designSha": "2ff1569f16f42893b0e64732c50fd4ee5289ce091e5c72dfa5974ee91225ec66",
  "designApproved": false,
  "base": "main",
  "changedFiles": [
    "src/OrderApi/PaymentService.cs"
  ],
  "designMentions": [
    "src/OrderApi/PaymentService.cs"
  ],
  "contractsTouched": [],
  "readmesNotUpdated": [],
  "fullAudit": {
    "status": "unavailable",
    "command": "/pro-egm:drift docs/designs",
    "reason": "full drift audit unavailable: pro-egm not installed"
  },
  "output": "intent/LSP-1-payment-capture/drift.md",
  "note": "Compare the design's relevant sections with the changed files; flag contracts the design does not mention."
}
```

`designApproved` is false here only because the temp repo carries no approval record; in the real loop it reports the record for the current design version.
The `design-drift-check` skill reads the design section named by `designMentions`, reads the diff and writes `intent/LSP-1-payment-capture/drift.md` from [drift-report.md](../plugins/pro-ai-sdlc-egm/skills/design-drift-check/drift-report.md).
Illustrative: that report.

```
# Design drift: LSP-1 retry payment capture safely

Design: docs/designs/payment-capture.md.
Base: main. Files compared: 1. Contracts touched: 0.
Advisory: this report never blocks the change.

## Result

1 divergence: 1 implementation defect.

## Divergences

| Design says | Code does | Class and rule | Next step |
|---|---|---|---|
| Decision: retry with a stable idempotency key: "A timeout is retried up to three times with the same idempotency key" | src/OrderApi/PaymentService.cs:12: `var key = $"{orderId}-{attempt}";` | Implementation defect: the design requires one key across attempts and nothing in the diff, a commit message or an ADR shows the change was deliberate. ADR-0007 says the same. | Fix the code: derive the key from the order id alone. |

## Contracts touched without a design mention

None.

## READMEs not updated

None.

## Full audit

full drift audit unavailable: pro-egm not installed

## Summary for the pull request

1 divergence: 1 implementation defect.
Most serious: the idempotency key includes the attempt number (src/OrderApi/PaymentService.cs:12), so a retry can charge twice.
Fix the code to use the order id alone; report at intent/LSP-1-payment-capture/drift.md.
```

The step is advisory.
It never edits the design or the approval record.
The three summary lines go under "Potential concerns" in the pull request.
Because the evidence favours the design, the class is implementation defect.
Had a commit message explained the per-attempt key, the class would be intentional unrecorded decision.
The next step would be `/pro-ai-sdlc:adr`.

## e. Review

```
/pro-ai-sdlc-egm:review
```

The review runs its bugs, security and compliance passes through the `reviewer` and asks for specialists against the diff.
Real output:

```
python3 plugins/pro-ai-sdlc-egm/scripts/specialists.py select --stage review --repo <temp repo> --base main
```

```json
{
  "schemaVersion": 1,
  "stage": "review",
  "evidence": {
    "status": "ok",
    "range": "be69feed6aea2efd0d24d123cdfaa4396cbc9cce..87cc37271f698458add55d86085b9333966d18bc",
    "since": false,
    "uncommitted": "no",
    "files": 2
  },
  "selected": [
    {
      "plugin": "pro-architecture",
      "domain": "architecture",
      "label": "Architecture",
      "agent": "architecture-reviewer",
      "dispatch": "pro-architecture:architecture-reviewer",
      "score": 2,
      "reasons": [
        "keywords: idempotency, retry policy"
      ]
    }
  ],
  "deferred": [],
  "notRelevant": [],
  "notInstalled": [],
  "catalog": "unavailable",
  "summary": "Specialists: architecture (keywords: idempotency, retry policy)."
}
```

Illustrative: the report ends with a separate section.
The reviewer's own findings and counts come first and are not changed by it.

```
Specialist findings (advisory)
Specialists: architecture (keywords: idempotency, retry policy).

Architecture
- Blocker - src/OrderApi/PaymentService.cs:12. The idempotency key includes the attempt number, so a retry after a timeout is a new charge. Evidence: the diff builds the key as order id plus attempt. Remediation: use the order id alone. Verify: a test where the first call times out after the provider accepted it asserts one charge.
```

The specialist section never changes the first-line counts or `Open review findings: <n>`.
To track the finding, the person raises it in a later round and the claim names its source.

## Reproduce it

Run from the repository root.
The script uses temp directories only and removes them at the end.
It fakes the plugin install records with the three environment overrides in [specialists.md](./specialists.md) (`PRO_DEV_SPECIALISTS_NO_CLI`, `PRO_DEV_PLUGINS_ROOT` and `PRO_DEV_CLAUDE_HOME`) and forces the pro-egm lookup to absent with `PRO_DEV_EGM_STATUS`, which `design-drift.py` reads.
It needs `git` and `python3`.

```bash
# Run from the repo root of pro-dev-skillset.
ROOT=$(pwd)
export PRO_DEV_EGM_STATUS=absent
WORK=$(mktemp -d)

# 1. A fake Claude Code plugin cache with pro-architecture installed and enabled.
PLUGINS=$WORK/plugins
HOME_DIR=$WORK/claude-home
INSTALL=$PLUGINS/cache/pro-dev-skillset/pro-architecture/0.1.1
mkdir -p "$INSTALL" "$HOME_DIR"
cp plugins/pro-architecture/specialist.json "$INSTALL/"
cp -R plugins/pro-architecture/agents "$INSTALL/agents"
cat > "$PLUGINS/installed_plugins.json" <<JSON
{"version": 2, "plugins": {"pro-architecture@pro-dev-skillset": [{"scope": "user", "installPath": "$INSTALL", "version": "0.1.1"}]}}
JSON
echo '{"enabledPlugins": {}}' > "$HOME_DIR/settings.json"
export PRO_DEV_SPECIALISTS_NO_CLI=1 PRO_DEV_PLUGINS_ROOT=$PLUGINS PRO_DEV_CLAUDE_HOME=$HOME_DIR

# 2. A temp repo on main with the payment service and no design yet.
REPO=$WORK/larkspur-orders
mkdir -p "$REPO/src/OrderApi" "$REPO/docs/designs" "$REPO/intent/LSP-1-payment-capture"
cd "$REPO"
git init -q -b main
git config user.name "Example Engineer"
git config user.email "engineer@example.com"
git config commit.gpgsign false
cat > src/OrderApi/PaymentService.cs <<'CS'
public class PaymentService
{
    public async Task CapturePaymentAsync(Guid orderId, decimal amount, CancellationToken ct)
    {
        var key = orderId.ToString();
        await _provider.ChargeAsync(orderId, amount, key, ct);
        await _orders.MarkPaidAsync(orderId, ct);
    }
}
CS
cat > docs/designs/payment-capture.md <<'MD'
# Design: payment capture

Status: draft

## Problem

A tenant pays for an order once.
A slow provider response must never charge the customer twice.

## Decision: retry with a stable idempotency key

Payment capture is synchronous.
`CapturePaymentAsync` in `src/OrderApi/PaymentService.cs` calls the provider with an idempotency key built from the order id.
A timeout is retried up to three times with the same idempotency key, so a retry never charges twice.
The retry policy backs off 200 ms per attempt and gives up after the third.

## Implementation

- `src/OrderApi/PaymentService.cs`: add the bounded retry around the provider call and keep the key stable across attempts.
MD
cat > intent/LSP-1-payment-capture/intent.md <<'MD'
---
id: LSP-1
source: idea
kind: change
status: accepted
risk: medium
level: 2
created: 2026-12-28T10:00:00+00:00
author: Example Engineer
design: docs/designs/payment-capture.md
---

# Intent: retry payment capture safely
MD
git add -A && git commit -q -m "base"

# 3. Design time: which specialists apply?
python3 "$ROOT/plugins/pro-ai-sdlc-egm/scripts/specialists.py" select --stage design --repo "$REPO" \
  --target docs/designs/payment-capture.md \
  --text "Retry payment capture on timeout with a stable idempotency key so a retry never charges twice"

# 4. Build: the retry lands, but the key now carries the attempt number.
git checkout -q -b feature/LSP-1
cat > src/OrderApi/PaymentService.cs <<'CS'
public class PaymentService
{
    public async Task CapturePaymentAsync(Guid orderId, decimal amount, CancellationToken ct)
    {
        // Retry policy: three attempts, 200 ms back off per attempt.
        const int maxAttempts = 3;
        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            try
            {
                // Idempotency key per attempt.
                var key = $"{orderId}-{attempt}";
                await _provider.ChargeAsync(orderId, amount, key, ct);
                break;
            }
            catch (TaskCanceledException)
            {
                if (attempt == maxAttempts) throw;
                await Task.Delay(TimeSpan.FromMilliseconds(200 * attempt), ct);
            }
        }
        await _orders.MarkPaidAsync(orderId, ct);
    }
}
CS
git add -A && git commit -q -m "LSP-1: retry payment capture"

# 5. Stage 7b: the scope of the drift check.
python3 "$ROOT/plugins/pro-ai-sdlc-egm/scripts/design-drift.py" scope --repo "$REPO" --intent intent/LSP-1-payment-capture --base main

# 6. Review time: which specialists apply to the diff?
python3 "$ROOT/plugins/pro-ai-sdlc-egm/scripts/specialists.py" select --stage review --repo "$REPO" --base main
cd "$ROOT"
rm -rf "$WORK"
```

The model-written parts (the options table, the ADR, the findings, `drift.md` and the specialist section) come from running the slash commands in a Claude Code session and are not reproduced by the script.
