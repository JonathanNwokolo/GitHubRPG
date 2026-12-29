import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createRPGCharacter } from "@/game/createCharacter";
import { makeAverageProfile } from "@/test/builders";
import { DuelScoreboard } from "./DuelScoreboard";

const hero = (username: string) => createRPGCharacter(makeAverageProfile({ username }));
const base = { heroA: hero("alpha"), heroB: hero("beta"), hpA: 100, hpB: 80 };
const hits = (container: HTMLElement) =>
  [...container.querySelectorAll(".duel-scoreboard__side")].map((side) => /--hit-(odd|even)/.exec(side.className)?.[1] ?? null);

describe("DuelScoreboard", () => {
  it("hits the loser of the round and replays on consecutive hits without remounting the bar", () => {
    const { container, rerender } = render(<DuelScoreboard {...base} round={1} roundWinner="A" pinned />);
    expect(hits(container)).toEqual([null, "odd"]);
    const bar = container.querySelectorAll(".pf-meter__fill")[1];
    rerender(<DuelScoreboard {...base} hpB={60} round={2} roundWinner="A" pinned />);
    expect(hits(container)).toEqual([null, "even"]);
    expect(container.querySelectorAll(".pf-meter__fill")[1]).toBe(bar);
    expect(bar).toHaveStyle({ width: "60%" });
  });

  it("hits nobody on a draw or once the rounds are over", () => {
    const { container, rerender } = render(<DuelScoreboard {...base} round={1} roundWinner="draw" pinned />);
    expect(hits(container)).toEqual([null, null]);
    rerender(<DuelScoreboard {...base} round={5} roundWinner="A" pinned={false} />);
    expect(hits(container)).toEqual([null, null]);
    expect(container.querySelector("[data-duel-scoreboard]")).toHaveAttribute("data-duel-scoreboard", "resting");
  });
});
