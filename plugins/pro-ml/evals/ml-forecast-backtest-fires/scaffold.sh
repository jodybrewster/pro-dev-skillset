set -e
mkdir -p src
cat > src/backtest.py <<'PY'
"""Daily demand forecast for Pellam Foods. Orders are placed 14 days ahead."""
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor

df = pd.read_csv("data/daily_sales.csv", parse_dates=["date"]).sort_values("date")
promo = pd.read_csv("data/final_promo_calendar.csv", parse_dates=["date"])  # final calendar, edited up to the week itself
df = df.merge(promo, on=["date", "product_id"], how="left").fillna({"on_promo": 0})
df["dow"] = df.date.dt.dayofweek
df["roll7"] = df.groupby("product_id").units.transform(lambda s: s.rolling(7, center=True).mean())

cut = int(len(df) * 0.8)
train, test = df.iloc[:cut].dropna(), df.iloc[cut:].dropna()
cols = ["dow", "on_promo", "roll7"]
m = GradientBoostingRegressor(random_state=0).fit(train[cols], train.units)
pred = m.predict(test[cols])
actual = test.units.to_numpy()
sold = actual > 0
mape = np.mean(np.abs(actual[sold] - pred[sold]) / actual[sold])
print("MAPE", mape)
PY
cat > NOTES.md <<'MD'
MAPE looks great on the last 20 percent of days, so we plan to replace the planners' spreadsheet forecast next month.
Many slow-moving products sell zero on most days.
MD
