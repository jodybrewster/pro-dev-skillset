set -e
mkdir -p docs/design docs/incidents services/orders-api/src services/fulfilment-worker src/pricing
cat > docs/design/order-sync.md <<'MD'
# Order status sync (fictional, Larder & Co)
orders-api owns the `orders` table and is the only writer of order state.
fulfilment-worker consumes `shipment.dispatched` events and tells orders-api through its API.
Customers can edit the delivery address until the order ships.
MD
cat > docs/incidents/2026-11-status-reverts.md <<'MD'
# Status reverts (INC-212)
Twice a week an order shows PAID after it was SHIPPED. Support fixes it by hand.
Suspected cause: stale pricing cache. See the 9 TODOs in src/pricing/legacy_price_calc.py. Proposed fix: rewrite the calculator.
Not yet checked: which components write the orders table.
MD
cat > services/orders-api/src/orders.py <<'PY'
from db import conn

def load_order(order_id):
    return conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone_dict()

def save_address(order_id, form):
    # called when the customer submits the address form; the form was filled from
    # load_order() when it was opened and posts back the whole row it was given,
    # including the status it saw then
    order = dict(form)
    order["address"] = form["new_address"]
    conn.execute(
        "UPDATE orders SET address=?, status=?, total=?, updated_at=NOW() WHERE id=?",
        (order["address"], order["status"], order["total"], order_id),
    )
PY
cat > services/fulfilment-worker/worker.py <<'PY'
from db import conn   # same database as orders-api

def on_dispatched(event):
    conn.execute("UPDATE orders SET status='SHIPPED' WHERE id=?", (event["order_id"],))
PY
cat > src/pricing/legacy_price_calc.py <<'PY'
# TODO: rewrite this
# TODO: remove magic numbers
# TODO: cache keys are wrong
_cache = {}

def price(sku, qty):
    if (sku, qty) in _cache:
        return _cache[(sku, qty)]
    value = _lookup(sku) * qty * 1.0  # TODO: tax
    _cache[(sku, qty)] = value
    return value
PY
