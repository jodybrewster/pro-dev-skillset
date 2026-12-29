set -e
mkdir -p app/dashboard components
cat > app/dashboard/page.tsx <<'TSX'
import { StatsClient } from '../../components/StatsClient'

async function getStats() {
  const res = await fetch('https://api.example.test/stats', { next: { revalidate: 3600 } })
  return res.json()
}

export default async function Page() {
  const stats = await getStats()
  return <StatsClient initial={stats} />
}
TSX
cat > components/StatsClient.tsx <<'TSX'
'use client'
import { useQuery } from '@tanstack/react-query'

export function StatsClient({ initial }: { initial: { total: number } }) {
  const { data } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => (await fetch('/api/stats')).json(),
    initialData: initial,
    staleTime: 60_000,
  })
  return <p>{data.total}</p>
}
TSX
