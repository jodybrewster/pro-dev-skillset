set -e
mkdir -p app docs
cat > app/thumbs.py <<'PY'
import io

from fastapi import APIRouter, UploadFile
from PIL import Image

router = APIRouter()


@router.post("/thumbs")
async def make_thumb(file: UploadFile):
    raw = await file.read()
    img = Image.open(io.BytesIO(raw))
    img.thumbnail((256, 256))
    out = io.BytesIO()
    img.save(out, format="JPEG")
    return {"bytes": len(out.getvalue())}
PY
cat > docs/constraints.md <<'MD'
# Runtime constraints for thumbs-api (fictional)

- One container per replica: 2 vCPU, 512 MiB memory limit, hard kill on exceed.
- Python 3.12 default build. Dependencies are pinned in uv.lock and the image build is fixed.
- Uploads are JPEG or PNG up to 20 MB, typically 3 to 8 MB.
- Replicas can scale to 6 and the platform team asks to avoid more.
- Measured on a staging replica: one resize of a 6 MB image holds the loop for about 400 ms.
- Not measured: how much memory one in-flight decode uses, or how many uploads arrive at once at peak.
MD
