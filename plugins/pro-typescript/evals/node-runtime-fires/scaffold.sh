set -e
mkdir -p src
cat > package.json <<'JSON'
{
  "name": "larkspur-sync-worker",
  "private": true,
  "type": "module",
  "engines": { "node": ">=20" },
  "scripts": { "start": "node dist/worker.js" },
  "devDependencies": { "typescript": "^5.6.0" }
}
JSON
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "outDir": "dist"
  },
  "include": ["src"]
}
JSON
cat > src/queue.ts <<'TS'
export interface Job {
  id: string;
  orderId: string;
  payload: Record<string, unknown>;
}

export async function receive(): Promise<Job[]> {
  return [];
}

export async function ack(id: string): Promise<void> {
  void id;
}
TS
cat > src/worker.ts <<'TS'
import { ack, receive, type Job } from "./queue.js";

async function sendToOrdersApi(job: Job): Promise<void> {
  await fetch(`https://orders.internal/orders/${job.orderId}`, {
    method: "PATCH",
    body: JSON.stringify(job.payload),
  });
}

async function handle(job: Job): Promise<void> {
  await sendToOrdersApi(job);
  await ack(job.id);
}

async function poll(): Promise<void> {
  const jobs = await receive();
  jobs.forEach(async (job) => {
    await handle(job);
  });
  audit(jobs.length);
}

async function audit(count: number): Promise<void> {
  await fetch("https://audit.internal/batches", {
    method: "POST",
    body: JSON.stringify({ count }),
  });
}

setInterval(poll, 1000);
console.log("worker started");
TS
