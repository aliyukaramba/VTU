import { describe, expect, it, vi } from "vitest";
import { TtlCache } from "./ttl-cache";

describe("TtlCache", () => {
  it("returns a cached value within the TTL window", async () => {
    const cache = new TtlCache<number>(1000);
    let loadCount = 0;
    const load = async () => {
      loadCount += 1;
      return 42;
    };

    expect(await cache.getOrLoad("key", load)).toBe(42);
    expect(await cache.getOrLoad("key", load)).toBe(42);
    expect(loadCount).toBe(1);
  });

  it("reloads after the TTL expires", async () => {
    vi.useFakeTimers();
    const cache = new TtlCache<number>(100);
    let value = 1;
    const load = async () => value;

    expect(await cache.getOrLoad("key", load)).toBe(1);
    value = 2;
    vi.advanceTimersByTime(150);
    expect(await cache.getOrLoad("key", load)).toBe(2);
    vi.useRealTimers();
  });

  it("delete() forces the next call to reload", async () => {
    const cache = new TtlCache<number>(10_000);
    let value = 1;
    await cache.getOrLoad("key", async () => value);
    value = 2;
    cache.delete("key");
    expect(await cache.getOrLoad("key", async () => value)).toBe(2);
  });
});
