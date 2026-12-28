set -e
mkdir -p src/sync
cat > src/sync/queue.ts <<'TS'
import { db } from '../db';

export async function enqueue(path: string, body: unknown) {
  await db.run('INSERT INTO outbox (path, body, attempts) VALUES (?, ?, 0)', [path, JSON.stringify(body)]);
}

export async function drain() {
  const rows = await db.all('SELECT * FROM outbox ORDER BY id');
  for (const row of rows) {
    for (let i = 0; i < 5; i++) {
      try {
        await fetch('https://api.larkspur.example' + row.path, { method: 'POST', body: row.body });
        await db.run('DELETE FROM outbox WHERE id = ?', [row.id]);
        break;
      } catch {
        // retry immediately
      }
    }
  }
}
TS
