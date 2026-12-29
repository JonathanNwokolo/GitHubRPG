"use client";

import { useEffect, useState } from "react";
import { playLevelUpSound } from "@/lib/audio/soundEffects";
import { useUiStore } from "@/stores/useUiStore";

/** When the level finishes counting (keep in step with the `pf-reveal` timings in profile-ui.css). */
const LEVEL_LANDS_MS = 1_250;
const REVEAL_MS = 2_000;

/** Heroes already revealed in this visit. Written only from effects, so the server never fills it. */
const revealedHeroes = new Set<string>();

/**
 * One-time entrance of the hero header: frame, level, class, bars. The motion itself is CSS; this only says
 * whether it may run. Any click or key ends it, and it never runs for reduced motion or a hero already seen.
 */
export function useHeroReveal(username: string, levelKnown: boolean): boolean {
  const key = username.toLowerCase();
  const reducedMotion = useUiStore((state) => state.reducedMotion);
  const [active, setActive] = useState(() => !revealedHeroes.has(key));

  useEffect(() => {
    if (!active) return;

    const finish = () => {
      revealedHeroes.add(key);
      setActive(false);
    };
    const systemReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reducedMotion === "reduced" || systemReduced) {
      finish();
      return;
    }

    const soundTimer = levelKnown ? window.setTimeout(playLevelUpSound, LEVEL_LANDS_MS) : undefined;
    const endTimer = window.setTimeout(finish, REVEAL_MS);
    window.addEventListener("pointerdown", finish, { once: true });
    window.addEventListener("keydown", finish, { once: true });
    return () => {
      window.clearTimeout(soundTimer);
      window.clearTimeout(endTimer);
      window.removeEventListener("pointerdown", finish);
      window.removeEventListener("keydown", finish);
    };
  }, [active, key, levelKnown, reducedMotion]);

  return active;
}
