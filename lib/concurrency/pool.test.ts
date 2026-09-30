import { describe, expect, it } from "vitest";
import { runWithConcurrencyLimit } from "./pool";

describe("runWithConcurrencyLimit", () => {
  it("processes every item and preserves result order", async () => {
    const items = [1, 2, 3, 4, 5];
    const results = await runWithConcurrencyLimit(items, 2, async (n) => n * 10);
    expect(results).toEqual([10, 20, 30, 40, 50]);
  });

  it("never exceeds the concurrency limit at any point in time", async () => {
    let inFlight = 0;
    let maxObserved = 0;

    await runWithConcurrencyLimit(Array.from({ length: 20 }), 3, async () => {
      inFlight += 1;
      maxObserved = Math.max(maxObserved, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
    });

    expect(maxObserved).toBeLessThanOrEqual(3);
  });

  it("handles an empty item list", async () => {
    const results = await runWithConcurrencyLimit([], 5, async () => "unused");
    expect(results).toEqual([]);
  });

  it("handles a limit larger than the item count", async () => {
    const results = await runWithConcurrencyLimit([1, 2], 10, async (n) => n);
    expect(results).toEqual([1, 2]);
  });
});
