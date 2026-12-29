import type { RarityV2 } from "@/game-v2/types";

const RARITY_RANK: Record<RarityV2, number> = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };

const MAX_UNLOCKED = 6;
const MAX_IN_PROGRESS = 3;

/**
 * What the achievements tab shows first: the rarest ones already earned, then the closest to unlocking.
 * Presentation only. `progressOf` returns null when there is nothing honest to say about progress (hidden
 * secrets, unavailable data), and those are never offered as "close".
 */
export function selectAchievementHighlights<T extends { rarity: RarityV2; unlocked: boolean }>(
  achievements: readonly T[],
  progressOf: (achievement: T) => number | null | undefined
): T[] {
  const unlocked = achievements
    .filter((achievement) => achievement.unlocked)
    .sort((a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity])
    .slice(0, MAX_UNLOCKED);
  const inProgress = achievements
    .filter((achievement) => !achievement.unlocked && (progressOf(achievement) ?? 0) > 0)
    .sort((a, b) => (progressOf(b) ?? 0) - (progressOf(a) ?? 0))
    .slice(0, MAX_IN_PROGRESS);
  return [...unlocked, ...inProgress];
}
