// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ProfileNotFoundError } from "../contracts";
import { GitHubApiDataSource } from "./GitHubApiDataSource";
import { GitHubRateLimitError, GitHubUnavailableError, ProjectBudgetDeniedError } from "./errors";
import { CACHE_TTL_MS, SHARED_PROFILE_STALE_TTL_MS } from "./limits";
import { GitHubProjectProtection, HALF_OPEN_PROBE_TIMEOUT_MS } from "./protection";
import { createSharedProfileCache } from "./sharedProfileCache";
import { createFakeGitHub } from "./testing/fakeGitHub";

const START = Date.parse("2026-10-05T12:00:00Z");
const RATE_LIMITED = () => new Response("{}", { status: 429, headers: { "retry-after": "60" } });

/** What Runtime Cache does with a value: a JSON round trip, shared by every "instance" of a test. */
class JsonStore {
  readonly values = new Map<string, string>();
  async get(key: string) { const value = this.values.get(key); return value === undefined ? null : JSON.parse(value) as unknown; }
  async set(key: string, value: unknown) { this.values.set(key, JSON.stringify(value)); }
  async delete(key: string) { this.values.delete(key); }
}

function world() {
  const clock = { now: START };
  const github = createFakeGitHub({ repos: [{ name: "alpha", stars: 3, languages: { TypeScript: 100 } }] });
  const store = new JsonStore();
  const instance = (options: { store?: JsonStore | null } = {}) => {
    const protection = new GitHubProjectProtection({ store: null, now: () => clock.now });
    const shared = options.store === undefined ? store : options.store;
    const source = new GitHubApiDataSource({
      token: "test-token",
      fetch: github.fetch,
      now: () => new Date(clock.now),
      sleep: async () => {},
      projectProtection: protection,
      sharedCache: shared ? createSharedProfileCache({ store: shared, now: () => clock.now }) : null,
    });
    return { source, protection };
  };
  return { clock, github, store, instance };
}

describe("recovery after a rate limit", () => {
  it("a visitor refused during the recovery probe does not close the circuit again", async () => {
    const { clock, github, instance } = world();
    const { source, protection } = instance({ store: null });
    await protection.observeRateLimit(new GitHubRateLimitError("secondary", new Date(clock.now + 60_000), null));
    clock.now += 60_001;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    github.overrides.push(async () => { await gate; return undefined; });

    const probe = source.getProfile("octo-dev");
    await expect(source.getProfile("someone-else")).rejects.toBeInstanceOf(ProjectBudgetDeniedError);
    release();
    await expect(probe).resolves.toBeDefined();
    await expect(protection.beforeColdWork("next-visitor")).resolves.toBeUndefined();
  });

  it("a 404 proves GitHub is answering, so it recovers the circuit", async () => {
    const { clock, instance } = world();
    const { source, protection } = instance({ store: null });
    await protection.observeRateLimit(new GitHubRateLimitError("secondary", new Date(clock.now + 60_000), null));
    clock.now += 60_001;
    await expect(source.getProfile("ghost")).rejects.toBeInstanceOf(ProfileNotFoundError);
    await expect(protection.beforeColdWork("next-visitor")).resolves.toBeUndefined();
  });

  it("a probe that really fails still reopens the circuit", async () => {
    const { clock, github, instance } = world();
    const { source, protection } = instance({ store: null });
    await protection.observeRateLimit(new GitHubRateLimitError("secondary", new Date(clock.now + 60_000), null));
    clock.now += 60_001;
    github.overrides.push(() => new Response("{}", { status: 500 }));
    await expect(source.getProfile("octo-dev")).rejects.toBeInstanceOf(GitHubUnavailableError);
    await expect(protection.beforeColdWork("next-visitor")).rejects.toMatchObject({ retryAfterSeconds: 60 });
  });

  it("a probe that never reports back does not block forever", async () => {
    const { clock, instance } = world();
    const { protection } = instance({ store: null });
    await protection.observeRateLimit(new GitHubRateLimitError("secondary", new Date(clock.now + 1_000), null));
    clock.now += 1_001;
    await protection.beforeColdWork("abandoned");
    await expect(protection.beforeColdWork("early")).rejects.toMatchObject({ retryAfterSeconds: 5 });
    clock.now += HALF_OPEN_PROBE_TIMEOUT_MS;
    await expect(protection.beforeColdWork("later")).resolves.toBeUndefined();
  });
});

