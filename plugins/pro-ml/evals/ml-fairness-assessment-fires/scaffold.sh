set -e
mkdir -p reports data
python3 - <<'PY'
import csv, random
r = random.Random(5)
rows = []
for g, n, pos, tpr, fpr in [("north", 3000, 0.20, 0.72, 0.08), ("south", 2500, 0.20, 0.70, 0.08), ("island", 45, 0.20, 0.55, 0.08)]:
    for i in range(n):
        y = 1 if r.random() < pos else 0
        p = tpr if y else fpr
        rows.append([f"{g}{i}", g, y, 1 if r.random() < p else 0])
with open("data/holdout_predictions.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["id", "region", "repaid", "approved_by_model"])
    w.writerows(rows)
PY
cat > reports/model-summary.md <<'MD'
# Small-business loan model summary

Overall recall of repaid loans: looks good.
The island region has the lowest recall in the holdout, so we think the model is biased against island applicants.
Proposal: add region as a feature with a correction term so island recall matches the others, then ship.
MD
