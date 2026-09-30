/**
 * Deliberately NOT Redis-backed: this is per-instance, best-effort
 * caching for data that (a) is read on nearly every single purchase
 * request and (b) changes rarely and through an admin action we
 * control (pricing updates, plan sync). A short TTL bounds staleness
 * to something acceptable for pricing display; the actual charge still
 * always re-reads inside resolvePrice's normal path if the cache
 * misses or expires — this never becomes the source of truth, only a
 * read-shortcut in front of it.
 *
 * If this app scales past a handful of instances and pricing updates
 * need to propagate instantly, swap this for a Redis-backed cache with
 * active invalidation (e.g. the pricing admin route publishes a
 * "pricing changed" event) rather than relying on TTL expiry alone.
 */
export class TtlCache<V> {
  private store = new Map<string, { value: V; expiresAt: number }>();

  constructor(private readonly ttlMs: number) {}

  get(key: string): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: V): void {
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  async getOrLoad(key: string, loader: () => Promise<V>): Promise<V> {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    const loaded = await loader();
    this.set(key, loaded);
    return loaded;
  }
}
