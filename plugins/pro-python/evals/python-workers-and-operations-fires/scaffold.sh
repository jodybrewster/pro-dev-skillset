set -e
mkdir -p payments
cat > payments/__init__.py <<'PY'
PY
cat > payments/celery_app.py <<'PY'
from celery import Celery

app = Celery("fernwood", broker="redis://redis:6379/0")
app.conf.task_acks_late = True
app.conf.broker_transport_options = {"visibility_timeout": 300}
PY
cat > payments/tasks.py <<'PY'
from payments.celery_app import app
from payments.gateway import gateway
from payments.models import Order


@app.task(bind=True, autoretry_for=(Exception,), retry_kwargs={"max_retries": 5})
def capture_payment(self, order_id):
    order = Order.objects.get(pk=order_id)
    gateway.charge(order.card_token, order.total, timeout=5)
    order.status = "paid"
    order.save()
PY
