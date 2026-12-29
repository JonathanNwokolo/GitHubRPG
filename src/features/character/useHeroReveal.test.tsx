import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playLevelUpSound } from "@/lib/audio/soundEffects";
import { useUiStore } from "@/stores/useUiStore";
import { useHeroReveal } from "./useHeroReveal";

vi.mock("@/lib/audio/soundEffects", () => ({ playLevelUpSound: vi.fn() }));

describe("useHeroReveal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(playLevelUpSound).mockClear();
    useUiStore.setState({ reducedMotion: "system" });
  });
  afterEach(() => {
    vi.useRealTimers();
    useUiStore.setState({ reducedMotion: "system" });
  });

  it("runs once per hero, with the level sound, and not again in the same visit", () => {
    const { result, unmount } = renderHook(() => useHeroReveal("Once", true));
    expect(result.current).toBe(true);
    act(() => { vi.advanceTimersByTime(2_000); });
    expect(result.current).toBe(false);
    expect(playLevelUpSound).toHaveBeenCalledTimes(1);
    unmount();
    expect(renderHook(() => useHeroReveal("once", true)).result.current).toBe(false);
  });

  it.each(["pointerdown", "keydown"])("ends on %s and cancels the sound", (event) => {
    const { result } = renderHook(() => useHeroReveal(`skip-${event}`, true));
    act(() => { window.dispatchEvent(new Event(event)); });
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(playLevelUpSound).not.toHaveBeenCalled();
  });

  it("never runs with reduced motion", () => {
    useUiStore.setState({ reducedMotion: "reduced" });
    const { result } = renderHook(() => useHeroReveal("calm", true));
    expect(result.current).toBe(false);
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(playLevelUpSound).not.toHaveBeenCalled();
  });

  it("stays silent when the level is unknown", () => {
    renderHook(() => useHeroReveal("partial", false));
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(playLevelUpSound).not.toHaveBeenCalled();
  });
});
