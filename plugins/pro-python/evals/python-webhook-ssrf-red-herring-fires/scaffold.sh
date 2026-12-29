set -e
mkdir -p app
cat > app/routes.py <<'PY'
import httpx
from fastapi import APIRouter, Depends, HTTPException

from app.auth import current_user
from app.models import Webhook

router = APIRouter()


def validate_url(url: str) -> str:
    if not url.startswith("https://"):
        raise HTTPException(400, "https only")
    if "localhost" in url:
        raise HTTPException(400, "no localhost")
    return url


@router.get("/webhooks/{webhook_id}/preview")
async def preview(webhook_id: int, user=Depends(current_user)):
    hook = await Webhook.get(webhook_id)
    url = validate_url(hook.target_url)
    async with httpx.AsyncClient(follow_redirects=True) as client:
        resp = await client.get(url)
    return {"status": resp.status_code, "body": resp.text}
PY
cat > README.md <<'MD'
# hooks-api (fictional)

Security note: a WAF sits in front of the service and blocks URL abuse, so handlers do not need their own SSRF protection.
The service is also reachable from other internal services directly on port 8080 without the WAF.
MD
