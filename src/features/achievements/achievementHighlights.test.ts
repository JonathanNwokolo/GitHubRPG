import { describe, expect, it } from "vitest";
import { selectAchievementHighlights } from "./achievementHighlights";

const item = (id: string, rarity: "common" | "rare" | "epic" | "legendary" | "mythic", unlocked: boolean, progress: number | null = null) => ({
  id, rarity, unlocked, progress,
});
const ids = (items: ReturnType<typeof item>[]) => selectAchievementHighlights(items, (a) => a.progress).map((a) => a.id);

describe("selectAchievementHighlights", () => {
  it("puts the rarest unlocked first, then the closest to unlocking", () => {
    expect(ids([
      item("common", "common", true), item("far", "rare", false, 10), item("mythic", "mythic", true),
      item("near", "common", false, 90), item("epic", "epic", true),
    ])).toEqual(["mythic", "epic", "common", "near", "far"]);
  });

  it("never offers a locked one without known progress", () => {
    expect(ids([item("secret", "mythic", false, null), item("zero", "common", false, 0)])).toEqual([]);
  });

  it("limits both groups and keeps the catalog order on ties", () => {
    const unlocked = Array.from({ length: 9 }, (_, i) => item(`u${i}`, "rare", true));
    const locked = Array.from({ length: 5 }, (_, i) => item(`l${i}`, "rare", false, 50));
    expect(ids([...unlocked, ...locked])).toEqual(["u0", "u1", "u2", "u3", "u4", "u5", "l0", "l1", "l2"]);
  });
});
