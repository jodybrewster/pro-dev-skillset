set -e
mkdir -p app notes
cat > app/main.py <<'PY'
import requests
from fastapi import FastAPI

app = FastAPI()
MAILER_URL = "https://mailer.internal.example.test/send"


@app.get("/health")
async def health():
    return {"ok": True}


@app.get("/orders/{order_id}")
async def get_order(order_id: int):
    return {"id": order_id, "status": "paid"}


@app.post("/receipts/{order_id}")
async def send_receipt(order_id: int):
    resp = requests.post(MAILER_URL, json={"order": order_id})
    resp.raise_for_status()
    return {"sent": True}
PY
cat > notes/incident.md <<'MD'
# Latency spikes on receipts-api

- Symptom: every endpoint, including /health, stalls for a few seconds at a time, every few minutes.
- Deployment: 1 uvicorn worker per container, 4 containers, container CPU limit is not recorded here.
- Teammate's theory: "the GIL serialises everything, move to a ProcessPoolExecutor".
- Database pool graph is flat and the slow query log is empty for the window.
- Mailer team says their API p50 is fine but they have seen occasional 8 second responses.

## py-spy dump taken from one container during a stall

Thread 1 (active): "MainThread"
    recv_into (ssl.py:1166)
    read (ssl.py:1022)
    readinto (socket.py:720)
    _read_status (http/client.py:287)
    begin (http/client.py:326)
    getresponse (http/client.py:1374)
    urlopen (urllib3/connectionpool.py:793)
    send (requests/adapters.py:667)
    post (requests/api.py:115)
    send_receipt (app/main.py:23)
    run (asyncio/events.py:84)
MD
