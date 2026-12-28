set -e
mkdir -p data
cat > train.py <<'PY'
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error

df = pd.read_csv("data/daily_demand.csv", parse_dates=["date"])
features = ["units_last_7d", "price", "promo", "store_traffic"]
X = df[features]
y = df["units_next_day"]

scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2, shuffle=True)

model = GradientBoostingRegressor()
model.fit(X_train, y_train)
print("MAE", mean_absolute_error(y_test, model.predict(X_test)))
PY
printf 'date,store,units_last_7d,price,promo,store_traffic,units_next_day\n' > data/daily_demand.csv
