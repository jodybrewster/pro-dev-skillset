set -e
mkdir -p docs/plans src/summarizer
cat > docs/plans/switch-model.md <<'MD'
# Plan: move the ticket summarizer to a cheaper model

The ticket summarizer in `src/summarizer/summarize.py` costs too much. A vendor blog post says the new model "matches the leading models on summarisation benchmarks" at a fraction of the price.

Steps:
1. Change `MODEL = "provider-a-large"` to `MODEL = "provider-b-small"` in config.
2. Deploy on Monday to all customers.
3. Read a few summaries by hand on Tuesday.

There is no eval set and no feature flag. Summaries include customer names and order details.
MD
cat > src/summarizer/summarize.py <<'PY'
MODEL = "provider-a-large"


def summarize(ticket_text, client):
    prompt = f"Summarize this support ticket in three bullet points:\n{ticket_text}"
    return client.complete(model=MODEL, prompt=prompt)
PY
