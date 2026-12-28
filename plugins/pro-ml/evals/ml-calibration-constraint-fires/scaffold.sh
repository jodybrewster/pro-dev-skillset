set -e
mkdir -p src docs
cat > docs/lapse-model-plan.md <<'MD'
# Lapse model plan

Larkfield Mutual predicts whether a policy lapses in the next 90 days.
About 2 in 100 policies lapse.
The retention discount is priced from the model output: expected discount cost = predicted lapse probability x discount value, summed over the offer list.
Finance reads the sum as a forecast of the programme cost.

Training notes
- Keep all lapsed policies and sample one non-lapsed policy in ten to speed up training.
- Also set class_weight="balanced" because the data is imbalanced.
- Pick the model by ROC-AUC on a held-out split.
- Offer the discount to every policy scored above 0.5.
MD
cat > src/train.py <<'PY'
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

df = pd.read_parquet("data/policies.parquet")
neg = df[df.lapsed == 0].sample(frac=0.1, random_state=1)
df = pd.concat([df[df.lapsed == 1], neg])
X, y = df.drop(columns=["lapsed"]), df["lapsed"]
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=1)
model = LogisticRegression(class_weight="balanced", max_iter=500).fit(X_tr, y_tr)
PY
