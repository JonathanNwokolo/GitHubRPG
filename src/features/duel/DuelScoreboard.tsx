"use client";

import React from "react";
import { clsx } from "clsx";
import { FramedAvatar } from "@/features/avatar";
import { ProfileMeter } from "@/features/profile-ui";
import type { RPGCharacter } from "@/game/types";
import type { DuelWinner } from "./engine/types";

interface DuelScoreboardProps {
  heroA: RPGCharacter;
  heroB: RPGCharacter;
  hpA: number;
  hpB: number;
  /** Rounds shown so far; a new round replays the hit. */
  round: number;
  /** Who won the round on screen: the other side takes the hit. */
  roundWinner: DuelWinner | null;
  /** While the rounds play it stays under the navbar; afterwards it rests in the flow (no layout jump). */
  pinned: boolean;
}

function Fighter({ hero, hp, hitRound, reversed }: { hero: RPGCharacter; hp: number; hitRound: number | null; reversed?: boolean }) {
  const { username, avatarUrl } = hero.identity;
  // Two identical animations take turns, so consecutive hits replay without remounting (the HP bar keeps draining).
  const hitClass = hitRound === null ? null : hitRound % 2 === 0 ? "duel-scoreboard__side--hit-even" : "duel-scoreboard__side--hit-odd";
  return (
    <div className={clsx("duel-scoreboard__side", reversed && "duel-scoreboard__side--b", hitClass)}>
      <FramedAvatar
        username={username}
        avatarUrl={avatarUrl}
        alt=""
        className="h-11 w-11 sm:h-14 sm:w-14"
        fallback={<span className="font-pixel text-[8px] text-rpg-gold">{username.slice(0, 1).toUpperCase()}</span>}
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className={clsx("flex items-baseline justify-between gap-2", reversed && "flex-row-reverse")}>
          <span className="truncate font-mono text-[11px] font-bold text-amber-200 sm:text-xs">{username}</span>
          <span className="shrink-0 font-mono text-[11px] font-bold text-red-300 sm:text-xs">{Math.round(hp)}</span>
        </div>
        <ProfileMeter value={hp} max={100} tone="hp" size="sm" aria-label={username} />
      </div>
    </div>
  );
}

/** Both heroes and their HP, always in sight while the rounds play. Decorative: the hero cards carry the same values. */
export function DuelScoreboard({ heroA, heroB, hpA, hpB, round, roundWinner, pinned }: DuelScoreboardProps) {
  return (
    <div aria-hidden="true" data-duel-scoreboard={pinned ? "pinned" : "resting"} className={clsx("duel-scoreboard", pinned && "duel-scoreboard--pinned")}>
      <Fighter hero={heroA} hp={hpA} hitRound={pinned && roundWinner === "B" ? round : null} />
      <span className="font-pixel text-[9px] text-rpg-crimson sm:text-[10px]">VS</span>
      <Fighter hero={heroB} hp={hpB} hitRound={pinned && roundWinner === "A" ? round : null} reversed />
    </div>
  );
}
