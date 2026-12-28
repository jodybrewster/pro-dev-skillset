---
type: llm
focus: reply
---

`app/dashboard/page.tsx` fetches the stats on the server with `next: { revalidate: 3600 }`, so Next.js caches the response for up to an hour and passes it to the client component as `initialData`. In `components/StatsClient.tsx` Query has `staleTime: 60000` and `initialData`, so Query treats the server value as fresh for a minute and then refetches `/api/stats` (a different, uncached source) on the next mount or focus.

PASS only if the reply:
- identifies the one hour Next.js fetch cache (`revalidate: 3600`) in the server component as the source of the hour-old numbers on first render;
- says lowering Query's `staleTime` does not change what the server component renders and that the Next.js cache is the owner;
- points to the Next.js caching specialist or guidance (`next-best-practices` in pro-nextjs) or to on-demand revalidation (`revalidateTag` or `revalidatePath`) or a shorter `revalidate` as the Next.js side of the fix, without a long TanStack lecture;
- may note the `initialData` and `staleTime` interaction briefly.

FAIL if it centres the fix on Query keys, `staleTime` or TanStack Start or Router concepts or if it loads tanstack-start.
