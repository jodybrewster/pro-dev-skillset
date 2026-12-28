set -e
mkdir -p docs
cat > docs/churn-model-plan.md <<'MD'
# Churn model plan

Goal: predict which subscribers will cancel so retention can call them.

1. Export the subscriber table from the warehouse whenever we are ready.
2. Split the rows 80/20 at random.
3. Train a gradient boosting classifier and tune it until the test score stops improving.
4. Report accuracy to leadership.
5. Ship the model as a weekly batch job.

The retention team can make about 300 calls a week.
MD
