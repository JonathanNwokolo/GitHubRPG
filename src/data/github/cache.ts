/** Small in-memory TTL cache with a size bound (oldest entry evicted first). Per process, no persistence. */
export class TtlCache<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
    private readonly nowMs: () => number
  ) {}

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.nowMs()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  /** `ttlMs` shortens the default for a value that was already partly aged elsewhere. */
  set(key: string, value: V, ttlMs: number = this.ttlMs): void {
    this.entries.delete(key); // re-insert at the end so insertion order == age
    this.entries.set(key, { value, expiresAt: this.nowMs() + ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}
