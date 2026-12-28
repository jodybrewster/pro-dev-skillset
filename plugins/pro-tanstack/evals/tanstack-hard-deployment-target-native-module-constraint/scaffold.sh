set -e
mkdir -p notes src/routes
cat > notes/constraints.md <<'MD'
# Northline Gear storefront
- Product pages must show live stock and a per-customer price: personalised on every request.
- Image uploads are resized with `sharp` in a server function (native module).
- Postgres is reached over TCP through a connection pool (`pg`), hosted in one region.
- The platform team already runs Kubernetes and has a container registry. They prefer edge workers "if it works".
- Marketing pages (/about, /returns, /shipping) change a few times a month.
- Nobody has measured traffic yet. Data residency requirement: customer data stays in one named region (the platform team owns the exact rule).
MD
cat > package.json <<'JSON'
{ "name": "storefront", "dependencies": { "@tanstack/react-start": "^1.170.0", "sharp": "^0.34.0", "pg": "^8.13.0", "react": "^19.0.0" } }
JSON
cat > src/routes/uploads.ts <<'TS'
import { createServerFn } from '@tanstack/react-start'
import sharp from 'sharp'
export const resizeImage = createServerFn({ method: 'POST' }).handler(async ({ data }: any) => sharp(data.buffer).resize(800).toBuffer())
TS
