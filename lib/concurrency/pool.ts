/**
 * Runs `worker` over `items` with at most `limit` in flight at once.
 * Used instead of `Promise.all(items.map(worker))` anywhere we're
 * calling an external provider per item (spec §16:
 * MAX_CONCURRENT_PROVIDER_REQUESTS) — firing 100 uncontrolled HTTP
 * requests at once is exactly what this exists to prevent.
 *
 * Deliberately synchronous/in-process rather than a real queue (BullMQ,
 * SQS, etc.) — that's the honest tradeoff of staying serverless-
 * compatible without adding infrastructure this phase didn't ask for.
 * It bounds concurrency WITHIN one function invocation; it does not by
 * itself solve "a Giveaway with 10,000 recipients needs more wall-clock
 * time than one Vercel invocation allows" — see lib/giveaway/process.ts
 * for how batching addresses that.
 */
export async function runWithConcurrencyLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (limit <= 0) throw new Error("Concurrency limit must be positive");

  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function runNext(): Promise<void> {
    const currentIndex = nextIndex++;
    if (currentIndex >= items.length) return;
    results[currentIndex] = await worker(items[currentIndex] as T, currentIndex);
    return runNext();
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runNext());
  await Promise.all(workers);

  return results;
}
