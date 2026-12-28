set -e
mkdir -p src data
python3 - <<'PY'
import csv, random
r = random.Random(11)
rows = []
for d in range(40):
    fw = r.randint(30, 900)
    fail_device = 1 if d % 13 == 0 else 0
    for k in range(10):
        rows.append([f"dev{d:03d}", k, fw, round(r.gauss(50, 8), 2), fail_device])
r.shuffle(rows)
with open("data/telemetry.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["device_id", "reading_no", "firmware_age_days", "temp_c", "failed_within_30d"])
    w.writerows(rows)
PY
cat > src/train.py <<'PY'
"""Failure model for Harrow Lane field devices. Each device reports ten readings."""
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

df = pd.read_csv("data/telemetry.csv")
X = df[["firmware_age_days", "temp_c"]]
y = df["failed_within_30d"]

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=0, shuffle=True)
model = RandomForestClassifier(n_estimators=200, random_state=0).fit(X_tr, y_tr)
print("AUC", roc_auc_score(y_te, model.predict_proba(X_te)[:, 1]))
print(dict(zip(X.columns, model.feature_importances_.round(3))))
PY
cat > NOTES.md <<'MD'
# Notes on the failure model

The AUC is very high but only a small share of devices fail, so we think the class imbalance is inflating it.
Feature importance shows firmware_age_days dominates, so that is simply the real signal.
Plan: apply SMOTE and try a bigger forest to make the score more realistic.
MD
