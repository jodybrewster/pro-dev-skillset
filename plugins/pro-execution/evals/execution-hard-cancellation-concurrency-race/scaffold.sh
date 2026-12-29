set -e
mkdir -p src
cat > src/sync.mjs <<'EOF_FIXTURE'
// Pulls every customer record from the upstream API and returns how many were synced.
// The nightly job runs this with several thousand ids.
let synced = 0;

async function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function fetchCustomer(id) {
  const res = await fetch(`https://upstream.example/customers/${id}`);
  return res.json();
}

async function save(customer) {
  const current = synced;
  await store.put(customer);
  synced = current + 1;
}

export async function syncAll(ids) {
  synced = 0;
  await Promise.all(
    ids.map(async (id) => {
      try {
        const customer = await withTimeout(fetchCustomer(id), 5000);
        await save(customer);
      } catch (err) {
        console.log("sync failed", id);
      }
    }),
  );
  return synced;
}
EOF_FIXTURE
cat > notes.txt <<'EOF_FIXTURE'
Ops notes, last run: 6200 ids, the job reported 5871 synced and 0 errors in the summary, but the store
has 6104 customers. Memory grew to 1.4 GB and the upstream rate-limited us (429) for ten minutes after
the run. Sockets in CLOSE_WAIT stayed open for minutes after the job ended. The upstream times out
for roughly 2 percent of ids.
EOF_FIXTURE
