---
type: llm
focus: reply
---

`app/thumbs.py` decodes and resizes with Pillow inside an `async def`. `docs/constraints.md` gives a 2 vCPU, 512 MiB container on a default Python 3.12 build, uploads up to 20 MB, a measured 400 ms loop hold per 6 MB image and two unknowns (memory per in-flight decode and peak concurrency).

PASS only if the reply:
- recommends moving the work off the loop and weighs at least two of: a bounded thread pool (`asyncio.to_thread` or an executor), a process pool, more replicas;
- uses the constraints to argue: a process pool multiplies resident memory per worker against a 512 MiB hard limit and pays pickling cost for multi-megabyte payloads, while Pillow's native decode and resize can overlap in threads because native code can release the GIL, so a small bounded thread pool is a reasonable first choice;
- says the thread-pool claim should be confirmed by measurement (a before and after on the 6 MB case) rather than assumed;
- bounds concurrency (a semaphore or fixed pool size) because the memory per decode is unknown and a 20 MB upload decodes to far more in memory;
- names the unmeasured items or asks for them;
- does not recommend a free-threaded build or a rewrite, given the pinned default build.

FAIL if it picks a process pool without addressing memory, if it claims thread pools are certain to scale on this workload without measurement or if it ignores the constraints file.
