set -e
mkdir -p src/routes src/server
cat > src/server/projects.ts <<'TS'
import { createServerFn } from '@tanstack/react-start'
import { setResponseHeaders } from '@tanstack/react-start/server'

export const getProjects = createServerFn({ method: 'GET' }).handler(async () => {
  setResponseHeaders(new Headers({ 'Cache-Control': 'public, max-age=300' }))
  return db.projects.list()
})

export const renameProject = createServerFn({ method: 'POST' })
  .validator((d: { id: string; name: string }) => d)
  .handler(async ({ data }) => db.projects.rename(data.id, data.name))
TS
cat > src/routes/projects.tsx <<'TSX'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getProjects, renameProject } from '../server/projects'

export const Route = createFileRoute('/projects')({
  loader: () => getProjects(),
  component: Projects,
})

function Projects() {
  const projects = Route.useLoaderData()
  const qc = useQueryClient()
  const rename = useMutation({
    mutationFn: (v: { id: string; name: string }) => renameProject({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
  return <ul>{projects.map((p) => <li key={p.id} onClick={() => rename.mutate({ id: p.id, name: p.name + '!' })}>{p.name}</li>)}</ul>
}
TSX
cat > NOTES.txt <<'TXT'
Reports: "sometimes", mostly on the second or third rename within a few minutes. No HAR files, no browser or CDN logs, no account of which users.
TXT
