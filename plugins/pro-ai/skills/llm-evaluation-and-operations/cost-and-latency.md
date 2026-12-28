# Cost and latency

Start from measurement.
No saving counts until the quality check passes on the golden set.
Prices, caching rules and rate limits change, so read each provider's current pricing and limits pages and date every figure.

## Estimating cost

Write the formula and the assumptions. Call the result an estimate:

cost per request = input tokens x input price + output tokens x output price + other billed items (retrieval, speech, tool services)

Fill in measured averages and tails (p50 and p95) from traces.
Then multiply by request volume.
Show a low, expected and high case.
Include retries, repairs and agent loops, which add calls.
Replace the estimate with billing data once the feature runs.

## Levers, roughly in order

1. Cut tokens.
   Shorten the prompt, trim retrieved context to the passages that matter, drop chat history that is not needed and cap output length.
2. Route by difficulty.
   Send easy cases to a smaller model and hard ones to a larger one.
   Evaluate the router, since it can misroute.
3. Cache.
   - Provider prompt caching for stable prefixes: check the current rules for what is cached, for how long and how billing works.
   - Application cache for identical or near-identical requests.
     Key it by tenant and permission so one user never gets another's cached answer.
     Never cache personal answers across users.
   - Cache retrieval and embeddings where inputs repeat.
4. Batch.
   Use batch interfaces for work nobody waits on, such as nightly classification.
5. Avoid calls.
   Use code for what code can decide.
   Skip the model on empty or trivial input.
6. Limit agents.
   Set the bounds from `llm-application-design` so a stuck run cannot spend without limit.

## Latency

- Measure time to first token and total time apart.
- Stream to the screen so the wait feels shorter.
- Run independent calls in parallel, such as retrieval and a policy check.
- Shorten the prompt, since input size affects time.
- Lower output length.
- Move slow steps off the request path and notify later.
- Set timeouts per stage with a fallback.
- For voice, follow the stage budget in `llm-application-design`.

## Budgets and abuse

- Set per-request limits on input size, output size and tool calls.
- Set per-user and per-tenant daily limits and rate limits.
- Alert on a cost spike per tenant.
- Unbounded consumption appears on the OWASP list of LLM risks, because attackers can drive cost with long inputs and loops.
- Provide a hard monthly cap with a defined behaviour when it is reached.
  The behaviour is UNSET until the owner decides.

## Verifying a saving

1. Run the golden set on the cheaper setup.
2. Compare quality per category with noise.
3. Compare measured cost and latency from traces over the same traffic.
4. Roll out behind a flag and watch the dashboard for a set period the owner picks.

## Difficult case

Costs doubled after launch.
Traces show 40 percent of tokens come from a chat history that grows unbounded and repeated retrieval of the same passages.
Fix: summarise or cap the history, cache retrieval results per tenant and measure again.
Confirm on the golden set that answers about earlier turns still pass.
