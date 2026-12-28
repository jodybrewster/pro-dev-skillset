set -e
mkdir -p ops serve
cat > ops/README.md <<'MD'
# Late-delivery model service

- Model file: models/late_delivery.pkl, copied onto the server by hand.
- Monitoring: request latency and HTTP error rate on the service dashboard.
- Delivery outcomes are known about 60 days after a prediction.
- Retraining: nobody owns it yet.
MD
cat > serve/app.py <<'PY'
import pickle
from flask import Flask, request, jsonify

app = Flask(__name__)
model = pickle.load(open("models/late_delivery.pkl", "rb"))


@app.post("/score")
def score():
    row = request.get_json()
    features = [row["distance_km"], row["carrier_id"], row["weight_kg"], row["day_of_week"]]
    return jsonify({"late_probability": float(model.predict_proba([features])[0][1])})
PY
