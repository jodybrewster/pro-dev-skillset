# Memory and the garbage collector

Depth for [SKILL.md](SKILL.md).

## Three numbers, not one

| Number | Meaning | Where to read it |
| --- | --- | --- |
| Working set or RSS | memory the OS gave the process | container metrics, `dotnet.process.memory.working_set` |
| GC heap size | managed objects and free space the GC holds | `gc-heap-size` or the .NET 9 `dotnet.gc.last_collection.heap.size` meters |
| Live managed data | what survives a full collection | `dotnet-gcdump` or a dump heap statistic |

Growth in the first with the second flat means native memory, fragmentation or the GC keeping free space on purpose.
Growth in the second that falls after a gen2 collection is normal sawtooth.
Growth in the third is a leak in the managed sense.
Say which of the three moved before saying "leak".

## Container limits and Server GC

- The runtime reads container memory limits.
  With no explicit heap limit it sets the hard limit to 75 percent of the limit in a container; check the runtime config page for your version.
- Server GC creates a heap and GC thread per logical CPU, uses more memory and gives higher throughput.
  The runtime always uses Workstation GC on a machine or container with one logical CPU, whatever the setting says, so `DOTNET_gcServer=1` only matters from two CPUs.
  On a pod limited to two or three CPUs Workstation GC is often the better fit; test it, do not assume.
- `OOMKilled` with exit code 137 is the kernel or runtime orchestrator, not an `OutOfMemoryException`.
  A managed `OutOfMemoryException` points at the heap hard limit or address space.
- Concurrent (background) GC trades some throughput for lower pauses; it is on by default.

## Allocation and the LOH

- Objects of 85,000 bytes or more go to the large object heap, which is collected with gen2.
  Repeated large arrays, `MemoryStream` growth, large strings and `ToArray` calls drive gen2 counts and fragmentation.
- Pool buffers with `ArrayPool<T>.Shared` or `RecyclableMemoryStream`-style pooling and return them in a `finally`.
- Read the allocation rate and gen0, gen1 and gen2 collection counts as a window.
  High gen0 with low gen2 is allocation churn and usually cheap.
  Rising gen2 with a growing heap is retention.

## Classic managed leaks

1. Event handlers or `static` events that keep subscribers alive.
2. Static dictionaries and caches with no size bound or expiry; `MemoryCache` without a size limit.
3. `HttpClient` created per request (sockets and handlers, not heap).
4. Timers, `CancellationTokenSource` instances and `Task` continuations that are never completed or disposed.
5. `ConditionalWeakTable` assumed to be a cache.
6. Captured closures that hold request-scoped objects in a singleton.
7. Finalizable objects that are not disposed: the finalizer queue grows.

## Taking and reading a capture

1. `dotnet-gcdump collect -p <pid>` captures a managed object graph cheaply.
   It triggers a full GC, so it reflects live data and costs a pause.
   Take two, 10 to 30 minutes apart at the same load and compare by type.
2. A full dump with `dotnet-dump collect` allows `dumpheap -stat`, `dumpheap -type <T> -min <size>` and `gcroot <address>`.
   `gcroot` shows why an object is still alive, which is the answer a leak needs.
   A dump holds secrets and customer data: get the owner's yes, say where the file is written and delete it after.
3. `dotnet-trace` with GC events shows pause time and why each GC ran.

## Reading time in GC

- A time-in-GC counter above roughly 10 percent for long periods is a judgement starting point for a look, not a documented threshold; a spike that matches a latency spike is stronger.
- A latency spike with low time in GC is not the collector; look at the dependency or the pool.
- Gen2 collections that coincide with every spike plus a growing LOH point at large allocations.

## Fix options by cause

| Cause | Fix |
| --- | --- |
| Unbounded cache | size limit and expiry; measure hit rate |
| Event subscription | unsubscribe on dispose or use weak events |
| Large buffer churn | pool, stream instead of buffering, chunk the work |
| Server GC on a small pod (two or more CPUs) | switch to Workstation or raise the limit |
| Native growth | find the native owner (image, crypto, interop) and dispose it |
| Fragmentation | `GCSettings.LargeObjectHeapCompactionMode` is a stopgap; remove the large allocations |

## When to say you cannot conclude

- One RSS graph and no GC counters: ask for heap size and gen2 count.
- A single gcdump: ask for a second one to compare.
- A dump taken after a restart: it proves nothing about the leak.
