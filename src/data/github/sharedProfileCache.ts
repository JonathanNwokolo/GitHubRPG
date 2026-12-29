import { getCache } from "@vercel/functions";
import type { CacheLookup } from "@/game-v2/cache";
import { VercelRuntimeEvidenceCache, type RuntimeCacheStore } from "@/game-v2/runtimeCache";
import type { RawGitHubData } from "../contracts";
import { getVercelEnvironment } from "../datasource/config";
import { RawGitHubDataSchema } from "../schemas";
import { CACHE_TTL_MS, SHARED_PROFILE_STALE_TTL_MS } from "./limits";

/** Bump when RawGitHubData changes meaning, so an old entry is never read by newer code. */
const SHARED_PROFILE_VERSION = 1;

/** Base profiles shared by every instance. Best effort: a failure only costs the usual GitHub fetch. */
export interface SharedProfileCache {
  /** null = nothing usable (miss, invalid entry or cache failure). `stale` entries are for quota outages only. */
  get(key: string): Promise<CacheLookup<RawGitHubData> | null>;
  set(key: string, value: RawGitHubData): Promise<void>;
}

const isRawGitHubData = (value: unknown): value is RawGitHubData => RawGitHubDataSchema.safeParse(value).success;

export function createSharedProfileCache(options: { store?: RuntimeCacheStore; now?: () => number } = {}): SharedProfileCache {
  const cache = new VercelRuntimeEvidenceCache<RawGitHubData>({
    kind: "base-profile",
    isValue: isRawGitHubData,
    store: options.store ?? getCache({ namespace: "github-rpg-base-profile" }),
    now: options.now,
  });
  const cacheKey = (key: string) => `v${SHARED_PROFILE_VERSION}:${getVercelEnvironment()}:${key}`;
  return {
    get: (key) => cache.get(cacheKey(key)).catch(() => null),
    // Oversized payloads (provider limit) and provider failures are skipped: the instance keeps its own copy.
    set: (key, value) =>
      cache.set(cacheKey(key), value, { ttlMs: CACHE_TTL_MS, staleTtlMs: SHARED_PROFILE_STALE_TTL_MS }).catch(() => undefined),
  };
}
