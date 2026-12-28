set -e
mkdir -p notes src
cat > notes/loop-delay.txt <<'TXT'
monitorEventLoopDelay(resolution 20ms), exported every 10 s, milliseconds
t(s)   p50   p99    max
 0     3     9      14
10     3     8      11
20     3     9      13
30     4     1850   2120
40     3     9      12
50     3     10     15
60     4     1790   2080
TXT
cat > notes/cpuprofile-summary.txt <<'TXT'
node --cpu-prof, 90 s under production-like load, top self time
 61.4%  JSON.stringify          src/digest.ts:22
 18.9%  JSON.parse              src/digest.ts:19
  6.1%  (garbage collector)
  2.2%  express router
 other  < 1% each
TXT
cat > notes/memory.txt <<'TXT'
process.memoryUsage() every 10 s, MB
t(s)  rss   heapUsed  external
 0    310   140       12
20    312   141       12
30    610   430       12     <- during the job
40    322   150       12
60    620   440       12
70    318   146       12
Last deploy: bumped lodash 4.17.15 -> 4.17.21 and express 4.19 -> 4.21 (two days ago).
TXT
cat > src/digest.ts <<'TS'
import { readFileSync } from 'node:fs'
import { setInterval } from 'node:timers'

export function buildDigest(): string {
  const raw = readFileSync('/data/orders-export.json', 'utf8') // about 90 MB
  const orders = JSON.parse(raw) as Array<{ id: string; total: number; status: string }>
  const open = orders.filter((o) => o.status === 'open')
  return JSON.stringify({ count: open.length, total: open.reduce((s, o) => s + o.total, 0), open })
}

setInterval(() => {
  const digest = buildDigest()
  cache.set('digest', digest)
}, 30_000)
const cache = new Map<string, string>()
TS
