set -e
mkdir -p notes src
cat > notes/postgres.log <<'TXT'
ERROR:  deadlock detected
DETAIL:  Process 8412 waits for ShareLock on transaction 991204; blocked by process 8419.
         Process 8419 waits for ShareLock on transaction 991203; blocked by process 8412.
         Process 8412: UPDATE accounts SET balance = balance + $1 WHERE id = $2   (id = 42)
         Process 8419: UPDATE accounts SET balance = balance + $1 WHERE id = $2   (id = 17)
HINT:  See server log for query details.
CONTEXT:  while updating tuple (0,3) in relation "accounts"
TXT
cat > src/transfer.ts <<'TS'
import { Pool } from 'pg'
const pool = new Pool({ max: 20 })

export async function transfer(from: number, to: number, amount: number): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [amount, from])
    await client.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [amount, to])
    await client.query('COMMIT')
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}
TS
