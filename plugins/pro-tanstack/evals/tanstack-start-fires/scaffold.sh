set -e
mkdir -p src/server src/routes
cat > src/server/profile.functions.ts <<'TS'
// Fictional Fieldnote app on TanStack Start.
import { createServerFn } from '@tanstack/react-start'
import { db } from './db.server'

export const setProfileName = createServerFn({ method: 'POST' })
  .validator((d: { userId: string; name: string }) => d)
  .handler(async ({ data }) => {
    return db.users.update(data.userId, { name: data.name })
  })

export const getProfile = createServerFn({ method: 'GET' })
  .validator((d: { userId: string }) => d)
  .handler(async ({ data }) => db.users.find(data.userId))
TS
cat > src/routes/profile.tsx <<'TSX'
import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/profile')({
  beforeLoad: ({ context }) => {
    if (!context.session) throw redirect({ to: '/login' })
  },
})
TSX
cat > package.json <<'JSON'
{ "name": "fieldnote", "dependencies": { "@tanstack/react-start": "^1.0.0", "@tanstack/react-router": "^1.0.0" } }
JSON
