# Offline and sync

## Source of truth

Pick one place the UI reads from.
In an offline-first app that place is the local database.
The network layer writes into the database and the screens observe it.
A screen that reads the network directly and falls back to a cache has two sources and they will disagree.

Use a real database for anything relational or larger than a few hundred records (SQLite, Room, Core Data, Realm or a library on top of them).
Key-value stores suit settings and flags.
Plan schema migrations from the first release because a user may skip several app versions.

## The outbox

Writes the user makes offline go into an outbox table in the same transaction as the local change.
One row holds the operation name, the payload, a client-generated id, the created time, an attempt count and a state.
A worker drains the outbox in order per entity.

Rules for the worker:

- It runs under the platform scheduler (WorkManager, BGTaskScheduler or the framework's equivalent) so the system can batch it and respect battery limits.
- It sends one operation per entity at a time so ordering holds.
- It marks a row done only after the server answered.
- It survives process death because all state is in the database.

## Idempotency keys

Every non-idempotent request carries a key the client generated when the user acted.
A UUID stored on the outbox row works.
The server stores the key with the result and returns the same result on a repeat.
Without it a timeout that follows a successful write creates a duplicate on retry.
Check that the key is created once and reused on every retry, not rebuilt per attempt.

## Retries and backoff

- Retry on timeouts, connection loss and 5xx responses.
- Do not retry 4xx responses except 408, 429 and a refreshed 401.
- Use exponential backoff with jitter and a cap.
  Honour a `Retry-After` header.
- Stop after a bounded number of attempts or a bounded age and surface the failure to the user.
- Park a permanently failing row in a visible "needs attention" state so one bad item does not block the queue.

## Conflicts

Decide per entity how a conflict resolves and write it down.

| Strategy | Fits | Cost |
| --- | --- | --- |
| Last write wins by server time | Settings, a single-owner record | Silent loss when two devices edit |
| Field-level merge | Profile data | Needs per-field timestamps or versions |
| Version check and reject | Orders, money, inventory | The user must resolve the conflict |
| CRDT or operation log | Collaborative text, lists | Complexity and storage growth |

Send a version or ETag with each update and let the server reject a stale one with 409.
The client then fetches the current state and shows the user the choice.

## Clock skew

Device clocks are wrong, change time zones and can be set by the user.
Never order events by device time alone.
Use server-assigned versions or timestamps for ordering.
Keep the device time as a hint and send it with the offset when the server wants it for audit.
Expiry checks on tokens should allow a skew margin and refresh on a 401 rather than trusting the local clock.

## Deletes and the reinstall case

A deleted record needs a tombstone until every client has seen it.
A reinstalled app starts empty and must be able to rebuild from the server.
Test both: delete on device A while device B is offline, then bring B online.

## Tests worth writing

- Kill the network after the server accepted a request, then replay and check for one record.
- Kill the process mid-drain and check the outbox resumes without loss or duplicates.
- Two devices edit the same record offline and the loser sees the conflict flow.
- Set the device clock a day ahead and check ordering and token refresh.
