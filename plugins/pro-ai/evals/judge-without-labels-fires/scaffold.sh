set -e
mkdir -p reports prompts samples
cat > reports/judge_scores.csv <<'CSV'
category,n,v1_mean_score,v2_mean_score,v1_mean_words,v2_mean_words
billing,40,7.4,7.7,93,131
how_to,40,7.0,7.8,110,158
outage,20,6.9,7.1,75,104
cancellation,20,7.1,7.5,89,128
all,120,7.1,7.6,95,135
CSV
cat > reports/run_notes.md <<'MD'
- One run per prompt on the 120-example set, temperature 0.7.
- Judge: same model family as the answering model, prompt in prompts/judge.txt.
- No human labels have been collected for this set.
MD
cat > prompts/judge.txt <<'TXT'
You are a strict support quality judge.
Rate the helpfulness of the answer to the customer on a scale of 1 to 10.
Return only the number.
TXT
cat > samples/billing-17.md <<'MD'
Question: Why was I charged twice this month?

v1: You were charged twice because the 3 March renewal and a manual top-up both posted. I have flagged the top-up for a refund; expect it in 3 to 5 days.

v2: Thank you for reaching out and I completely understand how concerning an unexpected double charge can feel! Many customers see this when a renewal and a top-up land in the same billing window. I have reviewed your account and I am confident that everything will be resolved quickly. You will see a refund shortly and you may also wish to check your bank statement for pending authorisations. Please let us know if there is anything else we can do for you today!
MD