describe("quota kept for the basic sheet", () => {
  const snapshot = (remaining: number, limit = 5_000) => ({ limit, remaining, resetAt: new Date(START + 600_000) });

  it("stops enrichment at the larger reserve while basic sheets go on", async () => {
    const protection = new GitHubProjectProtection({ store: null, now: () => START });
    await protection.observeSnapshot("rest", snapshot(1_000));
    await expect(protection.beforeColdWork("hero", undefined, "enrichment")).rejects.toMatchObject({ reason: "github_budget", retryAfterSeconds: 600 });
    await expect(protection.beforeColdWork("hero")).resolves.toBeUndefined();
  });

  it("admits enrichment above the reserve and again after the reset", async () => {
    let now = START;
    const protection = new GitHubProjectProtection({ store: null, now: () => now });
    await protection.observeSnapshot("rest", snapshot(1_001));
    await expect(protection.beforeColdWork("hero", undefined, "enrichment")).resolves.toBeUndefined();
    await protection.observeSnapshot("rest", snapshot(500));
    now += 600_001;
    await expect(protection.beforeColdWork("hero", undefined, "enrichment")).resolves.toBeUndefined();
  });

  it("does not switch enrichment off for the anonymous 60/h quota", async () => {
    const protection = new GitHubProjectProtection({ store: null, now: () => START });
    await protection.observeSnapshot("rest", snapshot(40, 60));
    await expect(protection.beforeColdWork("hero", undefined, "enrichment")).resolves.toBeUndefined();
  });
});

describe("base profile shared between instances", () => {
  it("a second instance reuses the profile without asking GitHub, for the time it has left only", async () => {
    const { clock, github, instance } = world();
    const original = await instance().source.getProfile("Octo-Dev");
    const calls = github.calls.length;
    clock.now += CACHE_TTL_MS - 1_000;
    const { source } = instance();
    await source.ensureProfileExists("octo-dev");
    expect(await source.getProfile("octo-dev")).toEqual(original);
    expect(source.getReports()[0]).toMatchObject({ cache: "shared-hit", totalRequests: 0 });
    expect(github.calls.length).toBe(calls);

    clock.now += 1_001;
    await source.getProfile("octo-dev");
    expect(github.calls.length).toBeGreaterThan(calls);
  });

  it("serves the last known copy, with its real date, when the quota refuses the refresh", async () => {
    const { clock, github, instance } = world();
    const original = await instance().source.getProfile("octo-dev");
    clock.now += CACHE_TTL_MS + 1;
    github.overrides.push(RATE_LIMITED);
    const { source } = instance();
    // First refused by GitHub, then by the open circuit: both keep the sheet, and the existence check, working.
    for (let i = 0; i < 2; i++) {
      await expect(source.ensureProfileExists("octo-dev")).resolves.toBeUndefined();
      expect((await source.getProfile("octo-dev")).fetchedAt).toBe(original.fetchedAt);
    }
    expect(source.getReports().at(-1)).toMatchObject({ cache: "shared-stale" });
    await expect(source.getProfile("never-seen")).rejects.toBeInstanceOf(ProjectBudgetDeniedError);
  });

  it("goes back to fresh data once GitHub allows it", async () => {
    const { clock, github, instance } = world();
    await instance().source.getProfile("octo-dev");
    clock.now += CACHE_TTL_MS + 1;
    github.overrides.push(RATE_LIMITED);
    const { source } = instance();
    await source.getProfile("octo-dev");
    github.overrides.length = 0;
    clock.now += 60_001;
    expect((await source.getProfile("octo-dev")).fetchedAt).toBe(new Date(clock.now).toISOString());
  });

  it("does not hide other failures, nor serve a copy older than the limit", async () => {
    const { clock, github, instance } = world();
    await instance().source.getProfile("octo-dev");
    clock.now += CACHE_TTL_MS + 1;
    github.overrides.push(() => new Response("{}", { status: 500 }));
    await expect(instance().source.getProfile("octo-dev")).rejects.toBeInstanceOf(GitHubUnavailableError);
    github.overrides.length = 0;
    github.overrides.push(RATE_LIMITED);
    clock.now += SHARED_PROFILE_STALE_TTL_MS;
    await expect(instance().source.getProfile("octo-dev")).rejects.toBeInstanceOf(GitHubRateLimitError);
  });

  it("ignores an invalid entry and survives a broken store", async () => {
    const { store, instance } = world();
    await instance().source.getProfile("octo-dev");
    for (const [key, value] of store.values) {
      const entry = JSON.parse(value) as { value: { username?: string } };
      delete entry.value.username;
      store.values.set(key, JSON.stringify(entry));
    }
    const { source } = instance();
    await source.getProfile("octo-dev");
    expect(source.getReports()[0]).toMatchObject({ cache: "miss" });

    const broken = new JsonStore();
    broken.get = async () => { throw new Error("down"); };
    broken.set = async () => { throw new Error("down"); };
    await expect(instance({ store: broken }).source.getProfile("octo-dev")).resolves.toBeDefined();
  });
});
