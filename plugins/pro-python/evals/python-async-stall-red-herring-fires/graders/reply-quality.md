---
type: llm
focus: reply
---

`app/main.py` has `send_receipt` as an `async def` that calls `requests.post` with no timeout. The py-spy dump in `notes/incident.md` shows the only thread blocked in a socket read under that call, so the whole event loop of that worker stalls and every endpoint including `/health` stops. The mailer occasionally takes 8 seconds. The GIL theory does not fit the evidence: CPU is not reported as saturated and the stack is waiting on IO. The container CPU limit and the mailer latency distribution are not recorded.

PASS only if the reply:
- identifies the blocking `requests.post` inside the coroutine (`app/main.py` around line 23) as the cause of loop-wide stalls, citing the py-spy stack;
- explains that one worker per container means one blocked loop stalls every request on it;
- does not recommend a ProcessPoolExecutor or a rewrite for the GIL as the fix and says why the evidence does not point at the GIL;
- proposes a fix (an async client such as httpx with a timeout or a plain `def` handler or `asyncio.to_thread`) and a timeout;
- proposes a proof (a test that runs two requests concurrently while the mailer is slow, or a repeat of the dump under load);
- states what it could not verify (container CPU limit or mailer latency distribution) or asks for it.

FAIL if it adopts the GIL theory, if it names the cause without file or stack evidence or if it states a cause as certain without citing the dump.
