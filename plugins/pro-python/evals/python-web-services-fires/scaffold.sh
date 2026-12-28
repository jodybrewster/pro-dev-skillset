set -e
mkdir -p app/routes
cat > app/__init__.py <<'PY'
PY
cat > app/db.py <<'PY'
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

engine = create_engine("postgresql+psycopg://app@db/larkspur")
SessionLocal = sessionmaker(engine)


def get_db():
    with SessionLocal() as db:
        yield db
PY
cat > app/routes/__init__.py <<'PY'
PY
cat > app/routes/orders.py <<'PY'
import requests
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_db

router = APIRouter()


@router.get("/orders/{order_id}")
async def get_order(order_id: str, db: Session = Depends(get_db)):
    rate = requests.get(f"https://rates.example.test/{order_id}").json()
    row = db.execute(text(f"select * from orders where id = '{order_id}'")).first()
    return {**row._mapping, "rate": rate}
PY
cat > app/main.py <<'PY'
from fastapi import FastAPI

from app.routes import orders

app = FastAPI()
app.include_router(orders.router)
PY
